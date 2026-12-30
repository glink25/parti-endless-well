import * as T from 'three'

// Bake turbulent density once. Each instance supplies its own motion and tint.
const size = 128
const grid = Float32Array.from({ length: 4096 }, (_, i) => {
  const v = Math.sin(i * 78.233 + 13) * 43758.5453
  return v - Math.floor(v)
})
const smooth = (v: number) => v * v * (3 - 2 * v)
function noise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y)
  const u = smooth(x - i), v = smooth(y - j)
  const row = (k: number) =>
    grid[(i & 63) + (k & 63) * 64]! * (1 - u) + grid[((i + 1) & 63) + (k & 63) * 64]! * u
  return row(j) * (1 - v) + row(j + 1) * v
}
function turbulence(x: number, y: number) {
  return noise(x, y) * .54 + noise(x * 2, y * 2) * .27 +
    noise(x * 4, y * 4) * .13 + noise(x * 8, y * 8) * .06
}
const clamp = (x: number) => Math.min(1, Math.max(0, x))
export function flux(kind: 'steam' | 'plume' | 'foam' | 'magma') {
  const pixels = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    const x = (i % size + .5) / size * 2 - 1
    const y = (Math.floor(i / size) + .5) / size * 2 - 1
    const r = Math.hypot(x, y)
    const bend = turbulence(x * 3, y * 2) - .5
    const n = turbulence(9 + x * 5 + bend * 3, y * 5 - bend * 2)
    let red = 1, green = 1, blue = 1, alpha = 1
    if (kind === 'steam') {
      alpha = clamp((1 - r + bend * .55) * 2) * (.12 + .5 * n) * clamp((1 - r) * 6)
    } else if (kind === 'plume') {
      const u = (y + 1) / 2
      const heat = clamp(1.3 - u - Math.abs(x + bend * u) * (1 + u) + (n - .5) * 1.15)
      alpha = heat * clamp((1 - r) * 5) * clamp(u * 6)
      green = heat ** 2 * .85
      blue = heat ** 5 * .32
    } else if (kind === 'foam') {
      const edge = r + bend * .13
      alpha = clamp(1 - Math.abs(edge - .83) * 10) * (.18 + n) + clamp(1 - Math.abs(edge - .73) * 40) * .42
    } else {
      const heat = clamp(1 - Math.abs(n - .51) * 15) ** 2
      red = .095 + heat
      green = .014 + heat * .55
      blue = .018 + heat ** 3 * .08
    }
    pixels.set([red, green, blue, alpha].map(v => Math.round(clamp(v) * 255)), i * 4)
  }
  const map = new T.DataTexture(pixels, size, size)
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipMapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return new T.MeshBasicMaterial({
    map, transparent: kind !== 'magma', depthWrite: kind === 'magma',
    side: T.DoubleSide, blending: kind === 'plume' || kind === 'foam' ? T.AdditiveBlending : T.NormalBlending,
  })
}
