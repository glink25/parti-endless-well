import { Studio, light, tau } from './atelier'
import { along, type Pt, type Effect } from './shared'
export const colors: Record<string, string> = {
  R: '#ffb668',
  F: '#ff5828',
  I: '#90edff',
  L: '#73ffad',
  T: '#c28aff',
  W: '#419dff',
  S: '#ffdc74',
}
export type Ground = (p: Pt) => number
export type Place = ReturnType<Studio['local']>
export const clamp = (v: number) => Math.max(0, Math.min(1, v))
export const fract = (v: number) => v - Math.floor(v)
export function glow(p: Place, c: string, x: number, y: number, z: number, r: number) {
  if (r > 0.1) p('halo', c, x, y, z, r, r, 1, 0, 0, -0.94, 'aura')
}
// Each particle is oriented about the local vertical axis; pitch tips it into flight.
export function mote(
  p: Place,
  key: string,
  x: number,
  y: number,
  z: number,
  r: number,
  t: number,
  pitch = -0.58,
) {
  if (r < 0.12) return
  const c = colors[key] ?? light
  switch (key) {
    case 'F':
      p('flame', c, x, y, z, r, 2 * r, r, t, 0, pitch, 'fire')
      p('flame', '#ffcf48', x, y + r * 0.43, z + r * 0.26, 0.68 * r, 1.48 * r, 0.7 * r, t, 0, pitch, 'fire')
      break
    case 'W':
      p('drop', c, x, y, z, r, r * 1.48, r, 0, 0, pitch, 'fire')
      p(
        'drop',
        '#bcffff',
        x - r * 0.27,
        y + r * 0.55,
        z + r * 0.43,
        0.36 * r,
        0.72 * r,
        0.35 * r,
        0,
        0,
        pitch,
        'fire',
      )
      break
    case 'I':
      p('prism', '#5bc7ff', x, y, z, r, 2.8 * r, r, 0, t, pitch, 'fire')
      p(
        'prism',
        '#edffff',
        x + r * 0.28,
        y + r * 0.57,
        z + r * 0.42,
        r * 0.45,
        r * 2.33,
        r * 0.45,
        0,
        t,
        pitch,
        'fire',
      )
      break
    case 'T':
      p('bolt', c, x, y, z, r, r, r, 0, 0.32 * Math.sin(t), -0.75, 'fire')
      p(
        'bolt',
        light,
        x,
        y + 0.2 * r,
        z + 0.19 * r,
        r * 0.54,
        r * 0.74,
        r,
        0,
        0.32 * Math.sin(t),
        -0.75,
        'fire',
      )
      break
    case 'R':
      p('rock', c, x, y, z, r, r * 0.92, r, t, t * 1.75, 0, 'fire')
      p('rock', '#774635', x, y + r * 0.27, z, r * 1.03, r * 0.92, r * 1.04, t, t * 1.75)
      break
    case 'L':
      p('leaf', c, x, y, z, r, 1.95 * r, 0.45 * r, 0, t, pitch, 'fire')
      p('leaf', '#fcffb0', x, y + r * 0.25, z + r * 0.28, r * 0.2, 1.7 * r, 0.27 * r, 0, t, pitch, 'fire')
      break
    case 'S':
      p('tile', c, x, y, z, r, 0.35 * r, r, t, 0, 0, 'fire')
      p('tile', '#966233', x, y + 0.22 * r, z, r * 0.69, 0.27 * r, r * 0.69, t, 0, 0, 'fire')
      break
    default:
      p('gem', c, x, y, z, r, 1.8 * r, r, t, 0, pitch, 'fire')
  }
}

export function scatter(a: Studio, g: Ground, q: Pt, key: string, k: number) {
  const p = a.local(q.x, g(q), q.y),
    c = colors[key] ?? light
  const life = 1 - k
  glow(p, c, 0, 21, 0, 61 * life ** 2)
  const heal = key === 'L',
    rock = key === 'R',
    fire = key === 'F'
  for (let i = 0; i < 10; i++) {
    const angle = i * 2.4 + (heal ? 2 * k : 0)
    const d = heal ? 24 + 6 * k : fire ? 33 * Math.sqrt(k) : (1 - life * life) * (22 + i * 3)
    const h =
      heal || fire
        ? 9 + k * (52 + i * 5)
        : rock
          ? 3 + Math.abs(Math.sin(k * 4.4)) * life * (36 + i * 4)
          : 8 + Math.sin(Math.PI * k) * (14 + i * 4)
    const u = Math.sin(angle) * d,
      v = Math.cos(angle) * d
    mote(p, key, u, h, v, (rock ? 8 : 5) * life, angle + k * 5, fire || heal || key === 'W' ? -0.57 : angle)
    if (key === 'W' && i % 3 === 0 && k > 0.48)
      p('wire', '#a9eeff', u, 3, v, 26 * (k - 0.48), 75 * life, 26 * (k - 0.48), 0, 0, 0, 'fire')
  }
  if (key === 'T' && k < 0.63) {
    for (let j = 0; j < 4; j++) {
      const phi = j * 1.57 + Math.floor(k * 12)
      const mid = along(q, phi + 0.56, 21),
        tip = along(q, phi, 42 + 19 * k)
      stroke(a, g, q, mid, c, 3 * life, 17)
      stroke(a, g, mid, tip, light, 2 * life, 17)
    }
  }
  if (key === 'I' || key === 'S') p('wire', c, 0, 4, 0, 52 * k, 126 * life, 52 * k, 0, 0, 0, 'fire')
}

export function stream(a: Studio, g: Ground, f: Effect, key: string, t: number) {
  const {
      angle,
      a: { range, r },
    } = f,
    half = (r * Math.PI) / 360
  const tick = Math.floor(t * 11)
  if (key === 'T') {
    for (let j = -1; j <= 1; j++) {
      let last: Pt = f
      for (let i = 1; i <= 11; i++) {
        const phase = Math.sin(tick * 21 + j * 38 + i * 7.91)
        const theta = angle + half * (j * 0.68 + phase * 0.29)
        const q = along(f, theta, (range * i) / 11)
        stroke(a, g, last, q, '#934eff', 9, 24, 'shine')
        stroke(a, g, last, q, '#f5eaff', 3, 24)
        if (i % 3 === 0) {
          const fork = along(f, theta - phase * 0.17, (range * (i + 1.5)) / 11)
          stroke(a, g, q, fork, colors.T!, 2, 24)
        }
        last = q
      }
      glow(a.local(last.x, g(last), last.y), colors.T!, 0, 24, 0, 35)
    }
  } else if (key === 'W') {
    for (let j = 0; j < 3; j++) {
      const k = fract(t * 1.35 + j / 3)
      const d = range * k,
        h = 7 + Math.sin(k * Math.PI) * 19
      let last = along(f, angle - half, d)
      for (let i = 1; i <= 14; i++) {
        const phi = angle + half * (i / 7 - 1)
        const q = along(f, phi, d + Math.sin(i * 2 + t * 9) * 3)
        stroke(a, g, last, q, '#278eff', 13 * (1 - 0.45 * k), h)
        stroke(a, g, last, q, '#adffff', 3, h + 7)
        if (i % 2 === 0) mote(a.local(q.x, g(q), q.y), 'W', 0, h + 15 * Math.sin(k * Math.PI), 0, 4, t, 1.12)
        last = q
      }
    }
  } else if (key === 'I') {
    for (let i = -4; i <= 4; i++) {
      const phi = angle + i * half * 0.23,
        k = fract(i * 0.618 + t * 1.93)
      const q = along(f, phi, k * range),
        p = a.local(q.x, g(q) + 24, q.y, Math.PI / 2 - phi)
      p('prism', '#408bc8', 0, 0, -18, 5, 26, 4, 0, t, 1.57, 'shine')
      mote(p, key, 0, 0, 0, 7 + 3 * Math.sin(k * Math.PI), 0, 1.57)
      if (k > 0.65)
        for (const sign of [-1, 1])
          p('prism', light, sign * (k - 0.65) * 43, 5, -21, 2, 9, 2, 0, sign * 0.36, 1.57, 'fire')
    }
  } else if (key === 'F') {
    for (let j = -2; j <= 2; j++)
      for (let i = 0; i < 8; i++) {
        const k = fract(t * 1.9 + i / 8 + j * 0.172)
        const phi = angle + half * (j * 0.404 + Math.sin(11 * k + 2 * j + t * 5) * 0.086)
        const q = along(f, phi, range * k),
          p = a.local(q.x, g(q), q.y, Math.PI / 2 - phi)
        const width = (7 + Math.sin(k * Math.PI) * 8) * (1 - k ** 4),
          h = 19 + k * k * 27
        p(
          'halo',
          k < 0.55 ? '#ff9223' : '#ff4015',
          0,
          h,
          0,
          width * 2.3,
          width * 4.1,
          1,
          0,
          .14 * Math.sin(t * 9 + j),
          1.4 - k * .38,
          'plume',
        )
        p(
          'halo',
          k < 0.26 ? '#fff7a4' : k < 0.61 ? '#ffac20' : '#ff5527',
          0,
          h,
          0,
          width * 1.3,
          width * 3,
          width * 0.8,
          0,
          0.24 * Math.sin(i + t),
          1.4 - k * 0.65,
          'plume',
        )
        if (i % 2 === 0) glow(p, '#ff5211', 0, h, 0, width * 3)
      }
  }
  const other = [...new Set(f.code)].filter((i) => i !== key)
  for (let i = 0; i < 19; i++) {
    const k = fract(t * 1.57 + i * 0.618),
      phi = angle + Math.sin(i * 39 + t * 2) * half
    const q = along(f, phi, k * range),
      p = a.local(q.x, g(q), q.y, Math.PI / 2 - phi)
    const kind = other.length && i % 2 === 0 ? other[(i / 2) % other.length]! : key
    if (kind === 'T') continue
    mote(
      p,
      kind,
      0,
      10 + Math.sin(k * Math.PI) * (key === 'F' ? 55 : 26),
      0,
      (kind === key ? 3 : 6) * Math.sin(k * Math.PI),
      i + t * 4,
      1.25,
    )
  }
}

export function stroke(
  a: Studio,
  g: Ground,
  p: Pt,
  q: Pt,
  c: string,
  width: number,
  h = 4,
  paint: 'fire' | 'shine' = 'fire',
) {
  const dx = q.x - p.x,
    dz = q.y - p.y,
    dy = g(q) - g(p)
  const len = Math.hypot(dx, dz)
  if (len < 0.001 || width < 0.01) return
  a.put(
    'box',
    c,
    (p.x + q.x) / 2,
    g(p) + dy / 2 + h,
    (p.y + q.y) / 2,
    width,
    width,
    Math.hypot(len, dy) + 0.3,
    Math.atan2(dx, dz),
    0,
    -Math.atan2(dy, len),
    paint,
  )
}
