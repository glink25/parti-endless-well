import { floors, point, type Pt, type RoomState } from './shared'
import { enter } from './map'
export const roster = floors.flatMap((f) => f.bosses)
// starting distance, ending distance, elevation, initial bearing, sweep
export const shots: Record<string, [number, number, number, number, number]> = {
  corruptedForest: [1380, 780, 1.12, -1, 0.8],
  sunkenRuins: [620, 1040, 0.19, 0.9, -1.3],
  sunTemple: [1280, 690, 0.35, -0.8, 0.85],
  ancientTreeHeart: [640, 312, 0.13, -0.8, 0.35],
  hornKing: [275, 475, 0.12, 1.5, -1.6],
  sporeQueen: [365, 535, 0.72, -1.4, 2.3],
  deepDevourer: [300, 655, 0.17, 0, -0.65],
  mirrorTwins: [390, 890, 0.52, -1.6, 2.35],
  tideWarden: [760, 370, 0.32, 0.78, -1],
  solarFurnace: [305, 575, 0.6, -1.4, 1.7],
  starWeaver: [1060, 430, 1.42, -2, 3.1],
  wellKing: [790, 340, 0.24, -0.36, 0.36],
  darkWizard: [435, 198, 0.27, 0, 0.49],
}
export function reveal(s: RoomState, now: number, boss = '', preview = false) {
  s.reveal = { boss, start: now, elapsed: 0, length: boss ? 3600 : 3200, preview }
  if (boss && !preview) {
    Object.values(s.party).forEach((p, i) => enter(s, p, i))
    s.rooms[s.current]!.lock = true
    s.fx = []
  }
  for (const p of Object.values(s.party)) {
    delete p.goal
    delete p.aim
    p.hand = ''
    if (preview) delete p.job
  }
  if (preview) s.fx = s.fx.filter((f) => !['ray', 'spray'].includes(f.a.form))
}
export function celebrate(s: RoomState, now: number, at: Pt) {
  const room = s.rooms[s.current]!
  if (!room.done || !room.encounter || room.label !== 'boss' || s.mode === 'lost') return
  s.mode = 'play'
  s.reveal = {
    boss: room.encounter,
    victory: point(at),
    start: now,
    elapsed: 0,
    length: 2300,
    preview: false,
  }
  s.fx = []
  for (const player of Object.values(s.party)) {
    delete player.job
    delete player.goal
    delete player.aim
    player.hand = ''
    player.vx = player.vy = player.until = 0
  }
}
export function showing(s: RoomState, now: number) {
  const r = s.reveal
  if (!r) return false
  r.elapsed = Math.max(0, now - r.start)
  if (r.elapsed < r.length) return true
  if (r.victory && s.level === 2) s.mode = 'win'
  s.paused = now - s.clock
  delete s.reveal
  return false
}
