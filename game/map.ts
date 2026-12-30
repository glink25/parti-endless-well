import {
  floors,
  dist,
  inside,
  point,
  along,
  dir,
  type Pt,
  type Body,
  type Chamber,
  type RoomState,
} from './shared'
export function randomStream(s: Pick<RoomState, 'seed' | 'level'>, index: number, salt: number) {
  let seed = (s.seed ^ Math.imul(s.level, 31337) ^ Math.imul(index + 1, 0x9e3779b1) ^ salt) >>> 0
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0
    let v = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    v ^= v + Math.imul(v ^ (v >>> 7), 61 | v)
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296
  }
}
const regions = ['corruptedForest', 'sunkenRuins', 'dungeon', 'snowForest', 'sunTemple'] as const
export const regionCount = regions.length

export function expeditionRegions(seed: number) {
  // Use one stream for the entire run, independent of the current floor and combat rolls.
  const roll = randomStream({ seed, level: 0 }, 0, 937)
  const pool = regions.map((_, index) => index)
  return floors.map(() => pool.splice(Math.floor(roll() * pool.length), 1)[0]!)
}

export function sceneRegion(s: RoomState) {
  return s.training?.region ?? expeditionRegions(s.seed)[s.level]!
}

export function sceneName(s: RoomState) {
  return regions[sceneRegion(s)]!
}

export function enter(s: RoomState, p: Body, i: number) {
  const r = s.rooms[s.current]!
  Object.assign(p, {
    room: s.current,
    x: r.x - (s.training ? 210 : s.current ? r.w / 2 - 85 : 0),
    y: r.y + ((i % 4) - 1.5) * 52,
    vx: 0,
    vy: 0,
    until: 0,
  })
  delete p.job
  const m = s.party[p.id]
  if (m) {
    delete m.goal
    delete m.aim
    m.hand = ''
  }
}
// All templates reserve the central lane and both end strips. Keep both flanks accessible from the lane.
export function stage(s: RoomState) {
  s.current = 0
  s.paths = []
  s.rooms = []
  s.units = []
  s.fx = []
  s.stock = []
  s.drops = []
  const layouts = [
    ['openHall', 1200, 900, 'pillar'],
    ['corridor', 1400, 820, 'pillar'],
    ['dividedHall', 1400, 960, 'runeWall'],
    ['plateau', 1350, 1050, 'tower'],
    ['twinWalls', 1280, 970, 'runeWall'],
    ['courtyard', 1500, 1080, 'pillar'],
    ['stones', 1420, 990, 'pillar'],
    ['watchtower', 1450, 1060, 'tower'],
  ] as const
  delete s.weather
  delete s.triggers
  const floor = floors[s.level]!
  const available = [...layouts]
  for (let i = 0; i <= (s.training ? 0 : floor.size); i++) {
    const roll = randomStream(s, i, 17),
      prev = s.rooms[i - 1]
    const [label, width, height, kind] =
      i === 0
        ? s.training
          ? (['training', 1160, 850, 'empty'] as const)
          : (['start', 620, 510, 'start'] as const)
        : i === floor.size
          ? (['boss', 1550, 1200, 'empty'] as const)
          : available.splice(Math.floor(roll() * available.length), 1)[0]!
    const w = width + Math.floor(roll() * 100),
      h = height + Math.floor(roll() * 100)
    const x = prev ? prev.x + prev.w / 2 + w / 2 + 660 + Math.floor(roll() * 330) : 600,
      y = 1000
    const f = {
      kind: label === 'openHall' && roll() < 0.5 ? 'empty' : kind,
      x: x + (roll() - 0.5) * w * 0.32,
      y: y + (roll() < 0.5 ? -1 : 1) * (180 + roll() * 65),
      r: kind === 'tower' ? 88 : 62,
      at: 0,
    }
    if (!i) Object.assign(f, { x, y, r: 135 })
    const extras: Chamber['extras'] = []
    const flank = Math.sign(f.y - y)
    if (label === 'twinWalls') {
      Object.assign(f, { x, y: y + 205 })
      extras.push({ ...f, y: y - 205 })
    } else if (label === 'courtyard') {
      Object.assign(f, { x: x - 265, y: y - 200 })
      for (const [dx, dy] of [
        [265, -200],
        [-265, 200],
        [265, 200],
      ] as const)
        extras.push({ ...f, x: x + dx, y: y + dy })
    } else if (label === 'stones') {
      Object.assign(f, { x, y: y - flank * 180, r: 82 })
      for (const dx of [-300, 300]) extras.push({ ...f, x: x + dx, y: y + flank * 170, r: 55 })
    } else if (label === 'watchtower') {
      Object.assign(f, { x: x + 165 })
      extras.push({ ...f, kind: 'runeWall', x: x - 160, y: y - flank * 225 })
    }
    const elite = floor.elites.includes(i)
    const pool = ['standard', 'ambush', 'monsterNest', 'unstableElements', 'hunt', 'horde'].filter(
      (x) => x !== prev?.encounter,
    )
    const encounter =
      !i || label === 'boss'
        ? undefined
        : elite
          ? s.level && i > 4
            ? 'elitePair'
            : 'escort'
          : i === 1 && !s.level
            ? 'standard'
            : pool[Math.floor(roll() * pool.length)]
    const room: Chamber = {
      floor: s.level,
      encounter,
      x,
      y,
      w,
      h,
      label,
      links: [],
      lock: !i,
      active: false,
      done: !i,
      elite,
      participants: [],
      reserves: [],
      next: 0,
      count: 0,
      phase: 1,
      extras,
      feature: f,
    }
    if (prev) {
      prev.links.push(i)
      room.links.push(i - 1)
      s.paths.push({ x: (prev.x + x) / 2, y, w: x - prev.x, h: 260 })
    }
    s.rooms.push(room)
  }
  Object.values(s.party).forEach((p, i) => {
    delete p.history
    enter(s, p, i)
  })
}
export function landing(s: RoomState, p: Body, target: Pt, range: number) {
  const q = along(p, dir(p, target), Math.min(range, dist(p, target)))
  const legal = (v: Pt) => traversable(s, v, 0, p.room)
  if (legal(q)) return q
  // Do not project a spell into the next encounter.
  let end = point(p)
  for (let i = 1; i <= 100; i++) {
    const t = along(p, dir(p, q), (dist(p, q) * i) / 100)
    if (!legal(t)) break
    end = t
  }
  return end
}
export function terrainBlock(s: RoomState, p: Pt, r: number) {
  const blocks = (f: Chamber['feature']) =>
    f.kind === 'pillar' || f.kind === 'tower'
      ? dist(f, p) < f.r + r
      : f.kind === 'runeWall' && Math.abs(f.x - p.x) < 21 + r && Math.abs(f.y - p.y) < 110 + r
  return s.rooms.some((room) => blocks(room.feature) || room.extras.some(blocks))
}
export function solid(s: RoomState, p: Pt, r: number, skip = '') {
  return (
    terrainBlock(s, p, r) ||
    s.units.some(
      (u) =>
        u.id !== skip &&
        u.expires &&
        u.hp > 0 &&
        (u.kind === 'spike' || u.kind === 'solidRock'
          ? dist(u, p) < r + u.r
          : Math.abs(p.x - u.x) < 18 + r && Math.abs(p.y - u.y) < 70 + r),
    )
  )
}
// The entrance closes only when the last teammate has walked through.
function traversable(s: RoomState, p: Pt, r: number, i: number) {
  const home = s.rooms[i]!
  if (inside(p, home, r)) return true
  if (!home.lock && (inside(p, s.paths[i - 1]!, r) || inside(p, s.rooms[i - 1]!, r))) return true
  if (!home.done || !s.paths[i]) return false
  const next = s.rooms[i + 1]!
  if (home.openedAt !== undefined && inside(p, next, r)) return true
  return inside(p, s.paths[i]!, r) && (home.openedAt !== undefined || p.x < next.x - next.w / 2)
}
export function open(s: RoomState, p: Pt, r: number, room: number, enemy = false) {
  return (enemy ? inside(p, s.rooms[room]!, r) : traversable(s, p, r, room)) && !solid(s, p, r)
}
export function move(s: RoomState, p: Body, target: Pt, length: number, straight = false) {
  const n = Math.min(length, dist(p, target)),
    a = dir(p, target)
  for (let d = 0; d < n; d += 8) {
    const q = along(p, a, Math.min(8, n - d))
    const next = (straight ? [q] : [q, { x: q.x, y: p.y }, { x: p.x, y: q.y }]).find(
      (t) => dist(t, p) > 0.00001 && open(s, t, p.r, p.room, p.kind !== 'mage'),
    )
    if (!next) break
    Object.assign(p, next)
  }
}
