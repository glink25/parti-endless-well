import type { Gesture } from './gesture'
import { gold, ink, ivory, light, tau, type Studio } from './atelier'
type Place = ReturnType<Studio['local']>
const pink = '#ff50a0',
  teal = '#40efd7',
  violet = '#9855ee',
  bark = '#894634',
  bronze = '#a4472a'
export function creature(
  p: Place,
  k: string,
  t: number,
  step: number,
  cast: number,
  phase: number,
  variant = 0,
  motion?: Gesture,
) {
  const lift = motion?.lift ?? 0,
    hit = motion?.thrust ?? 0,
    rear = motion?.rear ?? 0
  const wave = Math.sin(t * 4),
    h = 32 + wave * 2 + cast * 6
  const core = phase === 2 ? '#fff099' : pink
  const jewel = (x: number, y: number, z: number, c = core, r = 7) => {
    p('gem', gold, x, y, z, r * 1.25, r * 1.72, r * 0.92)
    p('gem', c, x, y, z + 2, r, r * 1.42, r, t, 0, 0, 'fire')
    p('mist', c, x, y, z + 3, r * 3, 1, r * 3, 0, 0, 0, 'aura')
  }
  const eyes = (y: number, z: number, c = light) => {
    p('rock', ink, 0, y, z, 13, 10, 8)
    for (const i of [-1, 1]) p('gem', c, i * 5, y + 1, z + 7, 2.6, 4, 2, 0, i * 0.4, 0, 'fire')
  }
  const halo = (y: number, r: number, color: string, n: number) => {
    p('band', color, 0, y, -10, r, r, r, 0, 0, 1.36, 'metal')
    for (let j = 0; j < n; j++) {
      const a = t * 0.5 + (tau * j) / n
      p('gem', color, Math.sin(a) * r, y + Math.cos(a) * r, -10, 3, 8, 3, 0, -a, 0, 'fire')
    }
  }
  const antlers = (y: number, span: number) => {
    for (const i of [-1, 1])
      for (let j = 0; j < 4; j++) {
        const x = i * (14 + j * span),
          v = y + j * 7
        p('gem', gold, x, v, 3, 4, 12, 4, 0, -i * 0.87)
        p('spike', ivory, x, v + 8, 3, 3, 16, 3, 0, i * 0.2)
      }
  }
  const cap = (y: number, size: number, c: string) => {
    p('rock', ivory, 0, y - 3, 0, size, 0.22 * size, size)
    p('rock', c, 0, y, 0, size, 0.56 * size, size)
    for (let j = 0; j < 7; j++)
      p(
        'rock',
        j % 2 ? gold : ivory,
        Math.sin(j * 2.4) * size * 0.61,
        y + size * 0.38,
        Math.cos(j * 2.4) * size * 0.61,
        size * 0.15,
        2,
        size * 0.15,
      )
  }
  if (['lifeTree', 'ancientTreeHeart', 'woodGiant'].includes(k)) {
    const tree = k !== 'woodGiant'
    if(tree){
      p('thicket','#ffffff',0,53,-3,37,31,36,t*.08)
      p('bloom','#ffffff',0,32,20,k==='lifeTree'?10:17,16,12,0,0,1.2)
      for(const side of [-1,1])p('thicket','#92ff99',side*27,51+wave,-6,18,24,16,side)
    }else{
      p('bramble','#d6c587',0,25,0,1.1,1.03,1)
      p('mushroomHood','#ffffff',10,64,3,.28)
    }
    p('rock', bark, 0, 28, 0, 23, 31, 19)
    for (let j = 0; j < 7; j++) {
      const a = (j * tau) / 7
      p('gem', '#613133', Math.sin(a) * 20, 11, Math.cos(a) * 20, 8, 10, 24, a, 0, 0.35)
      p(
        'rock',
        j % 2 ? '#1fa879' : '#68c752',
        Math.sin(a) * 17,
        51 + Math.sin(j) * 6,
        Math.cos(a) * 15,
        tree ? 22 : 12,
        tree ? 17 : 9,
        tree ? 19 : 12,
        a,
      )
    }
    for (const i of [-1, 1]) {
      if (motion) {
        const angle = lift * 2.54 + hit * 0.96 + 0.09 * Math.sin(t * 2 + i)
        const dy = -Math.cos(angle) * 28,
          dz = Math.sin(angle) * 28
        p('rock', '#76ba43', 29 * i, 45, 0, 16, 11, 16)
        p('rock', bark, 31 * i, 43 + dy * 0.5, dz * 0.5, 12, 21, 12, 0, 0, -angle)
        p('block', bronze, 33 * i, 43 + dy - 13 * hit, dz + 6, 23, 22, 24, 0, 0, -angle)
        continue
      }
      p('rock', bark, 30 * i, 32 + step * i * 5, 0, 13, 21, 13, 0, i * 0.32)
      p('rock', '#76ba43', 29 * i, 47, 0, 16, 9, 16)
      p('block', bronze, 32 * i, 18 + cast * 19, 9, 23, 20, 23)
    }
    eyes(39, 15)
    jewel(0, 23, 20, tree ? core : gold)
    if (tree) jewel(0, 23, -20)
  } else if (k === 'thornCub' || k === 'hornKing') {
    const stag = k === 'hornKing'
    if(!stag)p('bramble','#ffffff',0,28,-3,1.08,1.17,1.18)
    const dip = stag ? 12 * (lift - rear) + 14 * (motion?.brace ?? 0) : 0
    const head = rear * 23 - dip
    if (stag) p('mane', '#ffffff', 0, 24 + head * .44, 0, 1, 1, 1, 0, 0, -head * .021)
    else p('rock', '#a43447', 0, 24 + head * 0.44, 0, 22, 18, 31, 0, 0, -head * 0.021)
    for (const i of [-1, 1]) {
      for (const j of [-1, 1])
        p(
          'block',
          bark,
          i * 15,
          12 + step * i * j * 6 + (j > 0 ? rear * 19 : 0),
          j * 19 + rear * 4,
          10,
          23,
          11,
          0,
          0,
          i * j * step * 0.35 + (j > 0 ? rear * 0.85 : 0),
        )
      if (!stag) for (let j = 0; j < 4; j++)
        p('spike', gold, i * 16, 37 + (head * j) / 4, j * 12 - 19, 5, 18, 6, 0, -i * 0.55, -0.6)
    }
    p('rock', bronze, 0, 32 + head, 21, 17, 19, 15)
    eyes(30 + head, 30)
    if (stag) {
      p('crown', '#ffffff', 0, 43 + head, 16, 1, 1, 1, 0, 0, dip * .018, 'fire')
      jewel(0, 21 + head * .6, 32, core, 8)
      jewel(0, 45 + head, 31)
    }
  } else if (k === 'mushroom') {
    p('robe', ivory, 0, 3, 0, 19, h + 5, 18)
    p('moss', '#ffffff', 0, 0, 0, 1)
    eyes(h - 8, 11, teal)
    p('mushroomHood', '#ffffff', 0, h + 9, 0, 1, 1 + cast * .12, 1, 0, step * .08)
  } else if (['sporeQueen', 'sporeSac', 'nest'].includes(k)) {
    const queen = k === 'sporeQueen'
    if(queen){
      p('tiara','#ffffff',0,h+28,0,1.1)
      for(const side of [-1,1]){
        p('mantle','#bd4685',side*16,4,-4,.77,1,.7,0,-side*.22)
        p('mushroomHood','#ffc5e8',side*32,18+wave*3,-6,.44)
      }
    }else p('thicket', k==='nest'?'#facf81':'#f9b7fa',0,6,0,31,17,32,t*.25)
    p('robe', queen ? '#74265e' : ivory, 0, 2, 0, 23, h + 6, 23)
    eyes(h - 6, 12, teal)
    cap(h + 9, queen ? 39 - 10 * lift + 12 * hit : 30, queen ? '#cc247d' : '#ee5943')
    if (queen) {
      jewel(0, 15, 21)
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8,
          open = 0.55 + lift * 1.7 + hit * 0.7 + 0.14 * Math.sin(t * 4 + i)
        const reach = 21 + 15 * Math.sin(open)
        p(
          'leaf',
          pink,
          Math.sin(a) * reach,
          h - 8 - 15 * Math.cos(open),
          Math.cos(a) * reach,
          6,
          19,
          6,
          a,
          0,
          -open,
        )
      }
    }
    for (let j = 0; j < 7; j++)
      p(
        'rock',
        queen ? pink : teal,
        Math.sin(j * 4 + t) * 34,
        8 + ((t * 13 + j * 17) % 48),
        Math.cos(j * 4 + t) * 34,
        3,
        3,
        3,
        0,
        0,
        0,
        'shine',
      )
  } else if (k === 'bubbleSprite') {
    p('hood','#587be1',0,h+2,0,24,22,23)
    p('glacial','#c5ffff',0,h+18,-6,17,14,12)
    p('rock','#6dffff',0,h+11,0,28,20,27,t*.25,0,0,'pool')
    eyes(h + 8, 16, teal)
    for (let j = 0; j < 6; j++) {
      const a = (j * tau) / 6
      p('gem', violet, Math.sin(a) * 16, h - 7, Math.cos(a) * 16, 6, 18, 6, a, 0, 0.4 + wave * 0.31)
      p(
        'rock',
        '#92faff',
        Math.sin(a + t) * 29,
        h + 8 * Math.cos(a + t),
        Math.cos(a + t) * 29,
        5,
        5,
        5,
        0,
        0,
        0,
        'shine',
      )
    }
  } else if (k === 'eel') {
    p('ivoryCrest','#ffce5b',0,h+13,16,13,14,12,0,0,-.64)
    for (let j = 0; j < 11; j++) {
      const x = Math.sin(t * 5 + j * 0.62) * j * 1.85,
        y = h + 9 * Math.cos(j * 0.6),
        z = 24 - 5 * j
      p('rock', j % 2 ? '#1f446e' : '#18bcca', x, y, z, 12 - j * 0.7, 11 - j * 0.6, 9)
      if (j % 2) p('spike', gold, x, y + 10, z, 4, 15, 5, 0, 0, -0.83)
    }
    eyes(h + 9, 30, teal)
  } else if (k === 'abyssDevourer') {
    p('ravager','#fff2ca',0,37,1,1.45,1,1.13)
    p('talons','#ffb366',0,0,-6,1.19)
    p('rock', '#832e31', 0, 27, 0, 30, 27, 25)
    p('rock', '#240e25', 0, 27, 15, 25, 23, 18)
    jewel(0, 23, 33, '#ff5627')
    for (const i of [-1, 1])
      for (let j = -2; j <= 2; j++)
        p('spike', ivory, j * 9, 27 + i * (16 - Math.abs(j) * 2), 31, 5, 13, 6, 0, i > 0 ? Math.PI : 0)
  } else if (k === 'deepDevourer' || k === 'tentacle' || k === 'starWeaver' || k === 'voidWalker') {
    const sea = k === 'deepDevourer' || k === 'tentacle'
    if(k==='tentacle')p('barnacles','#ffffff',0,29,31,.52)
    else if(sea)p('barnacles','#ffffff',0,h+9,4,1.13)
    else if(k==='starWeaver'){
      p('facets','#ffffff',0,h+15,-7,26,22,22)
      for(let i=0;i<7;i++){
        const a=t*.83+i*tau/7
        p('spark',['#f7aa76','#ff713a','#72edff','#65ff92','#b090ff','#3aafff',gold][i]!,Math.sin(a)*39,h+32,Math.cos(a)*39,7,9,6,a,0,0,'fire')
      }
    }else{
      p('rock','#160d31',0,h+26,0,15,14,15)
      p('shock','#bf69ff',0,h+24,0,29,75,29,t,0,.47,'fire')
    }
    for (let j = 0; j < (k === 'tentacle' ? 1 : 8); j++) {
      const a = (j * tau) / 8 + (sea ? 0 : lift * 0.82 - hit * 0.5)
      for (let i = 0; i < 5; i++) {
        const d = (sea ? 21 + Math.sin(i * 0.75) * 19 : 14 + i * 8) + i * (hit * 3 - lift * 2)
        const y = sea
          ? 9 + i * 10 + Math.sin(a + t * 4) * i * 3
          : 19 + Math.sin(i * 0.87) * 19 + step * Math.sin(j) * 4
        p(
          'gem',
          i === 4 ? pink : i === 2 ? gold : '#523489',
          Math.sin(a) * d,
          y + i * (lift * 5 - hit * 2),
          Math.cos(a) * d,
          8 - i,
          sea ? 13 : 11,
          sea ? 8 : 15,
          a,
          0,
          sea ? Math.cos(i * 0.75) : -0.8 * Math.cos(i * 0.87),
        )
      }
    }
    if (k === 'tentacle') return true
    p('rock', ink, 0, h, 0, 24, 22, 25)
    eyes(h, 18, pink)
    jewel(0, h + 13, 19)
    if (!sea) {
      p('band', violet, 0, h + 22, 0, 25, 25, 25, t, 0, 0.38, 'fire')
      for (let i = 0; i < 6; i++)
        p(
          'gem',
          i % 2 ? gold : teal,
          Math.sin(t + i * 1.047) * 28,
          h + 22,
          Math.cos(t + i * 1.047) * 28,
          4,
          7,
          4,
        )
    }
  } else if (k === 'starCore') {
    p('spark','#ffe4ff',0,h+8,0,31,34,30,t,0,0,'fire')
    jewel(0, h, 0, teal, 18)
    halo(h, 26, violet, 6)
  } else if (['solarFurnace', 'tideWarden', 'prismGuard'].includes(k)) {
    const sun = k === 'solarFurnace'
    const raise = lift * (sun ? 14 : 23) - hit * 10,
      reach = hit * 21
    if(sun){
      p('sundial','#ffbd83',0,4,-18,.41,.56,.34,Math.PI)
      p('emberCluster','#ffffff',0,19,21,14,19,12,0,0,1.42,'fire')
    }else if(k==='tideWarden'){
      p('chain','#ffc578',0,32+raise*.4,24,.58,.76,.69,0,.18)
      p('glacial','#ffffff',0,47,-8,21,19,19)
    }else p('buckler','#ffffff',0,28,36,26,30,23)
    p('block', ink, 0, 29, 0, 38, 48, 32)
    for (const i of [-1, 1]) {
      p('block', gold, i * 27, h + 10, 0, 22, 20, 27, 0, -i * 0.33)
      p(
        'block',
        bronze,
        i * (29 + (sun ? 12 * lift : 0)),
        h - 6 + raise,
        10 + reach + step * 7 * i,
        20,
        25,
        22,
        0,
        -i * 0.22,
        -lift * 1.4 + hit * 0.96,
      )
      p('spike', ivory, i * 14, 55, 0, 6, 22, 7, 0, -i * 0.4)
    }
    eyes(44, 14)
    jewel(0, 28, 18)
    if (sun) {
      halo(47, 33 + lift * 16 - hit * 7, gold, 14)
      jewel(0, 47, 10 + reach, '#ff9618', 18 + lift * 6)
    } else if (k === 'prismGuard') {
      jewel(0, 27, 27, '#65c4ff', 22)
      p('gem', violet, 6, 29, 41, 10, 18, 7)
    } else if (phase === 1 || k === 'tideWarden') {
      p('drum', gold, 32, 38 + raise, 22 + reach, 3, 61, 3)
      p('band', gold, 32, 68 + raise, 22 + reach, 7, 7, 7, 0, 0, 1.57)
      for (const i of [-1, 1]) p('gem', ink, 32 + i * 11, 15 + raise, 22 + reach, 6, 18, 6, 0, -i * 0.94)
    }
  } else if (['forestPriest', 'mirrorMage', 'sunKnight', 'starPriest', 'mirrorTwins', 'wellKing'].includes(k)) {
    const green = k === 'forestPriest',
      king = k === 'wellKing',
      sun = k === 'sunKnight'
    const c = green ? '#14826a' : king || sun || variant ? '#ae333a' : '#6541aa'
    if(king){
      p('tiara','#ffffff',0,h+25,0,1)
      p('mantle','#b43861',0,8,-8,1.52,1.29,1.3)
    }else if(green)p('thicket','#a4ff94',0,h,-12,32,24,21)
    else if(sun)p('ivoryCrest','#ffce63',0,h+21,0,22,19,17)
    else if(k==='mirrorMage')p('buckler','#dedbff',-23,h,15,12,17,12,t)
    else if(k==='mirrorTwins'){
      p(variant?'embers':'facets','#ffffff',0,h+7,-9,33,23,22)
      p('mantle',c,0,8,-7,1.35,.94,1.34,(variant?1:-1)*.24*wave)
    }else p('spark','#ffdcff',0,h+29,0,18,20,15,t,0,0,'fire')
    p('robe', gold, 0, 2, 0, 22, h, 22)
    p('robe', c, 0, 6, 0, 21, h, 21)
    p('hood', c, 0, h, 0, 19, 27, 19)
    eyes(h + 11, 12, teal)
    jewel(0, h - 9, 17, green ? teal : core)
    if (green) antlers(h + 22, 5)
    else halo(h + 14, 26, sun || king ? gold : violet, sun ? 10 : 5)
    if (king) {
      p('spike', ivory, 0, h - 1, 21, 8, 26, 6, 0, Math.PI)
      for (let i = 0; i < 7; i++)
        p(
          'gem',
          ['#cc9b78', '#ff6040', '#acfaff', '#49f585', '#a092ff', '#3298ef', gold][i]!,
          Math.sin(i * 0.898 + t) * 38,
          h + 26 + wave * 3,
          Math.cos(i * 0.898 + t) * 38,
          5,
          8,
          5,
          t,
          0,
          0,
          'fire',
        )
    }
    const spread = (variant ? -1 : 1) * lift,
      handY = h + cast * 10 + lift * 9,
      handZ = 6 + hit * 26
    for (const i of [-1, 1]) {
      if (motion) {
        const x = i * (26 + lift * 10)
        const y = handY + (king ? 0 : i * spread * 8)
        p('gem', c, i * 23, (h + y) / 2, handZ / 2, 10, 18, 10, 0, -i * 0.8, -hit * 0.9)
        p('rock', ivory, x, y, handZ, 7)
        continue
      }
      p('gem', c, i * 20, h - 5, 3, 9, 17, 9, 0, i * 0.94)
      p('rock', ivory, i * 26, h + cast * 10, 6, 6)
    }
    if (motion) {
      const x = 26 + lift * 10,
        y = handY + (king ? 0 : spread * 8),
        pitch = hit * 1.35
      p('drum', gold, x, y, handZ, 3, 57, 3, 0, 0, pitch)
      jewel(x, y + 27 * Math.cos(pitch), handZ + 27 * Math.sin(pitch), king ? gold : teal, 7 + lift * 4)
      return true
    }
    p('drum', gold, 26, h, 7, 2, 57, 2, 0, 0, sun ? 1.23 : 0.12)
    jewel(26, h + (sun ? 10 : 27), sun ? 34 : 11, sun ? gold : teal)
  } else return false
  return true
}
