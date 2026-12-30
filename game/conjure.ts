import { magic } from './items'
import { specials, art, channel, type Art } from './magic'
import { along, dir, dist, living, point, type RoomState, type Body, type Pt, type Effect } from './shared'
import { open, randomStream } from './map'

export function pulseAt(s: RoomState, owner: Body, at: Pt, a: Art, delay = 0, angle = owner.angle): Effect {
  const f: Effect = {
    ...point(at),
    owner: owner.id,
    enemy: !s.party[owner.id],
    a: { ...a, delay },
    angle,
    born: s.clock + delay,
    id: ++s.serial,
    travel: 0,
    hits: {},
    lines: [],
  }
  s.fx.push(f)
  return f
}
export function fragments(s: RoomState, p: Body, at: Pt, ice: boolean, delay = 0) {
  for (let i = 0; i < 8; i++)
    pulseAt(
      s,
      p,
      at,
      art(
        ice ? 'shard' : 'thorn',
        'missile',
        0,
        0,
        300,
        10,
        950,
        ice ? { I: 21 } : { R: 7 },
        ice ? { I: 55 } : {},
        0,
        350,
      ),
      delay,
      (i * Math.PI) / 4,
    )
}
export function conjure(s: RoomState, p: Body, a: Art, loc: Pt, angle: number) {
  const now = s.clock,
    name = a.spellId,
    allies = s.units.filter((u) => u.hp && !u.expires),
    dark = p.model === 'darkWizard',
    team = dark ? allies : living(s),
    opponents = dark ? living(s) : allies
  if (a.form === 'buff') {
    const end = now + a.life
    if (name === 'slowTime')
      for (const u of opponents) {
        if (dist(p, u) < a.r) u.flags.slow = end
      }
    if (name === 'earthGuard') for (const u of team) u.flags.earthBlessing = end
    if (name === 'lifeLink')
      for (const u of team) {
        if (dist(p, u) <= a.r) u.flags.link = end
      }
    if (name === 'rewind') {
      const h = p.history?.[0]
      if (h && open(s, h, p.r, p.room)) {
        Object.assign(p, point(h))
        p.hp = Math.min(p.max, h.hp)
      }
    }
    if (name === 'frostSarcophagus') p.flags.iceCoffin = p.flags.shelter = end
    const k: Record<string, string> = {
      rebirth: 'phoenix',
      avatar: 'avatarBuff',
      mirrorShield: 'reflect',
      thornArmor: 'thorns',
    }
    if (k[name]) p.flags[k[name]!] = end
    const flash = pulseAt(s, p, p, art(name, 'impact', 0, 0, 0, 85, 450))
    flash.only = 'visual'
    return true
  }
  if (name === 'thunderPrison') {
    const enemies = opponents
      .filter((u) => u.hp && !u.expires)
      .sort((x, y) => dist(x, p) - dist(y, p))
      .slice(0, 5)
    for (const u of enemies) for (let i = 0; i < 3; i++) pulseAt(s, p, u, a, 220 + i * 410).only = u.id
    return true
  }
  if (name === 'meteorStorm') {
    const room = s.rooms[s.current]!,
      roll = randomStream(s, s.current, ++s.serial),
      meteor = s.party[p.id] ? magic(s.party[p.id]!, 'FRRF', now).a : specials.FRRF!
    const cells = Array.from({ length: 24 }, (_, i) => i)
    for (let i = 0; i < 24; i++) {
      const cell = cells.splice(Math.floor(roll() * cells.length), 1)[0]!
      let q = point(room)
      for (let j = 0; j < 80; j++) {
        q = {
          x: room.x + (room.w - 64) * ((j < 32 ? ((cell % 6) + roll()) / 6 : roll()) - 0.5),
          y: room.y + (room.h - 64) * ((j < 32 ? (Math.floor(cell / 6) + roll()) / 4 : roll()) - 0.5),
        }
        if (open(s, q, 0, s.current, true)) break
        q = point(p)
      }
      const delay = meteor.delay + i * 250
      pulseAt(s, p, q, meteor, delay).a.delay = meteor.delay
      const m = meteor.mods
      if (m) echo(s, p, { ...meteor, delay }, q, angle, m)
    }
    return true
  }
  if (name === 'celestialFall')
    for (let i = 1; i <= 3; i++)
      pulseAt(s, p, loc, { ...a, spellId: 'aftershock', hit: { R: 44 }, r: a.r + i * 32 }, a.delay + 420 * i)
  if (name === 'crystalBlast') fragments(s, p, loc, true, a.delay)
  if (name === 'lavaRift' || name === 'thunderStep') {
    const end = name === 'thunderStep' ? dist(p, loc) : 560
    for (let i = 65; i <= end; i += 92) {
      const q = along(p, angle, i)
      if (!open(s, q, 0, s.current)) break
      pulseAt(s, p, q, { ...a, form: 'field', period: 420 }, name === 'thunderStep' ? 0 : i * 0.5)
    }
    return name !== 'thunderStep'
  }
  if (name === 'spikeCage') {
    for (let i = 0; i < 8; i++) {
      const q = along(loc, (i * Math.PI) / 4, a.r + 32)
      if (!open(s, q, 14, p.room, true) || team.some((u) => dist(u, q) < u.r + 28)) continue
      s.units.push({
        ...point(q),
        id: 'w' + ++s.serial,
        kind: 'spike',
        r: 23,
        hp: 60,
        max: 60,
        angle: 0,
        room: p.room,
        vx: 0,
        vy: 0,
        flags: {},
        meter: {},
        armor: [],
        until: 0,
        expires: now + 3200,
      })
    }
  }
  const m = a.mods
  if (m && !channel(a) && Object.keys(a.hit).length && !a.hit.L) echo(s, p, a, loc, angle, m)
  return false
}
function echo(s: RoomState, p: Body, a: Art, loc: Pt, angle: number, m: NonNullable<Art['mods']>) {
  const scale =
    a.form === 'impact' && m.aftershock
      ? m.aftershock / 100
      : randomStream(s, s.serial, 97)() < (m.echo ?? 0) / 100
        ? 0.65
        : 0
  if (scale)
    pulseAt(
      s,
      p,
      a.form === 'missile' ? p : loc,
      { ...a, hit: Object.fromEntries(Object.entries(a.hit).map(([k, v]) => [k, v * scale])) },
      a.delay + 440,
      angle,
    ).secondary = true
}
export function touches(f: Effect, q: Pt, r: number) {
  const d = dist(f, q),
    cos = Math.cos(dir(f, q) - f.angle)
  if (f.a.form === 'ray' && f.lines.length > 1)
    return f.lines.slice(1).some((b, i) => {
      const a = f.lines[i]!
      return (
        dist(
          q,
          along(
            a,
            dir(a, b),
            Math.max(0, Math.min(dist(a, b), dist(a, q) * Math.cos(dir(a, q) - dir(a, b)))),
          ),
        ) <=
        r + f.a.r
      )
    })
  if (f.a.form === 'ray')
    return d <= f.a.range && cos >= 0 && d * Math.sqrt(Math.max(0, 1 - cos * cos)) <= r + f.a.r
  if (f.a.form === 'spray') return d <= f.a.range + r && cos > 0.8
  return d <= r + f.a.r
}
export function evolve(s: RoomState, f: Effect, owner: Body | undefined, dt: number, added: Effect[]) {
  const a = f.a,
    age = s.clock - f.born
  if (a.spellId === 'puddle' && s.weather?.kind === 'snow') {
    a.spellId = 'iceFloor'
    a.charge = { I: 50 }
  }
  if (a.form === 'field' && a.speed) {
    const q = along(f, f.angle, a.speed * dt)
    if (open(s, q, 0, s.current, true)) Object.assign(f, q)
  }
  if (a.form === 'missile' && a.mods?.homing) {
    const target = (f.enemy ? living(s) : s.units)
      .filter(
        (u) => u.hp && !u.expires && !u.underground && dist(f, u) < 450 && Math.cos(dir(f, u) - f.angle) > 0,
      )
      .sort((x, y) => dist(f, x) - dist(f, y))[0]
    if (target) {
      const d = dir(f, target) - f.angle
      f.angle += Math.max(-dt * 2.5, Math.min(dt * 2.5, Math.atan2(Math.sin(d), Math.cos(d))))
    }
  }
  if (a.spellId === 'seeker' || (a.spellId === 'iceBoomerang' && f.travel >= a.range / 2)) {
    const target =
      a.spellId === 'seeker'
        ? (f.enemy ? living(s) : s.units)
            .filter((u) => !u.expires && !u.underground && u.hp)
            .sort((x, y) => dist(f, x) - dist(f, y))[0]
        : owner
    if (target) {
      f.angle = dir(f, target)
      if (target === owner && dist(f, target) < 22) a.life = 0
    }
  }
  if (a.spellId === 'phoenixRush' && (f.hits.trail ?? 0) <= s.clock) {
    f.hits.trail = s.clock + 180
    added.push({
      ...point(f),
      owner: f.owner,
      enemy: f.enemy,
      id: ++s.serial,
      secondary: true,
      angle: 0,
      born: s.clock,
      travel: 0,
      lines: [],
      hits: {},
      a: art('fireTrail', 'field', 0, 0, 0, 52, 1400, { F: 7 }, { F: 30 }),
    })
  }
  if (
    a.spellId === 'tornado' ||
    a.spellId === 'lavaRift' ||
    a.spellId === 'poisonFog' ||
    a.spellId === 'puddle' ||
    a.spellId === 'gravityWell' ||
    a.spellId === 'tsunami' ||
    a.spellId === 'vortex' ||
    a.spellId === 'mirror'
  ) {
    for (const g of s.fx) {
      if (g === f || g.born > s.clock || !g.a.life || !touches(g, f, a.r)) continue
      if (g.a.form === 'missile' && ['gravityWell', 'vortex', 'tsunami', 'mirror'].includes(a.spellId)) {
        if (a.spellId !== 'mirror') g.angle = a.spellId === 'tsunami' ? f.angle : dir(g, f)
        if (a.spellId === 'mirror' && !f.hits[g.id]) {
          f.hits[g.id] = 1
          g.angle = Math.PI - g.angle + 0.5
        }
      }
      if (a.spellId === 'poisonFog' && !g.enemy && (g.a.spellId === 'tornado' || g.a.hit.F)) a.life = 0
      if (a.spellId === 'puddle' && g.a.hit.I) {
        a.spellId = 'iceFloor'
        a.charge = { I: 50 }
      }
      if (a.spellId === 'puddle' && g.a.hit.T && !g.enemy && !(f.hits.spark! > s.clock)) {
        f.hits.spark = s.clock + 900
        const chief = s.units.find((u) => u.model === 'deepDevourer' && u.underground)
        if (chief) {
          chief.underground = false
          chief.until = s.clock + 1400
        }
        added.push({
          ...point(f),
          id: ++s.serial,
          owner: g.owner,
          enemy: false,
          secondary: true,
          angle: 0,
          born: s.clock,
          travel: 0,
          hits: {},
          lines: [],
          a: art('surge', 'impact', 0, 0, 0, a.r, 310, { T: 26 }, { T: 65 }),
        })
      }
      if (a.spellId === 'lavaRift' && g.a.hit.W && owner) {
        a.spellId = 'steamCloud'
        a.life = age + 950
        a.hit = { F: 6 }
        if (open(s, f, 24, s.current, true) && !living(s).some((u) => dist(u, f) < 90))
          s.units.push({
            ...point(f),
            kind: 'solidRock',
            id: 'w' + ++s.serial,
            r: 21,
            hp: 70,
            max: 70,
            room: s.current,
            vx: 0,
            vy: 0,
            angle: 0,
            flags: {},
            meter: {},
            armor: [],
            until: 0,
            expires: s.clock + 2000,
          })
      }
      if (a.spellId !== 'tornado' || g.enemy !== f.enemy || g.a.spellId === 'tornado') continue
      const element = ['F', 'I', 'T'].find((k) => g.a.hit[k])
      if (!element || f.imbue?.includes(element) || (f.imbue?.length ?? 0) >= (a.mods?.stormCore ? 2 : 1))
        continue
      f.imbue = (f.imbue ?? '') + element
      a.hit = { ...a.hit, [element]: 13 }
      a.charge = { ...a.charge, [element]: 55 }
      if (element === 'F') a.r *= 1.22
    }
    if (f.imbue && (f.hits.burst ?? 0) <= s.clock) {
      f.hits.burst = s.clock + 680
      if (f.imbue.includes('I'))
        for (let i = 0; i < 4; i++)
          added.push({
            ...f,
            id: ++s.serial,
            secondary: true,
            hits: {},
            born: s.clock,
            angle: i * 1.57 + age / 500,
            a: art('shard', 'missile', 0, 0, 300, 10, 950, { I: 13 }, { I: 45 }, 0, 350),
          })
      if (f.imbue.includes('T')) {
        const u = (f.enemy ? living(s) : s.units).find((x) => x.hp && !x.expires && dist(f, x) < 280)
        if (u)
          added.push({
            ...f,
            ...point(u),
            id: ++s.serial,
            secondary: true,
            hits: {},
            only: u.id,
            born: s.clock,
            lines: [point(f), point(u)],
            a: art('strike', 'impact', 0, 0, 0, 32, 250, { T: 24 }),
          })
      }
    }
  }
}
