import type { Body, RoomState } from './shared'

// Minimum time between casts, including the visible warning. Keep later floors faster.
const periods: Record<string, number[]> = {
  towerMage: [6400, 5300, 4500],
  mushroom: [5600, 4800, 4400],
  forestPriest: [5100, 4400, 3900],
  tideSpirit: [5100, 4250, 3600],
  magmaCrab: [4000, 3500, 3100],
  bubbleSprite: [4800, 4200, 3600],
  eel: [4650, 3950, 3350],
  mirrorMage: [4800, 4250, 3700],
  starPriest: [4700, 4000, 3400],
}
export function firstCast(kind: string, level: number) {
  return periods[kind] ? [1450, 1050, 750][level]! : 320
}
export function areaReady(s: RoomState, u: Body) {
  return !periods[u.kind] || s.clock >= (s.rooms[u.room]!.areaAt ?? 0)
}
export function pace(s: RoomState, u: Body) {
  const period = periods[u.kind]?.[s.level],
    job = u.job
  if (!period || !job) return
  const warning = Math.max(job.a.cast, [1450, 1250, 1050][s.level]!)
  job.a = { ...job.a, cast: warning, rest: Math.max(job.a.rest, period - warning - job.a.delay) }
  job.at = s.clock + warning
  s.rooms[u.room]!.areaAt = s.clock + [1700, 1300, 950][s.level]!
}
