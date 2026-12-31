import { Studio, light, tau } from './atelier'
import { clamp, glow, type Ground, type Place } from './elements'
import type { Pulse, Pt } from './shared'
const amber = '#ffae36',
  cyan = '#65ffea',
  purple = '#b37aff'
export const ritualColor: Record<string, string> = {
  halve: '#ff7132',
  balance: cyan,
  annihilate: '#ff3441',
  field: '#ff9947',
}
export function duration(form: string) {
  return form === 'halve' ? 1.45 : form === 'balance' ? 1.86 : form === 'annihilate' ? 1.26 : 0.72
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
    arc(p, i % 2 ? (form === 'balance' ? amber : light) : c, r, 6, angle, 0.84, 2 + 3 * k)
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
// Follow the disc's existing opening and closing windows. Stop outside the photon ring.
export function infall(p: Place, r: number, k: number) {
  const scale = Math.min(1, k / .053, (1 - k) / .105)
  for (let i = 0; i < 34; i++) {
    const u = (k * (3 + i % 3) + .618 * i) % 1
    const theta = i * 2.4 + 3 * u + 4 * u ** 3
    const d = r * (.96 - .62 * u ** 2) * scale
    const w = (3 + i % 5) * scale * Math.sin(Math.PI * u)
    const x = Math.sin(theta) * d, z = Math.cos(theta) * d
    const y = 10 + 36 * (1 - u) + .13 * x
    if (w < .2) continue
    p('ribbon', i % 3 ? '#ac6afa' : '#e9c7ff', x, Math.max(6, y), z,
      w*2, w*(5+u), w*2, theta+1.57, 0, 1.45, 'fire')
  }
}

function nova(p: Place, k: number) {
  const flight = clamp((k - .11) / .89)
  const expansion = 1 - (1 - flight) ** 3
  const core = 1 - clamp(flight * 4)
  if(core>.01)p('spark','#ffffff',0,48,0,113*core,131*core,83*core,k*4,0,-.58,'fire')
  glow(p, amber, 0, 48, 0, 134 * core)
  if (core > 0) p('rock', light, 0, 48, 0, 24 * core, 24 * core, 24 * core, k * 7, k, 0, 'fire')
  for (let i = 0; i < 44; i++) {
    const theta = i * 2.4, x = Math.sin(theta), z = Math.cos(theta)
    const d = 37 - 13 * core + (220 + i * 73 % 260) * expansion
    const h = 46 + 19 * Math.sin(i * 4) + (42 + i % 6 * 12) * Math.sin(Math.PI * flight)
    const w = (1 - flight) * (7 + i % 8)
    if (i % 2) {
      p('rock', '#6f3027', x * d, h, z * d, w * 1.6, w, w * .57, theta, k * 9, flight * 6)
      p('gem', '#ff9431', x * d, h + w, z * d, w * 1.5, w * .22, w * .64, theta, 0, 0, 'fire')
    }
    const ray = Math.sin(Math.PI * clamp(flight * 3.4)) * (70 + i * 47 % 160)
    if (ray > 1) p('gem', i % 3 ? amber : light, x * ray, 47, z * ray, 5, 4, ray, theta, 0, -.09, 'fire')
    if (flight > 0) p('gem', amber, x * d, h, z * d, w * .27, w * .3, w * 2, theta, 0, 0, 'fire')
  }
}

function collapse(p: Place, k: number) {
  const scale=Math.sin(Math.PI*k)
  if(scale>.01)for(let i=0;i<6;i++)p('ribbon','#ff336e',0,0,0,47*scale,86*scale,39*scale,i*tau/6-k*4,0,1.32,'fire')
  const split = clamp((k - .28) * 5)
  const pull = clamp((k - .46) / .35)
  const r = 53 * clamp(k * 10) * (1 - split)
  if (r > 1) {
    for (const x of [-r, r]) for (const y of [-r, r]) {
      p('box', '#ff3541', 0, y, x, r * 2, 2, 2, 0, 0, 0, 'fire')
      p('box', '#ff5361', x, 0, y, 2, r * 2, 2, 0, 0, 0, 'fire')
      p('box', '#ff3541', x, y, 0, 2, 2, r * 2, 0, 0, 0, 'fire')
    }
  }
  // A coherent 4x4x4 lattice separates, then accelerates inward.
  for (let i = 0; i < 64; i++) {
    const remain = 1 - clamp(pull ** 2 * (1.42 - .42 * (i % 7) / 6))
    const size = 16 * clamp(k * 9) * remain * (1 - .6 * split * (i % 5) / 4)
    if (size < .5) continue
    const d = (17 + split * (14 + i * 37 % 29)) * remain
    const x = (i % 4 - 1.5) * d, y = ((i >> 2) % 4 - 1.5) * d, z = ((i >> 4) - 1.5) * d
    const rot = split * (i + k * 4)
    p('box', '#231728', x, y, z, size, size, size, rot, rot * .7, 0, 'metal')
    p('box', '#ff2335', x, y, z, size * 1.03, size * .98, size * .98, rot, rot * .7, 0, 'fire')
  }
  glow(p, '#ff1726', 0, 0, 0, 160 * Math.sin(Math.PI * pull))
  const spark = 26 * Math.sin(Math.PI * clamp((k - .71) * 4))
  if (spark > 0) p('gem', light, 0, 0, 0, 3, spark, 3, 0, 0, 0, 'fire')
}

export function scrollRelease(a: Studio, g: Ground, v: Pulse, k: number, visible: (q: Pt) => boolean) {
  const p = a.local(v.x, g(v), v.y)
  if (v.form === 'annihilate') {
    const target = v.targets[0]
    if (target) collapse(a.local(target.x, g(target) + 59, target.y, .67 + k * .48), k)
    else for (let i = 0; i < 4; i++) arc(p, '#ae91c0', v.r * (1 + .25 * k), 6, i * 1.57, 1.13, 3 * (1 - k))
    return
  }
  if (v.form === 'balance') {
    const size = 1.23*Math.sin(Math.PI*k)
    if(size>.02)p('balanceBeam','#ffffff',0,76,0,size,size,size,0,.38*Math.sin(tau*k),0,'fire')
  }
  if (v.form === 'halve') nova(p, k)
  for (const target of v.targets) {
    if (!target.flow || !visible(target)) continue
    const q = a.local(target.x, g(target), target.y)
    if (v.form === 'balance') {
      const gain = target.flow > 0
      const u = clamp((k - (gain ? .44 : .04)) / .55)
      const w = Math.sin(Math.PI * u)
      if (w < .01) continue
      const c = gain ? cyan : amber
      const d = gain ? 1 - u : u
      arc(q, c, 18 + 27 * d, 8 + d * 68, u * tau, 3.6, 5 * w, -11, 38)
      glow(q, c, 0, 18 + d * 68, 0, 70 * w)
      for (let i = 0; i < 7; i++) {
        const theta = u * tau + i * 2.4
        q('gem', c, Math.sin(theta) * 32, 8 + d * 75 + i * 4, Math.cos(theta) * 32,
          3 * w, 8 * w, 3 * w, theta, 0, 0, 'fire')
      }
    } else {
      const shock = Math.sin(Math.PI * clamp((k - .11) * 3))
      glow(q, amber, 0, 33, 0, 82 * shock)
      if (shock > 0) q('gem', light, 0, 49, 0, 6, 72 * shock, 6, 0, .24, 0, 'shine')
    }
  }
}
