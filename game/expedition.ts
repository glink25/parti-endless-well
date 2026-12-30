import { art } from './magic'
import { body, die, activate, effects } from './battle'
import { move, open, stage } from './map'
import { gear } from './items'
import {
  along,
  dist,
  dir,
  point,
  living,
  seals,
  rune,
  puzzle,
  facility,
  type Body,
  type Pulse,
  type Hit,
  type RoomState,
  type Chamber,
} from './shared'
const difficulty = [1, 1.28, 1.62]
const stats: Record<string, [number, number, number, number]> = {
  追击者: [78, 94, 25, 52],
  射手: [59, 66, 23, 245],
  守卫: [174, 58, 31, 78],
  首领: [765 * 1.45, 52, 58, 210],
}
export function wavePlan(count: number, wave: number, elite: boolean) {
  const n = 2 * (count + wave)
  return Array.from({ length: n }, (_, j) => {
    if (wave === 3 && (j === n - 1 || (!j && elite))) return '守卫'
    if ((wave === 2 && j % 3 === 1) || (wave === 3 && j % 3 === 0)) return '射手'
    return '追击者'
  })
}
export function vitality(kind: string, level: number, count: number) {
  return Math.round(stats[kind]![0] * difficulty[level]! * (kind === '首领' ? 1 + 0.28 * (count - 1) : 1))
}
function spawn(s: RoomState, r: Chamber, kind: string, i: number, n: number) {
  const [, , radius] = stats[kind]!,
    room = s.rooms.indexOf(r),
    boss = kind === '首领'
  const max = vitality(kind, s.level, r.count)
  for (let k = 0; k < 48; k++) {
    const pos = boss
      ? point(r)
      : along(r, (Math.PI * 2 * i) / n + k * 2.4, Math.min(r.h, r.w) * (0.27 + 0.06 * (k % 3)))
    if (
      !boss &&
      (!open(s, pos, radius, room, true) ||
        living(s).some((p) => dist(p, pos) < 120) ||
        s.units.some((p) => dist(p, pos) < radius + p.r))
    )
      continue
    s.units.push({ ...body('e' + ++s.serial, kind, pos, room, max, radius), until: s.clock + 320 })
    return
  }
}
function decide(s: RoomState, u: Body, dt: number) {
  if (u.job || u.expires || s.fx.some((f) => f.owner === u.id && f.born > s.clock && f.a.life)) return
  const p = living(s)
    .filter((x) => x.room === u.room)
    .sort((a, b) => dist(u, a) - dist(u, b))[0]
  if (!p) return
  const [, speed, , preferred] = stats[u.kind]!,
    d = dist(p, u),
    boss = u.kind === '首领',
    bow = u.kind === '射手',
    claw = u.kind === '追击者'
  u.angle = dir(u, p)
  const a = bow
    ? d >= 95 && d <= 390
      ? art('雷纹弹', '飞弹', 675, 990, 410, 13, 2400, { 雷: 8.5 }, { 雷: 45 }, 0, 260)
      : null
    : claw
      ? d <= 74
        ? art('岩爪', '爪', 470, 805, 68, 86.4, 160, { 岩: 10.4 }, {}, 45)
        : null
      : d <= (boss ? 145 : 125)
        ? art('守卫震波', '爪', 805, 1170, 115, 86.4, 180, { 岩: 15 }, {}, 90)
        : boss && d <= 430
          ? art('遗迹烈焰', '冲击', 485, 1125, 430, 95, 180, { 火: 25.5 }, { 火: 55 }, 0, 0, 1000)
          : null
  if (a && s.clock >= u.until + 180) {
    for (const k in a.hit) a.hit[k] = a.hit[k]! * difficulty[s.level]! * (boss && a.form !== '冲击' ? 1.3 : 1)
    u.job = { code: '', a, at: s.clock + a.cast, target: point(p) }
    return
  }
  const gap = d - (boss && d <= 145 ? 90 : preferred)
  if (Math.abs(gap) > 6 && !(u.flags.冻! > s.clock))
    move(s, u, along(u, u.angle, Math.sign(gap) * 100), speed * dt * (u.flags.冰! > s.clock ? 0.55 : 1))
}
function encounter(s: RoomState, r: Chamber, i: number, rand: () => number) {
  const team = living(s),
    here = team.filter((p) => p.room === i),
    now = s.clock,
    boss = r.label === '首领',
    f = r.feature
  if (!r.active) {
    if (!here.length || (r.lock && here.length !== team.length) || (boss && seals(s) < 2)) return
    r.active = true
    r.count = team.length
    r.next = now + 900
    f.at = now + 1200
    if (boss) {
      r.runes = [0, 1]
      r.phase = 1
      r.next = now + 8000 - 1120 * s.level
      spawn(s, r, '首领', 0, 1)
    }
  }
  if (f.kind === '落石' && f.at && now >= f.at && now < f.at + (boss ? 900 : 1000)) {
    const victims = team.filter((p) => dist(p, f) <= f.r)
    if (victims.length) {
      f.at = 0
      for (const p of victims) {
        p.hp -= 22
        if (p.hp <= 0) die(s, p)
      }
    }
  }
  const foes = s.units.filter((u) => u.room === i && !u.expires && u.hp > 0)
  if (boss) {
    const chief = foes.find((x) => x.kind === '首领')
    if (chief) {
      const phase = chief.hp <= chief.max * 0.33 ? 3 : chief.hp <= chief.max * 0.66 ? 2 : 1
      if (phase > r.phase) {
        r.phase = phase
        r.runes = [0, 1, 2, 3]
      }
      r.runes = r.runes.filter((k) => !here.some((p) => dist(p, rune(r, k)) <= 55))
      if (now >= r.next) {
        r.next = now + 8000 - 1120 * s.level
        f.at = now + 900
        const count = Math.min(r.phase, Math.min(6, 3 + r.count) + s.level - foes.length + 1)
        for (let j = 0; j < count; j++) spawn(s, r, '追击者', j, count)
      }
      return
    }
  } else {
    if (r.label === '解谜' && r.step < 3 && here.some((p) => dist(p, puzzle(r)) <= 48)) r.step++
    if (foes.length) return
    if (r.wave < 3) {
      if (!r.next) r.next = now + 900
      if (now >= r.next) {
        r.next = 0
        r.wave++
        wavePlan(r.count, r.wave, r.label === '精英').forEach((kind, j, list) =>
          spawn(s, r, kind, j, list.length),
        )
      }
      return
    }
    if (r.label === '解谜' && r.step < 3) return
    if (r.label === '祭坛' && !r.step) {
      r.step++
      r.wave = 0
      r.active = false
      return
    }
  }
  r.active = false
  r.done = true
  r.runes = []
  for (const p of living(s)) p.gold += [18, 23, 28][s.level]!
  s.drops.push({ ...point(r), item: gear(s, rand), owner: '', unlock: 0 })
}
export function advance(
  s: RoomState,
  now: number,
  rand: () => number,
  feedback: (p: Body, n: number, detail: Hit) => void,
  emit?: (v: Pulse) => void,
) {
  const dt = Math.max(0.001, Math.min(0.15, (now - s.clock) / 1000))
  s.clock = now
  s.units = s.units.filter((p) => p.hp > 0 && (!p.expires || p.expires > now))
  for (const u of [...living(s), ...s.units]) {
    for (const key in u.flags) if (u.flags[key]! <= now) delete u.flags[key]
    const p = s.party[u.id]
    if (p?.goal) {
      const prev = point(p)
      move(s, p, p.goal, 220 * dt * (1 + Math.min(0.45, p.wear.袍?.mods.移速 ?? 0)) * (p.flags.速 ? 1.7 : 1))
      if (dist(p, p.goal) < 1 || dist(prev, p) < 0.1) delete p.goal
    } else if (!p) decide(s, u, dt)
    const v = Math.hypot(u.vx, u.vy)
    if (v >= 4) {
      move(s, u, { x: u.x + u.vx, y: u.y + u.vy }, dt * v)
      u.vx *= 0.18 ** dt
      u.vy *= 0.18 ** dt
    } else u.vx = u.vy = 0
    activate(s, u, emit)
  }
  effects(s, dt, feedback)
  s.rooms.forEach((r, i) => {
    if (i && !r.done) encounter(s, r, i, rand)
  })
  const team = living(s),
    boss = facility(s, '首领')
  if (!team.length && Object.values(s.party).some((p) => p.online)) s.mode = 'lost'
  else if (boss.done && team.length && team.every((p) => dist(p, boss) <= 58)) {
    if (s.level === 2) s.mode = 'win'
    else {
      s.level++
      stage(s)
    }
  }
}
