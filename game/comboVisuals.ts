import { tau, light, type Studio } from './atelier'
import { clamp, glow, type Ground, type Place } from './elements'
import { dir, dist, along, type Pt } from './shared'

// Connect two local points with an overlapping faceted segment. Local +Z is forward.
type Point = [number, number, number]
function strip(p: Place, color: string, from: Point, to: Point, width: number) {
  const [x, y, z] = from
  const dx = to[0] - x, dy = to[1] - y, dz = to[2] - z
  const length = Math.hypot(dx, dy, dz)
  if (length < .1 || width < .1) return
  p('facet', color, x + dx / 2, y + dy / 2, z + dz / 2, width, width * .66, length * .56,
    Math.atan2(dx, dz), 0, -Math.atan2(dy, Math.hypot(dx, dz)), 'fire')
}

export function braidedRay(a: Studio, g: Ground, start: Pt, end: Pt, fire: boolean, t: number) {
  const length = dist(start, end), angle = dir(start, end)
  const base = g(start), p = a.local(start.x, base + 26, start.y, Math.PI / 2 - angle)
  const count = Math.max(1, Math.ceil(length / 21))
  let core: Point = [0, 0, 0], last = core, opposite = core
  for (let i = 1; i <= count; i++) {
    const u = i / count, z = u * length
    const y = g(along(start, angle, z)) - base
    const phase = z / 39 - t * 8
    const r = 16 * Math.sin(Math.PI * u) ** .5
    const x = r * Math.sin(phase), h = r * .7 * Math.cos(phase)
    const next: Point = [0, y, z], crest: Point = [x, y + h, z]
    strip(p, fire ? '#ffea82' : '#e4ffff', core, next, 3.2)
    strip(p, fire ? '#ff5225' : '#228eef', last, crest, 5 + 2 * Math.sin(phase))
    if (fire) {
      const other: Point = [-x, y - h, z]
      strip(p, '#74ed9b', opposite, other, 4)
      opposite = other
    } else if (Math.cos(phase) > .65 && i < count) {
      p('gem', '#86faff', x, y + h, z, 5, 6, 17, .45, 0, -.4, 'fire')
    }
    core = next
    last = crest
  }
  glow(p, fire ? '#ff7612' : '#56cbff', ...core, 55)
  for (let i = 0; i < 8; i++) {
    const theta = i * tau / 8 + (fire ? t : 0)
    const u = (t * 3 + i * .618) % 1, d = fire ? 13 : 9 + u * 30
    const w = fire ? 4 + Math.sin(t * 14) : 5 * (1 - u)
    p('gem', fire ? (i % 2 ? '#ff9862' : light) : '#97efff',
      d * Math.sin(theta), core[1] + d * Math.cos(theta), length - (fire ? 0 : d * .66),
      w, w * 3, w, 0, -theta, fire ? 0 : -.45, 'fire')
  }
}

export function lava(p: Place, travel: number, t: number, r: number) {
  for (const side of [-1, 1]) {
    let prev: Point = [0, 0, 0]
    for (let j = 1; j <= 9; j++) {
      const u = j / 9, z = Math.min(135, travel) * u
      const phase = t * 16 - z / 15
      const q: Point = [side * (10 + 7 * Math.sin(phase)), 18 * u * u + side * 9 * Math.cos(phase), -z]
      if (travel > 8) strip(p, j > 5 ? '#ef4021' : side > 0 ? '#ff9321' : '#ffdc4c', prev, q, 10 - 9 * u)
      prev = q
    }
  }
  p('rock', '#ffffff', 0, 0, 0, r, r, r, t * 5, t * 7, 0, 'magma')
  for (let i = 0; i < 5; i++) {
    const phi = i * tau / 5 + t * 5
    p('rock', '#462533', r * .82 * Math.sin(phi), r * .82 * Math.cos(phi), 5 * Math.sin(i * 3),
      10, 6, 15, 0, -phi)
  }
  glow(p, '#ff5411', 0, 0, 0, 4 * r)
}

export function shatter(p: Place, k: number, molten: boolean) {
  const fade = 1 - k, reach = Math.sqrt(k) * 65
  if (fade <= 0) return
  p('wire', molten ? '#ffa334' : '#80eaff', 0, 4, 0, reach, 50 * fade, reach, 0, 0, 0, 'shine')
  for (let i = 0; i < 9; i++) {
    const theta = i * 2.4, x = Math.sin(theta), z = Math.cos(theta)
    const d = reach * (.72 + .25 * Math.sin(i * 7))
    const w = fade * (5 + i % 5)
    p(molten ? 'rock' : 'gem', molten ? '#512933' : '#6ddfff', x * d,
      17 * fade + (28 + i % 4 * 8) * Math.sin(k * Math.PI), z * d,
      w, w, w * 1.8, theta, i, k * 5, molten ? 'stone' : 'fire')
    const spike = 36 * fade ** 4
    if (spike > 1) p('gem', molten ? '#ffce42' : '#d4ffff', x * spike, 22, z * spike,
      spike * .16, spike * .17, spike, theta, 0, -.35, 'fire')
  }
}

export function wave(p: Place, radius: number, u: number, count: number) {
  const power = Math.sin(Math.PI * clamp(u))
  const d = radius * Math.sqrt(u), w = radius * Math.PI / count
  for (let i = 0; i < count; i++) {
    const theta = i * tau / count, x = Math.sin(theta), z = Math.cos(theta)
    const h = radius * (.21 + .1 * Math.sin(i * 4 + u * 5)) * power
    if (h < .5) continue
    p('flame', i % 2 ? '#167edd' : '#26bafa', x * d, 4 + h / 2, z * d,
      w * 1.35, h * .76, h * .36, theta, -.56, .35, 'fire')
    p('gem', '#d3ffff', x * d + z * h * .48, 4 + h, z * d - x * h * .48,
      w * power, h * .14, h * .24, theta, .32, 0, 'fire')
    if (i % 3 === 0) p('rock', '#50627a', x * d, h * 1.6, z * d, h * .16, h * .18, h * .22, theta, u * 7)
  }
}

export function spiral(p: Place, radius: number, t: number, fade: number) {
  for (let arm = 0; arm < 3; arm++) {
    let prev: Point = [0, 5, 0]
    for (let j = 1; j <= 18; j++) {
      const u = j / 18, phi = t * 2 + arm * tau / 3 - u * 4
      const d = u * radius
      const q: Point = [d * Math.sin(phi), 6 + 5 * u, d * Math.cos(phi)]
      strip(p, arm === 0 ? '#bb78ff' : '#7548be', prev, q, fade * 7 * Math.sin(u * Math.PI))
      prev = q
    }
  }
}

export function fountain(p: Place, r: number, k: number) {
  for (let i = 0; i < 6; i++) {
    const angle = i * tau / 6
    let prev: Point = [0, 4, 0]
    for (let j = 1; j <= 10; j++) {
      const u = j / 10, d = u * r * .84
      const q: Point = [Math.sin(angle) * d, 4 + 310 * u * (1 - u), Math.cos(angle) * d]
      strip(p, j < 5 ? '#76ffb6' : '#52d7be', prev, q, 6 * clamp(k * 14 - j + 1) * Math.sin(Math.PI * k))
      prev = q
    }
  }
}
