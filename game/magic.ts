import type { SpellId } from './ids'
export const keys = 'RFILTWS'
export type Values = Record<string, number>
export type Art = {
  spellId: SpellId
  form: string
  cast: number
  rest: number
  range: number
  r: number
  life: number
  hit: Values
  charge: Values
  push: number
  speed: number
  delay: number
  period: number
  cooldown?: number
  mods?: Values
  bounce: number
}
export function art(
  spellId: SpellId,
  form: string,
  cast: number,
  rest: number,
  range = 0,
  r = 0,
  life = 0,
  hit: Values = {},
  charge: Values = {},
  push = 0,
  speed = 0,
  delay = 0,
): Art {
  return {
    spellId,
    form,
    cast,
    rest,
    range,
    r,
    life,
    hit,
    charge,
    push,
    speed,
    delay,
    period: form === 'spray' ? 150 : form === 'ray' ? 140 : form === 'field' ? 350 : 0,
    bounce: 0,
  }
}
export const specials: Record<string, Art> = {
  WTW: art('tornado', 'field', 530, 470, 380, 115, 4200, { W: 10 }, { W: 20 }, -380, 108),
  WSW: art('bubbleCage', 'impact', 400, 430, 560, 96, 320, { W: 12 }, { W: 100 }),
  IWI: art('frostNova', 'impact', 360, 520, 0, 190, 370, { I: 26 }, { I: 100 }),
  RRSR: art('spikeCage', 'impact', 620, 560, 550, 125, 420, { R: 38 }),
  TRT: art('magneticPull', 'impact', 420, 430, 600, 200, 320, { T: 24 }, { T: 50 }, -1600),
  RFR: art('quake', 'field', 500, 490, 110, 105, 1900, { R: 30 }, {}, 155, 320),
  TTW: art('chainLightning', 'impact', 490, 410, 650, 75, 300, { T: 44 }, { T: 75 }),
  RFFR: art('lavaRift', 'field', 680, 510, 130, 75, 4300, { F: 12 }, { F: 45 }),
  IRI: art('crystalBlast', 'impact', 520, 460, 590, 96, 300, { I: 35 }, { I: 75 }, 0, 0, 480),
  TWT: art('stormOrb', 'field', 480, 460, 120, 145, 4100, { T: 16 }, { T: 40 }, 0, 135),
  WFW: art('boilingSpring', 'impact', 490, 460, 550, 126, 460, { F: 32, W: 9 }, { W: 100 }, 110),
  FLF: art('phoenixRush', 'missile', 510, 400, 880, 29, 2100, { F: 38 }, { F: 90 }, 0, 470),
  ITI: art('iceBoomerang', 'missile', 410, 420, 1180, 25, 2600, { I: 32 }, { I: 60 }, 0, 520),
  RRF: art('rockScatter', 'missile', 440, 390, 520, 13, 1300, { R: 19 }, {}, 90, 490),
  LFF: art('seeker', 'missile', 480, 480, 830, 12, 2800, { F: 22 }, { F: 45 }, 0, 320),
  TTR: art('thunderSpear', 'missile', 550, 460, 1120, 15, 1650, { T: 54 }, { T: 65 }, 0, 840),
  FTL: art('meltingRay', 'ray', 550, 480, 790, 15, 5000, { F: 8 }, { F: 30 }),
  LRS: art('thornArmor', 'buff', 420, 480, 0, 0, 6200),
  STS: art('mirrorShield', 'buff', 320, 440, 0, 0, 2400),
  LWL: art('lifeLink', 'buff', 480, 490, 0, 420, 7800),
  SIS: art('frostSarcophagus', 'buff', 260, 480, 0, 0, 1900),
  LWWL: art('cleansingRain', 'field', 610, 470, 530, 165, 5100, { L: 3 }),
  TSW: art('thunderStep', 'blink', 230, 390, 360, 65, 1600, { T: 10 }, { T: 25 }),
  TLT: art('resurrection', 'revive', 650, 520, 520, 150),
  TST: art('teleportSpell', 'blink', 280, 220, 600),
  LIS: art('dispel', 'cleanse', 520, 380, 520, 150),
  TSF: art('haste', 'haste', 360, 280),
  WL: art('lifeSpring', 'field', 420, 360, 460, 130, 700, { L: 35 }, { W: 100 }),
  LTL: art('chainHeal', 'field', 520, 420, 460, 165, 700, { L: 32 }),
  LSLS: art('lifeBarrier', 'field', 650, 500, 460, 145, 6500, { L: 6 }),
  FL: art('lifeFlame', 'ray', 420, 360, 820, 14, 5000, { F: 9 }, { F: 45 }),
  WI: art('freezingStream', 'ray', 420, 360, 760, 16, 5000, { I: 7, W: 2 }, { W: 45, I: 45 }, 70),
  FF: art('flameSpray', 'spray', 320, 320, 280, 70, 4200, { F: 36 }, { F: 90 }),
  RF: art('lavaBolt', 'missile', 430, 380, 860, 20, 2400, { R: 32, F: 24 }, { F: 70 }, 190, 430),
  RI: art('iceRockBolt', 'missile', 430, 380, 900, 18, 2400, { R: 38, I: 16 }, { I: 70 }, 240, 480),
  IIR: art('frostLance', 'missile', 520, 460, 1050, 12, 2600, { I: 52 }, { I: 90 }, 0, 620),
  FRRF: art('meteor', 'impact', 850, 650, 720, 125, 500, { F: 16, R: 20, physical: 6 }, { F: 60 }, 290, 0, 700),
  WT: art('conductiveChain', 'impact', 500, 430, 620, 130, 350, { T: 42, W: 4 }, { W: 100, T: 85 }),
  WRW: art('tidalSurge', 'field', 500, 420, 460, 135, 4200, { W: 30 }, { W: 100 }, 280),
  TFFT: art('lightningStrike', 'field', 760, 520, 460, 145, 3000, { T: 22 }, { T: 60 }),
  FW: art('steamCloud', 'field', 420, 360, 460, 125, 5500, { F: 16, W: 3 }, { W: 25 }),
  ISSI: art('iceWall', 'wall', 620, 520, 460, 110, 6500),
  TWTS: art('stormField', 'field', 700, 520, 460, 155, 6000, { T: 12 }, { T: 42 }),
  RSTR: art('gravityWell', 'field', 720, 560, 460, 170, 4200, { R: 35 }, {}, -120),
  FSF: art('fireRing', 'field', 450, 360, 0, 135, 5000, { F: 8 }, { F: 40 }),
  FWWF: art('downpour', 'rain', 900, 700, 0, 0, 8000),
  WIIW: art('blizzard', 'snow', 900, 700, 0, 0, 10000),
}
const shieldLife = (code: string) => 9000 + 3000 * (code.split('S').length - 2)
export const barriers: Record<string, Values> = {
  SR: { physical: 0.75, R: 0.8, F: 0.25, I: 0.25, T: 0.25, W: 0.25 },
  SF: { physical: 0.25, F: 0.9, I: 0.35 },
  SI: { physical: 0.25, I: 0.9, F: 0.2 },
  ST: { physical: 0.25, T: 0.9, W: 0.35 },
  SW: { physical: 0.25, W: 0.9, F: 0.35 },
}
for (const [code, spellId] of Object.entries({
  SR: 'stoneShield',
  SF: 'flameShield',
  SI: 'frostShield',
  ST: 'groundedShield',
  SW: 'flowingShield',
} as const))
  specials[code] = art(spellId, 'shield', 300, 360, 0, code === 'SR' ? 95 : 75, shieldLife(code))
export const scrolls: Record<string, Art> = {
  FRFR: art('meteorStorm', 'impact', 800, 710, 0, 125, 500, { F:16,R:20,physical:6 },{F:60},290),
  ITSI: art('slowTime', 'buff', 550, 550, 0, 690, 6400),
  RLSR: art('earthGuard', 'buff', 630, 560, 0, 0, 9000),
  TTST: art('thunderPrison', 'impact', 720, 670, 0, 100, 320, { T: 58 }, { T: 90 }),
  FLLF: art('rebirth', 'buff', 650, 650, 0, 0, 12000),
  WWRW: art('tsunami', 'field', 710, 620, 120, 260, 3500, { W: 24 }, { W: 100 }, 540, 320),
  RRFF: art('celestialFall', 'impact', 850, 680, 780, 280, 450, { R: 90, F: 54 }, { F: 100 }, 220, 0, 1000),
  LTFI: art('avatar', 'buff', 620, 630, 0, 0, 8800),
  TILT: art('rewind', 'buff', 250, 470),
  TLSF: art('supernova', 'halve', 650, 700),
  RSIL: art('equalize', 'balance', 650, 650),
  RIL: art('annihilation', 'annihilate', 650, 760, 620, 120),
  SRRS: { ...art('blackHole', 'field', 650, 760, 680, 340, 8000, { pure: 8 }, {}, -160), period: 500 },
}
export const scrollTier: Values = {
  ITSI: 0,
  RLSR: 0,
  RSIL: 0,
  TTST: 1,
  FLLF: 1,
  WWRW: 1,
  TLSF: 1,
  SRRS: 1,
  RIL: 2,
  FRFR: 1,
  RRFF: 2,
  LTFI: 2,
  TILT: 2,
}
for (const [code, a] of Object.entries(scrolls)) a.cooldown = [20000, 30000, 40000][scrollTier[code]!]!
export function base(code: string): Art {
  if (specials[code]) return specials[code]!
  if (code === 'L') return art('lifeHeal', 'selfHeal', 180, 260)
  const n = code.length,
    end = code.at(-1),
    rest = 240 + 45 * n,
    hit: Values = {},
    charge: Values = {}
  const count = (k: string) => code.split(k).length - 1
  for (const [k, v] of Object.entries({ F: 8, I: 6, T: 7, W: 5, R: 10 }))
    if (count(k)) hit[k] = v * count(k)
  if (hit.R) hit.physical = 3 * count('R')
  for (const [k, v] of Object.entries({ F: 30, I: 45, T: 28, W: 38 }))
    if (count(k)) charge[k] = v * count(k)
  const push = (hit.R ? 180 + 55 * count('R') : 0) + (hit.W ? 120 + 35 * count('W') : 0)
  if (end === 'S') {
    if (!hit.R) return art('personalShield', 'shield', 180 + 70 * n, rest, 0, 55 + 20 * n, shieldLife(code))
    const shape = code.replace(/[RS]/g, '').at(-1),
      ms = 430 + 120 * n
    if (!shape || shape === 'I') return art(shape === 'I' ? 'iceWall' : 'rockWall', 'wall', ms, rest, 430, 44, 9000)
    return shape === 'L'
      ? art('healingField', 'field', ms, rest, 430, 105, 6500, { L: 10 + 4 * n })
      : art(shape === 'F' ? 'fireField' : shape === 'W' ? 'waterField' : 'thunderField', 'field', ms, rest, 430, 105, 6500, hit, charge, push)
  }
  if (end === 'R')
    return art('missile', 'missile', 320 + 110 * n, rest, 920, 16 + 2 * n, 2400, hit, charge, push, 460)
  if (end === 'L')
    return art(
      'ray',
      'ray',
      260 + 120 * n,
      rest,
      820,
      14,
      5000,
      Object.keys(hit).length ? hit : { L: 12 * count('L') },
      charge,
      hit.W ? 80 : push,
    )
  return art('spray', 'spray', 40 + 120 * n, rest, 230 + 15 * n, 60, 5000, hit, charge, push)
}
export const channel = (a: Art) => ['ray', 'spray'].includes(a.form)
