import {
  along,
  dir,
  dist,
  inside,
  living,
  point,
  type Body,
  type Pulse,
  type Hit,
  type Effect,
  type Mage,
  type Pt,
  type RoomState,
} from './shared'
import { barriers, channel, specials, type Values } from './magic'
import { move, open, solid } from './map'
export function body(id: string, kind: string, pos: Pt, room: number, hp: number, r: number): Body {
  return {
    ...point(pos),
    id,
    kind,
    room,
    hp,
    max: hp,
    r,
    angle: Math.PI / 2,
    vx: 0,
    vy: 0,
    flags: {},
    meter: {},
    armor: [],
    until: 0,
  }
}
export function stop(s: RoomState, p: Body) {
  delete p.job
  p.until = s.clock + 350
  for (const f of s.fx) if (f.owner === p.id && (channel(f.a) || f.born > s.clock)) f.a.life = 0
}
export function die(s: RoomState, p: Body) {
  stop(s, p)
  p.hp = 0
  p.armor = []
  p.vx = p.vy = 0
  const m = s.party[p.id]
  if (m) {
    delete m.goal
    delete m.aim
    m.hand = ''
  }
}
const clear = (p: Body, k: string) => {
  delete p.flags[k]
  delete p.meter[k]
}
function build(s: RoomState, p: Body, k: string, v: number, rain = false) {
  if (!rain && p.flags['防' + k]! > s.clock) {
    if (k === '冰') p.meter[k] = 0
    return
  }
  p.meter[k] = (p.meter[k] ?? 0) + v
  if (p.meter[k]! >= 100) {
    p.meter[k] = 0
    p.flags[k] = s.clock + (rain ? 2400 : k === '雷' ? 1200 : k === '冰' ? 3000 : 5000)
  }
}
export function strike(s: RoomState, t: Body, f: Effect) {
  const a = f.a,
    d = { ...a.hit },
    now = s.clock,
    prev = t.hp
  if (t.kind === '首领' && s.rooms[t.room]!.runes.length) for (const k in d) d[k] = d[k]! * 0.2
  let interrupt = !!d.雷 && !f.enemy
  if (t.flags.水! > now && d.雷) {
    d.雷 *= 1.25
    t.flags.雷 = now + 1200
    interrupt = true
  } else if (t.flags.水! > now && d.火) {
    d.火 *= 1.4
    clear(t, '水')
  } else if (t.flags.水! > now && d.冰) {
    clear(t, '水')
    t.flags.冻 = now + 2000
  } else if (t.flags.火! > now && d.水) {
    clear(t, '火')
    t.flags.水 = now + 5000
  }
  if (t.flags.冻! > now) {
    if (d.岩 || d.物) {
      d.岩 = (d.岩 ?? 0) + 20
      clear(t, '冻')
    } else if (d.火) clear(t, '冻')
  }
  const coat = s.party[t.id]?.wear.袍?.mods ?? {}
  for (const [k, v] of Object.entries(d)) {
    if (k === '生') {
      t.hp = Math.min(t.max, t.hp + v)
      continue
    }
    const resist =
      t.kind === '射手' && k === '雷'
        ? 0.1
        : t.kind === '冰墙' && k === '火'
          ? -0.5
          : k === '物'
            ? t.kind === '首领'
              ? 0.15
              : t.kind === '守卫'
                ? 0.2
                : 0
            : 0
    let amount = v * Math.max(0.35, (1 - (coat.减伤 ?? 0)) * (1 - (coat[k + '抗性'] ?? 0))) * (1 - resist)
    for (const layer of t.armor) {
      const absorbed = Math.min(layer.hp, amount * (layer.rates[k] ?? 0))
      layer.hp -= absorbed
      amount -= absorbed
    }
    t.armor = t.armor.filter((x) => x.hp > 0)
    t.hp -= amount
  }
  if (t.hp <= 0) die(s, t)
  else {
    if (interrupt && (t.job || s.fx.some((x) => x.owner === t.id && (channel(x.a) || x.born > now))))
      stop(s, t)
    if (a.push && !t.expires) {
      const radial = ['场', '冲击'].includes(a.form),
        angle = radial && dist(f, t) ? dir(f, t) : f.angle
      const impulse =
        ((a.push * (a.period || 120)) / 1000) * (radial ? Math.max(0, 1 - dist(f, t) / (a.r + t.r)) : 1)
      t.vx += Math.cos(angle) * impulse
      t.vy += Math.sin(angle) * impulse
      const scale = Math.max(1, Math.hypot(t.vx, t.vy) / 180)
      t.vx /= scale
      t.vy /= scale
    }
    for (const [k, v] of Object.entries(a.charge)) build(s, t, k, v)
  }
  return prev - t.hp
}
export function activate(s: RoomState, p: Body, emit?: (v: Pulse) => void) {
  if (!p.job || p.job.at > s.clock) return
  const { code, a, target } = p.job,
    m = s.party[p.id],
    now = s.clock
  const from = point(p)
  const pulse = (at = from, targets: Body[] = []) =>
    emit?.({ ...point(at), from, code, form: a.form, r: a.r, targets: targets.map(point) })
  delete p.job
  p.until = now + a.rest + a.delay
  const learn = () => {
    if (m && specials[code] && !s.book.includes(code)) s.book.push(code)
  }
  if (a.form !== '墙') learn()
  const loc = point(p),
    angle = dir(p, target)
  if (a.range && !channel(a) && a.form !== '飞弹' && m) {
    const temp = { ...p, r: a.form === '闪现' ? 24 : 0 }
    move(s, temp, target, a.range, true, false)
    Object.assign(loc, point(temp))
    if (a.form === '闪现') {
      move(s, p, target, a.range, true)
      pulse(p)
      return
    }
  } else if (!m && a.form === '冲击') Object.assign(loc, point(target))
  const all: Body[] = [...living(s), ...s.units.filter((x) => x.hp > 0 && !x.expires)]
  const near = all.filter((b) => dist(b, loc) <= a.r)
  if (['自疗', '盾', '加速', '消除', '雨', '雪'].includes(a.form)) pulse(loc)
  if (['均衡', '减半'].includes(a.form)) pulse(loc, all)
  if (a.form === '复活')
    pulse(
      loc,
      Object.values(s.party).filter((b) => !b.hp && dist(b, loc) <= a.r),
    )
  if (a.form === '湮灭') pulse(loc, near.length === 1 ? near : [])
  switch (a.form) {
    case '自疗':
      p.hp = Math.min(p.hp + 20, p.max)
      return
    case '盾': {
      const rates: Values = { 物: 0.2 }
      for (const k of '岩火冰水雷') rates[k] = /[岩火冰雷水]/.test(code) ? (code.includes(k) ? 0.8 : 0) : 0.35
      p.armor.push({
        hp: a.r,
        element: code.replaceAll('盾', '').at(-1) ?? '盾',
        rates: barriers[code] ?? rates,
      })
      if (barriers[code] && code !== '盾岩') p.flags['防' + code[1]] = now + 9000
      return
    }
    case '加速':
      p.flags.速 = now + 6000
      return
    case '复活':
      for (const b of Object.values(s.party))
        if (!b.hp && dist(b, loc) <= a.r) {
          b.hp = b.max / 4
          b.flags = {}
          b.meter = {}
          b.vx = b.vy = 0
        }
      return
    case '消除':
      for (const b of near) {
        b.flags = {}
        b.meter = {}
      }
      return
    case '均衡':
    case '减半':
      for (const b of all) b.hp = (a.form === '均衡' ? b.max : b.hp) / 2
      return
    case '湮灭':
      if (near.length === 1) near[0]!.hp *= 0.01
      return
    case '雨':
    case '雪':
      s.weather = { kind: a.form, end: now + a.life, next: now + 500 }
      return
    case '墙': {
      const i = s.rooms.findIndex((b) => inside(loc, b, 70))
      if (
        i < 0 ||
        living(s).some((b) => Math.abs(b.x - loc.x) < 42 && Math.abs(b.y - loc.y) < 94) ||
        s.units.some((b) => b.expires && Math.abs(b.x - loc.x) < 36 && Math.abs(b.y - loc.y) < 140)
      )
        return
      for (const x of [-18, 18])
        for (const y of [-70, 70]) if (!open(s, { x: loc.x + x, y: loc.y + y }, 0, i)) return
      learn()
      s.units.push({
        ...body('w' + ++s.serial, a.name, loc, i, a.name === '冰墙' ? 130 : 180, a.r),
        expires: now + a.life,
      })
      return
    }
  }
  if (channel(a)) p.until = now + a.life + 350
  s.fx.push({
    ...(a.form === '飞弹' ? along(p, angle, 30) : loc),
    code,
    id: ++s.serial,
    enemy: !m,
    owner: p.id,
    a,
    angle,
    born: now + a.delay,
    travel: 0,
    hits: {},
    lines: [],
  })
}
function ray(s: RoomState, f: Effect, targets: Body[]) {
  const result = new Set<Body>(),
    a = f.a
  let origin = point(f),
    angle = f.angle,
    left = a.range
  f.lines = [origin]
  for (let b = 0; b <= a.bounce && left > 0; b++) {
    let end = origin
    while (left > 0) {
      const step = Math.min(6, left),
        q = along(end, angle, step)
      left -= step
      let blocked =
        solid(s, q, 0) || (!s.rooms.some((r) => inside(q, r)) && !s.paths.some((r) => inside(q, r)))
      for (const t of targets)
        if (t.id !== f.owner && dist(q, t) <= t.r + a.r) {
          result.add(t)
          if (t.kind !== '巫师') blocked = true
        }
      if (blocked) {
        angle = solid(s, { x: q.x, y: end.y }, 0) ? Math.PI - angle : -angle
        break
      }
      end = q
    }
    origin = end
    f.lines.push(end)
  }
  return result
}
export function effects(s: RoomState, dt: number, feedback: (t: Body, n: number, detail: Hit) => void) {
  const now = s.clock,
    all: Body[] = [...living(s), ...s.units]
  const w = s.weather
  if (w && w.next <= now) {
    w.next += 500
    for (const p of all)
      if (!p.expires) {
        if (w.kind === '雨') {
          clear(p, '火')
          build(s, p, '水', 18, true)
        } else build(s, p, '冰', 22)
      }
  }
  if (w && w.end <= now) delete s.weather
  s.fx = s.fx.filter((f) => {
    const { a } = f,
      age = now - f.born,
      owner = all.find((t) => t.id === f.owner)
    if (age < 0) return a.life > 0
    if (age >= a.life || !a.life || (channel(a) && !owner?.hp)) return false
    if (channel(a) && owner) {
      Object.assign(f, point(owner))
      const delta = owner.angle - f.angle,
        limit = dt * 1.5 * Math.PI
      f.angle +=
        a.form === '喷射'
          ? delta
          : Math.max(-limit, Math.min(limit, Math.atan2(Math.sin(delta), Math.cos(delta))))
    }
    const beam = a.form === '射线' ? ray(s, f, all) : null,
      bolt = a.form === '飞弹'
    const flight = Math.max(0, Math.min(a.range, (age * a.speed) / 1000) - f.travel),
      steps = bolt ? Math.max(1, Math.ceil(flight / 9)) : 1
    for (let j = 0; j < steps; j++) {
      if (bolt) {
        const d = Math.min(a.range - f.travel, flight / steps)
        Object.assign(f, along(f, f.angle, d))
        f.travel += d
      }
      for (const t of all) {
        if (!t.hp || (!f.enemy && !owner?.hp) || f.hits[t.id]! > now) continue
        const hero = t.kind === '巫师'
        if ((channel(a) || bolt || f.enemy) && t.id === f.owner) continue
        if (
          (f.enemy && !hero && !t.expires && !bolt) ||
          (!f.enemy && (a.hit.生 ? !hero : channel(a) && hero))
        )
          continue
        const distance = dist(t, f)
        if (
          beam
            ? !beam.has(t)
            : a.form === '喷射' || a.form === '爪'
              ? distance > a.range + t.r || Math.cos(dir(f, t) - f.angle) < Math.cos((a.r * Math.PI) / 360)
              : distance > a.r + t.r
        )
          continue
        if (!f.enemy || hero || t.expires) {
          const shield = () => t.armor.reduce((sum, x) => sum + x.hp, 0)
          const before = shield(),
            n = strike(s, t, f),
            after = shield()
          feedback(t, n, {
            ...point(t),
            id: t.id,
            n,
            element: Object.keys(a.hit)[0] ?? '',
            blocked: before - after,
            broken: !!before && !after,
            dead: t.hp <= 0,
          })
        }
        f.hits[t.id] = a.period ? f.born + (Math.floor(age / a.period) + 1) * a.period : now + a.life
        if (bolt && a.name !== '寒冰长矛') return false
      }
    }
    return !bolt || f.travel < a.range
  })
}
