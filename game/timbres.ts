import type { Art } from './magic'
import { elements, type Material, type Recipe } from './soundDesign'

// A doubled element adds weight without stacking two identical transients.
export function elementalLayers(code: string): Recipe {
  const keys = [...new Set(code)].filter(k => elements[k])
  return keys.map((key, i) => {
    const count = code.split(key).length - 1
    const level = (.34 + count * .045) / Math.sqrt(keys.length)
    return [elements[key]!, level, 1.22 - count * .09, .042 * i, .41 + .06 * count]
  })
}

export function sustainedMaterial(a: Art): Material {
  if (a.spellId === 'freezingStream') return 'wave'
  if (a.spellId === 'meltingRay') return 'hiss'
  if (a.spellId === 'lifeFlame' || a.spellId === 'flameSpray' || a.hit.F) return 'jet'
  if (a.hit.W) return 'wave'
  if (a.hit.T) return 'spark'
  if (a.hit.I) return 'split'
  if (a.hit.L) return 'bloom'
  return 'hiss'
}

// Overlap the head and tail of a sustained texture using equal-power fades.
// The original attack remains available for single shots.
export function seamless(source: Float32Array, overlap: number) {
  const out = source.slice(overlap)
  const start = out.length - overlap
  for (let i = 0; i < overlap; i++) {
    const angle = Math.PI * .5 * i / (overlap - 1)
    out[start + i] = out[start + i]! * Math.cos(angle) + source[i]! * Math.sin(angle)
  }
  return out
}

// Enrich the decoded mono flame once. Short bursts of filtered noise give the
// ignition weight and put irregular crackles in the range of phone speakers.
export function kindle(samples: Float32Array, rate: number, random = Math.random) {
  function burst(time: number, seconds: number, cutoff: number, level: number) {
    const start = Math.floor(time * rate)
    const size = Math.min(samples.length - start, Math.floor(seconds * rate))
    const alpha = 1 - Math.exp(-2 * Math.PI * cutoff / rate)
    let smooth = 0, low = 0
    for (let i = 0; i < size; i++) {
      smooth += alpha * (random() * 2 - 1 - smooth)
      low += alpha * .19 * (smooth - low)
      const envelope = Math.min(1, i / (rate * .0015)) * (1 - i / size) ** 3
      const k = start + i
      samples[k] = samples[k]! + level * envelope * (smooth - low) / Math.sqrt(alpha)
    }
  }
  burst(0, .32, 375, .84)
  burst(.012, .11, 2400, .51)
  for (let t = .048; t < samples.length / rate; t += .028 + random() * .143)
    burst(t, .014 + random() * .058, 1450 + random() * 3100, .23 + random() * .4)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.tanh(samples[i]!)
}

// A wide band of filtered air keeps the pressure audible without a ringing pitch.
export const synthesisRate = 24000
function pressure(data: Float32Array, cutoff: (t: number) => number,
  amplitude: (t: number) => number, random: () => number) {
  let fast = 0, slow = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / data.length
    const a = 1 - Math.exp(-2 * Math.PI * cutoff(t) / synthesisRate)
    fast += a * (random() * 2 - 1 - fast)
    slow += .19 * a * (fast - slow)
    data[i] = data[i]! + (fast - slow) * amplitude(t) / Math.sqrt(a)
  }
}

export function shieldBody(random = Math.random) {
  const data = new Float32Array(synthesisRate * .65)
  pressure(data, t => 510 - 360 * t, t => .84 * Math.exp(-5 * t), random)
  pressure(data, t => 1250 - 890 * t, t => .36 * Math.exp(-26 * t), random)
  for (let i = 0; i < data.length; i++) {
    const t = i / synthesisRate
    // Short, heavily damped membrane; the pitch drops under the initial load.
    const impact = Math.sin(2 * Math.PI * (67 * t + 3.8 * (1 - Math.exp(-27 * t))))
    const fade = Math.min(1, t / .005, (data.length - 1 - i) / (synthesisRate * .06))
    data[i] = fade * Math.tanh(data[i]! + impact * .93 * Math.exp(-13 * t))
  }
  return data
}

const color: Record<string, number> = { S: 520, R: 740, L: 1250, W: 1750, F: 2250, I: 3150, T: 4100 }
export function windup(code: string, seconds: number, random = Math.random) {
  const data = new Float32Array(Math.max(1, Math.round(synthesisRate * seconds)))
  const edge = [...code].reduce((sum, k) => sum + (color[k] ?? 1300), 0) / (code.length || 1)
  pressure(data, t => 330 + t * 360, t => .52 + .34 * t, random)
  pressure(data, t => 420 + edge * t * t, t => .23 + .63 * t, random)
  for (let i = 0; i < data.length; i++) {
    const t = i / data.length
    const fade = Math.min(1, i / 180, (data.length - 1 - i) / 240)
    data[i] = fade * (.43 + .57 * t * t) * Math.tanh(data[i]!)
  }
  return data
}
