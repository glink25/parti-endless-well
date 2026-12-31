import type { Studio } from './atelier'
import { glow, type Ground } from './elements'
import { along, type Effect } from './shared'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
type Node = [number, number, number]

// Match every path to a damage tick. Re-rendering a frame never rerolls the bolt.
export function lightning(a: Studio, g: Ground, f: Effect, age: number) {
  const storm = f.a.spellId === 'stormField'
  const beat = age / f.a.period
  const phase = beat % 1
  let seed = Math.imul(f.id + 1, 0x45d9f3b) ^ Math.imul(Math.floor(beat) + 1, 0x9e3779b1)
  const roll = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const spread = () => roll() * 2 - 1
  const strength = reduced.matches ? .48 : .18 + .82 * (1 - phase) ** 3
  for (let j = 0; j < (storm ? 3 : 1); j++) {
    const strike = along(f, (j + roll()) * Math.PI * 2 / (storm ? 3 : 1), f.a.r * (storm ? .32 + roll() * .5 : .15 * roll()))
    const p = a.local(strike.x, g(strike), strike.y)
    const width = storm ? 3 : 5
    p('spark','#d1eaff',0,14,0,42*strength,39*strength,27*strength,beat,0,-.57,'fire')
    const segment = (u: Node, v: Node, w: number) => {
      const dx = v[0] - u[0], dy = v[1] - u[1], dz = v[2] - u[2]
      const len = Math.hypot(dx, dy, dz)
      const yaw = Math.atan2(dx, dz), pitch = -Math.atan2(dy, Math.hypot(dx, dz))
      for (const halo of [true, false]) {
        const radius = w * strength * (halo ? 3.8 : 1)
        p('box', halo ? (storm ? '#4e92ff' : '#9952ff') : '#f2ffff',
          u[0] + dx / 2, u[1] + dy / 2, u[2] + dz / 2,
          radius, radius, len + radius * .72, yaw, 0, pitch, halo ? 'shine' : 'fire')
      }
    }
    let prev: Node = [0, 4, 0]
    const drift = spread() * 105
    for (let i = 1; i <= 19; i++) {
      const h = i / 19
      const next: Node = [drift * h + spread() * (10 + 19 * h), 4 + h * 345, spread() * 18]
      segment(prev, next, width * (.63 + .5 * roll()))
      if (i > 3 && i % 4 === 0) {
        let fork = next
        const angle = roll() * Math.PI * 2
        for (let n = 0; n < 5; n++) {
          const branch: Node = [
            fork[0] + Math.sin(angle) * 15 + spread() * 11,
            Math.max(4, fork[1] - roll() * 25),
            fork[2] + Math.cos(angle) * 15 + spread() * 11,
          ]
          segment(fork, branch, width * (.56 - n * .1))
          fork = branch
        }
      }
      prev = next
    }
    glow(p, '#98caff', 0, 13, 0, (storm ? 85 : 150) * strength)
    for (let i = 0; i < (storm ? 3 : 7); i++) {
      const angle = roll() * Math.PI * 2
      let from: Node = [0, 5, 0]
      for (let n = 1; n <= 5; n++) {
        const d = f.a.r * (storm ? .048 : .155) * n
        const tip: Node = [Math.sin(angle) * d + spread() * 9, 5 + roll() * 6, Math.cos(angle) * d + spread() * 9]
        segment(from, tip, 3 - n * .42)
        from = tip
      }
    }
  }
}
