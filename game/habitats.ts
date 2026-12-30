import { gold, type Studio } from './atelier'
import type { Deck } from './terrain'

type Place = ReturnType<Studio['local']>
type Roll = () => number

// Keep terrain relief below the targeting marks. Tall scenery grows beyond the back edge.
export function floor(p: Place, b: Deck, region: number, roll: Roll) {
  const base = ['#425a3a', '#255051', '#292533', '#84acbc', '#ae784b'][region]!
  p('box', base, 0, -85, 0, b.w, 170, b.h)
  const nx = Math.ceil(b.w / 110), nz = Math.ceil(b.h / 84)
  const w = b.w / nx, d = b.h / nz
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = (i + .5) * w - b.w / 2, z = (j + .5) * d - b.h / 2
    if (region === 0) {
      const path = Math.abs(z - 48 * Math.sin(x / 148)) < 102 + roll() * 36
      const fill = path ? ['#786044','#876d4e'] : ['#526b39','#587b48']
      p('rock', fill[i % 2]!, x, -2, z, w * (.83 + roll() * .44), 3 + roll(), d * 1.22, roll())
      for (let k = 0; k < 4; k++) {
        const u = x + (roll() - .5) * w, v = z + (roll() - .5) * d
        if (path) p('rock', '#ac9368', u, 1, v, roll() * 9 + 2, 1.6, 4, roll() * 5)
        else {
          p('leaf', k ? '#819943' : '#d7943c', u, 2, v, 4, 10, 1, roll() * 6, 0, 1.42)
          if (!k) p('spike', '#a0bf55', u, 5, v, 3, 14, 3, 0, .35)
        }
      }
    } else if (region === 1) {
      if (Math.abs(z) < 106 || Math.abs(x + b.w * .19) < 65) {
        for (let k = -1; k <= 1; k++) {
          const u = x + k * w / 3
          p('block', roll() < .5 ? '#745749' : '#876553', u, -3, z, w / 3 - 2, 9, d - 1, (roll() - .5) * .04)
          p('box', '#583f38', u + 6, 1.7, z, 1.8, .4, d * .72)
          p('drum', '#342b35', u, 2, z - d * .38, 2, 1, 2)
        }
      } else {
        p('rock', '#316363', x, -2, z, 84, 3, 48, roll())
        if (roll() < .53) {
          for (let k = 0; k < 3; k++)
            p('disc', k ? '#5f874a' : '#83a34b', x + k * 19, 1.4 + k * .2, z + Math.sin(k * 5) * 22, 18 - 3 * k, 1, 15 - k)
          for (let k = 0; k < 5; k++)
            p('leaf', '#f2a5cd', x, 6, z, 3, 8, 3, k * 1.257, 0, .94)
        } else p('wire', '#59968b', x, 1.3, z, 18 + roll() * 23, 1, 11)
      }
    } else if (region === 2) {
      const grate = (i + 2) % 4 === 0 && j % 3 === 1
      p('block', grate ? '#100f19' : roll() < .5 ? '#54505a' : '#615863', x, -4, z, w - 3, 10, d - 3)
      if (grate) {
        for (let k = -3; k <= 3; k++)
          p('box', '#41394a', x + k * 13, 1.5, z, 6, 2, d - 4)
        for (const k of [-1,1]) p('box', '#756051', x, 2, z + k * 25, w - 5, 2, 5)
      } else if (Math.abs(z) < 78) {
        p('box', '#79343d', x, 1.4, z, w, .6, d)
        if (Math.abs(z) > 10) p('box', gold, x, 2, z + Math.sign(z) * 28, w, .4, 3)
      }
    } else if (region === 3) {
      const ice = Math.abs(x - 112 * Math.sin(z / 103)) < 160
      p('rock', ice ? '#538ca6' : roll() < .5 ? '#adc9d2' : '#c7dce0', x, -3, z, 110, 4 + roll(), 75, roll())
      if (ice) for (let k = 0; k < 3; k++)
        p('box', '#a5dbea', x + k * 13, 2.1, z + k * 14, 2, .6, 26, k % 2 ? -.3 : 1.4)
    } else {
      const paved = Math.abs(z) < 105 || Math.abs(x) < 100
      if (paved) {
        p('block', roll() < .5 ? '#bd8d5d' : '#c69968', x, -4, z, w - 1, 10, d - 2)
        p('box', '#754337', x, 1.25, z, 19, .4, 19, Math.PI / 4)
        p('box', gold, x, 1.6, z, 10, .4, 10, Math.PI / 4)
      } else for (let k = 0; k < 3; k++)
        p('rock', k ? '#c38a51' : '#dda25e', x, -1, z + k * 18, 73, 2 + roll(), 15, .23)
    }
  }
}

export function boundary(p: Place, region: number, side: number, x: number, edge: number, step: number, i: number, roll: Roll) {
  const z = edge + 37, back = side === 2
  if (region === 0) {
    p('rock', '#324831', x, 2, z, step, 24, 55, i)
    for (let j = 0; j < 3; j++)
      p('rock', j ? '#467340' : '#27553e', x + j * 17, 16, z - j * 7, 38, 18 + roll() * 15, 31, j)
    if (back && i % 2 === 0) {
      const h = 154 + roll() * 103
      p('cap', '#50372d', x, -18, z + 36, 41, h, 39)
      for (let j = -1; j <= 1; j++) {
        p('cap', '#674832', x, 58, z + 36, 15, h * .57, 16, 0, j * .61)
        p('rock', j ? '#28634a' : '#51903d', x - j * 59, h - Math.abs(j) * 31, z + 37, 92, 72, 81, i + j)
        p('drop', '#386138', x + j * 41, h - 78, z - 9, 5, 67, 6)
        p('rock', '#664434', x + j * 29, 2, z + 4, 18, 21, 54, j * .64)
      }
    } else if (i % 3 === 1) {
      for (let j = 0; j < 3; j++) {
        p('cap', '#f4ce94', x + j * 13, 0, edge, 4, 17 - 3 * j, 4)
        p('hood', '#e95e32', x + j * 13, 15 - 3 * j, edge, 11 - 2 * j, 9, 11)
      }
    }
  } else if (region === 1) {
    for (let j = 0; j < 7; j++) {
      const u = x + roll() * step - step / 2, h = 18 + roll() * (back ? 84 : 31)
      p('spike', '#779550', u, h / 2, z - 28, 4, h, 4, 0, roll() * .5 - .25)
      if (j % 3 === 0) p('drop', '#ae6b38', u, h, z - 28, 4, 11, 4)
    }
    if (back && i % 3 === 0) {
      p('cap', '#392e39', x, -14, z, 25, 160, 26, 0, -.22)
      for (const sign of [-1,1]) {
        p('cap', '#49383e', x + 17, 79, z, 13, 113, 13, 0, sign * .79)
        for (let j = 0; j < 4; j++)
          p('drop', '#496742', x + 17 + sign * (28 + j * 14), 115, z, 7, 22 + roll() * 44, 6)
      }
    } else if (i % 3 === 1) {
      p('cap', '#493a36', x, -8, edge + 6, 9, 51, 9)
      p('hood', '#a0ffbd', x, 42, edge + 6, 8, 15, 8, 0, 0, 0, 'fire')
    }
  } else if (region === 2) {
    const cell = back && i % 3 !== 0
    const rows = back ? 6 : side ? 2 : 1
    if (cell) {
      p('box', '#151322', x, 75, z + 31, step, 154, 12)
      for (let j = -2; j <= 2; j++) p('drum', '#312d3b', x + j * step / 5, 71, z, 4, 148, 4)
      p('block', '#514754', x, 157, z, step, 33, 61)
      p('box', '#695044', x, 57, z, step, 11, 12)
    } else {
      for (let j = 0; j < rows; j++) p('block', j % 2 ? '#49414d' : '#625665', x, 14 + j * 29, z, step - 2, 28, 68)
      if (back || (side && i % 4 === 0)) {
        const y = rows * 25
        p('cap', '#251c27', x, y - 41, edge, 8, 48, 9)
        p('flame', '#ff8a28', x, y + 13, edge, 12, 31, 12, 0, 0, 0, 'fire')
        p('halo', '#ff7b21', x, y + 10, edge - 5, 78, 78, 1, 0, 0, -.94, 'aura')
      }
    }
  } else if (region === 3) {
    p('rock', '#53829a', x, -6, z, step, 36, 52, i)
    p('rock', '#d5f4ff', x, 16, z, step, 23, 52, i)
    if (back && i % 2 === 0) {
      const h = 130 + roll() * 120
      p('cap', '#344151', x, -20, z, 16, h * .7, 16)
      for (let n = 0; n < 4; n++) {
        const y = h * (.39 + n * .2), w = 74 - 14 * n
        p('spike', '#215367', x, y, z, w, 114, w)
        p('spike', '#e3f6ff', x, y + 17, z, w * .83, 98, w * .83)
      }
    } else p('prism', '#7cc7e7', x, 21, z - 19, 17, 25 + roll() * 35, 19, i, .32)
  } else {
    p('block', '#884e35', x, 7, z, step, 42, 65)
    p('block', '#edbb73', x, 32, z, step - 2, 10, 71)
    if (back && i % 3 === 1) {
      for (const sign of [-1,1]) {
        p('cap', '#934931', x + sign * 76, 10, z, 25, 192, 25)
        p('drum', gold, x + sign * 76, 188, z, 27, 14, 27)
      }
      p('block', '#bd753c', x, 208, z, 222, 27, 58)
      p('band', gold, x, 123, z, 61, 22, 61, 0, 0, 1.57)
      p('rock', '#ffd172', x, 123, z, 35, 35, 35, 0, 0, 0, 'fire')
    }
  }
}

export function ambience(p: Place, b: Deck, region: number, t: number) {
  const n = region === 3 ? 52 : 17
  for (let i = 0; i < n; i++) {
    const x = Math.sin(i * 311 + b.x) * b.w * .46
    const z = Math.sin(i * 49 + b.y) * b.h * .46
    const u = (t * .24 + i * .618) % 1
    const a = Math.sin(u * Math.PI)
    if (region === 0) {
      const h = 22 + 23 * a
      const dx = x + Math.sin(i + t) * 17
      p('rock', '#e3ff86', dx, h, z, 2 * a, 2 * a, 2 * a, 0, 0, 0, 'fire')
      p('halo', '#adf85a', dx, h, z, 17 * a, 17 * a, 1, 0, 0, -.94, 'aura')
    } else if (region === 1) {
      if (Math.abs(z) < 145 || Math.abs(x + b.w * .19) < 119) continue
      p('mist', '#95dfbf', x, 4, z, u * 36, 1, u * 32, 0, 0, 0, 'foam')
      if (u < .4) p('drop', '#86dbb4', x, 5 + u * 29, z, 3, 4, 3, 0, 0, 0, 'pool')
    } else if (region === 2) {
      p('halo', '#ff8440', x, 86 * u, -b.h * .5 + 19 * a, 6 * a, 8 * a, 1, 0, 0, -.94, 'aura')
    } else if (region === 3) {
      p('rock', '#e2f7ff', x + 40 * u, 183 * (1 - u), z + Math.sin(i + t) * 9, 2 * a, 2 * a, 2 * a, 0, 0, 0, 'fire')
    } else if (Math.abs(z) > b.h * .34) {
      p('halo', '#ffc68c', x + (u - .5) * 210, 9, z, a * 97, a * 16, 1, 0, 0, -.94, 'steam')
    }
  }
}
