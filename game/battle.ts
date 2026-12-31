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
  delete p.releaseAt
  delete p.job
  p.until = s.clock + 350
  for (const f of s.fx)
    if (f.owner === p.id && (channel(f.a) || (f.born > s.clock && f.a.spellId !== 'meteor'))) f.a.life = 0
}
export function die(s: RoomState, p: Body) {
  stop(s, p)
  if (p.flags.phoenix! > s.clock) {
    delete p.flags.phoenix
    p.hp = p.max * 0.5
    p.flags.shelter = s.clock + 1800
    return
  }
  p.hp = 0
  if (p.kind === 'thornCub') fragments(s, p, p, false)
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
  if (!rain && p.flags['resist' + k]! > s.clock) {
    if (k === 'I') p.meter[k] = 0
    return
  }
  p.meter[k] = (p.meter[k] ?? 0) + v
  if (p.meter[k]! >= 100) {
    p.meter[k] = 0
    p.flags[k] = s.clock + (rain ? 2400 : k === 'T' ? 1200 : k === 'I' ? 3000 : 5000)
  }
}
const canSurface = (t: Body, a: Effect['a']) =>
  ['meteor', 'quake', 'celestialFall', 'spikeCage', 'lavaRift', 'boilingSpring', 'aftershock'].includes(a.spellId) ||
  !!(t.model === 'deepDevourer' && a.hit.T)
export function stagger(s: RoomState, t: Body, amount: number) {
  if (t.flags.stagger! > s.clock) return
  t.meter.stagger = (t.meter.stagger ?? 0) + amount
  if (t.meter.stagger! >= 100) {
    t.meter.stagger = 0
    t.flags.stagger = s.clock + 2600
    stop(s, t)
    delete t.dash
  }
}
export function strike(s: RoomState, t: Body, f: Effect, power = 1) {
  const a = f.a,
    d = { ...a.hit },
    now = s.clock,
    prev = t.hp
  if (t.flags.shelter! > now || (t.underground && !canSurface(t, a))) return 0
  if (t.underground) {
    t.underground = false
    t.transition = now + 2500
  }
  const hero = t.kind === 'mage'
  const boss = t.kind === 'boss',
    m = a.mods,
    source = s.party[f.owner]
  const frontal = Math.cos(t.angle - f.angle) < 0 && ['missile', 'ray', 'spray'].includes(a.form)
  let factor = 1 + (m?.overload ?? 0) / 100
  if (hero && !f.enemy && s.party[t.id]) factor *= 1 + (mods(s.party[t.id]!).overload ?? 0) / 100
  if (a.spellId === 'iceFloor') t.flags.slide = now + 570
  if (a.spellId === 'torrent') {
    t.vx += Math.cos(f.angle) * 155
    t.vy += Math.sin(f.angle) * 155
  }
  if (a.spellId === 'chains') {
    const anchor = s.units.find((u) => u.id === f.owner)
    if (anchor) {
      t.vx = 180 * Math.cos(dir(t, anchor))
      t.vy = 180 * Math.sin(dir(t, anchor))
    }
  }
  if (t.kind === 'rootWall' && d.F) factor *= 3
  if (t.flags.earthBlessing! > now) factor *= 0.4
  if (t.flags.ward! > now) factor *= 0.6
  if (t.flags.bubble! > now && a.spellId !== 'bubbleCage' && a.spellId !== 'prisonBubble') {
    if (d.I) t.flags.frozen = now + 3300
    if (d.R) d.R += 48
    if (d.T || d.R)
      pulseAt(
        s,
        source ?? t,
        t,
        art('pop', 'impact', 0, 0, 0, 140, 320, d.T ? { T: 36 } : { R: 24 }, {}, 160),
      )
    if (d.I || d.T || d.R || hero) delete t.flags.bubble
  }
  if (a.spellId === 'cleansingRain') for (const k of ['F', 'I', 'frozen', 'T', 'bubble', 'airborne', 'W']) clear(t, k)
  if (t.kind === 'iceWall' && a.spellId === 'meteor') {
    const caster = source ?? s.units.find((u) => u.id === f.owner)
    if (caster) fragments(s, caster, t, true)
    factor *= 5
  }
  if (!t.expires && !a.hit.L) {
    const cage = ['bubbleCage', 'prisonBubble'].includes(a.spellId),
      lift = ['tornado', 'quake', 'boilingSpring'].includes(a.spellId)
    if (boss) {
      if (cage || lift || a.push || d.I)
        stagger(s, t, cage ? 38 : a.spellId === 'frostNova' ? 32 : a.period ? 4 : 12)
      if (t.model === 'ancientTreeHeart' && source && Math.cos(dir(t, source) - t.angle) < -0.5) factor *= 1.65
      if (t.model === 'hornKing' && frontal && !t.flags.stagger) factor *= 0.25
      if (t.model === 'solarFurnace' && (d.I || d.W)) {
        t.meter.heat = Math.max(0, (t.meter.heat ?? 0) - 9)
        if (t.job?.a.spellId === 'overheat' && t.meter.heat! < 80) {
          stop(s, t)
          stagger(s, t, 100)
        }
      }
      if (t.model === 'tideWarden') {
        if (d.I) t.flags.frostChain = now + 3800
        if (d.R && t.flags.frostChain) {
          stagger(s, t, 100)
          delete t.flags.frostChain
          t.flags.chainBreak = now + 8000
        }
      }
      if (t.model === 'starWeaver' && s.units.some((x) => x.kind === 'starCore' && x.hp)) factor *= 0.52
      if (t.flags.stagger! > now) factor *= 1.6
    } else {
      if (cage || lift) {
        t.flags[cage ? 'bubble' : 'airborne'] = now + (cage ? (hero ? 1250 : 2300) : 460)
        if (t.job || s.fx.some((x) => x.owner === t.id && channel(x.a))) stop(s, t)
      }
      if (a.spellId === 'frostNova') t.flags.frozen = now + 1700
    }
    if (t.kind === 'woodGiant') {
      if (d.F) t.flags.sunder = now + 5000
      if (frontal && !t.flags.sunder) factor *= 0.25
    }
    if (['mushroom', 'sporeSac', 'lifeTree'].includes(t.kind) && d.F) {
      factor *= 3
      if (t.kind !== 'lifeTree' && source && !t.flags.detonate) {
        t.flags.detonate = now + 6000
        pulseAt(s, source, t, art('sporeBlast', 'impact', 0, 0, 0, 220, 350, { F: 105 }), 180)
      }
    }

    if (((t.kind === 'prismGuard' && frontal) || t.flags.refract) && a.form === 'ray') {
      factor = 0
      if (!(t.flags.counter! > now)) {
        pulseAt(
          s,
          t,
          t,
          art('afterglow', 'missile', 0, 0, 800, 14, 2400, { T: 11 }, {}, 0, 380),
          0,
          f.angle + Math.PI,
        )
        t.flags.counter = now + 500
      }
    }
    if (a.form === 'ray' && (a.spellId === 'meltingRay' || m?.buildup)) {
      const key = 'beam' + t.id
      f.hits[key] = (f.hits[key] ?? 0) + 1
      factor += Math.min(1, f.hits[key]! / 14) * ((a.spellId === 'meltingRay' ? 1.3 : 0) + (m?.buildup ?? 0) / 100)
    }
    if (m?.resonance && source && t.marker !== source.id && (t.flags.W || t.flags.I || t.flags.F || t.flags.T))
      factor += m.resonance / 100
    if (source && Object.keys(a.charge).length) t.marker = source.id
  }
  const darkHit = f.enemy && s.units.some((x) => x.id === f.owner && x.model === 'darkWizard')
  const crossfire = f.enemy && !hero && !t.expires && !a.hit.L
  factor *= power * (darkHit ? 0.55 : 1) * (crossfire ? 0.4 : f.enemy && hero ? 1 + (s.level ?? 0) * 0.09 : 1)
  const guard =
    t.flags.guarding! > now && ['missile', 'ray', 'spray'].includes(a.form) && Math.cos(t.angle - f.angle) < 0
  if (guard && d.R && (t.guardHits = (t.guardHits ?? 0) + 1) >= 2) {
    delete t.flags.guarding
    t.transition = now + 2000
  }
  let interrupt = !!d.T && !f.enemy
  if (t.flags.W! > now && d.T) {
    d.T *= 1.25
    t.flags.T = now + 1200
    interrupt = true
  } else if (t.flags.W! > now && d.F) {
    d.F *= 1.4
    clear(t, 'W')
  } else if (t.flags.W! > now && d.I) {
    clear(t, 'W')
    if (t.kind === 'boss') t.flags.I = now + 1000
    else if (!(t.flags.frozen! > now)) t.flags.frozen = now + 2000
  } else if (t.flags.F! > now && d.W) {
    clear(t, 'F')
    t.flags.W = now + 5000
  }
  if (t.flags.frozen! > now) {
    if (d.R || d.physical) {
      d.R = (d.R ?? 0) + 20
      clear(t, 'frozen')
    } else if (d.F) clear(t, 'frozen')
  }

  for (const [k, v] of Object.entries(d)) {
    if (k === 'L') {
      t.hp = Math.min(t.max, t.hp + v)
      continue
    }
    const resist =
      t.kind === 'archer' && k === 'T'
        ? 0.1
        : t.kind === 'iceWall' && k === 'F'
          ? -0.5
          : k === 'physical'
            ? t.kind === 'boss'
              ? 0.15
              : t.kind === 'guard'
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
  if (t.model === 'mirrorTwins' && boss && t.hp < prev) {
    const other = s.units.find((x) => x.kind === 'boss' && x !== t && x.hp > 0)
    if (other) {
      const shared = Math.min(other.hp, (prev - t.hp) * 0.25)
      other.hp -= shared
      t.hp += shared
      if (!other.hp) die(s, other)
    }
  }
  if (t.hp < prev && hero && f.enemy) {
    const foe = s.units.find((x) => x.id === f.owner)
    if (foe?.traits?.includes('drain')) foe.hp = Math.min(foe.max, foe.hp + prev - t.hp)
    if (foe && t.flags.thorns! > now && dist(t, foe) < 180)
      pulseAt(s, t, foe, art('thornCounter', 'impact', 0, 0, 0, 40, 200, { R: 27 })).only = foe.id
  }
  if (t.hp > prev && t.flags.link! > now)
    for (const u of living(s))
      if (u !== t && u.flags.link! > now) u.hp = Math.min(u.max, u.hp + (t.hp - prev) * 0.4)
  if (t.kind === 'mirrorCrystal' && t.hp <= 0)
    for (const twin of s.units.filter((u) => u.model === 'mirrorTwins')) {
      delete twin.flags.absorb
      delete twin.flags.refract
    }
  if (t.hp <= 0) die(s, t)
  else {
    if (!boss && interrupt && (t.job || s.fx.some((x) => x.owner === t.id && (channel(x.a) || x.born > now))))
      stop(s, t)
    if (!boss && a.push && a.spellId !== 'chains' && !t.expires) {
      const radial = ['field', 'impact'].includes(a.form),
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
  if (darkHit)
    for (const k of ['frozen', 'bubble', 'airborne', 'I', 'T']) if (t.flags[k]! > now + 1500) t.flags[k] = now + 1500
  return prev - t.hp
}
export function activate(s: RoomState, p: Body, emit?: (v: Pulse) => void) {
  if (!p.job || p.job.at > s.clock) return
  const { code, a, target } = p.job,
    m = s.party[p.id],
    wizard = m || p.model === 'darkWizard',
    now = s.clock
  if (p.kind === 'boss') {
    p.releaseAt = now
    p.windup = a.cast
  }
  if (a.form === 'dive') {
    delete p.job
    p.underground = true
    p.until = now + a.rest
    return
  }
  if (a.spellId === 'overheat') p.meter.heat = 0
  if (a.form === 'dash') {
    delete p.job
    p.dash = target
    return
  }
  const from = point(p)
  const pulse = (at = from, targets: Body[] = []) =>
    emit?.({ ...point(at), from, code, spellId: a.spellId, form: a.form, r: a.r, targets: targets.map(point) })
  delete p.job
  p.until = now + a.rest + a.delay
  const learn = () => {
    if (m && specials[code] && !s.book.includes(code)) s.book.push(code)
  }
  if (a.form !== 'wall') learn()
  const loc = point(p),
    angle = dir(p, target)
  if (a.range && !channel(a) && a.form !== 'missile' && wizard) {
    Object.assign(loc, landing(s, p, target, a.range))
    if (a.form === 'blink') {
      if (p.duel) p.afterimage = { ...from, end: now + 420 }
      if (a.spellId === 'thunderStep') conjure(s, p, a, loc, angle)
      move(s, p, target, a.range, true)
      pulse(p)
      return
    }
  } else if (!wizard && ['impact', 'field'].includes(a.form)) Object.assign(loc, point(target))
  if (m && !a.cooldown && !a.hit.L && Object.keys(a.hit).length) p.lastSpell = code
  if (
    m &&
    s.rooms[s.current]?.encounter === 'wellKing' &&
    ['missile', 'ray', 'spray', 'field', 'impact'].includes(a.form) &&
    !a.cooldown &&
    !a.hit.L
  ) {
    const king = s.units.find((u) => u.model === 'wellKing')
    if (king) king.echoes = [...(king.echoes ?? []), { code, origin: from, target: point(target) }].slice(-2)
  }
  if (wizard && conjure(s, p, a, loc, angle)) return
  const all: Body[] = [...living(s), ...s.units.filter((x) => x.hp > 0 && !x.expires && !x.underground)]
  const near = all.filter((b) => !b.underground && dist(b, loc) <= a.r)
  if (['selfHeal', 'shield', 'haste', 'cleanse', 'rain', 'snow'].includes(a.form)) pulse(loc)
  if (!m && a.form === 'revive') {
    for (const ally of s.units)
      if (!ally.hp && !ally.expires && ally !== p && dist(ally, loc) <= a.r) {
        ally.hp = ally.max / 4
        ally.flags = { shelter: now + 2000 }
      }
    return
  }
  if (a.form === 'revive')
    pulse(
      loc,
      Object.values(s.party).filter((b) => b.online && !b.hp && dist(b, loc) <= a.r),
    )
  if (a.form === 'annihilate') pulse(loc, near.length === 1 ? near : [])
  function setLife(b: Body, value: number) {
    if (
      b.underground ||
      b.flags.shelter! > now ||
      (b.kind === 'towerMage' && (a.form !== 'annihilate' || dist(b, loc) > 88))
    )
      return
    if (p.duel && b.kind === 'mage') value = b.hp - Math.max(0, b.hp - value) * 0.55
    const loss = b.hp - value
    b.hp -=
      loss <= 0
        ? loss
        : b.kind === 'mage'
          ? loss * (p.duel ? 1 : 0.4)
          : b.kind === 'boss'
            ? Math.min(loss, b.max * 0.15)
            : loss
  }
  switch (a.form) {
    case 'selfHeal':
      if (p.flags.link! > now)
        for (const u of living(s)) if (u !== p && u.flags.link! > now) u.hp = Math.min(u.max, u.hp + 8)
      p.hp = Math.min(p.hp + 20, p.max)
      return
    case 'shield': {
      const rates: Values = { physical: 0.2 }
      for (const k of 'RFIWT') rates[k] = /[RFITW]/.test(code) ? (code.includes(k) ? 0.8 : 0) : 0.35
      p.armor.push({
        expires: now + a.life,
        hp: a.r,
        element: code.replaceAll('S', '').at(-1) ?? 'S',
        rates: barriers[code] ?? rates,
      })
      if (barriers[code] && code !== 'SR') p.flags['resist' + code[1]] = now + 9000
      return
    }
    case 'haste':
      p.flags.fast = now + 6000
      return
    case 'revive':
      for (const b of Object.values(s.party))
        if (b.online && !b.hp && dist(b, loc) <= a.r) {
          b.hp = b.max / 4
          b.flags = { shelter: now + 2000 }
          b.meter = {}
          b.vx = b.vy = 0
        }
      return
    case 'cleanse':
      for (const b of near) {
        b.flags = b.flags.shelter ? { shelter: b.flags.shelter } : {}
        b.meter = {}
      }
      return
    case 'balance':
    case 'halve': {
      const targets = all.map((b) => {
        const before = b.hp
        setLife(b, (a.form === 'balance' ? b.max : before) / 2)
        return { ...point(b), flow: Math.sign(b.hp - before) }
      })
      emit?.({ ...loc, from, code, spellId: a.spellId, form: a.form, r: a.r, targets })
      return
    }
    case 'annihilate':
      if (near.length === 1) setLife(near[0]!, near[0]!.hp * 0.01)
      return
    case 'rain':
    case 'snow':
      s.weather = { kind: a.form, end: now + a.life, next: now + 500 }
      return
    case 'wall': {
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
        ...body('w' + ++s.serial, a.spellId, loc, i, a.spellId === 'iceWall' ? 130 : 180, a.r),
        expires: now + a.life,
      })
      return
    }
  }
  if (channel(a)) p.until = now + a.life + 350
  const root = s.serial + 1
  const extra =
    a.form === 'missile'
      ? (a.mods?.multiMissile ?? 0) + (a.spellId === 'rockScatter' ? 4 : a.spellId === 'seeker' ? 2 : 0)
      : a.form === 'ray' && !a.hit.L
        ? (a.mods?.prism ?? 0)
        : 0
  for (let i = 0; i <= extra; i++) {
    const offset = i ? Math.ceil(i / 2) * (i % 2 ? 1 : -1) * 0.17 : 0
    const side = { ...a, hit: { ...a.hit } }
    if (i) for (const key in side.hit) side.hit[key]! *= a.form === 'missile' ? 0.55 : 0.5
    s.fx.push({
      ...(a.form === 'missile' ? along(p, angle + offset, 18) : loc),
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
function occluded(s: RoomState, f: Effect, t: Body) {
  const d = dist(f, t),
    angle = dir(f, t)
  for (let i = 4; i < d; i += 9) if (solid(s, along(f, angle, i), 0, t.id)) return true
  return false
}
function ray(s: RoomState, f: Effect, targets: Body[]) {
  const result = new Map<Body, { angle: number; power: number }>(),
    a = f.a
  let end = point(f),
    angle = f.angle,
    left = a.range,
    last: Body | undefined
  f.lines = [end]
  const rooms = s.rooms.filter((r) => Math.abs(r.x - f.x) < r.w / 2 + a.range)
  const shapes = rooms.flatMap((r) => [r.feature, ...r.extras])
  const valid = targets.filter(
    (t) =>
      t.hp &&
      !t.underground &&
      t.id !== f.owner &&
      t.kind !== 'towerMage' &&
      !(t.flags.shelter! > s.clock) &&
      (t.expires || !a.hit.L || (t.kind === 'mage') !== f.enemy),
  )
  const insideMap = (p: Pt) => rooms.some((r) => inside(p, r)) || s.paths.some((r) => inside(p, r))
  for (let b = 0; b <= a.bounce && left > 0; b++) {
    let normal: number | undefined
    while (left > 0) {
      const step = Math.min(3, left),
        q = along(end, angle, step)
      left -= step
      if (!insideMap(q)) {
        normal = insideMap({ x: q.x, y: end.y }) ? Math.PI / 2 : 0
        break
      }
      const rock = shapes.find((x) => ['pillar', 'tower'].includes(x.kind) && dist(x, q) < x.r)
      if (rock) {
        normal = dir(rock, end)
        break
      }
      if (terrainBlock(s, q, 0)) {
        normal = terrainBlock(s, { x: q.x, y: end.y }, 0) ? 0 : Math.PI / 2
        break
      }
      if (last && dist(q, last) > last.r + a.r + 4) last = undefined
      for (const t of valid) {
        if (t === last) continue
        const rect = t.expires && !['spike', 'solidRock'].includes(t.kind)
        if (rect ? Math.abs(q.x - t.x) > 18 || Math.abs(q.y - t.y) > 70 : dist(q, t) > t.r + a.r) continue
        if (!result.has(t)) result.set(t, { angle, power: 0.8 ** b })
        if (t.flags.refract || (t.kind === 'prismGuard' && Math.cos(t.angle - angle) < 0)) {
          left = 0
          break
        }
        if (!t.expires && a.mods?.pierce && !a.hit.L) continue
        normal = rect ? (Math.abs(end.x - t.x) >= 18 ? 0 : Math.PI / 2) : dir(t, end)
        last = t
        break
      }
      if (normal !== undefined) break
      end = q
    }
    f.lines.push(end)
    if (normal === undefined) break
    angle = 2 * normal + Math.PI - angle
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
      if (!p.expires && !p.underground && !(p.flags.shelter! > now)) {
        if (w.kind === 'rain') {
          clear(p, 'F')
          build(s, p, 'W', 18, true)
        } else build(s, p, 'I', 22)
      }
  }
  if (w && w.end <= now) delete s.weather
  const added: Effect[] = []
  const triggers = (s.triggers ??= {})
  for (const key of Object.keys(triggers)) if (now - triggers[+key]!.start >= 1000) delete triggers[+key]
  // Secondary hits retain the original caster and never schedule further descendants.
  function reactions(t: Body, f: Effect, wet: boolean, frozen: boolean) {
    if ((f.enemy && !s.units.some((u) => u.id === f.owner && u.duel)) || f.secondary || t.expires) return
    const a = f.a
    const extra = (at: Body, hit: Values, r: number, exclude?: string) => {
      const budget = (triggers[f.root ?? f.id] ??= { start: now, count: 0 })
      if (budget.count >= 24) return undefined
      budget.count++
      const child: Effect = {
        ...point(at),
        owner: f.owner,
        enemy: f.enemy,
        secondary: true,
        exclude,
        id: ++s.serial,
        a: {
          ...a,
          spellId: 'elementalImpact',
          form: 'impact',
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
    if (!t.hp && f.a.mods?.iceBurial && frozen) extra(t, { I: f.a.mods.iceBurial }, 160, t.id)
    if (!t.hp && f.a.mods?.ignite && (t.flags.F || a.hit.F)) extra(t, { F: f.a.mods.ignite }, 145, t.id)
    if (a.hit.F && a.mods?.ember && !(t.flags.ash! > now)) {
      t.flags.ash = now + 600
      extra(t, { F: (a.hit.F * a.mods.ember) / 100 }, 85)
    }
    if (frozen && (a.hit.R || a.hit.physical)) extra(t, { R: 25 + (a.mods?.shatter ?? 0) }, 110, t.id)
    if ((wet || a.spellId === 'chainLightning') && a.hit.T) {
      const seen = new Set([t.id])
      let origin = t
      for (let k = 0; k < (a.spellId === 'chainLightning' ? 4 : 1) + (a.mods?.conduction ?? 0) + (a.mods?.chain ?? 0); k++) {
        const next = all
          .filter(
            (u) =>
              u.hp &&
              (!f.enemy || u.kind === 'mage') &&
              !u.underground &&
              (u.flags.W! > now || a.spellId === 'chainLightning') &&
              !seen.has(u.id) &&
              dist(origin, u) <= (a.spellId === 'chainLightning' ? 280 : 180),
          )
          .sort((x, y) => dist(origin, x) - dist(origin, y))[0]
        if (!next) break
        const jump = extra(next, { T: (a.hit.T * 0.45) / 1.25 }, 14)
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
    if (a.spellId === 'thunderPrison' && f.only && age <= 50) {
      const target = all.find((u) => u.id === f.only)
      if (target) Object.assign(f, point(target))
    }
    if (age < 0) return a.life > 0
    if (age >= a.life || !a.life || (channel(a) && !owner?.hp)) return false
    evolve(s, f, owner, dt, added)
    if (!a.life) return false
    if (a.spellId === 'vortex') Object.assign(f, along(f, f.angle + age / 700, dt * 80))
    if (channel(a) && owner) {
      if (!f.ghost) Object.assign(f, point(owner))
      if (a.spellId === 'sunlight') f.angle += dt * 0.88
      const delta = f.ghost || a.spellId === 'sunlight' ? 0 : owner.angle + (f.offset ?? 0) - f.angle,
        limit = dt * 1.5 * Math.PI
      f.angle +=
        a.form === 'spray'
          ? delta
          : Math.max(-limit, Math.min(limit, Math.atan2(Math.sin(delta), Math.cos(delta))))
    }
    const beam = a.form === 'ray' ? ray(s, f, all) : null,
      bolt = a.form === 'missile'
    if (bolt && owner?.flags.slow) f.slowed = (f.slowed ?? 0) + Math.min(dt * 1000, age) * 0.6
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
          t.flags.shelter! > now
        )
          continue
        // The upper deck blocks ground attacks, but cannot obstruct its own area spells.
        const tower = t.kind === 'towerMage'
        if (tower) {
          const deck = s.rooms[t.room]!.feature
          const overhead = [
            'lightningStrike',
            'stormField',
            'thunderPrison',
            'meteor',
            'celestialFall',
            'aftershock',
            'lightning',
            'skyBolt',
          ].includes(a.spellId)
          if (!overhead && !(a.form === 'impact' || (a.form === 'field' && !a.speed))) continue
          if (!overhead && dist(f, deck) > deck.r) continue
        }
        const hero = t.kind === 'mage'
        const enemyHeal = f.enemy && !!a.hit.L
        if (enemyHeal && hero) continue
        if (!enemyHeal && (channel(a) || bolt || f.enemy) && t.id === f.owner) continue
        if (!f.enemy && a.hit.L && !hero) continue
        const distance = dist(t, f)
        if (
          beam
            ? !beam.has(t)
            : a.form === 'spray' || a.form === 'claw'
              ? distance > a.range + t.r || Math.cos(dir(f, t) - f.angle) < Math.cos((a.r * Math.PI) / 360)
              : distance > a.r + t.r
        )
          continue
        if (
          !f.enemy &&
          t.id === f.owner &&
          ['frostNova', 'quake', 'thunderStep', 'tornado', 'tsunami', 'stormOrb', 'lavaRift'].includes(a.spellId)
        )
          continue
        if (!tower && (a.form === 'spray' || a.form === 'field') && occluded(s, f, t)) continue
        if (
          bolt &&
          (t.flags.reflect || t.flags.absorb || (t.kind === 'abyssDevourer' && Math.cos(t.angle - f.angle) < 0))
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
        {
          const wet = t.flags.W! > now,
            frozen = t.flags.frozen! > now
          const shield = () => t.armor.reduce((sum, x) => sum + x.hp, 0)
          const before = shield(),
            segment = beam?.get(t),
            n = strike(s, t, segment ? { ...f, angle: segment.angle } : f, segment?.power),
            after = shield()
          reactions(t, f, wet, frozen)
          feedback(t, n, {
            ...point(t),
            id: t.id,
            n,
            element: Object.keys(a.hit)[0] ?? '',
            projectile: bolt && (a.spellId === 'lavaBolt' || a.spellId === 'iceRockBolt') ? a.spellId : undefined,
            blocked: before - after,
            broken: !!before && !after,
            dead: t.hp <= 0,
          })
        }
        f.hits[t.id] =
          a.spellId === 'iceBoomerang'
            ? now + 480
            : a.period
              ? f.born + (Math.floor(age / a.period) + 1) * a.period
              : now + a.life
        if (bolt && a.mods?.split && !f.hits.split && !f.secondary) {
          f.hits.split = 1
          for (const side of [-1, 1])
            added.push({
              ...f,
              id: ++s.serial,
              born: now,
              angle: f.angle + side * 0.32,
              secondary: true,
              travel: 0,
              exclude: t.id,
              hits: {},
              a: { ...a, hit: Object.fromEntries(Object.entries(a.hit).map(([k, v]) => [k, v * 0.35])) },
            })
        }
        if (bolt && !['frostLance', 'iceBoomerang', 'phoenixRush', 'thunderSpear'].includes(a.spellId)) return false
      }
    }
    return !bolt || f.travel < a.range
  })
  s.fx = [...kept, ...s.fx.slice(original), ...added]
}
