import { regionEdge, regionFloor } from './regionArt'
import { paving } from './forestLayout'
import { tau, type Studio } from './atelier'
import type { Deck } from './terrain'

type Place = ReturnType<Studio['local']>
type Roll = () => number

// Keep terrain relief below the targeting marks. Tall scenery grows beyond the back edge.
export function floor(p: Place, b: Deck, region: number, roll: Roll) {
  const base = ['#263e52', '#255051', '#292533', '#84acbc', '#ae784b'][region]!
  p('box', base, 0, -85, 0, b.w, 170, b.h)
  if (region === 0) {
    for (const { x, z, w, d } of paving(b.w, b.h, roll)) {
      const edge = Math.min(b.w / 2 - Math.abs(x), b.h / 2 - Math.abs(z))
      const tint = edge < 75 ? ['#395b68', '#405f6c', '#446477'] : ['#4e7181', '#527685', '#4b6d7f']
      const f = roll()
      const shape = f < 0.08 ? 'veinSlate' : f < 0.37 ? 'splitSlate' : 'slate'
      const turn = Math.floor(roll() * 4)
      p(
        shape,
        tint[Math.floor(roll() * 3)]!,
        x,
        0,
        z,
        (turn % 2 ? d : w) / 100,
        1,
        (turn % 2 ? w : d) / 100,
        (turn * Math.PI) / 2,
      )
      if (edge < 80 && roll() < 0.48) {
        for (let j = 0; j < 4; j++)
          p(
            'rock',
            j ? '#426c63' : '#638574',
            x + w * 0.2 * roll(),
            1,
            z + d * 0.34 * (roll() - 0.5),
            6 + roll() * 12,
            1 + roll() * 2,
            8,
            roll() * tau,
          )
      }
    }
    return
  }
  regionFloor(p,b,region,roll)
}

export function boundary(p: Place, region: number, side: number, x: number, edge: number, step: number, i: number, roll: Roll, landmark = false) {
  const z = edge + 37, back = side === 2
  if (region === 0) {
    const depth = 50 + roll() * 24
    const top = 6 + roll() * 11
    p('block', '#304354', x, -52, edge + depth / 2, step, 112, depth)
    p('block', roll() < 0.5 ? '#547482' : '#617b87', x, top - 7, edge + depth / 2, step - 1, 14, depth)
    const u = x + (roll() - 0.5) * step * 0.36
    const feature = roll()
    if (landmark && feature < 0.62) {
      const scale = 0.74 + roll() * 0.36
      p(
        'tree',
        roll() < 0.5 ? '#ffedea' : '#d4b1ff',
        u,
        top,
        z + 26,
        scale,
        scale * (0.8 + roll() * 0.33),
        scale,
        roll() - 0.5,
      )
    } else if (landmark) {
      p(
        'arch',
        '#ffffff',
        x,
        top,
        z + 12,
        0.77 + roll() * 0.21,
        0.66 + roll() * 0.47,
        0.95,
        roll() * 0.42 - 0.21,
      )
    } else if (feature < 0.66) {
      const h = back ? 27 + roll() * 73 : 8 + roll() * 18
      p('block', '#46586b', u, top + h / 2, z, 33, h, 30, 0.22 * roll())
      p('block', '#79929c', u, top + h, z, 40, 9, 36, 0.16)
      for (let j = 0; j < 3; j++) p('rock', '#728c4d', u + roll() * 23 - 11, top + h + 4, z - 8, 9, 4, 8, j)
    }
    if (roll() < 0.32) p('gem', '#31d4cf', u, -42, edge + depth, 6, 60, 4, 0, 0.09, 0, 'fire')
    const density = roll()
    const count = density < 0.29 ? 0 : density < 0.78 ? 1 : 2
    for (let j = 0; j < count; j++) {
      const px = x + (roll() - 0.5) * step * 0.84,
        pz = edge + roll() * 23
      const size = 0.55 + roll() * 0.79,
        angle = roll() * tau
      const tint = roll() < 0.24 ? '#b72e72' : roll() < 0.5 ? '#18867d' : '#568f72'
      for (let k = -2; k <= 2; k++)
        p(
          'leaf',
          tint,
          px,
          top + 4,
          pz,
          6 * size,
          (13 + roll() * 10) * size,
          3 * size,
          angle + k * 0.82,
          k * 0.5,
          0.8,
        )
      p('rock', '#394c60', px + 11, top + 1, pz + 4, 12 * size, 7 * size, 9 * size, angle)
    }
  } else regionEdge(p,region,side,x,edge,step,roll,landmark)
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
      p('rock', '#81ffe6', dx, h, z, 2 * a, 2 * a, 2 * a, 0, 0, 0, 'fire')
      p('halo', '#42dacd', dx, h, z, 17 * a, 17 * a, 1, 0, 0, -.94, 'aura')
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
