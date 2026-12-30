import { lightning } from './lightning'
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
export function spell(a: Studio, g: Ground, f: Effect, clock: number, t: number, bodies: readonly (Pt & { id: string })[]) {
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
      p('rock', '#ffffff', 0, h, 0, 41, 44, 41, t, t * 3, 0, 'magma')
      for (let i = 0; i < 5; i++)
        p('halo', '#ffac52', Math.sin(i) * 24, h + 59, Math.cos(i) * 24, 44, 114 + 18 * Math.sin(t * 15 + i), 1, 0, .1 * Math.sin(t * 7 + i), -.55, 'plume')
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
        if (art.name === '生命烈焰' || art.name === '冻结水流') {
          const fire = art.name === '生命烈焰'
          const phase = j * .8 - t * 14
          const flow = a.local(q.x, g(q) + 26, q.y, Math.PI / 2 - dir(u, v))
          flow('halo', fire ? '#ffb557' : '#60dcff', Math.sin(phase) * 8, Math.cos(phase) * 6, 0,
            19, 39, 1, 0, 0, 1.45, fire ? 'plume' : 'steam')
          if (j === n) {
            glow(flow, fire ? '#ff691f' : '#7deaff', 0, 0, 0, 63)
            for (let b = 0; b < 8; b++) {
              const z = (t * 3 + b * .618) % 1
              mote(flow, fire ? '火' : '冰', z * 32 * Math.sin(b * 4), z * (fire ? 46 : 25 * Math.cos(b)), -z * 26, 5 * (1 - z), b)
            }
          }
        } else if (j % 3 === 0) {
          const vfx = a.local(q.x, g(q) + 26, q.y, Math.PI / 2 - dir(u, v))
          vfx('band', accent, 0, 0, 0, 12 + Math.sin(t * 9 + j) * 3, 22, 12, 0, 0, 1.57, 'fire')
        }
        prev = q
      }
    }
  } else if (form === '飞弹') {
    if (art.name === '熔岩弹' || art.name === '寒冰长矛' || art.name === '碎冰岩弹') {
      // Anchor the discharge to the muzzle even as the projectile moves away.
      const u = (clock - f.born) / 290
      if (u < 1) {
        const origin = along(f, angle, -f.travel)
        const flash = a.local(origin.x, g(origin) + 26, origin.y, Math.PI / 2 - angle)
        const molten = art.name === '熔岩弹'
        glow(flash, molten ? '#ff832a' : '#95efff', 0, 0, 0, 83 * (1 - u))
        for (let i = 0; i < 10; i++) {
          const theta = i * 2.4
          const spread = (20 + i * 3) * Math.sqrt(u)
          const w = (1 - u) * 5
          flash(molten ? 'halo' : 'prism', molten ? '#ffb147' : '#acffff',
            Math.cos(theta) * spread, Math.sin(theta) * spread - 15 * u * u, u * (i * 8 - 20),
            w, w * 3, w, 0, theta, .8, molten ? 'plume' : 'fire')
        }
      }
    }
    if (art.name === '熔岩弹') {
      for (let i = 0; i < 9; i++) {
        const u = (i + (t * 18 % 1)) / 9
        const q = along(f, angle, -Math.min(f.travel, 122 * u))
        const w = r * (1 - u)
        a.put('halo', '#ffac56', q.x, g(q) + 26 + u * u * 29, q.y, w * 2, w * 3, 1,
          Math.PI / 2 - angle, Math.sin(t * 8 + i) * .22, -1.44, 'plume')
      }
      p('rock', '#ffffff', 0, 26, 0, r, r, r, t * 5, t * 7, 0, 'magma')
      glow(p, '#ff5411', 0, 26, 0, 4 * r)
      return
    }
    const spear = art.name === '寒冰长矛' || art.name === '霜针'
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
    p('disc', c, 0, 3.3, 0, r, 1, r, 0, 0, 0, 'pool')
    p('mist', c, 0, 4, 0, r * 1.5, 1, r * 1.5, 0, 0, 0, 'aura')
    if (art.name === '连锁治疗' || art.name === '导电水链') {
      const heal = art.name === '连锁治疗'
      const u = (clock - f.born) % 350 / 350
      const radius = r * Math.sqrt(u)
      p('mist', heal ? '#76ffae' : '#7acfff', 0, 5, 0, radius, 1, radius, 0, 0, 0, 'foam')
      for (const target of bodies) {
        if (!(f.hits[target.id]! > clock)) continue
        const phi = dir(f, target), length = dist(f, target)
        let last: Pt = f
        for (let i = 1; i <= 12; i++) {
          const v = i / 12
          const wave = heal ? Math.sin(v * tau - u * tau) : Math.sin(i * 22 + Math.floor(t * 18))
          const q = along(along(f, phi, length * v), phi + Math.PI / 2, 14 * wave * Math.sin(Math.PI * v))
          trace(a, g, last, q, heal ? '#68ffb0' : '#ac89ff', 8, 17, 'shine')
          trace(a, g, last, q, light, 2, 18)
          if (Math.abs(u - v) < .06) glow(a.local(q.x, g(q), q.y), c, 0, 20, 0, 33)
          last = q
        }
        glow(a.local(target.x, g(target), target.y), c, 0, 10 + 50 * u, 0, 64 * (1 - u))
      }
      return
    }
    signature(a, g, f, t, age, c)
    if (['重力井', '蒸汽云', '火焰环', '雷击术', '雷暴领域', '生命之泉', '潮汐冲击', '逆潮'].includes(art.name)) return
    for (let i = 0; i < 26; i++) {
      const z = art.life < 400 ? Math.min(age, 1) : (t + i * 0.618) % 1,
        q = along(f, i * 1.83, r * (0.25 + 0.72 * z))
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
    // Each stone lifts on its own, accelerates inward, then drops into the well.
    const elapsed = k * f.a.life / 1000
    p('disc', '#23162b', 0, 4, 0, 37, 1, 37)
    for (let i = 0; i < 23; i++) {
      const u = (elapsed * .94 + i * .618) % 1
      const theta = i * 2.4
      const d = (.74 + .22 * Math.sin(i * 8)) * r * (1 - u ** 3)
      const h = 6 + (36 + 27 * Math.cos(i)) * Math.sin(u * Math.PI)
      const size = (7 + i % 6) * Math.sin(Math.PI * u) ** .5
      const x = Math.sin(theta) * d, z = Math.cos(theta) * d
      p('rock', i % 4 ? '#684450' : '#de8849', x, h, z, size, size * 1.4, size, theta, u * 3)
      p('mist', '#160f21', x, 4, z, size * 2, 1, size * 2, 0, 0, 0, 'shade')
    }
    glow(p, c, 0, 14, 0, 49 + 24 * Math.sin(elapsed * 7))
  } else if (name === '雷暴领域' || name === '雷击术') {
    lightning(a, g, f, k * f.a.life)
  } else if (name === '蒸汽云') {
    for (let i = 0; i < 14; i++) {
      const u = (i * 0.618 + t * 0.56) % 1,
        q = along(f, i * 1.93, r * (0.4 + u * 0.44))
      const size = (48 + 38 * u) * Math.sin(u * Math.PI)
      a.put('halo', u < .3 ? '#ffc098' : '#dffaff', q.x + u * 22, g(q) + u * 70, q.y, size, size * 1.2, 1, 0, i + u * 1.5, -.94, 'steam')
    }
  } else if (name === '陨石' || name === '遗迹烈焰') {
    glow(p, '#ff7632', 0, 21, 0, 195 * (1 - k) ** 2)
    for (let i = 0; i < 15; i++) {
      const q = along(f, i * 2.4, r * Math.sqrt(k))
      const size = 56 * Math.sin(k * Math.PI)
      a.put('halo', '#ba9286', q.x, g(q) + 20 * k, q.y, size, size * .72, 1, 0, i, -.92, 'steam')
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
  } else if (name === '逆潮' || name === '潮汐冲击' || name === '生命之泉') {
    const spring = name === '生命之泉'
    for (let i = 0; i < 3; i++) {
      const crest = (k * (spring ? 1 : 5) + i / 3) % 1
      const radius = r * (name === '逆潮' ? 1 - k : crest) * 1.13
      p('mist', spring ? '#85ffcb' : '#7ceaff', 0, 5 + i * 3, 0, radius, 1, radius, i * 2, 0, 0, 'foam')
    }
    if (spring) {
      for (let i = 0; i < 36; i++) {
        const u = (k * 1.45 + (i % 6) / 6) % 1
        const theta = Math.floor(i / 6) * tau / 6
        const d = u * r * .84, h = 4 + 310 * u * (1 - u)
        const w = 8 * Math.sin(Math.PI * k)
        glow(p, i % 2 ? '#51ffc3' : '#83eaff', Math.sin(theta) * d, h, Math.cos(theta) * d, w * 2.6)
        p('drop', '#baffec', Math.sin(theta) * d, h, Math.cos(theta) * d, w * .42, w, w * .42, theta, 0, u * Math.PI, 'fire')
      }
    }
  } else if (name === '火焰环' || name === '熔壳爆裂') {
    const burst = name === '熔壳爆裂'
    for (let i = 0; i < 28; i++) {
      const u = burst ? k : Math.min(1, k * 15)
      const theta = i * tau / 28
      const q = along(f, theta, r * .92 * Math.sqrt(u))
      const h = (28 + 13 * Math.sin(t * 11 + i * 9)) * (burst ? 1 - k : Math.min(1, (1 - k) * 9))
      a.put('halo', '#ffad54', q.x, g(q) + h * .65, q.y, 33, h * 1.65, 1, 0, .25 * Math.sin(theta), -.76, 'plume')
    }
  } else if (name === '生命屏障') {
    for (let i = 0; i < 24; i++) {
      const theta = i * tau / 24
      const q = along(f, theta, r * .94)
      const growth = Math.min(1, Math.max(0, k * 12 - (i % 4) * .15), (1 - k) * 12)
      const h = growth * (34 + 9 * Math.sin(t * 2 + i))
      const vine = a.local(q.x, g(q), q.y, Math.PI / 2 - theta)
      vine('cap', '#24775c', 0, 0, 0, 3, h * 1.45, 3)
      for (const sign of [-1, 1])
        vine('leaf', '#58e699', sign * h * .32, h * .78, 0, 9 * growth, h * .73, 4, 0, -sign * .64, .18, 'pool')
      if (i % 3 === 0) glow(vine, '#aaff9d', 0, h * 1.46, 0, 23 * growth)
    }
  }
}
