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
import { conjure, evolve, fragments, pulseAt } from './conjure'
import { mods } from './items'
import { art, barriers, channel, specials, type Values } from './magic'
import { move, open, solid, terrainBlock, landing } from './map'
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
  if (p.flags.涅槃! > s.clock) {
    delete p.flags.涅槃
    p.hp = p.max * 0.5
    p.flags.庇 = s.clock + 1800
    return
  }
  p.hp = 0
  if (p.kind === '荆棘幼兽') fragments(s, p, p, false)
  p.armor = []
  p.vx = p.vy = 0
  const m = s.party[p.id]
  if (m) {
    if (s.training) m.until = s.clock + 2000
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
const canSurface = (t: Body, a: Effect['a']) =>
  ['陨石', '震地波', '天体坠落'].includes(a.name) || !!(t.model === '深海吞噬者' && a.hit.雷)
export function stagger(s: RoomState, t: Body, amount: number) {
  if (t.flags.失衡! > s.clock) return
  t.meter.失衡 = (t.meter.失衡 ?? 0) + amount
  if (t.meter.失衡! >= 100) {
    t.meter.失衡 = 0
    t.flags.失衡 = s.clock + 2600
    stop(s, t)
    delete t.dash
  }
}
export function strike(s: RoomState, t: Body, f: Effect) {
  const a = f.a,
    d = { ...a.hit },
    now = s.clock,
    prev = t.hp
  if (t.flags.庇! > now || (t.underground && !canSurface(t, a))) return 0
  if (t.underground) {
    t.underground = false
    t.transition = now + 2500
  }
  const hero = t.kind === '巫师'
  const boss = t.kind === '首领',
    m = a.mods,
    source = s.party[f.owner]
  const frontal = Math.cos(t.angle - f.angle) < 0 && ['飞弹', '射线', '喷射'].includes(a.form)
  let factor = 1 + (m?.过载 ?? 0) / 100
  if (hero && !f.enemy && s.party[t.id]) factor *= 1 + (mods(s.party[t.id]!).过载 ?? 0) / 100
  if (a.name === '冰面') t.flags.滑 = now + 570
  if (a.name === '激流') {
    t.vx += Math.cos(f.angle) * 155
    t.vy += Math.sin(f.angle) * 155
  }
  if (a.name === '锁链') {
    const anchor = s.units.find((u) => u.id === f.owner)
    if (anchor) {
      t.vx = 180 * Math.cos(dir(t, anchor))
      t.vy = 180 * Math.sin(dir(t, anchor))
    }
  }
  if (t.flags.地佑! > now) factor *= 0.4
  if (t.flags.结界! > now) factor *= 0.6
  if (t.flags.水泡! > now && a.name !== '水泡囚笼' && a.name !== '囚泡') {
    if (d.冰) t.flags.冻 = now + 3300
    if (d.岩) d.岩 += 48
    if (d.雷 || d.岩)
      pulseAt(
        s,
        source ?? t,
        t,
        art('破泡', '冲击', 0, 0, 0, 140, 320, d.雷 ? { 雷: 36 } : { 岩: 24 }, {}, 160),
      )
    if (d.冰 || d.雷 || d.岩 || hero) delete t.flags.水泡
  }
  if (a.name === '净化之雨') for (const k of ['火', '冰', '冻', '雷', '水泡', '浮空', '水']) clear(t, k)
  if (!t.expires && !a.hit.生) {
    const cage = ['水泡囚笼', '囚泡'].includes(a.name),
      lift = ['龙卷风', '震地波', '沸腾喷泉'].includes(a.name)
    if (boss) {
      if (cage || lift || a.push || d.冰)
        stagger(s, t, cage ? 38 : a.name === '冰霜新星' ? 32 : a.period ? 4 : 12)
      if (t.model === '古树之心' && source && Math.cos(dir(t, source) - t.angle) < -0.5) factor *= 1.65
      if (t.model === '狂角兽王' && frontal && !t.flags.失衡) factor *= 0.25
      if (t.model === '太阳熔炉' && (d.冰 || d.水)) {
        t.meter.热 = Math.max(0, (t.meter.热 ?? 0) - 9)
        if (t.job?.a.name === '过热' && t.meter.热! < 80) {
          stop(s, t)
          stagger(s, t, 100)
        }
      }
      if (t.model === '潮汐典狱长') {
        if (d.冰) t.flags.冻链 = now + 3800
        if (d.岩 && t.flags.冻链) {
          stagger(s, t, 100)
          delete t.flags.冻链
          t.flags.断链 = now + 8000
        }
      }
      if (t.model === '星界编织者' && s.units.some((x) => x.kind === '星核' && x.hp)) factor *= 0.52
      if (t.flags.失衡! > now) factor *= 1.6
    } else {
      if (cage || lift) {
        t.flags[cage ? '水泡' : '浮空'] = now + (cage ? (hero ? 1250 : 2300) : 460)
        if (t.job || s.fx.some((x) => x.owner === t.id && channel(x.a))) stop(s, t)
      }
      if (a.name === '冰霜新星') t.flags.冻 = now + 1700
    }
    if (t.kind === '木甲巨人') {
      if (d.火) t.flags.破甲 = now + 5000
      if (frontal && !t.flags.破甲) factor *= 0.25
    }
    if (['孢子菇', '孢子囊', '生命树'].includes(t.kind) && d.火) {
      factor *= 3
      if (t.kind !== '生命树' && source && !t.flags.引爆) {
        t.flags.引爆 = now + 6000
        pulseAt(s, source, t, art('孢爆', '冲击', 0, 0, 0, 220, 350, { 火: 105 }), 180)
      }
    }
    if (t.kind === '冰墙' && a.name === '陨石' && source) {
      fragments(s, source, t, true)
      factor *= 5
    }
    if (((t.kind === '棱镜守卫' && frontal) || t.flags.折射) && a.form === '射线') {
      factor = 0
      if (!(t.flags.反击! > now)) {
        pulseAt(
          s,
          t,
          t,
          art('返照', '飞弹', 0, 0, 800, 14, 2400, { 雷: 11 }, {}, 0, 380),
          0,
          f.angle + Math.PI,
        )
        t.flags.反击 = now + 500
      }
    }
    if (a.form === '射线' && (a.name === '熔解射线' || m?.蓄能)) {
      const key = 'beam' + t.id
      f.hits[key] = (f.hits[key] ?? 0) + 1
      factor += Math.min(1, f.hits[key]! / 14) * ((a.name === '熔解射线' ? 1.3 : 0) + (m?.蓄能 ?? 0) / 100)
    }
    if (m?.共鸣 && source && t.marker !== source.id && (t.flags.水 || t.flags.冰 || t.flags.火 || t.flags.雷))
      factor += m.共鸣 / 100
    if (source && Object.keys(a.charge).length) t.marker = source.id
  }
  const guard =
    t.flags.举盾! > now && ['飞弹', '射线', '喷射'].includes(a.form) && Math.cos(t.angle - f.angle) < 0
  if (guard && d.岩 && (t.guardHits = (t.guardHits ?? 0) + 1) >= 2) {
    delete t.flags.举盾
    t.transition = now + 2000
  }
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
    if (t.kind === '首领') t.flags.冰 = now + 1000
    else if (!(t.flags.冻! > now)) t.flags.冻 = now + 2000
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
    let amount = v * factor * (hero && !f.enemy ? 0.4 : 1) * (guard ? 0.3 : 1) * (1 - resist)
    for (const layer of t.armor) {
      const absorbed = Math.min(layer.hp, amount * (layer.rates[k] ?? 0))
      layer.hp -= absorbed
      amount -= absorbed
    }
    t.armor = t.armor.filter((x) => x.hp > 0)
    t.hp -= amount
  }
  if (t.model === '镜湖双生' && boss && t.hp < prev) {
    const other = s.units.find((x) => x.kind === '首领' && x !== t && x.hp > 0)
    if (other) {
      const shared = Math.min(other.hp, (prev - t.hp) * 0.25)
      other.hp -= shared
      t.hp += shared
      if (!other.hp) die(s, other)
    }
  }
  if (t.hp < prev && hero && f.enemy) {
    const foe = s.units.find((x) => x.id === f.owner)
    if (foe?.traits?.includes('吸血')) foe.hp = Math.min(foe.max, foe.hp + prev - t.hp)
    if (foe && t.flags.荆棘! > now && dist(t, foe) < 180)
      pulseAt(s, t, foe, art('棘反', '冲击', 0, 0, 0, 40, 200, { 岩: 27 })).only = foe.id
  }
  if (t.hp > prev && t.flags.链接! > now)
    for (const u of living(s))
      if (u !== t && u.flags.链接! > now) u.hp = Math.min(u.max, u.hp + (t.hp - prev) * 0.4)
  if (t.hp <= 0) die(s, t)
  else {
    if (!boss && interrupt && (t.job || s.fx.some((x) => x.owner === t.id && (channel(x.a) || x.born > now))))
      stop(s, t)
    if (!boss && a.push && a.name !== '锁链' && !t.expires) {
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
  if (a.name === '过热') p.meter.热 = 0
  if (a.form === '突进') {
    delete p.job
    p.dash = target
    return
  }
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
    Object.assign(loc, landing(s, p, target, a.range))
    if (a.form === '闪现') {
      if (a.name === '雷霆步') conjure(s, p, a, loc, angle)
      move(s, p, target, a.range, true)
      pulse(p)
      return
    }
  } else if (!m && ['冲击', '场'].includes(a.form)) Object.assign(loc, point(target))
  if (m && !a.cooldown && !a.hit.生 && Object.keys(a.hit).length) p.lastSpell = code
  if (m && conjure(s, p, a, loc, angle)) return
  const all: Body[] = [...living(s), ...s.units.filter((x) => x.hp > 0 && !x.expires && !x.underground)]
  const near = all.filter((b) => !b.underground && dist(b, loc) <= a.r)
  if (['自疗', '盾', '加速', '消除', '雨', '雪'].includes(a.form)) pulse(loc)
  if (a.form === '复活')
    pulse(
      loc,
      Object.values(s.party).filter((b) => b.online && !b.hp && dist(b, loc) <= a.r),
    )
  if (a.form === '湮灭') pulse(loc, near.length === 1 ? near : [])
  function setLife(b: Body, value: number) {
    if (
      b.underground ||
      b.flags.庇! > now ||
      (b.kind === '高台术士' && (a.form !== '湮灭' || dist(b, loc) > 88))
    )
      return
    const loss = b.hp - value
    b.hp -=
      loss <= 0
        ? loss
        : b.kind === '巫师'
          ? loss * 0.4
          : b.kind === '首领'
            ? Math.min(loss, b.max * 0.15)
            : loss
  }
  switch (a.form) {
    case '自疗':
      if (p.flags.链接! > now)
        for (const u of living(s)) if (u !== p && u.flags.链接! > now) u.hp = Math.min(u.max, u.hp + 8)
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
        if (b.online && !b.hp && dist(b, loc) <= a.r) {
          b.hp = b.max / 4
          b.flags = { 庇: now + 2000 }
          b.meter = {}
          b.vx = b.vy = 0
        }
      return
    case '消除':
      for (const b of near) {
        b.flags = b.flags.庇 ? { 庇: b.flags.庇 } : {}
        b.meter = {}
      }
      return
    case '均衡':
    case '减半': {
      const targets = all.map((b) => {
        const before = b.hp
        setLife(b, (a.form === '均衡' ? b.max : before) / 2)
        return { ...point(b), flow: Math.sign(b.hp - before) }
      })
      emit?.({ ...loc, from, code, form: a.form, r: a.r, targets })
      return
    }
    case '湮灭':
      if (near.length === 1) setLife(near[0]!, near[0]!.hp * 0.01)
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
  const root = s.serial + 1
  const extra =
    a.form === '飞弹'
      ? (a.mods?.多重飞弹 ?? 0) + (a.name === '岩石散射' ? 4 : a.name === '追踪火种' ? 2 : 0)
      : a.form === '射线' && !a.hit.生
        ? (a.mods?.棱镜 ?? 0)
        : 0
  for (let i = 0; i <= extra; i++) {
    const offset = i ? Math.ceil(i / 2) * (i % 2 ? 1 : -1) * 0.17 : 0
    const side = { ...a, hit: { ...a.hit } }
    if (i) for (const key in side.hit) side.hit[key]! *= a.form === '飞弹' ? 0.55 : 0.5
    s.fx.push({
      ...(a.form === '飞弹' ? along(p, angle + offset, 18) : loc),
      code,
      id: ++s.serial,
      enemy: !m,
      owner: p.id,
      a: side,
      offset,
      root,
      angle: angle + offset,
      born: now + a.delay,
      travel: 0,
      hits: {},
      lines: [],
    })
  }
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
        if (!t.underground && t.id !== f.owner && dist(q, t) <= t.r + a.r) {
          result.add(t)
          if (t.expires) blocked = true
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
      if (!p.expires && !p.underground && !(p.flags.庇! > now)) {
        if (w.kind === '雨') {
          clear(p, '火')
          build(s, p, '水', 18, true)
        } else build(s, p, '冰', 22)
      }
  }
  if (w && w.end <= now) delete s.weather
  const added: Effect[] = []
  const triggers = (s.triggers ??= {})
  for (const key of Object.keys(triggers)) if (now - triggers[+key]!.start >= 1000) delete triggers[+key]
  // Secondary hits retain the original caster and never schedule further descendants.
  function reactions(t: Body, f: Effect, wet: boolean, frozen: boolean) {
    if (f.enemy || f.secondary || t.expires) return
    const a = f.a
    const extra = (at: Body, hit: Values, r: number, exclude?: string) => {
      const budget = (triggers[f.root ?? f.id] ??= { start: now, count: 0 })
      if (budget.count >= 24) return undefined
      budget.count++
      const child: Effect = {
        ...point(at),
        owner: f.owner,
        enemy: false,
        secondary: true,
        exclude,
        id: ++s.serial,
        a: {
          ...a,
          name: '元素冲击',
          form: '冲击',
          hit,
          charge: {},
          push: 0,
          delay: 0,
          period: 0,
          r,
          life: 300,
        },
        angle: 0,
        born: now,
        travel: 0,
        hits: {},
        lines: [],
      }
      added.push(child)
      return child
    }
    if (!t.hp && f.a.mods?.冰葬 && frozen) extra(t, { 冰: f.a.mods.冰葬 }, 160, t.id)
    if (!t.hp && f.a.mods?.引燃 && (t.flags.火 || a.hit.火)) extra(t, { 火: f.a.mods.引燃 }, 145, t.id)
    if (a.hit.火 && a.mods?.余烬 && !(t.flags.烬! > now)) {
      t.flags.烬 = now + 600
      extra(t, { 火: (a.hit.火 * a.mods.余烬) / 100 }, 85)
    }
    if (frozen && (a.hit.岩 || a.hit.物)) extra(t, { 岩: 25 + (a.mods?.碎冰 ?? 0) }, 110, t.id)
    if ((wet || a.name === '连环闪电') && a.hit.雷) {
      const seen = new Set([t.id])
      let origin = t
      for (let k = 0; k < (a.name === '连环闪电' ? 4 : 1) + (a.mods?.导电 ?? 0) + (a.mods?.连锁 ?? 0); k++) {
        const next = all
          .filter(
            (u) =>
              u.hp &&
              !u.underground &&
              (u.flags.水! > now || a.name === '连环闪电') &&
              !seen.has(u.id) &&
              dist(origin, u) <= (a.name === '连环闪电' ? 280 : 180),
          )
          .sort((x, y) => dist(origin, x) - dist(origin, y))[0]
        if (!next) break
        const jump = extra(next, { 雷: (a.hit.雷 * 0.45) / 1.25 }, 14)
        if (jump) {
          jump.only = next.id
          jump.lines = [point(origin), point(next)]
        }
        origin = next
        seen.add(next.id)
      }
    }
  }
  const active = s.fx.slice()
  const original = s.fx.length
  const kept = active.filter((f) => {
    const { a } = f,
      age = now - f.born,
      owner = all.find((t) => t.id === f.owner)
    if (a.name === '万雷天牢' && f.only && age <= 50) {
      const target = all.find((u) => u.id === f.only)
      if (target) Object.assign(f, point(target))
    }
    if (age < 0) return a.life > 0
    if (age >= a.life || !a.life || (channel(a) && !owner?.hp)) return false
    evolve(s, f, owner, dt, added)
    if (!a.life) return false
    if (a.name === '星涡') Object.assign(f, along(f, f.angle + age / 700, dt * 80))
    if (channel(a) && owner) {
      Object.assign(f, point(owner))
      if (a.name === '日光') f.angle += dt * 0.88
      const delta = a.name === '日光' ? 0 : owner.angle + (f.offset ?? 0) - f.angle,
        limit = dt * 1.5 * Math.PI
      f.angle +=
        a.form === '喷射'
          ? delta
          : Math.max(-limit, Math.min(limit, Math.atan2(Math.sin(delta), Math.cos(delta))))
    }
    const beam = a.form === '射线' ? ray(s, f, all) : null,
      bolt = a.form === '飞弹'
    if (bolt && f.enemy && owner?.flags.缓流) f.slowed = (f.slowed ?? 0) + Math.min(dt * 1000, age) * 0.6
    const flight = Math.max(0, Math.min(a.range, ((age - (f.slowed ?? 0)) * a.speed) / 1000) - f.travel),
      steps = bolt ? Math.max(1, Math.ceil(flight / 9)) : 1
    for (let j = 0; j < steps; j++) {
      if (bolt) {
        const d = Math.min(a.range - f.travel, flight / steps)
        Object.assign(f, along(f, f.angle, d))
        f.travel += d
        if (terrainBlock(s, f, 0)) return false
      }
      for (const t of all) {
        if (!t.hp || f.hits[t.id]! > now) continue
        if (
          (f.only && f.only !== t.id) ||
          t.id === f.exclude ||
          (t.underground && !canSurface(t, a)) ||
          t.flags.庇! > now
        )
          continue
        if (t.kind === '高台术士' && (bolt || channel(a) || dist(f, s.rooms[t.room]!.feature) > 88)) continue
        const hero = t.kind === '巫师'
        if ((channel(a) || bolt || f.enemy) && t.id === f.owner) continue
        if ((f.enemy && !hero && !t.expires && !bolt) || (!f.enemy && a.hit.生 && !hero)) continue
        const distance = dist(t, f)
        if (
          beam
            ? !beam.has(t)
            : a.form === '喷射' || a.form === '爪'
              ? distance > a.range + t.r || Math.cos(dir(f, t) - f.angle) < Math.cos((a.r * Math.PI) / 360)
              : distance > a.r + t.r
        )
          continue
        if (
          !f.enemy &&
          t.id === f.owner &&
          ['冰霜新星', '震地波', '雷霆步', '龙卷风', '海啸', '雷暴球', '熔岩裂隙'].includes(a.name)
        )
          continue
        if (
          bolt &&
          (t.flags.反射 || t.flags.吸收 || (t.kind === '深渊吞噬者' && Math.cos(t.angle - f.angle) < 0))
        ) {
          f.owner = t.id
          f.enemy = !hero
          f.angle += Math.PI
          f.travel = 0
          f.slowed = 0
          f.born = now
          f.hits = {}
          return true
        }
        if (!f.enemy || hero || t.expires) {
          const wet = t.flags.水! > now,
            frozen = t.flags.冻! > now
          const shield = () => t.armor.reduce((sum, x) => sum + x.hp, 0)
          const before = shield(),
            n = strike(s, t, f),
            after = shield()
          reactions(t, f, wet, frozen)
          feedback(t, n, {
            ...point(t),
            id: t.id,
            n,
            element: Object.keys(a.hit)[0] ?? '',
            projectile: bolt && (a.name === '熔岩弹' || a.name === '碎冰岩弹') ? a.name : undefined,
            blocked: before - after,
            broken: !!before && !after,
            dead: t.hp <= 0,
          })
        }
        f.hits[t.id] =
          a.name === '冰刃回旋'
            ? now + 480
            : a.period
              ? f.born + (Math.floor(age / a.period) + 1) * a.period
              : now + a.life
        if (bolt && !['寒冰长矛', '冰刃回旋', '凤凰冲击', '雷霆长枪'].includes(a.name)) return false
      }
    }
    return !bolt || f.travel < a.range
  })
  s.fx = [...kept, ...s.fx.slice(original), ...added]
}
