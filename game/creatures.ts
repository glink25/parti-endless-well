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
) {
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
  if (['生命树', '古树之心', '木甲巨人'].includes(k)) {
    const tree = k !== '木甲巨人'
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
      p('rock', bark, 30 * i, 32 + step * i * 5, 0, 13, 21, 13, 0, i * 0.32)
      p('rock', '#76ba43', 29 * i, 47, 0, 16, 9, 16)
      p('block', bronze, 32 * i, 18 + cast * 19, 9, 23, 20, 23)
    }
    eyes(39, 15)
    jewel(0, 23, 20, tree ? core : gold)
    if (tree) jewel(0, 23, -20)
  } else if (k === '荆棘幼兽' || k === '狂角兽王') {
    const stag = k === '狂角兽王'
    p('rock', stag ? bark : '#a43447', 0, 24, 0, 22, 18, 31)
    for (const i of [-1, 1]) {
      for (const j of [-1, 1])
        p('block', bark, i * 15, 12 + step * i * j * 6, j * 19, 10, 23, 11, 0, 0, i * j * step * 0.35)
      for (let j = 0; j < 4; j++) p('spike', gold, i * 16, 37, j * 12 - 19, 5, 18, 6, 0, -i * 0.55, -0.6)
    }
    p('rock', bronze, 0, 32, 21, 17, 19, 15)
    eyes(30, 30)
    if (stag) {
      antlers(44, 9)
      jewel(0, 45, 31)
    }
  } else if (['孢子菇', '孢母女王', '孢子囊', '巢穴'].includes(k)) {
    const queen = k === '孢母女王'
    p('robe', queen ? '#74265e' : ivory, 0, 2, 0, 23, h + 6, 23)
    eyes(h - 6, 12, teal)
    cap(h + 9, queen ? 39 : 30, queen ? '#cc247d' : '#ee5943')
    if (queen) jewel(0, 15, 21)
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
  } else if (k === '水泡妖') {
    cap(h + 12, 24, '#58d4ff')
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
  } else if (k === '雷鳗') {
    for (let j = 0; j < 11; j++) {
      const x = Math.sin(t * 5 + j * 0.62) * j * 1.85,
        y = h + 9 * Math.cos(j * 0.6),
        z = 24 - 5 * j
      p('rock', j % 2 ? '#1f446e' : '#18bcca', x, y, z, 12 - j * 0.7, 11 - j * 0.6, 9)
      if (j % 2) p('spike', gold, x, y + 10, z, 4, 15, 5, 0, 0, -0.83)
    }
    eyes(h + 9, 30, teal)
  } else if (k === '深渊吞噬者') {
    p('rock', '#832e31', 0, 27, 0, 30, 27, 25)
    p('rock', '#240e25', 0, 27, 15, 25, 23, 18)
    jewel(0, 23, 33, '#ff5627')
    for (const i of [-1, 1])
      for (let j = -2; j <= 2; j++)
        p('spike', ivory, j * 9, 27 + i * (16 - Math.abs(j) * 2), 31, 5, 13, 6, 0, i > 0 ? Math.PI : 0)
  } else if (k === '深海吞噬者' || k === '触手' || k === '星界编织者' || k === '虚空行者') {
    const sea = k === '深海吞噬者' || k === '触手'
    for (let j = 0; j < (k === '触手' ? 1 : 8); j++) {
      const a = (j * tau) / 8
      for (let i = 0; i < 5; i++) {
        const d = sea ? 21 + Math.sin(i * 0.75) * 19 : 14 + i * 8
        const y = sea
          ? 9 + i * 10 + Math.sin(a + t * 4) * i * 3
          : 19 + Math.sin(i * 0.87) * 19 + step * Math.sin(j) * 4
        p(
          'gem',
          i === 4 ? pink : i === 2 ? gold : '#523489',
          Math.sin(a) * d,
          y,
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
    if (k === '触手') return true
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
  } else if (k === '星核') {
    jewel(0, h, 0, teal, 18)
    halo(h, 26, violet, 6)
  } else if (['太阳熔炉', '潮汐典狱长', '棱镜守卫'].includes(k)) {
    const sun = k === '太阳熔炉'
    p('block', ink, 0, 29, 0, 38, 48, 32)
    for (const i of [-1, 1]) {
      p('block', gold, i * 27, h + 10, 0, 22, 20, 27, 0, -i * 0.33)
      p('block', bronze, i * 29, h - 6, 10 + step * 7 * i, 20, 25, 22, 0, -i * 0.22)
      p('spike', ivory, i * 14, 55, 0, 6, 22, 7, 0, -i * 0.4)
    }
    eyes(44, 14)
    jewel(0, 28, 18)
    if (sun) {
      halo(47, 33, gold, 14)
      jewel(0, 47, 10, '#ff9618', 18)
    } else if (k === '棱镜守卫') {
      jewel(0, 27, 27, '#65c4ff', 22)
      p('gem', violet, 6, 29, 41, 10, 18, 7)
    } else if (phase === 1) {
      p('drum', gold, 32, 38, 22, 3, 61, 3)
      p('band', gold, 32, 68, 22, 7, 7, 7, 0, 0, 1.57)
      for (const i of [-1, 1]) p('gem', ink, 32 + i * 11, 15, 22, 6, 18, 6, 0, -i * 0.94)
    }
  } else if (['森林祭司', '镜像术士', '日轮骑士', '星辰祭司', '镜湖双生', '井底之王'].includes(k)) {
    const green = k === '森林祭司',
      king = k === '井底之王',
      sun = k === '日轮骑士'
    const c = green ? '#14826a' : king || sun || variant ? '#ae333a' : '#6541aa'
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
    for (const i of [-1, 1]) {
      p('gem', c, i * 20, h - 5, 3, 9, 17, 9, 0, i * 0.94)
      p('rock', ivory, i * 26, h + cast * 10, 6, 6)
    }
    p('drum', gold, 26, h, 7, 2, 57, 2, 0, 0, sun ? 1.23 : 0.12)
    jewel(26, h + (sun ? 10 : 27), sun ? 34 : 11, sun ? gold : teal)
  } else return false
  return true
}
