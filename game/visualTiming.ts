export function quality(cost: number, divisor: number, dt: number) {
  const next = Math.max(0, Math.min(80, cost + (dt > 0.029 ? 2 : -1)))
  return { cost: next, divisor: next >= 65 ? 3 : next < 8 ? 2 : divisor }
}

export function impactWindow(mode: string, r: number, k: number) {
  if (mode === 'explosion' && r < 128) return false
  const contact =
    mode === 'halve' ? 0.11 : mode === 'annihilate' ? 0.34 : mode === 'balance' ? 0.44 : mode === 'blackHole' ? 0.02 : 0
  return k >= contact && k - contact < (mode === 'blackHole' ? 0.012 : 0.072)
}

// Follow room time, including a join halfway through a storm.
export function rainSoak(elapsedMs: number) {
  const x = Math.max(0, Math.min(1, (elapsedMs - 1900) / 4100))
  return x * x * (3 - 2 * x)
}
