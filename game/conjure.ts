import { art, channel, type Art } from './magic'
import { along, dir, dist, living, point, type RoomState, type Body, type Pt, type Effect } from './shared'
import { open, randomStream } from './map'

export function pulseAt(s: RoomState, owner: Body, at: Pt, a: Art, delay = 0, angle = owner.angle): Effect {
  const f: Effect = {
    ...point(at),
    owner: owner.id,
    enemy: !s.party[owner.id],
    a: { ...a, delay },
    angle,
    born: s.clock + delay,
    id: ++s.serial,
    travel: 0,
    hits: {},
    lines: [],
  }
  s.fx.push(f)
  return f
}
export function fragments(s: RoomState, p: Body, at: Pt, ice: boolean, delay = 0) {
  for (let i = 0; i < 8; i++)
    pulseAt(
      s,
      p,
      at,
      art(
        ice ? '冰片' : '棘刺',
        '飞弹',
        0,
        0,
        300,
        10,
        950,
        ice ? { 冰: 21 } : { 岩: 7 },
        ice ? { 冰: 55 } : {},
        0,
        350,
      ),
      delay,
      (i * Math.PI) / 4,
    )
}
export function conjure(s: RoomState, p: Body, a: Art, loc: Pt, angle: number) {
  const now = s.clock,
    name = a.name,
    team = living(s)
  if (a.form === '护体') {
    const end = now + a.life
    if (name === '时间缓流')
      for (const u of s.units) {
        if (dist(p, u) < a.r) u.flags.缓流 = end
      }
    if (name === '大地守护') for (const u of team) u.flags.地佑 = end
    if (name === '生命链接')
      for (const u of team) {
        if (dist(p, u) <= a.r) u.flags.链接 = end
      }
    if (name === '时空回溯') {
      const h = p.history?.[0]
      if (h && open(s, h, p.r, p.room)) {
        Object.assign(p, point(h))
        p.hp = Math.min(p.max, h.hp)
      }
    }
    if (name === '寒冰棺椁') p.flags.冰棺 = p.flags.庇 = end
    const k: Record<string, string> = {
      凤凰涅槃: '涅槃',
      元素化身: '化身',
      镜面护盾: '反射',
      荆棘护甲: '荆棘',
    }
    if (k[name]) p.flags[k[name]!] = end
    const flash = pulseAt(s, p, p, art(name, '冲击', 0, 0, 0, 85, 450))
    flash.only = 'visual'
    return true
  }
  if (name === '万雷天牢') {
    const enemies = s.units
      .filter((u) => u.hp && !u.expires)
      .sort((x, y) => dist(x, p) - dist(y, p))
      .slice(0, 5)
    for (const u of enemies) for (let i = 0; i < 3; i++) pulseAt(s, p, u, a, 220 + i * 410).only = u.id
    return true
  }
  if (name === '陨石风暴') {
    for (let i = 0; i < 9; i++)
      pulseAt(
        s,
        p,
        along(loc, 2.4 * i, i % 4 ? a.r * 0.66 : 0),
        { ...a, name: '陨石', r: a.r * 0.55 },
        550 + i * 205,
      )
    return true
  }
  if (name === '天体坠落')
    for (let i = 1; i <= 3; i++)
      pulseAt(s, p, loc, { ...a, name: '余震', hit: { 岩: 44 }, r: a.r + i * 32 }, a.delay + 420 * i)
  if (name === '冰晶爆破') fragments(s, p, loc, true, a.delay)
  if (name === '熔岩裂隙' || name === '雷霆步') {
    const end = name === '雷霆步' ? dist(p, loc) : 560
    for (let i = 65; i <= end; i += 92) {
      const q = along(p, angle, i)
      if (!open(s, q, 0, s.current)) break
      pulseAt(s, p, q, { ...a, form: '场', period: 420 }, name === '雷霆步' ? 0 : i * 0.5)
    }
    return name !== '雷霆步'
  }
  if (name === '地刺牢笼') {
    for (let i = 0; i < 8; i++) {
      const q = along(loc, (i * Math.PI) / 4, a.r + 32)
      if (!open(s, q, 14, p.room, true) || team.some((u) => dist(u, q) < u.r + 28)) continue
      s.units.push({
        ...point(q),
        id: 'w' + ++s.serial,
        kind: '地刺',
        r: 23,
        hp: 60,
        max: 60,
        angle: 0,
        room: p.room,
        vx: 0,
        vy: 0,
        flags: {},
        meter: {},
        armor: [],
        until: 0,
        expires: now + 3200,
      })
    }
  }
  const m = a.mods
  if (m && !channel(a) && Object.keys(a.hit).length && !a.hit.生) {
    const scale =
      a.form === '冲击' && m.余震
        ? m.余震 / 100
        : randomStream(s, s.serial, 97)() < (m.回响 ?? 0) / 100
          ? 0.65
          : 0
    if (scale)
      pulseAt(
        s,
        p,
        a.form === '飞弹' ? p : loc,
        { ...a, hit: Object.fromEntries(Object.entries(a.hit).map(([k, v]) => [k, v * scale])) },
        a.delay + 440,
        angle,
      ).secondary = true
  }
  return false
}
export function touches(f: Effect, q: Pt, r: number) {
  const d = dist(f, q),
    cos = Math.cos(dir(f, q) - f.angle)
  if (f.a.form === '射线')
    return d <= f.a.range && cos >= 0 && d * Math.sqrt(Math.max(0, 1 - cos * cos)) <= r + f.a.r
  if (f.a.form === '喷射') return d <= f.a.range + r && cos > 0.8
  return d <= r + f.a.r
}
export function evolve(s: RoomState, f: Effect, owner: Body | undefined, dt: number, added: Effect[]) {
  const a = f.a,
    age = s.clock - f.born
  if (a.name === '积水' && s.weather?.kind === '雪') {
    a.name = '冰面'
    a.charge = { 冰: 50 }
  }
  if (a.form === '场' && a.speed) {
    const q = along(f, f.angle, a.speed * dt)
    if (open(s, q, 0, s.current, true)) Object.assign(f, q)
  }
  if (a.name === '追踪火种' || (a.name === '冰刃回旋' && f.travel >= a.range / 2)) {
    const target =
      a.name === '追踪火种'
        ? s.units
            .filter((u) => !u.expires && !u.underground && u.hp)
            .sort((x, y) => dist(f, x) - dist(f, y))[0]
        : owner
    if (target) {
      f.angle = dir(f, target)
      if (target === owner && dist(f, target) < 22) a.life = 0
    }
  }
  if (a.name === '凤凰冲击' && (f.hits.trail ?? 0) <= s.clock) {
    f.hits.trail = s.clock + 180
    added.push({
      ...point(f),
      owner: f.owner,
      enemy: f.enemy,
      id: ++s.serial,
      secondary: true,
      angle: 0,
      born: s.clock,
      travel: 0,
      lines: [],
      hits: {},
      a: art('火迹', '场', 0, 0, 0, 52, 1400, { 火: 7 }, { 火: 30 }),
    })
  }
  if (
    a.name === '龙卷风' ||
    a.name === '熔岩裂隙' ||
    a.name === '毒雾' ||
    a.name === '积水' ||
    a.name === '重力井' ||
    a.name === '海啸' ||
    a.name === '星涡' ||
    a.name === '镜面'
  ) {
    for (const g of s.fx) {
      if (g === f || g.born > s.clock || !g.a.life || !touches(g, f, a.r)) continue
      if (g.a.form === '飞弹' && ['重力井', '星涡', '海啸', '镜面'].includes(a.name)) {
        if (a.name !== '镜面') g.angle = a.name === '海啸' ? f.angle : dir(g, f)
        if (a.name === '镜面' && !f.hits[g.id]) {
          f.hits[g.id] = 1
          g.angle = Math.PI - g.angle + 0.5
        }
      }
      if (a.name === '毒雾' && (g.a.name === '龙卷风' || g.a.hit.火)) a.life = 0
      if (a.name === '积水' && g.a.hit.冰) {
        a.name = '冰面'
        a.charge = { 冰: 50 }
      }
      if (a.name === '积水' && g.a.hit.雷 && !g.enemy && !(f.hits.spark! > s.clock)) {
        f.hits.spark = s.clock + 900
        const chief = s.units.find((u) => u.model === '深海吞噬者' && u.underground)
        if (chief) {
          chief.underground = false
          chief.until = s.clock + 1400
        }
        added.push({
          ...point(f),
          id: ++s.serial,
          owner: g.owner,
          enemy: false,
          secondary: true,
          angle: 0,
          born: s.clock,
          travel: 0,
          hits: {},
          lines: [],
          a: art('电涌', '冲击', 0, 0, 0, a.r, 310, { 雷: 26 }, { 雷: 65 }),
        })
      }
      if (a.name === '熔岩裂隙' && g.a.hit.水 && owner) {
        a.name = '蒸汽云'
        a.life = age + 950
        a.hit = { 火: 6 }
        if (open(s, f, 24, s.current, true) && !living(s).some((u) => dist(u, f) < 90))
          s.units.push({
            ...point(f),
            kind: '凝岩',
            id: 'w' + ++s.serial,
            r: 21,
            hp: 70,
            max: 70,
            room: s.current,
            vx: 0,
            vy: 0,
            angle: 0,
            flags: {},
            meter: {},
            armor: [],
            until: 0,
            expires: s.clock + 2000,
          })
      }
      if (a.name !== '龙卷风' || g.enemy || g.a.name === '龙卷风') continue
      const element = ['火', '冰', '雷'].find((k) => g.a.hit[k])
      if (!element || f.imbue?.includes(element) || (f.imbue?.length ?? 0) >= (a.mods?.风暴核心 ? 2 : 1))
        continue
      f.imbue = (f.imbue ?? '') + element
      a.hit = { ...a.hit, [element]: 13 }
      a.charge = { ...a.charge, [element]: 55 }
      if (element === '火') a.r *= 1.22
    }
    if (f.imbue && (f.hits.burst ?? 0) <= s.clock) {
      f.hits.burst = s.clock + 680
      if (f.imbue.includes('冰'))
        for (let i = 0; i < 4; i++)
          added.push({
            ...f,
            id: ++s.serial,
            secondary: true,
            hits: {},
            born: s.clock,
            angle: i * 1.57 + age / 500,
            a: art('冰片', '飞弹', 0, 0, 300, 10, 950, { 冰: 13 }, { 冰: 45 }, 0, 350),
          })
      if (f.imbue.includes('雷')) {
        const u = s.units.find((x) => x.hp && !x.expires && dist(f, x) < 280)
        if (u)
          added.push({
            ...f,
            ...point(u),
            id: ++s.serial,
            secondary: true,
            hits: {},
            only: u.id,
            born: s.clock,
            lines: [point(f), point(u)],
            a: art('雷击', '冲击', 0, 0, 0, 32, 250, { 雷: 24 }),
          })
      }
    }
  }
}
