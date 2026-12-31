import { tau } from './atelier'
import type { Place } from './elements'
import { paving } from './forestLayout'
import type { Deck } from './terrain'
type Roll = () => number
const stone = [
  ['#466978', '#4a7684'],
  ['#7799a9', '#84a5b1', '#7093a4'],
  ['#51485e', '#605469', '#554d65'],
  ['#aacde5', '#c4dfef', '#bcd4ee'],
  ['#e3bb92', '#dfc4a3', '#e3cfb7'],
]

// Keep the centre legible. Shore, vent and river follow continuous curves
// across the randomly cut patches, not a repeated per-tile motif.
export function regionFloor(p: Place, b: Deck, region: number, roll: Roll) {
  const phase = roll() * tau
  for (const { x, z, w, d } of paving(b.w, b.h, roll)) {
    const edge = Math.min(b.w / 2 - Math.abs(x), b.h / 2 - Math.abs(z))
    const path = z - 53 * Math.sin(phase + x / 176)
    const river = x - 92 * Math.sin(phase + z / 153)
    const pool = region === 1 && Math.abs(path) > 122 && Math.abs(river) > 78
    const ice = region === 3 && Math.abs(river) < 105
    const vent = region === 2 && edge < 105 && roll() < 0.35
    const colors = stone[region]!
    const tint = pool
      ? '#258899'
      : ice
        ? '#62b9db'
        : vent
          ? '#472d43'
          : colors[Math.floor(roll() * colors.length)]!
    const turn = Math.floor(roll() * 4)
    const shape = roll() < (ice ? 0.76 : 0.28) ? 'splitSlate' : 'slate'
    p(shape, tint, x, 0, z, (turn % 2 ? d : w) / 100, 1, (turn % 2 ? w : d) / 100, (turn * Math.PI) / 2)
    if (pool) {
      if (roll() < 0.36) {
        const r = Math.min(w, d) * 0.23
        p('disc', '#347958', x, 2, z, r, 1, r * 0.86)
        if (roll() < 0.54) p('lotus', '#ffffff', x, 3, z, r * 0.62, r * 0.69, r * 0.62, phase + x)
      } else p('gem', '#67e0ee', x, 1.9, z, w * 0.34, 0.35, 1.6, phase * 0.03)
    } else if (region === 1 && Math.abs(path) < 56 && roll() < 0.55) {
      for (let i = -1; i <= 1; i++) {
        p('box', i ? '#97705b' : '#aa8165', x + (w * i) / 3, 1.5, z, w / 3 - 1.8, 2, d - 2)
        p('box', '#634644', x + (w * i) / 3, 2.6, z + d * 0.36, 3, 0.5, 3, 0.31)
      }
    } else if (vent) {
      p('box', '#ff6d25', x, 2, z, w * 0.72, 1, d * 0.66, 0, 0, 0, 'fire')
      for (let j = -3; j <= 3; j++) p('box', '#312937', x + w * j * 0.1, 3, z, w * 0.072, 2, d * 0.72)
    } else if (ice) {
      p('gem', '#adf6ff', x, 1.9, z, 1, 0.4, d * 0.4, 0.22)
    } else if (region === 4 && Math.abs(path) < 67 && roll() < 0.45) {
      const size = Math.min(w, d) * 0.36
      p('box', '#af7338', x, 1.7, z, size, 0.6, size, Math.PI / 4)
      p('gem', '#ffe19a', x, 2, z, size * 0.46, 1.5, size * 0.46)
    } else if (edge < 70 && roll() < 0.46) {
      const r = Math.min(w, d) * 0.28
      p(
        'rock',
        region === 3 ? '#eefaff' : region === 2 ? '#3b3442' : '#819368',
        x,
        1,
        z,
        r,
        3,
        r * 0.67,
        phase + x,
      )
    }
  }
}

export function regionEdge(
  p: Place,
  region: number,
  side: number,
  x: number,
  edge: number,
  step: number,
  roll: Roll,
  landmark: boolean,
) {
  const back = side === 2
  const z = edge + 33
  const h = 9 + roll() * 13
  const wall = ['', '#456577', '#39354a', '#547594', '#aa7651'][region]!
  const cap = ['', '#89b2bc', '#635668', '#e3f7ff', '#ffe1ac'][region]!
  const j = x + (roll() - 0.5) * step * 0.44
  const turn = (roll() - 0.5) * 0.4
  const size = 0.75 + roll() * 0.36
  const f = roll()
  p('box', wall, x, h - 76, z, step + 1, 140, 65)
  p('block', cap, x, h - 5, z, step - 1, 11, 68)
  if (region === 1) {
    if (landmark) p('arch', '#d0fffa', x, h, z, 1.04, size, 1, turn)
    else if (back || f < 0.24) p('ruinPillar', '#ffffff', j, h, z, 0.81, back ? size : 0.26, 0.81, turn)
    else if (f < 0.68) p('thicket', '#b1e08f', j, h, z - 13, 28, 21, 24, x)
    if (roll() < 0.35) p('cascade', '#ffffff', x, h - 4, edge + 66, 0.87, 1, 1, Math.PI)
  } else if (region === 2) {
    if (landmark) {
      p('furnaceGate', '#ffffff', x, h, z + 12, 1, size, 1)
      p('chain', '#ffffff', x, h + 87 * size, z - 20, 0.91, 0.74, 1)
      p('halo', '#ff6223', x, h + 27, z - 23, 63, 59, 1, Math.PI, 0, 0.75, 'aura')
    } else {
      const height = back ? 38 + roll() * 72 : 6 + roll() * 15
      p('block', '#383145', j, h + height / 2, z, 39, height, 42, turn)
      p('box', '#96664b', j, h + height - 4, z, 42, 9, 45, turn)
      if (f < 0.42) p('flare', '#ffffff', j, h + height, z, 45, 37, 42, x, 0, 0, 'fire')
      else if (f < 0.64) p('emberCluster', '#ffffff', j, h, z - 26, 17, 22, 16, x)
    }
  } else if (region === 3) {
    p('rock', '#e7f8ff', j, h, z, step * 0.68, 12, 37, turn)
    if (landmark || (back && f < 0.26)) p('fir', '#ffffff', j, h, z + 14, size, size + 0.12, size, turn)
    else if (f < 0.62) p('iceCluster', '#ffffff', j, h, z - 12, 24, 29 * size, 21, x)
    else if (f < 0.8)
      for (let i = -1; i <= 1; i++) p('rock', '#c53462', j + i * 6, h + 12, z - 10 + i * 4, 5, 6, 5)
    if (roll() < 0.46) p('spike', '#79cde8', x, h - 24, edge + 67, 7, 54, 8, 0, Math.PI)
  } else {
    if (landmark) p('sundial', '#ffffff', x, h, z + 15, 0.91, size, 1)
    else if (back || f < 0.27) {
      const height = back ? 68 + roll() * 62 : 19
      p('block', '#f9dfb2', j, h + height / 2, z, 34, height, 35, turn)
      p('box', '#dc9434', j, h + height, z, 42, 8, 42, turn)
      p('gem', '#ffe368', j, h + height + 11, z, 8, 14, 8, turn)
    } else if (f < 0.78) {
      p('thicket', '#d3e96b', j, h, z, 32, 21, 24, x)
      p('lotus', '#fffde2', j, h + 12, z, 10, 9, 10)
    } else p('cascade', '#ffffff', x, h - 4, edge + 66, 0.58, 1, 1, Math.PI)
  }
}
