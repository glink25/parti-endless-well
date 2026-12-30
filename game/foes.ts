import { art, specials, base, type Art } from './magic'
import { along, dist, point, type RoomState, type Body, type Pt, type Mage } from './shared'
import { move, open } from './map'
import { pulseAt } from './conjure'
import { body } from './battle'

export const families = [
  ['荆棘幼兽', '孢子菇', '森林祭司', '木甲巨人'],
  ['水泡妖', '雷鳗', '镜像术士', '深渊吞噬者'],
  ['日轮骑士', '棱镜守卫', '虚空行者', '星辰祭司'],
]
export const traits = ['熔火', '冰封', '分裂', '雷鸣', '吸血', '结界', '狂暴', '传送', '引力', '复仇']
export function summon(s: RoomState, kind: string, q: Pt, hp: number, r = 25) {
  const u = body('e' + ++s.serial, kind, q, s.current, hp, r)
  u.until = s.clock + 900
  s.units.push(u)
  return u
}
export function eliteTurn(s: RoomState, u: Body, p: Mage) {
  if (!u.traits || u.traitAt! > s.clock) return
  u.traitAt = s.clock + 3300
  for (const k of u.traits)
    switch (k) {
      case '结界':
        for (const b of s.units) if (b !== u && dist(b, u) < 330) b.flags.结界 = s.clock + 3200
        break
      case '传送': {
        const q = along(p, p.angle + Math.PI, 180)
        if (open(s, q, u.r, u.room, true)) Object.assign(u, q)
        break
      }
      case '冰封':
        pulseAt(s, u, u, art('霜环', '冲击', 0, 0, 0, 175, 350, { 冰: 10 }, { 冰: 95 }), 650)
        break
      case '雷鸣':
        pulseAt(s, u, p, art('落雷', '冲击', 0, 0, 0, 95, 350, { 雷: 13 }), 890)
        break
      case '引力':
        pulseAt(s, u, u, art('引力', '场', 0, 0, 0, 290, 1200, { 岩: 2 }, {}, -440), 550)
        break
    }
}
function copyAttack(p: Mage) {
  const a = base(p.lastSpell || '岩火')
  return {
    ...a,
    cast: 1050,
    rest: 1650,
    hit: Object.fromEntries(
      Object.entries(a.hit).map(([k, v]) => [k, Math.min(a.period ? 5 : 13, v * 0.48)]),
    ),
    life: Math.min(a.life, 2100),
  }
}
export function tactics(s: RoomState, u: Body, p: Mage, dt: number) {
  const r = s.rooms[s.current]!,
    now = s.clock,
    k = u.model ?? u.kind,
    d = dist(u, p),
    hard = r.phase === 2
  const walk = (speed: number) => move(s, u, p, speed * dt)
  const job = (a: Art, q: Pt = p, code = '') => {
    u.job = { code, a, target: point(q), at: now + a.cast }
  }
  const slam = (name: string, element: string, radius: number, damage: number, force = 0, q: Pt = p) =>
    job(
      art(
        name,
        '冲击',
        940,
        hard ? 840 : 1360,
        1500,
        radius,
        300,
        { [element]: damage },
        { [element]: 60 },
        force,
      ),
      q,
    )
  const zone = (name: string, key: string, radius: number, life: number, damage: number, push = 0) =>
    art(name, '场', 950, 1600, 1400, radius, life, { [key]: damage }, { [key]: 28 }, push)
  const charge = () => job(art('冲锋', '突进', 850, 900, 900, u.r), along(u, u.angle, Math.min(d + 220, 920)))
  const allies = s.units.filter((x) => x.hp && !x.expires && x !== u)
  const ready = now >= u.until
  if (u.kind !== '首领') {
    if (k === '生命树' || k === '星核' || k === '镜面晶体') return
    if (k === '巢穴' || k === '孢子囊') {
      if (ready) {
        if (allies.length < 16) summon(s, '追击者', u, 48, 19)
        u.until = now + 4100
      }
      return
    }
    if (k === '触手') {
      if (ready) slam('触手拍击', '水', 102, 13, 170)
      return
    }
    if (!families.some((list) => list.includes(k))) return
    const reach = ['木甲巨人', '荆棘幼兽', '深渊吞噬者', '棱镜守卫'].includes(k)
      ? 118
      : k === '雷鳗'
        ? 245
        : 505
    if (d > reach && k !== '虚空行者' && k !== '日轮骑士') {
      walk((k === '荆棘幼兽' ? 155 : k === '雷鳗' ? 200 : 75) * (u.flags.冰 ? 0.45 : 1))
      return
    }
    if (!ready) return
    switch (k) {
      case '荆棘幼兽':
        job(art('撕咬', '爪', 450, 900, 120, 95, 200, { 岩: 10 }))
        break
      case '木甲巨人':
        job(art('横扫', '爪', 980, 1380, 165, 185, 200, { 岩: 19 }, {}, 180))
        break
      case '孢子菇':
        job(zone('毒雾', '火', 112, 4100, 4))
        break
      case '森林祭司':
      case '星辰祭司':
        for (const b of allies)
          if (dist(u, b) < 400) {
            if (k === '森林祭司') b.hp = Math.min(b.max, b.hp + 18)
            else b.flags.结界 = now + 1950
          }
        if (k === '森林祭司') job(zone('藤蔓', '岩', 90, 1800, 3, -210))
        else slam('落星', '火', 104, 16)
        break
      case '水泡妖':
        slam('囚泡', '水', 82, 6)
        break
      case '雷鳗': {
        const pool = s.fx.find((f) => f.a.name === '积水' && dist(f, p) < 360)
        if (pool && open(s, pool, u.r, u.room, true)) Object.assign(u, point(pool))
        slam('电涌', '雷', 135, 12)
        break
      }
      case '镜像术士':
        job(copyAttack(p), p, p.lastSpell ?? '岩火')
        break
      case '日轮骑士':
        charge()
        break
      case '虚空行者': {
        const q = along(p, p.angle + Math.PI, 72)
        if (open(s, q, u.r, u.room, true)) Object.assign(u, q)
        u.flags.隐身 = now + 430
        slam('背刺', '岩', 94, 17)
        break
      }
      default:
        slam('碎甲', '岩', 135, 14, 130, u)
    }
    return
  }
  if (u.underground) {
    if (now < u.transition!) return
    u.underground = false
  }
  if (!ready) {
    if (((k === '古树之心' && hard) || k === '潮汐典狱长') && d > 140) walk(hard ? 108 : 48)
    return
  }
  const n = u.cycle ?? 0
  u.cycle = n + 1
  const anchors = allies.filter((b) => ['生命树', '星核', '触手', '孢子囊'].includes(b.kind))
  const ring = (kind: string, count: number, radius: number, hp: number) => {
    for (let i = 0; i < count; i++) summon(s, kind, along(r, (i * Math.PI * 2) / count + 0.6, radius), hp)
  }
  const spread = (count: number) => {
    for (let i = 0; i < count; i++)
      pulseAt(
        s,
        u,
        u,
        art('星火', '飞弹', 0, 0, 1150, 13, 3900, { 火: 12 }, { 火: 50 }, 0, 305),
        680,
        u.angle + (i * Math.PI * 2) / count,
      )
  }
  switch (k) {
    case '古树之心':
      if (!n) ring('生命树', 3, 320, 110)
      u.hp = Math.min(u.max, u.hp + anchors.length * 19)
      if (n % 3 === 1) job(art('枝干横扫', '爪', 960, 970, 280, 175, 260, { 岩: 21 }, {}, 230))
      else if (n % 3 === 2) {
        spread(10)
        slam('根须', '岩', 100, 15)
      } else job(zone('荆棘', '岩', 134, 10500, 5, -80))
      break
    case '狂角兽王':
      if (!n)
        for (let i = 0; i < 4; i++) {
          const wall = summon(s, '岩墙', along(r, 0.78 + i * 1.57, 430), 200, 26)
          wall.expires = now + 300000
        }
      if (n % (hard ? 4 : 2) === 1) slam('践踏', '岩', 240, 20, 240, u)
      else charge()
      break
    case '孢母女王':
      if (anchors.length < 3)
        for (let i = 0; i < (hard ? 3 : 1); i++) summon(s, '孢子囊', along(u, n * 2.4 + i * 2.09, 158), 72)
      if (n % 2) spread(hard ? 14 : 9)
      job(zone('毒雾', '火', hard ? 155 : 120, 8200, 5))
      break
    case '深海吞噬者':
      if (!anchors.length && n % 3 === 0) ring('触手', hard ? 3 : 1, 340, 130)
      if (n % 3 === 1) {
        u.underground = true
        u.transition = now + 3300
        u.until = now + 1000
        for (let i = -1; i <= 1; i++)
          pulseAt(s, u, { x: r.x + i * 420, y: r.y }, zone('积水', '水', hard ? 315 : 238, 6800, 1), 780)
      } else slam(n % 3 ? '吞噬' : '水柱', '水', 160, 19, n % 3 ? -1200 : 330)
      break
    case '镜湖双生': {
      const other = allies.find((b) => b.kind === '首领')
      const side = ((u.guardHits ?? 0) + Math.floor(n / 2)) % 2
      delete u.flags.折射
      delete u.flags.吸收
      u.flags[side ? '折射' : '吸收'] = now + 5500
      if (!side && other && n % 2 === 0) {
        const q = point(other)
        Object.assign(other, point(u))
        Object.assign(u, q)
        pulseAt(s, u, r, zone('镜面', '冰', 90, 4200, 2), 700)
        if (hard && !allies.some((b) => b.kind === '镜像术士')) summon(s, '镜像术士', along(r, n, 350), 95)
      }
      if (side) job(art('寒光', '射线', 1020, 1280, 980, 18, 900, { 冰: 4 }, { 冰: 33 }))
      else slam('天雷', '雷', 112, 16)
      break
    }
    case '潮汐典狱长':
      if (n % 2 === 0)
        for (let i = -1; i <= 1; i++)
          pulseAt(
            s,
            u,
            { x: r.x + i * 285, y: r.y },
            zone('激流', '水', 168, 3900, 2),
            700,
            n % 4 ? 1.57 : -1.57,
          )
      if (!hard && !u.flags.断链 && n % 2 === 0) slam('锁链', '岩', 125, 12, -1450)
      else if (hard && n % 2) charge()
      else slam('巨浪', '水', 182, 21, 340)
      break
    case '太阳熔炉':
      u.meter.热 = (u.meter.热 ?? 0) + 25
      if (u.meter.热 >= 100) {
        job(art('过热', '冲击', 1800, 2400, 0, 1550, 360, { 火: 36 }), r)
      } else {
        for (let i = 0; i < (hard ? 4 : 2); i++)
          pulseAt(
            s,
            u,
            u,
            art('日光', '射线', 0, 0, 1060, 16, 1800, { 火: 4 }, { 火: 25 }),
            850,
            u.angle + (Math.PI * i) / (hard ? 2 : 1),
          )
        job(zone('熔池', '火', 122, 13000, 6))
      }
      break
    case '星界编织者':
      if (!n) ring('星核', 3, 335, 135)
      if (!n || anchors.length)
        for (const b of s.units.filter((x) => x.kind === '星核'))
          pulseAt(s, u, b, zone('星涡', '雷', 205, 3550, 3, hard && n % 2 ? 390 : -390), 440, n)
      if (n % 2) job(art('虚空射线', '射线', 1120, 1360, 1300, 18, 1100, { 雷: 5 }))
      else slam('星陨', '岩', 140, 22)
      break
    case '井底之王': {
      const code = n % 2 ? p.lastSpell || '岩火' : ['火水', '雷火火雷', '岩冰'][n % 3]!
      if (n % 3 === 0) {
        if (n % 9 === 6)
          for (let i = -1; i <= 1; i++)
            pulseAt(s, u, along(p, 1.57, i * 215), zone('熔池', '火', 112, 4300, 5), 1050)
        else s.weather = { kind: n % 2 ? '雪' : '雨', next: now + 500, end: now + 5400 }
      }
      if (hard) pulseAt(s, u, p, { ...specials.火水!, life: 1800, hit: { 火: 5 } }, 1250)
      if (u.hp < u.max * 0.24) spread(12)
      job(
        n % 2
          ? copyAttack(p)
          : {
              ...base(code),
              cast: 1150,
              rest: hard ? 550 : 1150,
              hit: code === '岩冰' ? { 冰: 17 } : code === '火水' ? { 火: 5 } : { 雷: 7 },
            },
        p,
        code,
      )
      break
    }
  }
}
