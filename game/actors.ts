import { ornament } from './regalia'
import {type Gesture} from './gesture'
import {creature} from './creatures'
import type { Item } from './shared'
export const ranks = ['#bdd4d9', '#65efb8', '#df9cff', '#ffba48','#70ffdb']
import { Studio, gold, ink, ivory, light, tau } from './atelier'
export function actor(
  a: Studio,
  x: number,
  y: number,
  z: number,
  r: number,
  kind: string,
  face: number,
  t: number,
  walk: number,
  cast: number,
  cloth: string,
  spell: string,
  wear: Record<string, Item> = {},
  impact = 0,
  phase = 1,variant=0,motion?:Gesture,
) {
  if(motion){
    face+=motion.twist
    y+=motion.height
    cast=motion.lift
  }
  const dark=kind==='darkWizard'
  if(dark){cloth='#151024';if(!cast)spell='#b468ff'}
  const hero = dark||kind === 'mage',
    hound = kind === 'chaser' || kind === 'burrower',
    bow = kind === 'archer' || kind === 'towerMage',
    king = kind === 'boss'
  const staff = wear.staff,
    robe = wear.robe,
    ring = wear.ring
  const wind=!!robe?.mods.windwalk
  if(wind)cloth='#087e78'
  const trim = wind?gold:dark?'#c8cade':robe ? ranks[robe.tier]! : gold
  if (bow) cloth = '#613579'
  const step = Math.sin(t * 12) * walk,
    bob = walk * Math.abs(step) * 3 + Math.sin(t * 3) * 1.3
  const turn = Math.PI / 2 - face
  const recoil = impact * r * 0.24
  x -= Math.cos(face) * recoil
  z -= Math.sin(face) * recoil
  const p = a.local(x, y, z, turn, r / 24)
  if (impact > 0) {
    p('mist', '#ff7045', 0, 4, 0, 50 * impact, 1, 50 * impact, 0, 0, 0, 'aura')
    if (impact > 0.55) cloth = ivory
  }
  p('mist', '#03061a', 0, 2, 0, 43, 1, 39, 0, 0, 0, 'shade')
  if(creature(p,kind,t,step,cast,phase,variant,motion))return
  const eye = dark?'#e5abff':hero ? '#86ffef' : bow ? '#f9aaff' : '#ff693b'
  if (kind === 'frostMoth') {
    const h = 42 + 5 * Math.sin(t * 6) + cast * 10
    const flap = .45 + Math.sin(t * 14) * (.65 - .5 * cast)
    p('glacial','#ffffff',0,h+6,9,10,13,10,0,0,.48)
    p('iceCluster','#d6eaff',0,h,-9,8,11,8,0,0,-1.57)
    for (const side of [-1, 1]) {
      for (const back of [0, 1]) {
        const span = back ? 15 : 24
        const u = side * (5 + span * Math.cos(flap))
        const v = h + span * Math.sin(flap)
        p('leaf', back ? '#385caa' : '#82dcff', u, v, 5 - back * 19, span, 3, 14 - back * 4, 0, side * flap)
        p('rock', ink, u, v + 3, 5 - back * 19, 6, 2, 6, 0, side * flap)
        p('rock', light, u, v + 5, 5 - back * 19, 3, 2, 3, 0, side * flap, 0, 'fire')
      }
      p('spike', ivory, side * 7, h + 10, 16, 2, 19, 2, 0, -side * .4, .5)
    }
    p('drop', ink, 0, h, -3, 9, 21, 9, 0, 0, -1.57)
    p('gem', '#baffff', 0, h, 16, 5 + cast * 4, 6, 9, 0, 0, 0, 'fire')
    return
  }
  if (kind === 'magmaCrab') {
    const h = 18 + bob + cast * 6
    p('carapace','#ffffff',0,h+16,-6,.82,.84,.86)
    p('rock', '#441f32', 0, h, 0, 24, 16, 19)
    p('rock', '#ff6922', 0, h + 7, 0, 21, 11 + cast * 6, 17, 0, 0, 0, 'fire')
    for (const side of [-1, 1]) {
      p('rock', '#952e22', side * (9 + cast * 5), h + 12, -3, 12, 11, 18, 0, side * .4)
      for (let i = -1; i <= 1; i++)
        p('spike', '#763035', side * 22, 10 + side * step * i * 3, i * 10, 6, 31, 6, 0, side * 3.85)
      p('rock', light, side * 8, h + 5, 17, 4, 4, 3, 0, 0, 0, 'fire')
      p('drop', '#df4521', side * 20, h + cast * 14, 21, 10, 16, 9, 0, side * .4, 1 - cast)
    }
    return
  }
  if (kind === 'tideSpirit') {
    const h = 42 + 6 * Math.sin(t * 4) + cast * 9
    for(const side of [-1,1])p('curl','#ffffff',side*14,h-19,-5,44,56,48,side*1.5+t,side*.33,0,'fire')
    p('buckler','#d3ffff',0,h+9,22,8,10,6)
    for (let j = 0; j < 7; j++) {
      const theta = j * tau / 7 + t
      p('drop', '#4fbcbf', Math.sin(theta) * 14, h - 15, Math.cos(theta) * 14, 4, 19 + 6 * Math.sin(t * 5 + j), 4, theta, .36)
    }
    p('hood', '#177391', 0, h, 0, 24, 25, 24)
    p('band', '#78ffff', 0, h + 2, 0, 24, 30, 24, 0, 0, 0, 'fire')
    p('gem', light, 0, h + 10, 21, 4 + cast * 5, 7, 4, 0, 0, 0, 'fire')
    return
  }
  if (kind === 'dummy') {
    const straw = '#edbc59'
    p('block', '#804729', 0, 23, 0, 8, 48, 8)
    p('block', '#935633', 0, 43, 0, 78, 6, 6)
    p('robe', impact > 0.55 ? ivory : '#ac4532', 0, 32, 0, 21, 32, 14)
    p('rock', straw, 0, 58, 0, 15, 15, 13)
    p('drum', gold, 0, 68, 0, 24, 3, 23)
    p('spike', '#cb8738', 0, 77, 0, 17, 20, 17)
    for (const k of [-1, 1]) {
      p('block', ink, k * 5, 59, 12, 4, 5, 3)
      p('block', '#bb5034', k * 21, 43, 0, 18, 14, 15)
      for (let j = -1; j <= 1; j++)
        p('block', straw, k * 35, 43 + j * 4, 0, 13, 3, 6, 0, k * j * 0.25)
    }
    return
  }
  if (kind === 'burrower') {
    p('talons','#ffffff',0,bob,4,1)
    p('gem',gold,0,35+bob,20,10,7,7,0,0,0,'metal')
    for (let j = 0; j < 4; j++) {
      const z = 16 - j * 14
      p('rock', j % 2 ? '#562e44' : '#ba683b', 0, 18 + bob, z, 22 - j, 19, 17)
      p('spike', gold, 0, 32 + bob, z, 6, 18, 7, 0, 0, -0.5)
    }
    for (const k of [-1, 1]) {
      p('block', ivory, 22 * k, 11 + bob, 18, 15, 12, 31, 0, k * 0.5)
      p('gem', '#ffcb54', 8 * k, 23 + bob, 30, 5, 4, 4, 0, 0, 0, 'fire')
    }
    p('spike', ivory, 0, 14 + bob, 34, 9, 28, 9, 0, 0, 1.57)
    return
  }
  if (kind === 'towerMage') {
    p('tiara','#ffffff',0,78+bob,0,1.08)
    p('facets','#ffffff',0,43,-13,31,26,16)
    for (let j = 0; j < 5; j++) {
      const angle = (j * tau) / 5 + t
      p(
        'gem',
        '#ffad53',
        Math.cos(angle) * 24,
        85 + cast * 14,
        Math.sin(angle) * 24,
        5,
        12,
        5,
        angle,
        0,
        0,
        'fire',
      )
    }
  }
  if (hound) {
    p('ravager','#ffffff',0,21+bob,-4,1)
    for (let i = 0; i < 5; i++)
      p(
        'gem',
        i === 4 ? eye : '#903e35',
        Math.sin(t * 6 + i * 0.6) * i * 1.5,
        17 + i * 4,
        -21 - i * 4,
        4,
        5,
        7,
        0,
        0,
        0.62,
      )
    for (const k of [-1, 1]) {
      p('spike', ivory, 7 * k, 14 + bob, 31, 3, 12 + cast * 6, 3, 0, Math.PI)
      p('block', gold, k * 14, 22 + bob, 5, 6, 13, 11, 0, k * 0.34)
    }
    p('rock', '#512e45', 0, 18 + bob, 0, 16, 14, 24, 0, 0, -0.18)
    p('hood', '#ad4938', 0, 11 + bob, 16, 17, 23, 15)
    p('block', ink, 0, 20 + bob, 29, 21, 10, 10)
    for (const k of [-1, 1]) {
      p('spike', ivory, k * 11, 34 + bob, 13, 5, 22, 6, 0, -k * 0.4, -0.6)
      p('gem', eye, k * 7, 27 + bob, 30, 6, 3, 4, 0, k * 0.4, 0, 'fire')
      for (const j of [-1, 1]) {
        p(
          'rock',
          j > 0 ? '#a74a3b' : ink,
          k * 14,
          10 + Math.max(0, j * k * step * 6),
          j * 14 + k * step * 7,
          7,
          11,
          9,
        )
        p('spike', ivory, k * 15, 5, j * 14 + k * step * 7 + 8, 4, 12, 5, 0, 0, 1.4)
      }
    }
    for (let i = 0; i < 4; i++)
      p('spike', i ? '#cd5737' : gold, 0, 30 + bob - i * 2, 5 - i * 7, 5, 15, 5, 0, 0, -0.7)
    return
  }
  const lift = bow ? 9 + Math.sin(t * 4) * 4 : 0
  const body = a.local(x, y + ((bob + lift) * r) / 24, z, turn, r / 24)
  if (hero || bow) {
    if(kind==='archer'){
      body('facets','#ffffff',0,35,-13,25,22,15)
      body('arcBolt','#ffffff',18,40+cast*6,31,8,14,8,0,0,1.45,'fire')
    }
    for (const k of [-1, 1])
      p('block', ink, k * 7, 7 + Math.max(0, step * k * 5) + lift, step * k * 8, 10, 13, 14)
    const wizard = kind === 'mage'
    if (wizard) {
      body('mantle', cloth, 0, 12, 0, 1)
    } else {
      body('robe', trim, 0, 9, 0, 22, 29, 19)
      body('robe', cloth, 0, 12, 0, 22, 29, 19)
    }
    body('drum', ink, 0, 26, 0, 15, 6, 14)
    body('gem', wizard ? trim : gold, 0, 26, wizard ? 16 : 15, 5, 6, 3)
    body(
      'robe',
      wind?'#39c7a4':dark?'#6936a2':hero ? (robe?.mods.iceBurial ? '#8ed9f6' : robe ? '#882e49' : '#254365') : '#422654',
      0,
      33,
      0,
      23,
      13,
      20,
    )
    body('hood', cloth, 0, 38, -2, 19, 31, 19)
    body('hood', gold, 0, 40, 9, 16, 24, 11)
    body('hood', '#11172e', 0, 41, 11, 14, 21, 11)
    const extension=dark?(motion?.thrust??0)*21:0
    for (const k of [-1, 1]) {
      body('gem', eye, k * 6, 51, 21, 2.3, 4, 2, 0, 0, 0, 'fire')
      body('cap', cloth, k * 18, 24 + cast * 7, 5+extension*.45, 8, 16, 9+extension*.5, 0, k * 0.22, cast * 0.7)
      body('rock', ink, k * 20, 26 + cast * (dark?20:10), 12 + cast * 7+extension, 6, 7, 6)
      if (!wizard) body('spike', gold, k * 14, 63, -3, 5, hero ? 15 : 33, 6, 0, -k * 0.55, -0.4)
    }
    if (hero) {
      body('band', trim, 0, 47, -1, 18.8, 18, 19)
      if (wizard) {
        body('crookedHat', cloth, 0, 62, -2, 1)
        if(robe){
          const motif=ornament(robe)
          body(motif,'#ffffff',12,72,-2,10,12,8,.35,-.51)
          body(motif,'#ffffff',0,36,-12,24,14,12,Math.PI)
        }
        body('drum', wind ? '#37dbc6' : '#8044b8', 0, 69, -2, 18.9, 5, 18.9)
        body('gem', trim, 0, 69, 17, 5, 6, 3)
        body('gem', spell, 0, 69, 19, 3, 4, 2, 0, 0, 0, 'fire')
      } else {
        body('gem', gold, 0, 66, -7, 6, 5, 8)
        body('gem', spell, 0, 69, -7, 3, 3, 4, 0, 0, 0, 'fire')
      }
      for (const k of [-1, 1]) {
        body('block', trim, k * 7, 58, -14, 3, 12, 3, 0, -k * 0.48, -0.5)
        body('gem', trim, k * 15, 44, 14, 3, 7, 3)
        if (robe) body('cap', trim, k * 19, 34, 4, 10, 8, 11, 0, -k * 0.25)
        if (staff && !wizard)
          body(
            'spike',
            ranks[staff.tier]!,
            21 + k * 8,
            69 + cast * 11,
            14 + cast * 8,
            3,
            staff.itemId.includes('livingRoot') ? 27 : 17,
            4,
            0,
            -k * 0.38,
          )
      }
      if (!wizard) body('gem', spell, 0, 64, -12, 4, 6, 4, 0, 0, 0, 'fire')
      if (ring && wizard) {
        body(ornament(ring),'#ffffff',-20,34+cast*10,15+cast*7,5,5,5,0,0,.45)
        body('signet', ranks[ring.tier]!, -20, 27 + cast * 10, 12 + cast * 7, 1, 1, 1, 0, 0, 0, 'metal')
      } else if (ring) {
        body('band', ranks[ring.tier]!, -20, 27 + cast * 10, 12 + cast * 7, 8, 25, 8, 0, 0, 1.1, 'fire')
        body('gem', light, -20, 33 + cast * 10, 16 + cast * 7, 3, 4, 3)
      }
      if(wind)for(const side of [-1,1]){
        for(let i=0;i<3;i++)body('leaf',ivory,side*(20+i*4),37-i*4,-11-i*5,5,16-i,5,0,-side*1.1,.35)
        for(let i=0;i<7;i++)body('gem','#64fddb',side*(12+3*Math.sin(t*6-i)),40-i*3+4*Math.sin(t*7-i),-21-i*(6+walk*2),3,2,7,0,0,-.3)
      }
      if(dark){
        body('disc','#261439',0,64,0,33,2,31)
        body('crookedHat','#55316e',0,65,-1,1.09,1.24,1.06)
        body('facets','#f3b2ff',0,44,-14,31,27,20)
        body('mantle','#55205d',0,14,-4,1.22,.91,1.34)
        body('gem','#ddd3ff',0,36,21,6,15,5,0,0,-.28)
        body('gem',trim,0,27,-17,5,10,3)
      }
      body('band', dark?'#a075db':wind?'#56eaca':'#8653d5', 0, 41, 0, 20, 74, 20)
      for (let i = 0; i < 5; i++)
        body(
          'block',
          dark ? '#672f98' : i === 4 ? trim : wind ? '#39c7a4' : '#672f98',
          -8 + Math.sin(i * 0.82 + t * 5) * i,
          41 - i * (5 - walk * 3),
          -18 - i * 6,
          10,
          4,
          10,
          0,
          0.12,
          -0.53 + walk * 0.4,
        )
      if (!wizard) body('gem', gold, 0, 64, 12, 5, 8, 4)
      const v = cast * (dark?21:11),
        q = 14 + cast * 8+extension
      body(
        'drum',
        staff?.mods.iceBurial ? ivory : staff?.mods.vitality ? '#386952' : '#79402a',
        21,
        34 + v,
        q,
        2.5,
        60,
        2.5,
      )
      if (wizard) {
        body('fork', staff ? ranks[staff.tier]! : '#ece1ff', 21, 55 + v, q, 1, staff?.mods.vitality ? 1.15 : 1, 1, 0, 0, 0, 'metal')
        if(staff)body(ornament(staff),'#ffffff',21,70+v,q-2,10,12,7,t*.6,0,0,'fire')
      } else {
        body('drum', gold, 21, 58 + v, q, 5, 11, 5)
        body(
          'band',
          staff ? ranks[staff.tier]! : gold,
          21,
          70 + v,
          q,
          11,
          19,
          11,
          t * 0.7,
          0,
          Math.PI / 2,
          'metal',
        )
      }
      body('gem', spell, 21, (wizard ? 75 : 70) + v, q, 6, 10, 6, t, 0, 0, 'fire')
    } else {
      for (const k of [-1, 1]) {
        for (let i = 0; i < 3; i++)
          body(
            'gem',
            i === 0 ? gold : '#976cd0',
            k * (19 + i * 6),
            38 + i * 5,
            -12 - i * 5,
            5,
            19 - i * 2,
            7,
            0,
            -k * 0.56,
            -0.36,
          )
        body('block', ivory, 18 + k * 9, 32 + cast * 5, 11 + cast * 4, 20, 1, 1, -k * 0.36)
      }
      body('gem', eye, 0, 63, 13, 5, 10, 4, 0, 0, 0, 'fire')
      for (let i = -3; i <= 3; i++)
        body('block', gold, 18 + i * 6, 32 + cast * 5, 28 - i * i * 1.5, 8, 4, 4, i * 0.37)
      body('gem', eye, 18, 32 + cast * 5, 28, 3, 3, 16, 0, 0, 0, 'fire')
    }
  } else {
    for (const k of [-1, 1]) {
      p('block', ink, k * 10, 10 + Math.max(0, step * k * 5), step * k * 6, 16, 20, 20)
      body('rock', '#7e4146', k * 23, 38, 0, 14, 13, 15)
      body('block', gold, k * 24, 41, 0, 23, 6, 26)
      body('block', '#49354b', k * 26, 22 + cast * 16, 10 + cast * 9, 16, 22, 18, 0, 0, cast)
      body('spike', ivory, k * 15, 58, 0, 7, 26, 6, 0, -k * 0.61, -0.22)
    }
    if (king) {
      for (const k of [-1, 1])
        for (let i = 0; i < 4; i++) {
          const lift = phase * 3 + Math.sin(t * 3 + i) * 2
          body(
            'gem',
            i % 2 ? gold : '#ba4435',
            k * (25 + i * 6),
            40 + lift - i * 6,
            -14,
            8,
            26,
            7,
            0,
            -k * (0.65 + i * 0.14),
          )
          if (i < phase)
            body('gem', eye, k * (27 + i * 6), 49 + lift - i * 6, -7, 3, 9, 3, 0, -k * 0.68, 0, 'fire')
        }
      body('band', gold, 0, 44, -21, 36, 19, 36, 0, 0, 1.57, 'metal')
    } else {
      body('block', '#283248', -26, 26 + cast * 9, 25, 29, 39, 9, 0, 0, -cast * 0.35)
      body('buckler','#ffffff',-26,26+cast*9,32,16,21,13,0,0,-cast*.35)
      body('ivoryCrest','#ffffff',0,55,0,15,14,12)
      body('gem', eye, -26, 26 + cast * 9, 34, 5, 8, 2, 0, 0, 0, 'fire')
      body('drum', gold, 28, 28 + cast * 16, 16, 3, 47, 3)
      body('block', '#86423e', 28, 51 + cast * 16, 16, 28, 18, 20)
      body('block', gold, 28, 51 + cast * 16, 16, 10, 20, 22)
    }
    body('cap', '#513146', 0, 14, 0, 22, 30, 19)
    body('cap', '#984739', 0, 40, 0, 18, 18, 16)
    body('block', ink, 0, 49, 13, 25, 10, 9)
    body('gem', eye, 0, 49, 18, 10, 3, 3, 0, 0, 0, 'fire')
    body('gem', gold, 0, 32, 17, 11, 12, 5)
    body('gem', eye, 0, 32, 21, 6, 8, 3, 0, 0, 0, 'fire')
    if (king)
      for (let i = 0; i < 9; i++) {
        const u = (i * tau) / 9 + t * 0.5
        body(
          'gem',
          i % 3 ? gold : light,
          Math.sin(u) * 21,
          67 + 3 * Math.sin(t * 3 + i),
          Math.cos(u) * 21,
          4,
          i % 3 ? 8 : 15,
          4,
          u,
        )
      }
  }
}

export function merchant(a: Studio, x: number, y: number, z: number, t: number, near: boolean) {
  const p = a.local(x, y, z)
  const h = near ? 6 : 0
  p('feathers','#ffffff',-13,79+h,-14,12,17,8,0,.4)
  p('signet','#ffa951',0,15,41,1.2,1.2,1.2,0,0,0,'metal')
  for(const side of [-1,1])p('ribbon','#ffd272',side*65,48,-18,13,28,12,0,side*.14,Math.PI,'fire')
  p('robe', '#8a3631', 0, 0, -12, 27, 48, 22)
  p('hood', '#d09052', 0, 35 + h, -9, 21, 28, 19)
  p('spike', '#277675', 0, 70 + h, -20, 31, 30, 20)
  p('drum', gold, 0, 55 + h, -20, 31, 3, 20)
  p('gem', ivory, 0, 34 + h, 11, 13, 19, 9)
  for (const k of [-1, 1]) {
    p('band', gold, k * 8, 49 + h, 13, 7, 21, 7, 0, 0, 1.57, 'metal')
    p('gem', ink, k * 8, 49 + h, 15, 3, 4, 3)
    p('rock', '#dfa35c', k * 26, 37 + (near && k > 0 ? 17 + Math.sin(t * 6) * 6 : 0), 10, 7, 8, 7)
    p('drum', gold, k * 65, 54, -46, 4, 108, 4)
    p('hood', '#e06033', k * 62, 62, -19, 11, 27, 11)
    p('band', gold, k * 62, 75, -19, 11, 24, 11)
    p('gem', light, k * 62, 75, -9, 4, 9, 4, 0, 0, 0, 'fire')
  }
  p('block', '#6c3630', 0, 13, 28, 109, 26, 21)
  p('block', gold, 0, 26, 28, 114, 4, 24)
  for (let i = -3; i <= 3; i++) {
    p('block', i % 2 ? ivory : '#b54436', i * 21, 106, -58, 21, 6, 62, 0, 0, 0.27)
    p('gem', i % 2 ? ivory : '#ce6943', i * 21, 95, -29, 11, 12, 3)
    p('gem', ranks[Math.abs(i) % 3]!, i * 14, 32, 28, 5, 7, 5, t)
  }
}
