import { Studio, light, tau } from './atelier'
import { along, dist, dir, type Pt, type Effect } from './shared'
import { colors, stroke as trace, stream, mote, glow, type Ground } from './elements'
import { scrollRelease } from './rituals'
import type { Pulse } from './shared'
export { colors, trace }
export function circle(a: Studio, g: Ground, p: Pt, r: number, c: string, start = 0, span = tau) {
  const n = Math.ceil((38 * span) / tau)
  for (let i = 0; i < n; i++)
    trace(a, g, along(p, start + (i * span) / n, r), along(p, start + ((i + 1) * span) / n, r), c, 2.4)
}
export function spell(a: Studio, g: Ground, f: Effect, clock: number, t: number) {
  const { angle, a: art } = f,
    { form, r, range } = art
  const key = form === '喷射' && f.code ? f.code.at(-1)! : (Object.keys(art.hit)[0] ?? '盾')
  const c = f.enemy ? '#ff5239' : art.name === '黑洞' ? '#b683ff' : (colors[key] ?? light)
  const accent =
    art.name === '寒冰长矛' ? light : (colors[[...(f.code ?? '')].find((x) => x !== key) ?? ''] ?? light)
  const p = a.local(f.x, g(f), f.y),
    age = (clock - f.born) / Math.max(1, art.life)
  if (clock < f.born) {
    if (art.name === '陨石') {
      const h = 32 + 365 * Math.max(0, -age)
      p('rock', '#54293a', 0, h, 0, 41, 44, 41, t)
      for (let i = 0; i < 8; i++)
        p('spike', i % 2 ? c : light, Math.sin(i) * 26, h + 38, Math.cos(i) * 26, 13, 96, 13)
    }
    circle(a, g, f, r, c)
    circle(a, g, f, r * Math.min(1, (f.born - clock) / Math.max(1, art.delay)), light)
    p('disc', '#ff4625', 0, 2, 0, r, 1, r, 0, 0, 0, 'pool')
    return
  }
  if (form === '射线') {
    for (let i = 1; i < f.lines.length; i++) {
      const u = f.lines[i - 1]!,
        v = f.lines[i]!
      const n = Math.ceil(dist(u, v) / 26)
      let prev = u
      for (let j = 1; j <= n; j++) {
        const q = along(
          along(u, dir(u, v), (dist(u, v) * j) / n),
          dir(u, v) + 1.57,
          j === n ? 0 : Math.sin(j * 61 + t * 39) * 4,
        )
        trace(a, g, prev, q, c, r * 1.65, 26, 'shine')
        trace(a, g, prev, q, c, Math.max(5, r * 0.57), 26)
        if (j % 2 === 0) {
          const theta = j * 0.84 - t * 9
          const bit = a.local(q.x, g(q) + 26, q.y, Math.PI / 2 - dir(u, v))
          mote(bit, key, Math.cos(theta) * 14, Math.sin(theta) * 13, 0, 4, theta, 1.12)
        }
        trace(a, g, prev, q, accent, 4, 27 + Math.max(3, r / 2))
        a.put('mist', c, q.x, g(q) + 3, q.y, 42, 1, 42, 0, 0, 0, 'aura')
        if (j % 3 === 0) {
          const vfx = a.local(q.x, g(q) + 26, q.y, Math.PI / 2 - dir(u, v))
          if (art.name === '冻结水流') vfx('gem', light, 0, 0, 0, 4, 15, 6, 0, t * 4 + j, 0, 'fire')
          else vfx('band', accent, 0, 0, 0, 12 + Math.sin(t * 9 + j) * 3, 22, 12, 0, 0, 1.57, 'fire')
        }
        prev = q
      }
    }
  } else if (form === '飞弹') {
    const spear = art.name === '寒冰长矛'
    const shell = a.local(f.x, g(f) + 26, f.y, Math.PI / 2 - angle)
    if (spear) shell('gem', light, 0, 0, 13, 8, 8, 48, 0, 0, 0, 'fire')
    else
      for (let i = 0; i < 6; i++) {
        const theta = t * 6 + (i * tau) / 6
        const ice = art.name === '碎冰岩弹'
        shell(
          ice ? 'gem' : 'rock',
          i % 2 ? accent : ice ? '#4798cc' : '#643f40',
          r * Math.sin(theta),
          r * Math.cos(theta),
          0,
          r * 0.5,
          r * 0.5,
          r * (ice ? 1.46 : 0.81),
          ice ? 0 : i,
          ice ? 0 : t,
        )
      }
    for (let i = 0; i < 15; i++) {
      const z = i / 15,
        q = along(f, angle, -77 * z),
        size = (1 - z) * r * (i ? 0.74 : 1)
      const tail = a.local(q.x, g(q) + 26 + z * Math.sin(i + t * 17) * 12, q.y, Math.PI / 2 - angle)
      if (!i) {
        tail('gem', light, 0, 0, 0, r, r, r * 1.4, 0, 0, 0, 'fire')
        glow(tail, c, 0, 0, 0, 3 * r)
      } else {
        const element = spear ? '冰' : (f.code?.[i % f.code.length] ?? key)
        mote(tail, element, Math.sin(i * 2.4 + t * 8) * z * 16, 0, 0, size * 0.67, t * 5 + i, -1.57)
      }
    }
    p('mist', c, 0, 4, 0, 6 * r, 1, 6 * r, 0, 0, 0, 'aura')
  } else if (form === '喷射' || form === '爪') {
    const half = (r * Math.PI) / 360
    circle(a, g, f, range, c, angle - half, half * 2)
    if (form === '喷射') stream(a, g, f, key, t)
    else
      for (let i = 0; i < 3; i++) {
        const d = range * (0.52 + i * 0.2)
        circle(a, g, f, d, c, angle - half, half * 2)
        circle(a, g, f, d + 3, light, angle - half, half * 2)
      }
  } else if (r > 0) {
    circle(a, g, f, r, c)
    if (art.name === '黑洞') return
    p('disc', c, 0, 2, 0, r, 1, r, 0, 0, 0, 'pool')
    p('mist', c, 0, 4, 0, r * 1.5, 1, r * 1.5, 0, 0, 0, 'aura')
    signature(a, g, f, t, age, c)
    if (art.name === '重力井') return
    for (let i = 0; i < 26; i++) {
      const z = art.life < 400 ? Math.min(age, 1) : (t + i * 0.618) % 1,
        q = along(f, i * 1.83 + t * 0.42, r * (0.25 + 0.72 * z))
      const h = key === '生' ? 65 * z : Math.sin(z * Math.PI) * 32
      mote(
        a.local(q.x, g(q), q.y),
        key,
        0,
        h + 4,
        0,
        4 * Math.sin(z * Math.PI),
        i + t * 2,
        key === '生' ? 0.76 : 0,
      )
    }
  }
}

export function parchment(a: Studio, q: Pt, y: number, t: number, progress: number) {
  const p = a.local(q.x, y + 57 + Math.sin(t * 4) * 3, q.y, 0)
  const w = 8 + progress * 22
  p('block', '#ffe7b2', 0, 0, 0, w * 2, 30, 2, 0, 0, -0.64)
  for (const k of [-1, 1]) {
    p('drum', '#913f31', k * w, 0, 0, 4, 38, 4, 0, 0, -0.64)
    for (const j of [-1, 1]) p('gem', '#ffcb69', k * w, j * 16, -j * 12, 4, 5, 4)
  }
  for (let j = -1; j <= 1; j++) p('block', '#923737', 0, j * 5 + 2, 2 - j * 4, w * 1.35, 1.7, 1, 0, 0, -0.64)
  p('gem', '#ff6054', 0, 2, 5, 5, 8, 3, 0, 0, -0.64, 'fire')
}
export function release(a: Studio, g: Ground, v: Pulse, k: number, visible: (q: Pt) => boolean = () => true) {
  if (['减半', '均衡', '湮灭'].includes(v.form)) return scrollRelease(a, g, v, k, visible)
  const warp = v.form === '闪现'
  const key =
    v.form === '盾'
      ? (v.code.replaceAll('盾', '').at(-1) ?? '盾')
      : v.form === '雪'
        ? '冰'
        : v.form === '雨'
          ? '水'
          : warp || v.form === '加速'
            ? '雷'
            : '生'
  const c = colors[key]!,
    fade = 1 - k
  for (const q of warp ? [v.from, v] : [v]) {
    const p = a.local(q.x, g(q), q.y)
    const radius = (v.r || 66) * (1 - fade ** 3)
    p('band', c, 0, 5, 0, radius, 64 * fade, radius, 0, 0, 0, 'fire')
    glow(p, c, 0, 30, 0, 89 * fade)
    for (let i = 0; i < 16; i++) {
      const theta = (i * tau) / 16 + (warp ? k * 3 : k)
      const d = key === '生' ? 25 + 22 * Math.sin(k * Math.PI) : 38
      const h = v.form === '消除' ? 96 * fade : 12 + 92 * k
      mote(p, key, Math.cos(theta) * d, h, Math.sin(theta) * d, 7 * fade, theta, k + 0.32)
    }
  }
  if (v.form === '复活')
    for (const q of v.targets) {
      const p = a.local(q.x, g(q), q.y)
      p('drum', c, 0, 90, 0, 24 * fade, 180, 24 * fade, 0, 0, 0, 'pool')
      for (let i = 0; i < 8; i++) {
        const angle = (i * tau) / 8
        p(
          'leaf',
          i % 2 ? light : c,
          32 * Math.sin(angle),
          28,
          32 * Math.cos(angle),
          12 * fade,
          39 * fade,
          5,
          angle,
          0,
          1.3 * k,
          'fire',
        )
      }
    }
}
function signature(a: Studio, g: Ground, f: Effect, t: number, k: number, c: string) {
  const { name, r } = f.a,
    p = a.local(f.x, g(f), f.y)
  if (name === '重力井') {
    for (let j = 0; j < 3; j++) {
      const u = 1 - ((t * 0.7 + j / 3) % 1)
      p('wire', j % 2 ? '#df9964' : light, 0, 7, 0, r * u, 86, r * u, 0, 0, 0, 'fire')
    }
    for (let i = 0; i < 15; i++) {
      const alpha = t * 1.5 + (i * tau) / 15
      p(
        'rock',
        i % 3 ? '#905842' : '#ffbc6c',
        Math.sin(alpha) * r * 0.63,
        32 + Math.sin(i + t * 6) * 16,
        Math.cos(alpha) * r * 0.63,
        12,
        15,
        11,
        t + i,
        t * 2,
      )
    }
    p('gem', '#ffbd79', 0, 36, 0, 19, 36, 19, t, 0, 0, 'fire')
  } else if (['雷暴领域', '雷击术', '导电水链'].includes(name)) {
    const tick = Math.floor(t * 9)
    for (let j = 0; j < 3; j++) {
      const angle = j * 2.09 + tick * 0.72
      let prev: Pt = f
      for (let i = 1; i <= 6; i++) {
        const q = along(f, angle + Math.sin(i * 9 + tick) * 0.21, (r * i) / 6)
        trace(a, g, prev, q, i % 2 ? c : light, 3, 16)
        prev = q
      }
      if (name !== '导电水链') a.put('gem', c, prev.x, g(prev) + 84, prev.y, 5, 84, 5, 0, 0.13, 0, 'fire')
    }
  } else if (name === '蒸汽云') {
    for (let i = 0; i < 14; i++) {
      const u = (i * 0.618 + t * 0.56) % 1,
        q = along(f, i * 1.93, r * (0.4 + u * 0.44))
      const size = 32 * Math.sin(u * Math.PI)
      a.put('rock', '#ffe0cb', q.x, g(q) + u * 66, q.y, size, size, size * 1.32, i, 0, 0, 'pool')
    }
  } else if (name === '陨石' || name === '遗迹烈焰') {
    for (let i = 0; i < 15; i++) {
      const q = along(f, i * 2.4, r * Math.sqrt(k))
      a.put(
        'rock',
        i % 2 ? '#5a3134' : c,
        q.x,
        g(q) + 58 * Math.sin(k * Math.PI),
        q.y,
        14 * (1 - k),
        17 * (1 - k),
        12 * (1 - k),
        i,
        k * 6,
      )
    }
  } else if (name === '潮汐冲击' || name === '生命之泉') {
    for (let i = 0; i < 3; i++) {
      const u = (t * 1.2 + i / 3) % 1
      p(
        'band',
        i ? c : light,
        0,
        5 + 12 * Math.sin(u * Math.PI),
        0,
        r * u,
        55 * (1 - u),
        r * u,
        0,
        0,
        0,
        'fire',
      )
    }
  } else if (name === '火焰环' || name === '生命屏障') {
    const fire = name === '火焰环'
    for (let i = 0; i < 24; i++) {
      const q = along(f, (i * tau) / 24, r * 0.94),
        h = fire ? 24 + 13 * Math.sin(t * 11 + i * 9) : 23
      a.put(
        fire ? 'spike' : 'block',
        fire && i % 3 ? '#ffb235' : c,
        q.x,
        g(q) + h,
        q.y,
        fire ? 10 : 30,
        h * 2,
        8,
        Math.PI / 2 - (i * tau) / 24,
        fire ? 0.2 : 0,
        0,
        fire ? 'fire' : 'pool',
      )
    }
  } else if (name === '连锁治疗') {
    for (let i = 0; i < 6; i++)
      trace(
        a,
        g,
        along(f, t + (i * tau) / 6, r * 0.78),
        along(f, t + ((i + 2) * tau) / 6, r * 0.78),
        light,
        2,
        7,
      )
  }
}
