import { Studio, light, tau } from './atelier'
import { clamp, glow, type Ground, type Place } from './elements'
import type { Pulse, Pt } from './shared'
const amber = '#ffae36',
  cyan = '#65ffea',
  purple = '#b37aff'
export const ritualColor: Record<string, string> = {
  减半: '#ff7132',
  均衡: cyan,
  湮灭: '#fc67d9',
  场: purple,
}
export function duration(form: string) {
  return form === '减半' ? 1.45 : form === '均衡' ? 1.86 : form === '湮灭' ? 1.26 : 0.72
}
// Tapered strips follow the path rather than stretching a single sprite.
function arc(
  p: Place,
  c: string,
  r: number,
  h: number,
  start: number,
  sweep: number,
  width: number,
  dr = 0,
  dh = 0,
  soft = false,
) {
  if (width < 0.18 || r < 1) return
  const n = Math.ceil(Math.abs(sweep) * 6)
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n,
      theta = start + sweep * u,
      d = r + u * dr
    const w = width * (0.16 + 0.84 * Math.sin(u * Math.PI)),
      length = Math.hypot(d * sweep, dr, dh) / n
    p(
      'box',
      c,
      Math.sin(theta) * d,
      h + u * dh,
      Math.cos(theta) * d,
      w,
      w,
      length * 1.09,
      theta + Math.atan2(d * sweep, dr),
      0,
      -Math.atan2(dh, Math.hypot(d * sweep, dr)),
      soft ? 'shine' : 'fire',
    )
  }
}
export function gather(p: Place, form: string, k: number, t: number) {
  const c = ritualColor[form] ?? purple
  const r = 46 + (1 - k) * 64
  for (let i = 0; i < 6; i++) {
    const angle = t * 1.5 + (i * tau) / 6
    arc(p, i % 2 ? light : c, r, 6, angle, 0.84, 2 + 3 * k)
    p('gem', c, Math.sin(angle) * r, 7, Math.cos(angle) * r, 4, 4, 9, angle, 0, 0, 'fire')
  }
  for (let i = 0; i < 16; i++) {
    const angle = i * 2.4 + k * 2,
      u = (k * 2 + i * 0.618) % 1,
      d = 34 + (1 - u) * r
    p(
      'gem',
      i % 3 ? c : light,
      d * Math.sin(angle),
      8 + u * 74,
      d * Math.cos(angle),
      2,
      2,
      9,
      angle,
      0,
      0.43,
      'fire',
    )
  }
  glow(p, c, 0, 65, 0, 66 * k)
}
export function scrollRelease(a: Studio, g: Ground, v: Pulse, k: number, visible: (q: Pt) => boolean) {
  const global = v.form === '减半' || v.form === '均衡'
  const origin = global && !visible(v) ? v.targets.find(visible) : v
  if (!origin) return
  const p = a.local(origin.x, g(origin), origin.y)
  const fade = 1 - k
  if (v.form === '减半') {
    // Hot ejecta leave the poles before the slower molten fragments break free.
    for (let i = 0; i < 52; i++) {
      const flight = clamp((k - 0.08 - (i % 5) * 0.032) * 1.46)
      if (!flight || flight === 1) continue
      const angle = i % 3 ? i * 2.4 : 1.18 + (i % 2) * Math.PI + 0.084 * Math.sin(i)
      const radius = 35 + (285 + ((i * 89) % 260)) * (1 - (1 - flight) ** 2)
      const w = 5 * (1 - flight)
      p(
        'prism',
        i % 3 ? amber : light,
        radius * Math.sin(angle),
        16 + (55 + (i % 6) * 17) * Math.sin(flight * Math.PI),
        radius * Math.cos(angle),
        w,
        10 + 48 * (1 - flight),
        w,
        angle,
        0,
        1.57,
        'fire',
      )
    }
  } else if (v.form === '均衡') {
    // Twin wakes in the same phase as the two bodies on the ground.
    for (const sign of [-1, 1]) {
      const c = sign === 1 ? amber : cyan
      for (let i = 0; i < 21; i++) {
        const u = (k * 1.7 + i * 0.618) % 1
        const theta = k * 4.72 + 0.38 * Math.sin(k * 6) + u * 2.32
        const d = (153 + Math.sin(i * 16 + k * 7) * 26) * clamp(k * 5)
        const w = 5 * Math.sin(Math.PI * u) * Math.min(1, fade * 4)
        p(
          'drop',
          c,
          sign * Math.cos(theta) * d,
          5 + 57 * Math.sin(Math.PI * u),
          sign * Math.sin(theta) * d,
          w,
          1.6 * w,
          w,
          theta,
          0,
          0.6,
          'fire',
        )
      }
    }
  } else {
    const target = v.targets[0]
    if (!target) {
      for (let i = 0; i < 4; i++) arc(p, '#ae91c0', v.r * (1 + 0.25 * k), 6, i * 1.57, 1.13, 3 * fade)
      return
    }
    const q = a.local(target.x, g(target), target.y, -0.58)
    const split = clamp((k - 0.29) * 5),
      collapse = clamp((k - 0.66) * 3.5)
    for (let i = 0; i < 32; i++) {
      const u = (i * 0.618) % 1,
        sign = i % 2 ? 1 : -1
      const height = 10 + Math.sin(split * Math.PI * 0.8) * (1 - collapse) * ((i * 41) % 85)
      const d = sign * (28 + ((i * 19) % 59) + split * 57) * (1 - collapse)
      const w = (2 + 9 * u) * Math.min(1, k * 6, fade * 5)
      q(
        'prism',
        i % 3 ? '#4c214f' : '#fb77db',
        d,
        height,
        (u - 0.5) * 310,
        w,
        w * 2.65,
        w * 0.42,
        k * 5,
        i + k * 3,
        0.8,
        'metal',
      )
    }
    glow(q, '#f34cff', 0, 43, 0, 136 * Math.sin(Math.PI * collapse))
    return
  }
  for (const target of v.targets) {
    if (!visible(target)) continue
    const q = a.local(target.x, g(target), target.y)
    if (v.form === '均衡') {
      for (const sign of [-1, 1]) {
        const y = 43 + sign * 36 * (1 - clamp(k * 2.25))
        q('wire', sign < 0 ? amber : cyan, 0, y, 0, 39, 82 * fade, 39, 0, 0, 0, 'fire')
      }
    } else {
      const shock = clamp((k - 0.08) * 3)
      glow(q, amber, 0, 33, 0, 82 * Math.sin(Math.PI * shock))
      q('prism', '#ffb342', 0, 64, 0, 12 * fade, 98 * fade, 12 * fade, 0, 0.24, 0, 'shine')
    }
  }
}
