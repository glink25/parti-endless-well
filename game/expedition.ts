import { families, traits, eliteTurn, tactics, summon } from './foes'
import { floors, hasVendor } from './shared'
import { pulseAt } from './conjure'
import { stagger } from './battle'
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
for (const family of families)
  family.forEach(
    (k, i) =>
      (stats[k] = (
        [
          [65, 128, 22, 2],
          [82, 95, 23, 2],
          [110, 70, 25, 3],
          [157, 63, 32, 4],
        ] as const
      )[i]!.slice() as [number, number, number, number]),
  )
export function roster(r: Chamber, roll: () => number) {
  let budget = 8 + 2 * (r.floor ?? 0) + 3 * (r.count - 1) - (r.elite ? 3 : 0)
  const names: string[] = []
  if (r.feature.kind === '高台') {
    names.push('高台术士')
    budget -= 4
  }
  const local = families[r.floor ?? 0]!
  const fixed = r.encounter === '狩猎' ? [local[0]!, local[1]!] : [local[Math.floor(roll() * local.length)]!]
  for (const k of fixed) {
    names.push(k)
    budget -= stats[k]![3]
  }
  if (r.encounter === '兽潮') budget += 3
  if (r.encounter === '狩猎') budget -= 3
  while (budget > 0) {
    const choices = ['追击者', '射手', '守卫', '钻地兽', '霜蛾', '熔甲蟹', '潮灵', ...local, ...local]
      .filter((k) => r.encounter !== '兽潮' || stats[k]![3] <= 2)
      .filter((k) => stats[k]![3] <= budget)
    const name = choices[Math.floor(roll() * choices.length)]!
    names.push(name)
    budget -= stats[name]![3]
  }
  if (r.encounter === '双精英' && names.length < 2) names.push('守卫')
  if (r.encounter === '精英护卫' && names.length < 2) names.push('追击者')
  return names
}
function discover(s: RoomState, kind: string) {
  if (!s.monsters.includes(kind)) s.monsters.push(kind)
}
function spawn(s: RoomState, r: Chamber, kind: string, elite = false) {
  const [hp, , radius] = stats[kind]!
  const max = Math.round(
    hp *
      (kind === '首领'
        ? (1 + 0.6 * (r.count - 1)) * (1 + s.level * 0.42)
        : (elite ? 1.6 : 1) * (1 + s.level * 0.28)),
  )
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
    const model = kind === '首领' ? r.encounter : undefined
    discover(s, model ?? kind)
    const roll = randomStream(s, s.serial, 290)
    const options = [...traits].filter(
      (k) => kind !== '高台术士' || !['传送', '分裂', '熔火', '狂暴'].includes(k),
    )
    const affixes: string[] = []
    if (elite) {
      const count = 1 + (s.level === 2 || (s.level === 1 && roll() < 0.5) ? 1 : 0)
      while (affixes.length < count) {
        const next = options.splice(Math.floor(roll() * options.length), 1)[0]!
        if ((next === '传送' && affixes.includes('引力')) || (next === '引力' && affixes.includes('传送')))
          continue
        affixes.push(next)
      }
    }
    s.units.push({
      ...body('e' + ++s.serial, kind, pos, s.current, max, radius),
      elite,
      model,
      traits: elite ? affixes : undefined,
      until: s.clock + 320,
      transition: s.clock + 1500,
    })
    return
  }
}
function decide(s: RoomState, u: Body, dt: number) {
  const now = s.clock
  if (u.job || u.expires || u.flags.失衡 || u.flags.冻 || u.flags.浮空 || u.flags.水泡) return
  const p = living(s).sort((a, b) => dist(u, a) - dist(u, b))[0]
  if (!p) return
  eliteTurn(s, u, p)
  if (u.flags.缓流) dt *= 0.4
  if (u.flags.冰 && u.kind === '首领') dt *= 0.55
  if (u.flags.复仇 || (u.traits?.includes('狂暴') && u.hp < u.max * 0.4)) dt *= 1.65
  const d = dist(p, u),
    speed = (stats[u.kind]?.[1] ?? 0) * (u.flags.冰! > now ? 0.55 : 1)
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
      if (dist(start, u) < 1 && (u.model === '狂角兽王' || u.kind === '日轮骑士')) {
        const wall = s.units.find((w) => w.expires && dist(w, u) < u.r + 103)
        if (wall) wall.hp = 0
        stagger(s, u, 100)
      }
      delete u.dash
      u.until = now + (u.model === '狂角兽王' ? 320 : 1150)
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
  if (u.kind === '首领' || !stats[u.kind] || families.some((list) => list.includes(u.kind))) {
    tactics(s, u, p, dt)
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
    delete p.history
    if (p.online) p.room = i
    else enter(s, p, j)
  })
  delete s.weather
  r.active = true
  r.participants = living(s).map((p) => p.id)
  r.count = r.participants.length
  if (r.label === '首领') {
    const pool = floors[s.level]!.bosses
    r.encounter = pool[Math.floor(randomStream(s, i, 509)() * pool.length)]
    spawn(s, r, '首领')
    if (r.encounter === '镜湖双生') {
      const chief = s.units[0]!
      chief.hp = chief.max = Math.round(chief.max * 0.6)
      chief.y -= 180
      const twin = summon(s, '首领', { x: r.x, y: r.y + 180 }, chief.max, 58)
      twin.model = r.encounter
      twin.guardHits = 1
    }
    return
  }
  const roll = randomStream(s, i, 73),
    names = roster(r, roll)
  if (r.encounter === '怪物巢穴') summon(s, '巢穴', r, 150, 36)
  if (r.encounter === '伏击' || r.encounter === '兽潮') {
    r.reserves = names.splice(Math.ceil((names.length * 2) / 3))
    r.next = s.clock + 6000
  }
  names.forEach((kind, j) => spawn(s, r, kind, r.elite && j < (r.encounter === '双精英' ? 2 : 1)))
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
    if (!s.paths[s.current]) {
      if (group.ready === group.total && s.level < 2) {
        s.level++
        stage(s)
      }
      return
    }
    if (r.openedAt === undefined && group.ready === group.total) r.openedAt = now
    if (r.openedAt !== undefined && living(s).some((p) => inside(p, s.rooms[s.current + 1]!, p.r)))
      nextRoom(s)
    return
  }
  const foes = s.units.filter((u) => !u.expires && u.hp)
  if (
    foes.length &&
    (r.encounter === '元素失控' || foes.some((u) => u.kind === '雷鳗')) &&
    now >= (r.hazardAt ?? 0)
  ) {
    r.hazardAt = now + 3400
    const roll = randomStream(s, s.serial, 411)
    const target = living(s)[Math.floor(roll() * living(s).length)]!
    const key = foes.some((u) => u.kind === '雷鳗') ? '水' : ['火', '雷', '冰'][Math.floor(roll() * 3)]!
    pulseAt(
      s,
      foes[0]!,
      target,
      art(
        key === '水' ? '积水' : '元素失控',
        '场',
        0,
        0,
        0,
        138,
        2800,
        { [key]: key === '水' ? 1 : 5 },
        { [key]: 34 },
      ),
      1100,
    )
  }
  const boss = r.label === '首领'
  if (boss) {
    const chiefs = foes.filter((u) => u.kind === '首领')
    if (chiefs.length) {
      if (chiefs.some((u) => u.hp <= u.max / 2) || (chiefs[0]!.model === '镜湖双生' && chiefs.length === 1))
        r.phase = 2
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
    if (foes.length || s.units.some((u) => !u.hp && u.traits?.includes('分裂'))) return
  }
  delete s.weather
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
  s.refresh = 0
  if (hasVendor(s, s.current)) stock(s, gathering(s).total, randomStream(s, s.current, 153))
  if (boss && s.level === 2) s.mode = 'win'
}
const trainingModels = [...Object.keys(stats).filter((k) => k !== '首领'), ...floors.flatMap((f) => f.bosses)]
export function prepareTraining(s: RoomState) {
  s.training = {
    region: Math.floor(randomStream(s, 0, 533)() * regionCount),
    targets: Array.from({ length: 3 }, (_, i) => ({
      id: '',
      ready: 0,
      model: (s.seed + i * 3) % trainingModels.length,
    })),
  }
  stage(s)
  s.book = Object.keys(specials)
  stock(s, living(s).length, randomStream(s, 0, 71))
  refreshTraining(s)
}

function refreshTraining(s: RoomState) {
  const room = s.rooms[0]!
  s.training!.targets.forEach((slot, i) => {
    if (slot.id && s.units.some((u) => u.id === slot.id)) return
    if (slot.id) {
      slot.id = ''
      do {
        slot.model = (slot.model + 1) % trainingModels.length
      } while (s.training!.targets.some((other) => other !== slot && other.model === slot.model))
      slot.ready = s.clock + 1500
    }
    if (slot.ready > s.clock) return
    slot.id = 'dummy-' + ++s.serial
    const pos = { x: room.x + (i === 1 ? 90 : 205), y: room.y + (i - 1) * 145 }
    const target = body(slot.id, '稻草人', pos, 0, 200, 26)
    target.model = trainingModels[slot.model]!
    target.angle = Math.PI
    discover(s, target.model)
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
  for (const dead of s.units.filter((u) => !u.hp && !u.expires)) {
    if (dead.traits?.includes('分裂'))
      for (const side of [-1, 1]) summon(s, '追击者', along(dead, side * 1.57, 28), 38, 16)
    for (const other of s.units)
      if (other.traits?.includes('复仇') && dist(dead, other) < 360) other.flags.复仇 = now + 2900
  }
  s.units = s.units.filter((p) => p.hp > 0 && (!p.expires || p.expires > now))
  if (s.training) refreshTraining(s)
  for (const u of [...living(s), ...s.units]) {
    for (const key in u.flags) if (u.flags[key]! <= now) delete u.flags[key]
    const p = s.party[u.id]
    if (p && p.bag.some((x) => x.code === '雷冰生雷')) {
      const h = (p.history ??= [])
      if (!h.length || h.at(-1)!.at + 250 <= now) h.push({ ...point(p), hp: p.hp, at: now })
      if (h.length > 13) h.shift()
    }
    if ((u.traits?.includes('熔火') || (u.dash && u.kind === '日轮骑士')) && !(u.flags.留火! > now)) {
      u.flags.留火 = now + 350
      pulseAt(s, u, u, art('火迹', '场', 0, 0, 0, 50, 1800, { 火: 4 }))
    }
    if (p?.goal && !p.flags.冻 && !p.flags.水泡 && !p.flags.浮空 && !p.flags.冰棺) {
      const prev = point(p)
      move(s, p, p.goal, 220 * dt * (1 + Math.min(0.45, (mods(p).迅捷 ?? 0) / 100)) * (p.flags.速 ? 1.7 : 1))
      if (p.flags.滑) {
        p.vx = (p.x - prev.x) / dt
        p.vy = (p.y - prev.y) / dt
      }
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
