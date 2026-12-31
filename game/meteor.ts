import { tau } from './atelier'
import { clamp, glow, type Place } from './elements'

// All motion is sampled from room time, including overlapping meteor storm strikes.
export function descent(p: Place, remaining: number) {
  if (remaining <= 0 || remaining > 700) return
  const fall = 1 - remaining / 700
  const altitude = 360 * (1 - fall * fall)
  const x = altitude * 0.39,
    y = altitude + 42
  const size = 39 * (0.68 + 0.32 * fall)
  p('meteor', '#ffffff', x, y, 0, size, size, size, fall * 5, -fall * 2, 0, 'fire')
  for (let i = 0; i < 3; i++) {
    const a = (i * tau) / 3 + fall * 5
    p(
      'flare',
      '#ffffff',
      x + Math.sin(a) * size * 0.54,
      y + size * 0.38,
      Math.cos(a) * size * 0.54,
      size * 3,
      size * (3.6 + fall * 1.9),
      size * 2,
      0,
      -0.38 + 0.09 * Math.sin(a),
      0.13 * Math.cos(a),
      'fire',
    )
  }
  glow(p, '#ff692c', x, y, 0, size * 2)
}

export function impact(p: Place, r: number, age: number) {
  const u = clamp(age)
  if (u >= 1) return
  const fade = 1 - u
  // The crater starts on contact. Fractured slabs kick up, then sink into the floor.
  const radius = (r / 125) * (0.39 + 0.73 * clamp(u * 6))
  const settle = clamp(fade * 5)
  p(
    'crater',
    '#ffffff',
    0,
    2.1 - 4 * (1 - settle),
    0,
    radius,
    (0.28 + Math.sin(Math.PI * Math.sqrt(u))) * settle,
    radius,
    0.23,
  )
  const shock = r * (1 - fade ** 4)
  const flash = clamp(1 - u * 4)
  const fire = Math.sin(Math.PI * clamp(0.14 + u * 1.25))
  p('mist', '#ff6c23', 0, 5, 0, r * 1.35 * clamp(fade * 4), 1, r * 1.35 * clamp(fade * 4), 0, 0, 0, 'aura')
  if (shock > 1) p('shock', '#ffffff', 0, 6, 0, shock, 170 * fade, shock, u * 0.35, 0, 0, 'fire')
  if (flash) glow(p, '#ffe491', 0, 26, 0, r * flash)
  for (let i = 0; i < 9; i++) {
    const a = (i * tau) / 9 + 0.17 * Math.sin(17 * i)
    const x = Math.sin(a),
      z = Math.cos(a)
    const d = shock * (0.56 + 0.19 * Math.cos(i * 8))
    const h = Math.max(0, 4 * u * (1 - u)) * (44 + ((i * 37) % 67))
    const s = (6 + (i % 4)) * clamp(fade * 4)
    p('rock', '#543c53', x * d, h + 5, z * d, s * 0.7, s * 1.4, s, a, i + u * 8, u * 3)
    p(
      'gem',
      '#ffce47',
      x * d * 1.28,
      h * 1.35 + 11,
      z * d * 1.28,
      3 * fade,
      9 * fade,
      3 * fade,
      a,
      0,
      u * 3,
      'fire',
    )
    if (flash) p('gem', '#fff6bd', x * 25, 17, z * 25, 6 * flash, 48 * flash, 6 * flash, a, 0, 1.19, 'fire')
    if (fire > 0.01) {
      const length = fire * (i === 0 ? 155 : 64 + (i % 3) * 17)
      p(
        'flare',
        '#ffffff',
        0,
        4,
        0,
        length * 0.76,
        length,
        length * 0.62,
        a + u * 0.5,
        0,
        i === 0 ? 0.29 : 1.04,
        'fire',
      )
    }
    const crack = d * 0.54
    if (crack > 0.1) p('gem', '#ff8625', x * crack, 3, z * crack, 4 * fade, 1, crack, a, 0, 0, 'fire')
    const smoke = clamp((u - 0.12 - (i % 3) * 0.055) * 4)
    if (smoke) {
      const radius = (13 + (i % 4) * 4) * smoke * clamp(fade * 3)
      const distance = d * (i % 2 ? 1 : 0.56)
      p(
        'rock',
        i % 2 ? '#aa6683' : '#794d76',
        x * distance,
        8 + smoke * u * (i % 2 ? 36 : 119),
        z * distance,
        radius,
        radius * 0.9,
        radius,
        a,
        u * 2,
      )
    }
  }
}
