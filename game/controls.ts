import type { Pt } from './shared'

export function movementDirection(held: ReadonlySet<string>): Pt | undefined {
  const x = Number(held.has('KeyD')) - Number(held.has('KeyA'))
  const y = Number(held.has('KeyS')) - Number(held.has('KeyW'))
  const length = Math.hypot(x, y)
  if (length) return { x: x / length, y: y / length }
}
