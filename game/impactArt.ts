import { tau } from './atelier'
import type { Place } from './elements'
import type { SpellId } from './ids'

// Contact-only accents. Projectiles, aiming and warnings use separate paths.
export function contact(p: Place, name: SpellId, r: number, k: number, t: number) {
  const pulse = Math.min(1, k * 13, (1 - k) * 7)
  if (pulse <= 0.01 || r <= 0) return
  switch (name) {
    case 'magneticPull':
    case 'gravity':
    case 'chainLightning':
    case 'thunderField':
    case 'unstableElements':
      for (let i = 0; i < 6; i++) {
        const a = t * 3 + (i * tau) / 6
        const d = r * (name === 'magneticPull' ? 1 - k : 0.61)
        p(
          'arcBolt',
          '#ead9ff',
          Math.sin(a) * d,
          17,
          Math.cos(a) * d,
          16,
          r * 0.29 * pulse,
          9,
          a,
          0,
          -1.28,
          'fire',
        )
      }
      break
    case 'spikeCage':
    case 'stomp':
    case 'guardWave':
    case 'pounce':
    case 'tentacleSlam':
    case 'elementalImpact':
      for (let i = 0; i < 9; i++) {
        const a = (i * tau) / 9
        const d = r * (name === 'spikeCage' ? 0.87 : Math.sqrt(k))
        p(
          'basalt',
          '#ffdbb0',
          Math.sin(a) * d,
          9,
          Math.cos(a) * d,
          12,
          (name === 'spikeCage' ? 52 : 23) * pulse,
          13,
          a,
          0,
          0.3,
        )
      }
      break
    case 'sporeBlast':
    case 'roots':
    case 'vines':
    case 'rootVein':
    case 'healingField':
      for (let i = 0; i < 5; i++) {
        const a = (i * tau) / 5
        p(
          name === 'healingField' ? 'bloom' : 'thicket',
          name === 'sporeBlast' ? '#efa3ff' : '#ffffff',
          Math.sin(a) * r * 0.61,
          3,
          Math.cos(a) * r * 0.61,
          19,
          32 * pulse,
          19,
          a,
        )
      }
      break
    case 'bubbleCage':
    case 'prisonBubble':
    case 'wave':
    case 'surge':
    case 'submerge':
    case 'waterField':
      for (let i = 0; i < 4; i++) {
        const a = t * 3 + (i * tau) / 4
        p(
          'curl',
          '#ffffff',
          Math.sin(a) * r * 0.47,
          5,
          Math.cos(a) * r * 0.47,
          48,
          48 * pulse,
          40,
          a,
          0.62,
          0,
          'fire',
        )
      }
      break
    case 'frostRing':
    case 'starfall':
    case 'fallingStar':
    case 'starCut':
    case 'afterglow':
      p('spark', '#bce6ff', 0, 38, 0, 39 * pulse, 74 * pulse, 43 * pulse, t, 0, -0.61, 'fire')
      break
    case 'fireField':
    case 'overheat':
      p('emberCluster', '#ffffff', 0, 4, 0, r * 0.42, 52 * pulse, r * 0.42, t * 0.25, 0, 0, 'fire')
      break
  }
}
