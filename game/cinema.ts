import { floors, type RoomState, type Pt } from './shared'
import { shots } from './reveal'
import { clamp } from './elements'
import type { Studio } from './atelier'
import { tau } from './atelier'
import { gesture } from './gesture'
import { actor } from './actors'

function ease(k: number) {
  const x = clamp(k)
  return x * x * (3 - 2 * x)
}
export function shot(
  s: RoomState,
  focus: Pt,
  normal: number,
  a: Studio,
  g: (p: Pt) => number,
  t: number,
  progress: number,
) {
  const { boss, preview } = s.reveal!,
    room = s.rooms[s.current]!
  const fallen = s.reveal!.victory
  if (fallen) {
    const h = g(fallen),
      p = a.local(fallen.x, h, fallen.y),
      burst = ease((progress - 0.16) / 0.56)
    const zoom = ease(progress / 0.22) * (1 - ease((progress - 0.72) / 0.28))
    const size = boss === 'darkWizard' ? 24 : 58
    if (progress < 0.48)
      actor(
        a,
        fallen.x,
        h + burst * 105,
        fallen.y,
        size * (1 - ease((progress - 0.18) / 0.3)),
        boss,
        1.57,
        t,
        0,
        0,
        '#211528',
        '#ffe88a',
        {},
        burst,
      )
    for (let i = 0; i < 46; i++) {
      const phase = (i * 0.618) % 1,
        angle = i * 2.4 + burst * 4
      const radius = (34 + phase * 165) * burst
      const scale = 8 * Math.sin(Math.PI * clamp((progress - phase * 0.16) / 0.82))
      if (scale > 0.1)
        p(
          'gem',
          i % 3 ? '#ffd576' : '#fffde2',
          Math.cos(angle) * radius,
          30 + burst * (60 + phase * 190),
          Math.sin(angle) * radius,
          scale,
          scale * 2,
          scale,
          angle,
          t,
          0,
          'fire',
        )
    }
    for (let i = 0; i < 3; i++) {
      const wave = clamp((progress - 0.08 * i) / 0.69)
      if (wave > 0 && wave < 1)
        p('wire', '#ffdb7d', 0, 10 + wave * 110, 0, 230 * wave, 1, 230 * wave, 0, 0, 0, 'fire')
    }
    const glow = Math.sin(Math.PI * progress)
    for (let i = 0; i < 4; i++)
      p(
        'gem',
        '#fff1a5',
        0,
        65 + 100 * burst,
        0,
        6 * glow,
        glow * (i % 2 ? 38 : 70),
        6 * glow,
        0,
        (i * Math.PI) / 4,
        0,
        'fire',
      )
    return {
      x: focus.x + (fallen.x - focus.x) * zoom,
      y: focus.y + (fallen.y - focus.y) * zoom,
      distance: normal + (530 - normal) * zoom,
      elevation: 0.94 - 0.46 * zoom,
      orbit: 0.36 * zoom,
      height: 16 + 78 * zoom,
      k: 0,
    }
  }
  const [start, end, pitch, bearing, sweep] = shots[boss || floors[s.level]!.id]!
  const k = ease(progress / 0.73),
    back = ease((progress - 0.69) / 0.31)
  const mix = (v: number, w: number) => v + (w - v) * back
  const twin = boss === 'mirrorTwins',
    dark = boss === 'darkWizard'
  const center = { x: room.x, y: room.y - (twin ? 180 * (1 - k) : 0) }
  const tint = boss
    ? dark
      ? '#be8cff'
      : s.level === 0
        ? '#98ffca'
        : s.level === 1
          ? '#67eaff'
          : '#ffca51'
    : ['#85ffdf', '#77eeff', '#ffdd78'][s.level]!
  const p = a.local(room.x, g(room), room.y, t * 0.24)
  for (let i = 0; i < 32; i++) {
    const theta = i * 2.4,
      radius = boss ? 92 + (i % 6) * 22 : 180 + (i % 7) * 55
    const height = (i * 47 + t * 58) % 178
    p('gem', tint, Math.sin(theta) * radius, height, Math.cos(theta) * radius, 2, 5, 2, t, 0, 0, 'fire')
  }
  // A distant silhouette frames each starting platform. Keep the playable lane clear.
  if (!boss) {
    const set = a.local(room.x, g(room), room.y)
    const depth = -470 - 260 * back
    if (s.level === 0) {
      for (let i = -5; i <= 5; i++) {
        const h = 180 + 60 * Math.cos(i * 4) - 240 * back
        set('spike', '#4e2b40', i * 116, h - 200, depth, 43, 290, 46, 0, i * 0.03)
        for (let j = 0; j < 3; j++)
          set(
            'rock',
            ['#253f55', '#602651', '#922956'][j]!,
            i * 116 + j * 21,
            h + j * 32,
            depth + 41 * Math.sin(i),
            130 - j * 21,
            72,
            120,
            i + j,
          )
      }
    } else if (s.level === 1) {
      set('disc', '#2c9fae', 0, -48, 0, 980, 1, 900, 0, 0, 0, 'pool')
      for (let i = -3; i <= 3; i++) {
        const h = (230 + 100 * Math.sin(i * 4)) * (1 - back)
        set('drum', '#46868b', i * 133, h / 2 - 50, depth, 35, h, 35)
        set('block', '#87c7c0', i * 133, h - 49, depth, 89, 24, 89)
        set('wire', '#89feff', i * 133, -44, depth, 70 + 12 * Math.sin(i + t * 4), 1, 64)
      }
    } else {
      const y = 142 - 430 * back
      set('gem', '#ffeb94', 0, y, depth, 52, 52, 52, t, 0, 0, 'fire')
      for (let i = 0; i < 20; i++) {
        const angle = (i * tau) / 20 + t * 0.14
        set(
          'gem',
          '#ffbd43',
          133 * Math.sin(angle),
          y + 133 * Math.cos(angle),
          depth,
          10,
          i % 2 ? 44 : 27,
          11,
          0,
          -angle,
          0,
          'fire',
        )
      }
      for (const side of [-1, 1])
        for (let i = 0; i < 4; i++)
          set('block', '#cf8845', side * (200 + i * 70), y - 118, depth, 48, 278 + i * 41, 63)
    }
  }
  if (boss === 'starWeaver' || boss === 'solarFurnace') {
    for (let j = 0; j < 3; j++)
      p('wire', tint, 0, 100, 0, 155 + j * 42, 155 + j * 42, 155 + j * 42, t + j, j, 0, 'fire')
  } else if (boss === 'tideWarden' || boss === 'ancientTreeHeart') {
    for (let j = 0; j < 18 * k; j++)
      for (const side of [-1, 1]) {
        const chain = boss === 'tideWarden'
        p(
          chain ? 'wire' : 'spike',
          chain ? '#b6d8ed' : '#765338',
          side * (52 + j * 16),
          chain ? 75 + Math.sin(j / 3 + t) * 34 : 3,
          j * 8,
          13,
          chain ? 13 : 52,
          13,
          0,
          (j % 2) * 1.57,
          side * 0.72,
        )
      }
  } else if (boss === 'sporeQueen' || boss === 'deepDevourer') {
    for (let j = 0; j < 12; j++)
      p(
        'mist',
        boss === 'sporeQueen' ? '#ef5792' : '#51daff',
        Math.sin(j) * 110,
        k * 68,
        Math.cos(j) * 110,
        112 * (1 - k),
        1,
        112 * (1 - k),
        0,
        0,
        0,
        'aura',
      )
  } else if (boss === 'wellKing') {
    for (let j = -3; j <= 3; j++) p('block', '#473249', j * 36, 38, -96, 30, 245 - 38 * Math.abs(j), 42)
  }
  if (boss && k > 0.66 && k < 0.98) {
    const beat = (k - 0.66) / 0.32
    const ring = a.local(room.x, g(room), room.y)
    for (let j = 0; j < 16; j++) {
      const angle = (j * tau) / 16,
        radius = 45 + beat * 156
      ring(
        'gem',
        tint,
        Math.sin(angle) * radius,
        8 + 45 * Math.sin(beat * Math.PI),
        Math.cos(angle) * radius,
        5 * (1 - beat),
        14 * (1 - beat),
        5 * (1 - beat),
        angle,
        0,
        beat * 1.5,
        'fire',
      )
    }
  }
  if (preview && boss)
    for (const offset of twin ? [-180, 180] : [0])
      actor(
        a,
        room.x,
        g(room),
        room.y + offset,
        dark ? 24 : 58,
        boss,
        dark ? Math.PI * (k - 0.5) : 1.57,
        t,
        0,
        k,
        '#211528',
        tint,
        undefined,
        0,
        1,
        offset > 0 ? 1 : 0,
        gesture(boss, k, { guardHits: offset > 0 ? 1 : 0 }),
      )
  return {
    x: mix(center.x, focus.x),
    y: mix(center.y, focus.y),
    distance: mix(start + (end - start) * k, normal),
    elevation: mix(pitch + (0.48 - pitch) * k, 0.94),
    orbit: mix(bearing + sweep * k, 0),
    height: mix(boss ? (dark ? 45 : 35 + 52 * k) : 38, 16),
    k,
  }
}
