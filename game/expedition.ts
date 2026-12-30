import { art, channel, specials } from './magic'
import { body, activate, effects } from './battle'
import { move, open, enter, stage, randomStream, regionCount } from './map'
import { gear, mods, stock } from './items'
import {
  along,
  dist,
  dir,
  point,
  living,
  gathering,
  inside,
  type Body,
  type Pulse,
  type Hit,
  type RoomState,
  type Chamber,
} from './shared'

const stats: Record<string, [number, number, number, number]> = {
  追击者: [78, 94, 25, 1],
  射手: [59, 66, 23, 2],
  守卫: [120, 58, 31, 3],
  钻地兽: [105, 120, 24, 3],
  高台术士: [85, 0, 23, 4],
  霜蛾: [54, 86, 22, 2],
  熔甲蟹: [126, 70, 29, 3],
  潮灵: [76, 62, 24, 2],
  首领: [1600, 68, 58, 0],
}
export function roster(r: Chamber, roll: () => number) {
  let budget = 8 + 3 * (r.count - 1) - (r.elite ? 3 : 0)
  const names: string[] = []
  if (r.feature.kind === '高台') {
    names.push('高台术士')
    budget -= 4
  }
  while (budget > 0) {
    const choices = ['追击者', '射手', '守卫', '钻地兽', '霜蛾', '熔甲蟹', '潮灵'].filter((k) => stats[k]![3] <= budget)
    const name = choices[Math.floor(roll() * choices.length)]!
    names.push(name)
    budget -= stats[name]![3]
  }
  return names
}
function spawn(s: RoomState, r: Chamber, kind: string, elite = false) {
  const [hp, , radius] = stats[kind]!
  const max = Math.round(hp * (kind === '首领' ? 1 + 0.6 * (r.count - 1) : elite ? 1.6 : 1))
  for (let k = 0; k < 96; k++) {
    const pos =
      kind === '高台术士'
        ? point(r.feature)
        : kind === '首领'
          ? point(r)
          : along(r, k * 2.4 + r.count + s.units.length + r.w, Math.min(r.w, r.h) * (0.19 + 0.05 * (k % 5)))
    if (
      kind !== '高台术士' &&
      (!open(s, pos, radius, s.current, true) ||
        living(s).some((p) => dist(p, pos) < (k < 48 ? 260 : 80)) ||
        s.units.some((u) => dist(u, pos) < radius + u.r))
    )
      continue
    s.units.push({
      ...body('e' + ++s.serial, kind, pos, s.current, max, radius),
      elite,
      until: s.clock + 320,
      transition: s.clock + 1500,
    })
    return
  }
}
function decide(s: RoomState, u: Body, dt: number) {
  const now = s.clock
  if (u.job || u.expires || u.flags.冻! > now) return
  const p = living(s).sort((a, b) => dist(u, a) - dist(u, b))[0]
  if (!p) return
  const d = dist(p, u),
    speed = stats[u.kind]![1] * (u.flags.冰! > now ? 0.55 : 1)
  const walk = (distance: number) => move(s, u, along(u, u.angle, distance), speed * dt)
  const cast = (a: ReturnType<typeof art>, target = point(p)) => {
    u.job = { code: '', a, target, at: now + a.cast }
  }
  if (u.dash) {
    const start = point(u)
    move(s, u, u.dash, 630 * dt, true)
    for (const hero of living(s))
      if (dist(hero, u) < u.r + hero.r && !(hero.flags.撞! > now)) {
        hero.flags.撞 = now + 1100
        s.fx.push({
          id: ++s.serial,
          owner: u.id,
          enemy: true,
          ...point(hero),
          only: hero.id,
          a: art('冲锋', '冲击', 0, 0, 0, 18, 100, { 岩: 22 }),
          angle: u.angle,
          born: now,
          travel: 0,
          hits: {},
          lines: [],
        })
        break
      }
    if (dist(u, u.dash) < 5 || dist(start, u) < 1) {
      delete u.dash
      u.until = now + 2000
    }
    return
  }
  u.angle = dir(u, p)
  if (u.kind === '钻地兽') {
    if (u.underground) {
      if (now >= u.transition!) {
        u.underground = false
        u.transition = now + 3300
        cast(art('扑击', '冲击', 800, 600, 0, 86, 180, { 岩: 16 }), point(u))
      } else if (d > 8) walk(100)
      return
    }
    if (now >= u.transition!) {
      u.underground = true
      u.transition = now + 2400
    }
    return
  }
  if (u.kind === '守卫' && now >= u.transition!) {
    u.flags.举盾 = now + 2000
    u.guardHits = 0
    u.transition = now + 4300
  }
  if (u.kind === '首领') {
    if (now < u.until) return
    const phase = (u.cycle ?? 0) % 3
    if (!phase && d > 153 && d < 300) {
      walk(100)
      return
    }
    if (!phase && d <= 153) cast(art('重锤', '爪', 800, 1500, 150, 125, 180, { 岩: 18 }, {}, 100))
    else if (phase === 2) cast(art('遗迹烈焰', '冲击', 1200, 1500, 1500, 95, 180, { 火: 20 }, { 火: 55 }))
    else cast(art('冲锋', '突进', 1100, 1500, 620, 58), along(u, u.angle, Math.min(620, d + 120)))
    u.cycle = (phase === 0 && d > 153 ? 2 : phase + 1) % 3
    return
  }
  if (u.kind === '高台术士') {
    if (now >= u.until) cast(art('星火', '冲击', 1200, 2800, 1800, 90, 180, { 火: 18 }))
    return
  }
  if (u.kind === '霜蛾') {
    if (d > 380) walk(100)
    else if (now >= u.until) {
      cast(art('霜针', '飞弹', 550, 1350, 480, 11, 1800, { 冰: 8 }, { 冰: 42 }, 0, 330))
      u.cycle = 1 - (u.cycle ?? 0)
    } else {
      const turn = (u.cycle ? 1 : -1) * (d < 180 ? 2.3 : 1.3)
      move(s, u, along(u, u.angle + turn, 100), speed * dt)
    }
    return
  }
  if (u.kind === '熔甲蟹') {
    if (d > 145) walk(100)
    else if (now >= u.until)
      cast(art('熔壳爆裂', '冲击', 980, 1750, 0, 159, 220, { 火: 15 }, { 火: 42 }, 120), point(u))
    return
  }
  if (u.kind === '潮灵') {
    if (d > 455) walk(100)
    else if (now >= u.until)
      cast(art('逆潮', '冲击', 1050, 1950, 460, 114, 240, { 水: 7 }, { 水: 100 }, -155))
    else if (d < 210) walk(-100)
    return
  }
  if (u.kind === '射手') {
    if (d <= 390 && now >= u.until)
      cast(art('雷纹弹', '飞弹', 675, 990, 410, 13, 2400, { 雷: 9 }, { 雷: 45 }, 0, 260))
    else if (Math.abs(d - 245) > 8) walk(Math.sign(d - 245) * 100)
    return
  }
  const guard = u.kind === '守卫'
  if (d > (guard ? 120 : 74)) walk(100)
  else if (now >= u.until)
    cast(
      guard
        ? art('守卫震波', '爪', 805, 1170, 115, 86.4, 180, { 岩: 15 }, {}, 90)
        : art('岩爪', '爪', 470, 805, 68, 86, 160, { 岩: 10 }, {}, 45),
    )
}
function nextRoom(s: RoomState) {
  const i = ++s.current,
    r = s.rooms[i]!
  s.fx = s.fx.filter((f) => !f.enemy && channel(f.a))
  s.units = []
  s.drops = []
  s.stock = []
  Object.values(s.party).forEach((p, j) => {
    if (p.online) p.room = i
    else enter(s, p, j)
  })
  r.active = true
  r.participants = living(s).map((p) => p.id)
  r.count = r.participants.length
  if (r.label === '首领') {
    spawn(s, r, '首领')
    return
  }
  const roll = randomStream(s, i, 73),
    names = roster(r, roll)
  if (names.length >= 3 && roll() < 0.5) {
    r.reserves = names.splice(Math.ceil((names.length * 2) / 3))
    r.next = s.clock + 6000
  }
  names.forEach((kind, j) => spawn(s, r, kind, r.elite && !j))
}
function encounter(s: RoomState) {
  const r = s.rooms[s.current]!,
    now = s.clock
  if (!living(s).length) {
    s.mode = 'lost'
    return
  }
  if (!r.lock && Object.values(s.party).every((p) => !p.online || inside(p, r, p.r))) r.lock = true
  if (r.done) {
    const group = gathering(s)
    if (r.openedAt === undefined && group.ready === group.total) r.openedAt = now
    if (r.openedAt !== undefined && living(s).some((p) => inside(p, s.rooms[s.current + 1]!, p.r)))
      nextRoom(s)
    return
  }
  const foes = s.units.filter((u) => !u.expires && u.hp)
  const boss = r.label === '首领'
  if (boss) {
    const chief = foes.find((u) => u.kind === '首领')
    if (chief) {
      if (r.phase === 1 && chief.hp <= chief.max / 2) {
        r.phase = 2
        for (let i = 0; i < r.count; i++) spawn(s, r, '追击者')
      }
      return
    }
  } else {
    if (r.reserves.length) {
      if (!foes.length) r.next = Math.min(r.next, now + 800)
      if (now >= r.next) {
        for (const name of r.reserves) spawn(s, r, name)
        r.reserves = []
        r.next = 0
      }
      return
    }
    if (foes.length) return
  }
  r.active = false
  r.done = true
  s.fx = s.fx.filter((f) => !f.enemy)
  s.units = s.units.filter((u) => u.expires)
  const roll = randomStream(s, s.current, 101),
    used: string[] = []
  const count = boss || r.elite || s.current === 1 ? r.count : Math.ceil(r.count / 2)
  for (let i = 0; i < count; i++) {
    const item = gear(s, roll, boss ? '首领' : r.elite ? '精英' : '普通', s.current === 1, used)
    const pos = { x: r.x + (i - (count - 1) / 2) * 94, y: r.y }
    // Temporary player walls should not bury loot.
    for (let j = 0; j < 10 && !open(s, pos, 10, s.current); j++)
      pos.x = r.x + (j % 2 ? 1 : -1) * Math.ceil((j + 1) / 2) * 68
    s.drops.push({ ...pos, item, owner: '', unlock: 0 })
  }
  for (const id of r.participants) s.party[id]!.gold += boss ? 40 : r.elite ? 35 : 25
  if (s.current === 2) stock(s, gathering(s).total, randomStream(s, 2, 153))
  if (boss) s.mode = 'win'
}
const trainingModels = ['追击者', '射手', '守卫', '钻地兽', '高台术士', '霜蛾', '熔甲蟹', '潮灵', '首领']
export function prepareTraining(s: RoomState) {
  s.training = { region: Math.floor(randomStream(s, 0, 533)() * regionCount), targets: Array.from({ length: 3 }, (_, i) => ({ id: '', ready: 0, model: (s.seed + i * 3) % trainingModels.length })) }
  stage(s)
  s.book = Object.keys(specials)
  stock(s, living(s).length, randomStream(s, 0, 71))
  refreshTraining(s)
}

function refreshTraining(s: RoomState) {
  const room = s.rooms[0]!
  s.training!.targets.forEach((slot, i) => {
    if (slot.id && s.units.some(u => u.id === slot.id)) return
    if (slot.id) {
      slot.id = ''
      do {
        slot.model = (slot.model + 1) % trainingModels.length
      } while (s.training!.targets.some(other => other !== slot && other.model === slot.model))
      slot.ready = s.clock + 1500
    }
    if (slot.ready > s.clock) return
    slot.id = 'dummy-' + ++s.serial
    const pos = { x: room.x + (i === 1 ? 90 : 205), y: room.y + (i - 1) * 145 }
    const target = body(slot.id, '稻草人', pos, 0, 200, 26)
    target.model = trainingModels[slot.model]!
    target.angle = Math.PI
    s.units.push(target)
  })
  Object.values(s.party).forEach((p, i) => {
    if (p.hp > 0 || s.clock < p.until) return
    enter(s, p, i)
    p.hp = p.max
    p.flags = {}
    p.meter = {}
  })
}

export function advance(
  s: RoomState,
  now: number,
  feedback: (p: Body, n: number, detail: Hit) => void,
  emit?: (v: Pulse) => void,
) {
  if (s.mode !== 'play' || !Object.values(s.party).some((p) => p.online)) return
  const dt = Math.max(0.001, Math.min(0.15, (now - s.clock) / 1000))
  s.clock = now
  s.units = s.units.filter((p) => p.hp > 0 && (!p.expires || p.expires > now))
  if (s.training) refreshTraining(s)
  for (const u of [...living(s), ...s.units]) {
    for (const key in u.flags) if (u.flags[key]! <= now) delete u.flags[key]
    const p = s.party[u.id]
    if (p?.goal && !(p.flags.冻! > now)) {
      const prev = point(p)
      move(s, p, p.goal, 220 * dt * (1 + Math.min(0.45, (mods(p).迅捷 ?? 0) / 100)) * (p.flags.速 ? 1.7 : 1))
      if (dist(p, p.goal) < 1 || dist(prev, p) < 0.1) delete p.goal
    } else if (!p && u.kind !== '稻草人') decide(s, u, dt)
    const v = Math.hypot(u.vx, u.vy)
    if (v >= 4 && u.kind !== '高台术士') {
      move(s, u, { x: u.x + u.vx, y: u.y + u.vy }, dt * v)
      u.vx *= 0.18 ** dt
      u.vy *= 0.18 ** dt
    } else u.vx = u.vy = 0
    activate(s, u, emit)
  }
  effects(s, dt, feedback)
  if (!s.training) encounter(s)
}
