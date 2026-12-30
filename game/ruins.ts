import { Studio, gold, ink, tau, ivory } from './atelier'
import { type Deck } from './terrain'
import { inside } from './shared'
export const regions = [
  {
    sky: '#183550',
    floor: ['#506779', '#536c7b', '#485f71', '#506578'],
    rim: '#77949a',
    rock: '#273850',
    leaf: '#1b9185',
    bud: '#ffa455',
    magic: '#50ffdf',
  },
  {
    sky: '#362649',
    floor: ['#6c6079', '#605872', '#695d76', '#736279'],
    rim: '#a28fa8',
    rock: '#39304f',
    leaf: '#ae467b',
    bud: '#f9ad70',
    magic: '#e197ff',
  },
  {
    sky: '#482333',
    floor: ['#795957', '#765457', '#74535b', '#835e56'],
    rim: '#b68463',
    rock: '#432c3e',
    leaf: '#cb5234',
    bud: '#ffce55',
    magic: '#ff9852',
  },
]
type Region = (typeof regions)[number]
export function terrace(b: Deck, bridges: Deck[], pal: Region, lobby = false) {
  const a = new Studio(),
    put = a.local(b.x, b.base, b.y)
  let seed = (b.x * 71 + b.y * 13) | 0
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  put('block', pal.rock, 0, -102, 0, b.w + 9, 175, b.h + 9)
  put('box', gold, 0, -32, 0, b.w + 10, 5, b.h + 10)
  const nx = Math.round(b.w / 112),
    nz = Math.round(b.h / 112),
    w = b.w / nx,
    d = b.h / nz
  put('box', ink, 0, -13, 0, b.w, 18, b.h)
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const x = (i + 0.5) * w - b.w / 2,
        z = (j + 0.5) * d - b.h / 2
      put('block', pal.floor[Math.floor(rand() * 4)]!, x, -10, z, w - 0.8, 20, d - 0.8)
      if (rand() < 0.19)
        for (let k = 0; k < 3; k++)
          put('rock', pal.rim, x + rand() * 26, 0, z + rand() * 15, 2 + rand() * 6, 1.4, 2, k)
    }
  for (const r of [142, 155, 161]) put('wire', r === 155 ? gold : pal.rock, 0, 1, 0, r, 0.55 * r, r)
  for (let i = 0; i < 16; i++) {
    const f = a.local(b.x, b.base, b.y, (i * tau) / 16)
    f('block', i % 4 ? pal.rim : gold, 0, 1, 149, i % 4 ? 5 : 14, 2, i % 4 ? 12 : 28)
    if (!(i % 4)) f('block', gold, 0, 1, 119, 15, 2, 15, Math.PI / 4)
  }
  for (let side = 0; side < 4; side++) {
    const angle = (side * Math.PI) / 2,
      len = side % 2 ? b.h : b.w,
      edge = (side % 2 ? b.w : b.h) / 2
    const at = (u: number, v: number) => ({
      x: b.x + u * Math.cos(angle) + v * Math.sin(angle),
      y: b.y + v * Math.cos(angle) - u * Math.sin(angle),
    })
    const wall = a.local(b.x, b.base, b.y, angle)
    const n = Math.ceil(len / 87),
      step = len / n
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * step - len / 2,
        p = at(x, edge)
      if (bridges.some((k) => inside(p, k, -step / 2))) continue
      const depth = 100 + rand() * 240
      wall('rock', pal.rock, x, -depth * 0.74, edge - 32, step * 0.86, depth * 0.7, 67, rand())
      wall('block', pal.rim, x, -5, edge + 5, step - 2, 27, 27)
      wall('box', pal.rock, x, 0.55, edge - 24, step, 1, 9)
      wall('box', gold, x, 0.8, edge - 34, step, 1, 2)
      if (i % 3 === 1) wall('block', gold, x, 1, edge - 24, 13, 2, 13, Math.PI / 4)
      // Each region has its own skyline, kept outside the walkable edge.
      if (side === 2 && i % 4 === 1 && !lobby) {
        const v = edge + 66
        if (pal === regions[0]) {
          for (const k of [-1, 1]) {
            wall('cap', '#5c4341', x + 21 * k, 8, v, 13, 108, 12, 0, -k * 0.39)
            for (let j = 0; j < 4; j++) {
              wall(
                'rock',
                j % 2 ? '#226461' : pal.leaf,
                x + k * (30 + 16 * j),
                61 + 15 * j,
                v + 12 * j,
                44,
                27,
                44,
                j,
              )
              wall('spike', pal.leaf, x + k * (25 + 14 * j), 32 + 11 * j, v + 16, 5, 84, 7, 0, Math.PI)
            }
          }
          wall('spike', pal.bud, x, 124, v, 16, 41, 16)
        } else if (pal === regions[1]) {
          for (let j = -3; j <= 3; j++) {
            const h = 198 - 39 * Math.abs(j)
            wall('gem', j % 2 ? '#945ea2' : '#684476', x + 20 * j, 43, v, 27, h, 26, j, -0.16 * j)
            wall('gem', pal.magic, x + 23 * j, 54 + h * 0.64, v - 16, 5, 26, 5, j, -0.16 * j, 0, 'fire')
          }
        } else {
          for (const k of [-1, 1]) {
            wall('cap', pal.rock, x + k * 48, 0, v, 27, 187, 27)
            wall('spike', gold, x + k * 48, 214, v, 21, 66, 21)
          }
          wall('block', gold, x, 164, v, 148, 19, 34)
          wall('block', pal.leaf, x, 97, v, 68, 126, 9)
          wall('gem', gold, x, 103, v - 8, 21, 42, 6)
          wall('gem', pal.magic, x, 103, v - 14, 11, 24, 4, 0, 0, 0, 'fire')
        }
      }
      if (lobby && side === 0) continue
      if (i === 0 || i === n - 1 || rand() < 0.17) {
        const h = side === 0 ? 26 : 45 + rand() * 128
        wall('cap', pal.rock, x, 0, edge + 17, 24, h, 24)
        wall('drum', gold, x, h - 8, edge + 17, 22, 6, 22)
        wall('cap', pal.rim, x, h, edge + 17, 24, 12, 24)
        wall('gem', pal.magic, x, h + 29, edge + 17, 8, 18, 8, 0, 0, 0, 'fire')
      } else if (rand() < 0.48) {
        for (let k = 0; k < 9; k++) {
          const h = 10 + rand() * 34
          wall(
            'gem',
            k === 0 ? pal.bud : pal.leaf,
            x + rand() * 40 - 20,
            9 + h * 0.4,
            edge + rand() * 17,
            6,
            h * 0.72,
            6,
            k,
            rand() - 0.5,
            rand() - 0.5,
          )
        }
        wall('spike', pal.leaf, x, -72, edge + 32, 9, 160, 9, 0, Math.PI)
      }
    }
  }
  a.flush()
  return a
}
export function bridge(b: Deck, pal: Region) {
  const a = new Studio(),
    horizontal = b.w > b.h,
    run = horizontal ? b.w : b.h,
    wide = horizontal ? b.h : b.w
  const slope = horizontal ? b.dx : b.dz,
    pitch = -Math.atan(slope),
    length = Math.hypot(run, run * slope)
  const n = Math.ceil(run / 38),
    step = run / n
  const turn = horizontal ? Math.PI / 2 : 0
  const put = a.local(b.x, b.base, b.y, turn)
  put('box', pal.rock, 0, -29, 0, wide, 32, length, 0, 0, pitch)
  for (let i = 0; i < n; i++) {
    const z = (i + 0.5) * step - run / 2
    put(
      'block',
      i % 3 ? pal.floor[0]! : pal.floor[2]!,
      0,
      z * slope - 9 / Math.cos(pitch),
      z,
      wide,
      18,
      length / n - 0.9,
      0,
      0,
      pitch,
    )
    for (const k of [-1, 1]) {
      put('block', gold, k * (wide / 2 - 14), z * slope, z, 4, 2, length / n - 1, 0, 0, pitch)
      if (i % 3 === 0 || i === n - 1) {
        put('block', pal.rock, k * (wide / 2 + 6), z * slope - 11, z, 19, 82, 22)
        put('cap', gold, k * (wide / 2 + 6), z * slope + 24, z, 14, 9, 14)
        put('gem', pal.magic, k * (wide / 2 + 6), z * slope + 42, z, 6, 12, 6, 0, 0, 0, 'fire')
      }
    }
  }
  for (const sign of [-1, 1]) {
    const z = (sign * run) / 2,
      y = z * slope
    put('box', gold, 0, y + 1, z, wide, 3, 9)
    for (const k of [-1, 1]) {
      const x = k * (wide / 2 + 16)
      put('block', pal.rock, x, y + 26, z, 31, 79, 37)
      put('cap', pal.rim, x, y + 63, z, 24, 17, 24)
      put('drum', gold, x, y + 82, z, 19, 6, 19)
      put('gem', ivory, x, y + 101, z, 9, 21, 9, 0, 0, 0, 'fire')
    }
  }
  a.flush()
  return a
}
export function gateway(a: Studio, x: number, y: number, z: number, r: number, c: string, t: number) {
  const p = a.local(x, y, z, 0, r / 100)
  p('drum', ink, 0, 5, 0, 105, 10, 105)
  p('band', gold, 0, 10, 0, 100, 56, 100)
  p('disc', c, 0, 11, 0, 90, 1, 90, 0, 0, 0, 'pool')
  for (let i = 0; i < 17; i++) {
    const angle = (i * Math.PI) / 16
    const u = Math.cos(angle) * 91,
      v = Math.sin(angle) * 91 + 22
    p('block', i % 4 ? '#455573' : gold, u, v, -18, i % 4 ? 21 : 34, 16, 26, 0, angle)
    p('gem', c, u, v, -3, 4, 6, 4, 0, angle, 0, 'fire')
  }
  for (let i = 0; i < 3; i++)
    p(
      i ? 'wire' : 'band',
      i ? gold : c,
      0,
      38,
      -18,
      70 - i * 10,
      38,
      70 - i * 10,
      t * 0.45 * i,
      0,
      Math.PI / 2,
      'fire',
    )
  p('gem', c, 0, 55 + 8 * Math.sin(t * 2), 0, 19, 41, 19, t, 0, 0, 'fire')
  p('mist', c, 0, 18, 0, 172, 1, 172, 0, 0, 0, 'aura')
}
