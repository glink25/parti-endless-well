import { areaReady } from './tempo'
import { art, specials, base, type Art } from './magic'
import { living, dir, along, dist, point, type RoomState, type Body, type Pt, type Mage } from './shared'
import { move, open } from './map'
import { pulseAt } from './conjure'
import { body } from './battle'

export const families = [
  ['thornCub', 'mushroom', 'forestPriest', 'woodGiant'],
  ['bubbleSprite', 'eel', 'mirrorMage', 'abyssDevourer'],
  ['sunKnight', 'prismGuard', 'voidWalker', 'starPriest'],
]
export const traits = ['molten', 'icySeal', 'split', 'thunder', 'drain', 'ward', 'rage', 'teleport', 'gravity', 'revenge']
export function summon(s: RoomState, kind: string, q: Pt, hp: number, r = 25) {
  const u = body('e' + ++s.serial, kind, q, s.current, hp, r)
  u.until = s.clock + 900
  s.units.push(u)
  return u
}
export function eliteTurn(s: RoomState, u: Body, p: Mage) {
  if (!u.traits || u.traitAt! > s.clock) return
  u.traitAt = s.clock + 3300
  for (const k of u.traits)
    switch (k) {
      case 'ward':
        for (const b of s.units) if (b !== u && dist(b, u) < 330) b.flags.ward = s.clock + 3200
        break
      case 'teleport': {
        const q = along(p, p.angle + Math.PI, 180)
        if (open(s, q, u.r, u.room, true)) Object.assign(u, q)
        break
      }
      case 'icySeal':
        pulseAt(s, u, u, art('frostRing', 'impact', 0, 0, 0, 175, 350, { I: 10 }, { I: 95 }), 650)
        break
      case 'thunder':
        pulseAt(s, u, p, art('lightning', 'impact', 0, 0, 0, 95, 350, { T: 13 }), 890)
        break
      case 'gravity':
        pulseAt(s, u, u, art('gravity', 'field', 0, 0, 0, 290, 1200, { R: 2 }, {}, -440), 550)
        break
    }
}
function copyAttack(p: Mage) {
  const a = base(p.lastSpell || 'RF')
  return {
    ...a,
    cast: 1050,
    rest: 1650,
    hit: Object.fromEntries(
      Object.entries(a.hit).map(([k, v]) => [k, Math.min(a.period ? 5 : 13, v * 0.48)]),
    ),
    life: Math.min(a.life, 2100),
  }
}
export function tactics(s: RoomState, u: Body, p: Mage, dt: number) {
  const r = s.rooms[s.current]!,
    now = s.clock,
    k = u.model ?? u.kind,
    d = dist(u, p),
    hard = r.phase === 2
  const walk = (speed: number) => move(s, u, p, speed * dt)
  const job = (a: Art, q: Pt = p, code = '') => {
    u.job = { code, a, target: point(q), at: now + a.cast }
  }
  const slam = (name: import("./ids").SpellId, element: string, radius: number, damage: number, force = 0, q: Pt = p) =>
    job(
      art(
        name,
        'impact',
        940,
        hard ? 840 : 1360,
        1500,
        radius,
        300,
        { [element]: damage },
        { [element]: 60 },
        force,
      ),
      q,
    )
  const zone = (name: import("./ids").SpellId, key: string, radius: number, life: number, damage: number, push = 0) =>
    art(name, 'field', 950, 1600, 1400, radius, life, { [key]: damage }, { [key]: 28 }, push)
  const charge = () => job(art('charge', 'dash', 850, 900, 900, u.r), along(u, u.angle, Math.min(d + 220, 920)))
  const allies = s.units.filter((x) => x.hp && !x.expires && x !== u)
  const ready = now >= u.until
  if (u.kind !== 'boss') {
    if (k === 'lifeTree' || k === 'starCore' || k === 'mirrorCrystal') return
    if (k === 'nest' || k === 'sporeSac') {
      if (ready) {
        if (k === 'sporeSac') pulseAt(s, u, u, zone('poisonFog', 'F', 76, 3500, 3), 600)
        if (allies.length < 16) summon(s, 'chaser', u, 48, 19)
        u.until = now + 4100
      }
      return
    }
    if (k === 'tentacle') {
      if (ready) slam('tentacleSlam', 'W', 102, 13, 170)
      return
    }
    if (!families.some((list) => list.includes(k))) return
    const reach = ['woodGiant', 'thornCub', 'abyssDevourer', 'prismGuard'].includes(k)
      ? 118
      : k === 'eel'
        ? 245
        : 505
    if (d > reach && k !== 'voidWalker' && k !== 'sunKnight') {
      walk((k === 'thornCub' ? 155 : k === 'eel' ? 200 : 75) * (u.flags.I ? 0.45 : 1))
      return
    }
    if (!ready || !areaReady(s, u)) return
    switch (k) {
      case 'thornCub':
        job(art('bite', 'claw', 450, 900, 120, 95, 200, { R: 10 }))
        break
      case 'woodGiant':
        job(art('sweep', 'claw', 980, 1380, 165, 185, 200, { R: 19 }, {}, 180))
        break
      case 'mushroom':
        job(zone('poisonFog', 'F', 112, 4100, 4))
        break
      case 'forestPriest':
      case 'starPriest':
        for (const b of allies)
          if (dist(u, b) < 400) {
            if (k === 'forestPriest') b.hp = Math.min(b.max, b.hp + 18)
            else b.flags.ward = now + 1950
          }
        if (k === 'forestPriest') job(zone('vines', 'R', 90, 1800, 3, -210))
        else slam('fallingStar', 'F', 104, 16)
        break
      case 'bubbleSprite':
        slam('prisonBubble', 'W', 82, 6)
        break
      case 'eel': {
        const pool = s.fx.find((f) => f.a.spellId === 'puddle' && dist(f, p) < 360)
        if (pool && open(s, pool, u.r, u.room, true)) Object.assign(u, point(pool))
        slam('surge', 'T', 135, 12)
        break
      }
      case 'mirrorMage':
        job(copyAttack(p), p, p.lastSpell ?? 'RF')
        break
      case 'sunKnight':
        charge()
        break
      case 'voidWalker': {
        const q = along(p, p.angle + Math.PI, 72)
        if (open(s, q, u.r, u.room, true)) Object.assign(u, q)
        u.flags.invisible = now + 430
        slam('backstab', 'R', 94, 17)
        break
      }
      default:
        slam('armorBreak', 'R', 135, 14, 130, u)
    }
    return
  }
  if (u.underground) {
    if (now < u.transition!) return
    u.underground = false
  }
  if (!ready) {
    if (((k === 'ancientTreeHeart' && hard) || k === 'tideWarden') && d > 140) walk(hard ? 108 : 48)
    return
  }
  const n = u.cycle ?? 0
  u.cycle = n + 1
  const anchors = allies.filter((b) => ['lifeTree', 'starCore', 'tentacle', 'sporeSac'].includes(b.kind))
  const ring = (kind: string, count: number, radius: number, hp: number) => {
    for (let i = 0; i < count; i++) summon(s, kind, along(r, (i * Math.PI * 2) / count + 0.6, radius), hp)
  }
  switch (k) {
    case 'ancientTreeHeart':
      if (!n) ring('lifeTree', 3, 320, 110)
      u.hp = Math.min(u.max, u.hp + anchors.length * 19)
      if (n % 3 === 1) job(art('branchSweep', 'claw', 960, 970, 280, 175, 260, { R: 21 }, {}, 230))
      else if (n % 3 === 2) {
        for (const side of [-1, 1])
          for (let j = 0; j < (hard ? 4 : 3); j++) {
            const q = { x: r.x + side * (hard ? 195 : 345), y: r.y + (j - 1.5) * 134 }
            pulseAt(s, u, q, art('rootVein', 'impact', 0, 0, 0, 64, 200), 940 + j * 210)
          }
        slam('roots', 'R', 100, 15)
      } else job(zone('thorns', 'R', 134, 10500, 5, -80))
      break
    case 'hornKing':
      if (!n)
        for (let i = 0; i < 4; i++) {
          const wall = summon(s, 'rockWall', along(r, 0.78 + i * 1.57, 430), 200, 26)
          wall.expires = now + 300000
        }
      if (n % (hard ? 4 : 2) === 1) slam('stomp', 'R', 240, 20, 240, u)
      else charge()
      break
    case 'sporeQueen':
      if (anchors.length < 3)
        for (let i = 0; i < (hard ? 3 : 1); i++) summon(s, 'sporeSac', along(u, n * 2.4 + i * 2.09, 158), 72)
      if (hard && n % 2) for (const pod of anchors) pulseAt(s, pod, pod, zone('poisonFog', 'F', 85, 4300, 3), 900)
      job(zone('poisonFog', 'F', hard ? 155 : 120, 8200, 5))
      break
    case 'deepDevourer':
      if (!anchors.length && n % 3 === 0) ring('tentacle', hard ? 3 : 1, 340, 130)
      if (n % 3 === 1) {
        job(art('submerge', 'dive', 600, 1000), u)
        u.transition = now + 3900
        for (let i = 0; i < (hard ? 3 : 1); i++) {
          const q = i ? along(r, n + i * 2.4, 270) : point(p)
          const wake = pulseAt(
            s,
            u,
            q,
            zone('undercurrent', 'W', 109, 2600, i ? 0 : 3, i ? 0 : -450),
            1120,
            n + i * 2,
          )
          wake.a.speed = 88
          if (i) wake.only = 'visual'
        }
        for (let i = -1; i <= 1; i++)
          pulseAt(s, u, { x: r.x + i * 420, y: r.y }, zone('puddle', 'W', hard ? 315 : 238, 6800, 1), 1380)
      } else slam(n % 3 ? 'devour' : 'geyser', 'W', 160, 19, n % 3 ? -1200 : 330)
      break
    case 'mirrorTwins': {
      const other = allies.find((b) => b.kind === 'boss')
      const side = ((u.guardHits ?? 0) + Math.floor(n / 2)) % 2
      delete u.flags.refract
      delete u.flags.absorb
      if (!n && !allies.some((b) => b.kind === 'mirrorCrystal')) summon(s, 'mirrorCrystal', r, 155, 24)
      if (s.units.some((x) => x.kind === 'mirrorCrystal' && x.hp)) u.flags[side ? 'refract' : 'absorb'] = now + 5500
      if (!side && other && n % 2 === 0) {
        const q = point(other)
        Object.assign(other, point(u))
        Object.assign(u, q)
        pulseAt(s, u, r, zone('mirror', 'I', 90, 4200, 2), 940)
        if (hard && !allies.some((b) => b.kind === 'mirrorMage')) summon(s, 'mirrorMage', along(r, n, 350), 95)
      }
      if (side) job(art('coldLight', 'ray', 1020, 1280, 980, 18, 900, { I: 4 }, { I: 33 }))
      else slam('skyBolt', 'T', 112, 16)
      break
    }
    case 'tideWarden':
      if (n % 2 === 0 && !u.flags.chainBreak) u.flags.bind = now + 5140
      if (n % 2 === 0)
        for (let i = -1; i <= 1; i++)
          pulseAt(
            s,
            u,
            { x: r.x + i * 285, y: r.y },
            zone('torrent', 'W', 168, 3900, 2),
            940,
            (n % 4 ? 1.57 : -1.57) + (hard ? i * 0.78 : 0),
          )
      if (!hard && !u.flags.chainBreak && n % 2 === 0) slam('chains', 'R', 125, 12, -1450)
      else if (hard && n % 2) charge()
      else slam('wave', 'W', 182, 21, 340)
      break
    case 'solarFurnace':
      u.meter.heat = (u.meter.heat ?? 0) + 25
      if (u.meter.heat >= 100) {
        job(art('overheat', 'impact', 1800, 2400, 0, 1550, 360, { F: 36 }), r)
      } else {
        for (let i = 0; i < (hard ? 4 : 2); i++)
          pulseAt(
            s,
            u,
            u,
            art('sunlight', 'ray', 0, 0, 1060, 16, 1800, { F: 4 }, { F: 25 }),
            950,
            u.angle + (Math.PI * i) / (hard ? 2 : 1),
          )
        if (hard)
          for (const side of [0, Math.PI])
            pulseAt(s, u, along(u, side, 290), zone('flare', 'F', 68, 3850, 5), 950, side)
        job(zone('lavaPool', 'F', 122, 13000, 6))
      }
      break
    case 'starWeaver':
      if (!n) ring('starCore', 3, 335, 135)
      if (!n || anchors.length)
        for (const b of s.units.filter((x) => x.kind === 'starCore'))
          pulseAt(
            s,
            u,
            b,
            zone('vortex', 'T', 205, 3550, 3, hard && n % 2 ? 390 : -390),
            n % 2 ? 1120 : 940,
            n,
          )
      if (n % 2) job(art('voidRay', 'ray', 1120, 1360, 1300, 18, 1100, { T: 5 }))
      else slam('starfall', 'R', 140, 22)
      break
    case 'wellKing': {
      if (n % 3 === 0) s.weather = { kind: n % 2 ? 'snow' : 'rain', next: now + 500, end: now + 5400 }
      const records = u.echoes?.slice(hard ? -2 : -1) ?? []
      if (!records.length) {
        job(copyAttack(p), p, p.lastSpell ?? 'RF')
        break
      }
      records.forEach(({ code, origin, target }, i) => {
        const attack = copyAttack({ ...p, lastSpell: code })
        const at =
          attack.form === 'impact' || attack.form === 'field'
            ? along(origin, dir(origin, target), Math.min(dist(origin, target), attack.range))
            : origin
        const echo = pulseAt(s, u, at, attack, 1200 + 650 * i, dir(origin, target))
        echo.ghost = origin
        echo.code = code
      })
      u.releaseAt = now + 1200
      u.windup = 1200
      u.until = now + 3100
      break
    }
  }
}
