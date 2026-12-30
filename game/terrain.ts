import { inside, type Box, type Pt, type RoomState } from './shared'

export type Deck = Box & { base: number; dx: number; dz: number }
export const height = (b: Deck, p: Pt) => b.base + (p.x - b.x) * b.dx + (p.y - b.y) * b.dz
export function terrain(s: Pick<RoomState, 'rooms' | 'paths'>) {
  const halls = s.rooms.map((r, i) => ({ ...r, base: [0, 48, -36, 16, -16][i % 5]!, dx: 0, dz: 0 }))
  const bridges = s.paths.map((p) => {
    const horizontal = p.w > p.h
    const end = (sign: number) =>
      halls.find((r) =>
        inside(
          { x: p.x + (horizontal ? (sign * p.w) / 2 : 0), y: p.y + (horizontal ? 0 : (sign * p.h) / 2) },
          r,
        ),
      )!
    const a = end(-1),
      b = end(1)
    const start = horizontal ? a.x + a.w / 2 : a.y + a.h / 2
    const finish = horizontal ? b.x - b.w / 2 : b.y - b.h / 2
    const run = finish - start,
      mid = (start + finish) / 2,
      slope = (b.base - a.base) / run
    return {
      ...p,
      base: (a.base + b.base) / 2,
      ...(horizontal ? { x: mid, w: run, dx: slope, dz: 0 } : { y: mid, h: run, dz: slope, dx: 0 }),
    }
  })
  return { halls, bridges, decks: [...halls, ...bridges] }
}

// Intersect the ray with each bounded ramp plane and keep the closest surface.
type XYZ = { x: number; y: number; z: number }
export function intersectDecks(decks: Deck[], o: XYZ, d: XYZ, fallback: number) {
  let best = Infinity
  for (const b of decks) {
    const t = (height(b, { x: o.x, y: o.z }) - o.y) / (d.y - b.dx * d.x - b.dz * d.z)
    if (t > 0 && t < best && inside({ x: o.x + d.x * t, y: o.z + d.z * t }, b, -0.01)) best = t
  }
  if (!isFinite(best)) best = (fallback - o.y) / d.y
  return { x: o.x + d.x * best, y: o.z + d.z * best }
}
