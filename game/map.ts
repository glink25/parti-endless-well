import {
  puzzle,
  rune,
  dist,
  inside,
  point,
  along,
  dir,
  living,
  type Pt,
  type Body,
  type Chamber,
  type RoomState,
} from './shared'
import { scrolls } from './magic'
import { gear } from './items'
export function stage(s: RoomState) {
  let seed = s.seed + s.level * 98713
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = <T>(a: T[]) => a[Math.floor(rand() * a.length)]!
  const cells = new Map<number, number>(),
    rooms: Chamber[] = [],
    paths: RoomState['paths'] = (s.paths = [])
  const near = (n: number) =>
    [n - 6, n + 6, ...(n % 6 ? [n - 1] : []), ...(n % 6 < 5 ? [n + 1] : [])].filter((k) => k >= 0 && k < 30)
  function add(n: number, m = n) {
    const x = ((n % 6) + (m % 6) + 1) * 650,
      y = (Math.floor(n / 6) + Math.floor(m / 6) + 1) * 510
    cells.set(n, rooms.length)
    cells.set(m, rooms.length)
    const k = rand()
    rooms.push({
      x,
      y,
      w: (n % 6 !== m % 6 ? 2100 : 980) + rand() * 150,
      h: Math.abs(m - n) === 6 ? 1700 + rand() * 100 : 700 + rand() * 150,
      label: '遗迹',
      seen: !rooms.length,
      links: [],
      lock: false,
      active: false,
      done: false,
      wave: 0,
      next: 0,
      count: 0,
      step: 0,
      phase: 0,
      runes: [],
      feature: {
        kind: !rooms.length ? '起点' : k < 0.26 ? '落石' : k < 0.48 ? '符墙' : k < 0.67 ? '符文' : '岩柱',
        r: rooms.length ? 55 + Math.floor(rand() * 55) : 135,
        x,
        y,
        at: 0,
      },
    })
  }
  add(14)
  while (rooms.length < 14) {
    const n = pick([...cells.keys()].flatMap(near).filter((k) => !cells.has(k))),
      free = near(n).filter((k) => !cells.has(k))
    add(n, free.length && (rooms.length === 1 || rand() < 0.28) ? pick(free) : n)
  }
  const edges: { i: number; j: number; n: number; m: number }[] = []
  for (const [n, i] of cells)
    for (const m of near(n)) {
      const j = cells.get(m)
      if (j !== undefined && i < j) edges.push({ i, j, n, m })
    }
  const reached = new Set([0])
  function link({ i, j, n, m }: (typeof edges)[number]) {
    const a = rooms[i]!,
      b = rooms[j]!
    a.links.push(j)
    b.links.push(i)
    reached.add(j)
    const horiz = Math.abs(n - m) === 1
    paths.push({
      x: horiz ? (a.x + b.x) / 2 : (n % 6) * 1300 + 650,
      y: horiz ? Math.floor(n / 6) * 1020 + 510 : (a.y + b.y) / 2,
      w: horiz ? Math.abs(a.x - b.x) : 168,
      h: horiz ? 168 : Math.abs(a.y - b.y),
    })
  }
  for (let j = 1; j < 14; j++) link(pick(edges.filter((e) => e.j === j && reached.has(e.i))))
  for (let k = 0; k < 3; k++) {
    const list = edges.filter((e) => !rooms[e.i]!.links.includes(e.j))
    if (!list.length) break
    link(pick(list))
  }
  const depths = [0],
    queue = [0]
  for (const i of queue)
    for (const j of rooms[i]!.links)
      if (depths[j] === undefined) {
        depths[j] = depths[i]! + 1
        queue.push(j)
      }
  const order = queue.slice(1).reverse(),
    boss = order.find((i) => rooms[i]!.w > 2000 || rooms[i]!.h > 1600)!
  rooms[boss]!.label = '首领'
  const rest = order.filter((i) => i !== boss)
  for (const label of ['精英', '祭坛', '解谜', '商人', '合成台']) rooms[rest.shift()!]!.label = label
  rooms[0]!.label = '起点'
  let index = 0
  rooms.slice(1).forEach((r) => {
    r.lock =
      r.label === '首领' || ++index % 4 === 3 || ['精英', '祭坛', '解谜'].includes(r.label) || rand() < 0.2
    const f = r.feature
    f.x += (rand() < 0.5 ? -1 : 1) * (0.16 + rand() * 0.06) * r.w
    f.y += (rand() - 0.5) * 0.44 * r.h
  })
  s.rooms = rooms
  s.units = []
  // Keep the footprint of each required pressure plate traversable.
  for (const room of rooms) {
    const f = room.feature
    if (f.kind !== '岩柱' && f.kind !== '符墙') continue
    const required =
      room.label === '首领'
        ? [0, 1, 2, 3].map((i) => rune(room, i))
        : room.label === '解谜'
          ? [0, 1, 2].map((step) => puzzle({ ...room, step }))
          : []
    if (required.some((q) => solid(s, q, 24))) {
      f.x = room.x + room.w * 0.21
      f.y = room.y + (room.label === '解谜' ? -0.22 : 0.22) * room.h
      if (required.some((q) => solid(s, q, 24))) {
        f.x = room.x - room.w * 0.21
        f.y = room.y + room.h * 0.22
      }
    }
  }
  s.fx = []
  s.drops = []
  s.stock = Array.from({ length: 4 }, () => gear(s, rand))
  if (rand() < 0.3)
    s.stock.push({ name: '合成宝珠', slot: '珠', value: 80, id: ++s.serial, tier: 1, mods: {} })
  const values: Record<string, number> = { 雷生盾火: 180, 岩盾冰生: 160, 岩冰生: 220, 盾岩岩盾: 200 }
  for (const [code, a] of Object.entries(scrolls))
    s.stock.push({ id: ++s.serial, slot: '卷', name: a.name, code, tier: 2, value: values[code]!, mods: {} })
  for (const p of Object.values(s.party)) p.fees = 50
  living(s).forEach((p, i) => {
    Object.assign(p, point(rooms[0]!), { room: 0, hp: 100, until: 0, hand: '' })
    p.x += 54 * i
    delete p.job
    delete p.goal
    delete p.aim
  })
}
export function solid(s: RoomState, p: Pt, r: number, skip = '') {
  return (
    s.rooms.some(({ feature: f }) =>
      f.kind === '岩柱'
        ? dist(f, p) < f.r + r
        : f.kind === '符墙' && Math.abs(f.x - p.x) < 21 + r && Math.abs(f.y - p.y) < 110 + r,
    ) ||
    s.units.some(
      (u) =>
        u.id !== skip &&
        u.expires &&
        u.hp > 0 &&
        Math.abs(p.x - u.x) < 18 + r &&
        Math.abs(p.y - u.y) < 70 + r,
    )
  )
}
export function open(s: RoomState, p: Pt, r: number, room: number, enemy = false) {
  const home = s.rooms[room]
  return (
    (home && (enemy || (home.lock && home.active))
      ? inside(p, home, r)
      : s.rooms.some((b) => inside(p, b, r)) || s.paths.some((b) => inside(p, b, r))) && !solid(s, p, r)
  )
}
export function move(s: RoomState, p: Body, target: Pt, length: number, straight = false, explore = true) {
  const n = Math.min(length, dist(p, target)),
    a = dir(p, target)
  for (let d = 0; d < n; d += 8) {
    const q = along(p, a, Math.min(8, n - d))
    const next = (straight ? [q] : [q, { x: q.x, y: p.y }, { x: p.x, y: q.y }]).find(
      (t) => dist(t, p) > 0.00001 && open(s, t, p.r, p.room, p.kind !== '巫师'),
    )
    if (!next) break
    Object.assign(p, next)
    if (p.kind === '巫师') {
      p.room = s.rooms.findIndex((b) => inside(p, b, p.r))
      if (explore && p.room >= 0) s.rooms[p.room]!.seen = true
    }
  }
}
