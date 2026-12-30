import { PerspectiveCamera, Vector3 } from 'three'
import { terrain, height, intersectDecks } from '../game/terrain'
import { descent, inside } from '../game/shared'
import assert from 'node:assert/strict'
import { base, keys, specials } from '../game/magic'
import { stage, solid } from '../game/map'
import { body, strike, activate } from '../game/battle'
import { transact } from '../game/items'
import { gate, gathering, vendor, point, dist, type RoomState } from '../game/shared'
let total = 0
function combinations(prefix = '') {
  if (prefix.length === 4) return
  for (const k of keys) {
    const code = prefix + k,
      a = base(code)
    assert.ok(a.cast > 0 && a.rest > 0 && a.form)
    for (const n of Object.values(a.hit)) assert.ok(Number.isFinite(n))
    total++
    combinations(code)
  }
}
combinations()
assert.equal(total, 2800)
assert.equal(Object.keys(specials).length, 52)
assert.equal(base('火火').hit.火, 40)
assert.equal(base('火火火').hit.火, 24)
assert.equal(base('岩生盾').hit.生, 22)
assert.equal(base('盾岩').form, '盾')
assert.equal(base('岩盾').form, '墙')
const s = { clock: 100, serial: 0, units: [], party: {}, book: [], fx: [] } as unknown as RoomState
const target = body('1', '追击者', { x: 0, y: 0 }, 0, 1000, 24)
function hit(code: string) {
  return strike(s, target, { a: base(code), enemy: false, x: 0, y: 0, angle: 0 } as any)
}
assert.equal(hit('水雷'), 46)
assert.equal(hit('水雷'), 56.5)
assert.equal(hit('岩冰'), 78)
target.job = { code: '盾', a: base('盾'), target, at: 0 }
activate(s, target)
assert.equal(strike(s, target, { a: { ...base('火'), hit: { 火: 20 } } } as any), 13)
assert.equal(target.armor[0].hp, 68)

for (let seed = 0; seed < 1000; seed++)
  for (let n = 1; n <= 4; n++) {
    Object.assign(s, { level: 0, seed, mode: 'play' })
    stage(s)
    const { halls, bridges, decks } = terrain(s)
    for (const b of bridges) {
      const horizontal = b.w > b.h
      assert.ok(Math.min(b.w, b.h) >= 168)
      if (seed < 10)
        for (const aspect of [390 / 844, 16 / 9]) {
          const camera = new PerspectiveCamera(43, aspect, 8, 6000)
          camera.position.set(b.x + 15, b.base + 850, b.y + 610)
          camera.lookAt(b.x, b.base, b.y)
          camera.updateMatrixWorld()
          for (const fraction of [-0.43, 0, 0.43]) {
            const q = { x: b.x + b.w * fraction, y: b.y + b.h * fraction }
            const screen = new Vector3(q.x, height(b, q), q.y).project(camera)
            const ray = new Vector3(screen.x, screen.y, 0.5)
              .unproject(camera)
              .sub(camera.position)
              .normalize()
            const picked = intersectDecks(decks, camera.position, ray, 0)
            assert.ok(Math.hypot(picked.x - q.x, picked.y - q.y) < 0.001)
          }
        }
      for (const sign of [-1, 1]) {
        const q = {
          x: b.x + (horizontal ? (b.w * sign) / 2 : 0),
          y: b.y + (horizontal ? 0 : (b.h * sign) / 2),
        }
        const hall = halls.find((r) => inside(q, r, -0.001))
        assert.ok(hall && Math.abs(height(b, q) - hall.base) < 0.001)
      }
    }

    assert.equal(s.rooms.length, 7)
    assert.equal(s.paths.length, 6)
    assert.equal(new Set(s.rooms.slice(1, 5).map((r) => r.label)).size, 4)
    for (const room of s.rooms) for (const obstacle of room.extras) assert.ok(solid(s, obstacle, 0))
    for (const [i, r] of s.rooms.entries()) {
      assert.deepEqual(
        r.links,
        [i - 1, i + 1].filter((k) => k >= 0 && k < 7),
      )
      for (let x = r.x - r.w / 2 + 24; x < r.x + r.w / 2 - 24; x += 20)
        assert.ok(!solid(s, { x, y: r.y }, 24))
      if (r.feature.kind === '高台') {
        const spot = { x: r.feature.x, y: r.y }
        assert.ok(!solid(s, spot, 24) && dist(spot, r.feature) <= 460)
      }
      if (i && i < 5) {
        r.count = n
        const plan = roster(r, randomStream(s, i, 73))
        assert.ok(plan.length)
        assert.equal(plan.includes('高台术士'), r.feature.kind === '高台')
      }
    }
  }
console.log(total, 'ordered inputs and 4000 seeded layout/party combinations passed')
import { advance, roster } from '../game/expedition'
import { randomStream, landing, move } from '../game/map'
import { gear, mods, stock } from '../game/items'
s.current = 2
s.rooms[2]!.done = true
stock(s, 4, randomStream(s, 2, 153))
import { scrolls } from '../game/magic'
import { magic, price } from '../game/items'
import { effects } from '../game/battle'
import type { Hit, Mage, Pulse } from '../game/shared'
const shop = vendor(s)
const buyer = {
  ...body('buyer', '巫师', shop, 2, 100, 24),
  bag: [],
  wear: {},
  cd: {},
  online: true,
  gold: 5000,
} as Mage
s.party[buyer.id] = buyer
for (const [code, art] of Object.entries(scrolls)) {
  s.level = 2
  for (let roll = 0; roll < 100 && !s.stock.some((x) => x.code === code); roll++)
    stock(s, 4, randomStream(s, roll, 93))
  // Move to a trading post on this floor.
  s.current = 3
  s.rooms[3]!.done = true
  buyer.room = 3
  Object.assign(buyer, vendor(s))
  buyer.bag = []
  const item = s.stock.find((x) => x.code === code)!
  const initial = buyer.gold
  assert.equal(magic(buyer, code, s.clock).a.name, base(code).name)
  transact(s, buyer, { op: '购买', id: item.id })
  transact(s, buyer, { op: '购买', id: item.id })
  assert.equal(initial - buyer.gold, price(s, item))
  assert.equal(buyer.bag.filter((x) => x.code === code).length, 1)
  assert.equal(magic(buyer, code, s.clock).a.name, art.name)
  buyer.cd[code] = s.clock + art.cooldown!
  assert.equal(magic(buyer, code, buyer.cd[code]! - 1).a.name, base(code).name)
  assert.equal(magic(buyer, code, buyer.cd[code]!).a.name, art.name)
}
const pulses: Pulse[] = []
for (const code of ['雷生盾火', '岩盾冰生', '岩冰生', '盾岩岩盾']) {
  buyer.job = { code, a: scrolls[code]!, at: s.clock, target: buyer }
  activate(s, buyer, (v) => pulses.push(v))
}
assert.deepEqual(
  pulses.map((v) => v.form),
  ['减半', '均衡', '湮灭'],
)
assert.ok(Math.abs(buyer.hp - 41.072) < 0.0001)
assert.equal(s.fx[0]?.code, '盾岩岩盾')
assert.equal(pulses[1]?.targets[0]?.flow, -1)
for (const [hp, shielded, flow, expected] of [
  [20, false, 1, 50],
  [50, false, 0, 50],
  [90, true, 0, 90],
] as const) {
  const state = structuredClone(s)
  const caster = state.party[buyer.id]!
  caster.hp = hp
  if (shielded) caster.flags.庇 = state.clock + 1000
  caster.job = { code: '岩盾冰生', a: scrolls.岩盾冰生!, at: state.clock, target: buyer }
  const events: Pulse[] = []
  activate(state, caster, (event) => events.push(event))
  assert.equal(events[0]?.targets[0]?.flow, flow)
  assert.equal(caster.hp, expected)
}
buyer.hp = 100
buyer.armor = [{ hp: 3, rates: { 纯: 1 } }]
const hits: Hit[] = []
effects(s, 0.05, (_, n, h) => hits.push(h))
assert.deepEqual(
  hits.map((h) => [Number(h.n.toFixed(4)), h.blocked, h.broken, h.dead]),
  [[0.2, 3, true, false]],
)
console.log('Thirteen scroll purchases, cooldown fallback, activation events and shield break passed')
import { quality, impactWindow, rainSoak } from '../game/visualTiming'
let budget = { cost: 0, divisor: 2 }
for (let i = 0; i < 33; i++) budget = quality(budget.cost, budget.divisor, 0.04)
assert.equal(budget.divisor, 3)
for (let i = 0; i < 20; i++) budget = quality(budget.cost, budget.divisor, 0.016)
assert.equal(budget.divisor, 3)
for (let i = 0; i < 40; i++) budget = quality(budget.cost, budget.divisor, 0.016)
assert.equal(budget.divisor, 2)
assert.deepEqual([0, 1900, 3950, 6000, 8000].map(rainSoak), [0, 0, 0.5, 1, 1])
assert.equal(impactWindow('减半', 585, 0.08), false)
assert.equal(impactWindow('减半', 585, 0.12), true)
assert.equal(impactWindow('湮灭', 229, 0.35), true)
assert.equal(impactWindow('爆炸', 90, 0), false)
assert.equal(impactWindow('爆炸', 160, 0), true)
assert.equal(impactWindow('均衡', 316, 0.45), true)
assert.equal(impactWindow('湮灭', 175, 0.1), false)
assert.equal(impactWindow('黑洞', 340, 0.025), true)
assert.equal(impactWindow('黑洞', 340, 0.55), false)
console.log('Effect resolution transitions and impact windows passed')

function run(n: number, seed = 42) {
  const state = {
    mode: 'play',
    seed,
    level: 0,
    clock: 1000,
    serial: 0,
    party: {},
    book: [],
    monsters: [],
  } as unknown as RoomState
  for (let j = 0; j < n; j++) {
    const id = 'p' + j
    state.party[id] = {
      ...body(id, '巫师', { x: 0, y: 0 }, 0, 100, 24),
      name: id,
      online: true,
      gold: 50,
      wear: {},
      bag: [],
      cd: {},
      hand: '',
    }
  }
  stage(state)
  return state
}
const tick = (state: RoomState) => advance(state, state.clock + 50, () => {})
function gather(state: RoomState) {
  const i = state.current,
    exit = gate(state)
  const team = Object.values(state.party).filter((m) => m.online)
  for (const m of team) {
    Object.assign(m, point(exit))
    delete m.goal
  }
  tick(state)
  assert.equal(state.current, i)
  assert.equal(state.rooms[i]!.openedAt, state.clock)
  for (const m of team) assert.deepEqual(point(m), point(exit))
  for (const m of team) move(state, m, state.rooms[i + 1]!, 190)
  const positions = team.map(point)
  tick(state)
  assert.deepEqual(team.map(point), positions)
}
function cast(state: RoomState, m: Mage, code: string, t: typeof m | { x: number; y: number }) {
  m.angle = Math.atan2(t.y - m.y, t.x - m.x)
  m.job = { code, a: magic(m, code, state.clock).a, at: state.clock, target: point(t) }
  activate(state, m)
}
for (let n = 1; n <= 4; n++) {
  const game = run(n)
  const encountered = new Set<string>()
  assert.deepEqual(game.monsters, [])
  assert.deepEqual(game.rooms, run(n).rooms)
  for (const size of [6, 9, 7]) {
    assert.equal(game.rooms.length, size + 1)
    for (let i = 1; i <= size; i++) {
      const first = game.party.p0!
      first.goal = point(gate(game))
      move(game, first, first.goal, 3000)
      assert.equal(gathering(game).ready, 1)
      gather(game)
      assert.equal(game.current, i)
      assert.ok(game.units.length)
      const r = game.rooms[i]!
      for (let j = 0; j < 3 && !r.done; j++) {
        for (const u of game.units) if (bestiary[u.model ?? u.kind]) encountered.add(u.model ?? u.kind)
        assert.deepEqual(game.monsters, [...encountered])
        for (const u of game.units) u.hp = 0
        tick(game)
        if (r.next) game.clock = r.next
      }
      assert.ok(r.done)
      assert.equal(game.drops.length, i === 1 || i === size || r.elite ? n : Math.ceil(n / 2))
      for (const d of game.drops) assert.ok(!solid(game, d, 10))
      if (game.stock.length) {
        assert.equal(game.stock.length, n + 3 + 2 * game.level)
        const codes = game.stock.filter((x) => x.code).map((x) => x.code)
        assert.equal(new Set(codes).size, game.level + 1)
        const before = game.party.p0!.bag.length
        assert.ok(game.stock.filter((x) => x.value <= 100).length >= n)
        const item = game.stock[0]!
        for (const m of Object.values(game.party)) {
          Object.assign(m, vendor(game))
          transact(game, m, { op: '购买', id: item.id })
        }
        assert.equal(game.party.p0!.bag.length, before + 1)
      }
    }
    if (game.level < 2) {
      const q = descent(game.rooms[size]!)
      for (const p of Object.values(game.party)) Object.assign(p, point(q))
      tick(game)
      assert.equal(game.current, 0)
    }
  }
  assert.equal(game.mode, 'win')
}
const rescue = run(2),
  a = rescue.party.p0!,
  b = rescue.party.p1!
Object.assign(a, point(gate(rescue)))
Object.assign(b, { x: a.x - 200, y: a.y, hp: 0 })
tick(rescue)
assert.equal(rescue.current, 0)
cast(rescue, a, '雷生雷', b)
assert.equal(b.hp, 25)
tick(rescue)
assert.equal(rescue.current, 0)
assert.equal(strike(rescue, b, { a: base('火火'), enemy: false } as any), 0)
gather(rescue)
assert.equal(rescue.current, 1)
const sim = run(2),
  caster = sim.party.p0!,
  ally = sim.party.p1!
Object.assign(ally, { x: caster.x + 100, y: caster.y })
cast(sim, caster, '火火', ally)
effects(sim, 0.05, () => {})
assert.equal(ally.hp, 84)
assert.equal(caster.hp, 100)
sim.fx = []
const roll = randomStream(sim, 1, 55)
const keysSeen = new Set()
for (let j = 0; j < 500; j++) {
  const item = gear(sim, roll)
  assert.equal(Object.keys(item.mods).length, item.tier + 1)
  Object.keys(item.mods).forEach((k) => keysSeen.add(k))
}
assert.equal(keysSeen.size, 22)
for (const slot of ['杖', '袍', '戒']) {
  const item = { ...gear(sim, roll), slot, mods: { 多重飞弹: 2, 强韧: 40 } }
  caster.bag.push(item)
  transact(sim, caster, { op: '穿戴', id: item.id })
}
assert.equal(caster.max, 200)
assert.equal(mods(caster).多重飞弹, 6)
cast(sim, caster, '岩火', ally)
assert.equal(sim.fx.length, 7)
for (const item of Object.values(caster.wear)) transact(sim, caster, { op: '卸下', id: item.id })
assert.equal(caster.max, 100)
assert.equal(caster.hp, 100)
const arena = run(1),
  mage = arena.party.p0!,
  r = arena.rooms[0]!
const cliff = { x: r.x + 180, y: r.y }
Object.assign(r.feature, cliff, { kind: '高台', r: 88 })
Object.assign(mage, { x: r.x - 100, y: r.y })
const tower = body('t', '高台术士', cliff, 0, 85, 23)
arena.units = [tower]
assert.deepEqual(landing(arena, mage, tower, 460), cliff)
cast(arena, mage, '岩火', tower)
arena.clock += 800
effects(arena, 0.05, () => {})
assert.equal(tower.hp, 85)
assert.equal(arena.fx.length, 0)
cast(arena, mage, '雷火火雷', tower)
effects(arena, 0.05, () => {})
assert.equal(tower.hp, 61)
tower.kind = '钻地兽'
tower.underground = true
arena.clock += 400
effects(arena, 0.05, () => {})
assert.equal(tower.hp, 61)
cast(arena, mage, '火岩岩火', tower)
arena.clock += 700
effects(arena, 0.05, () => {})
assert.ok(!tower.underground && tower.hp < 61)
console.log('1–4 player runs, shop contention, rescue, friendly fire, equipment, tower and burrow passed')

const leave = run(2)
Object.assign(leave.party.p0!, point(gate(leave)))
leave.party.p1!.hp = 0
tick(leave)
assert.equal(leave.current, 0)
leave.party.p1!.online = false
tick(leave)
assert.equal(leave.current, 0)
move(leave, leave.party.p0!, leave.rooms[1]!, 200)
tick(leave)
assert.equal(leave.current, 1)
assert.equal(leave.party.p1!.room, 1)
assert.equal(leave.party.p1!.hp, 0)
leave.party.p1!.online = true
leave.party.p0!.hp = 0
tick(leave)
assert.equal(leave.mode, 'lost')
const bosses = new Set<string>()
for (let level = 0; level < 3; level++)
  for (let seed = 0; seed < 22; seed++) {
    const fight = run(1, seed)
    fight.level = level
    stage(fight)
    fight.current = fight.rooms.length - 2
    const hero = fight.party.p0!
    hero.room = fight.current
    hero.hp = hero.max = 100000
    fight.rooms[fight.current]!.done = true
    gather(fight)
    const chief = fight.units[0]!
    bosses.add(chief.model!)
    for (let i = 0; i < 290; i++) {
      if (i === 130) chief.hp = chief.max * 0.45
      tick(fight)
      assert.ok(Number.isFinite(hero.hp) && Number.isFinite(chief.x))
    }
    assert.equal(fight.rooms.at(-1)!.phase, 2)
    assert.ok(chief.cycle! > 0)
  }
assert.equal(bosses.size, 9)
const chain = run(2),
  actor = chain.party.p0!,
  friend = chain.party.p1!
const soaked = body('wet', '追击者', { x: actor.x + 120, y: actor.y }, 0, 100, 20)
chain.units = [soaked]
Object.assign(friend, { x: soaked.x, y: soaked.y + 135 })
soaked.flags.水 = friend.flags.水 = chain.clock + 4000
cast(chain, actor, '雷', soaked)
effects(chain, 0.05, () => {})
assert.equal(chain.fx.filter((f) => f.secondary).length, 1)
tick(chain)
assert.ok(Math.abs(friend.hp - (100 - 7 * 0.45 * 0.4)) < 1e-6)
assert.equal(chain.fx.filter((f) => f.secondary).length, 1)
console.log('Disconnect, party wipe, boss charge, reinforcements and chain friendly fire passed')

// Holding movement against the far lip of the bridge must still count as gathered.
for (let seed = 0; seed < 100; seed++) {
  const game = run(4, seed)
  for (let i = 0; i < 6; i++) {
    game.current = i
    const room = game.rooms[i]!
    room.done = true
    for (const [n, m] of Object.values(game.party).entries()) {
      Object.assign(m, { room: i, x: room.x, y: room.y })
      move(game, m, { x: gate(game).x + 400, y: room.y }, 3500)
      assert.equal(gathering(game).ready, n + 1)
    }
  }
}
console.log('Continuous movement reaches all six gathering zones across 100 seeds')

const crossing = run(2),
  lead = crossing.party.p0!,
  rear = crossing.party.p1!
const next = crossing.rooms[1]!,
  edge = next.x - next.w / 2
move(crossing, lead, next, 3000)
assert.ok(lead.x < edge)
tick(crossing)
assert.equal(crossing.rooms[0]!.openedAt, undefined)
move(crossing, rear, gate(crossing), 3000)
tick(crossing)
const rearPos = point(rear)
assert.equal(crossing.current, 0)
lead.goal = point(next)
for (let frame = 0; frame < 6; frame++) {
  const start = point(lead)
  tick(crossing)
  assert.ok(dist(lead, start) <= 11.001)
}
assert.equal(crossing.current, 1)
assert.deepEqual(point(rear), rearPos)
assert.ok(lead.goal)
assert.ok(!next.lock)
move(crossing, rear, next, 200)
tick(crossing)
assert.ok(next.lock)
lead.hp = rear.hp = 0
tick(crossing)
const end = JSON.stringify(crossing)
tick(crossing)
assert.equal(crossing.mode, 'lost')
assert.equal(crossing.current, 1)
assert.equal(JSON.stringify(crossing), end)
console.log('Seamless crossing, trailing teammates and defeat state passed')

import { movementDirection } from '../game/controls'
import { routeLayout } from '../game/overlay'
const pressed = new Set(['KeyW'])
assert.deepEqual(movementDirection(pressed), { x: 0, y: -1 })
pressed.add('KeyD')
const northeast = movementDirection(pressed)!
assert.ok(northeast.x > 0 && northeast.y < 0 && Math.abs(Math.hypot(northeast.x, northeast.y) - 1) < 1e-10)
pressed.add('KeyS')
assert.deepEqual(movementDirection(pressed), { x: 1, y: 0 })
pressed.add('KeyA')
assert.equal(movementDirection(pressed), undefined)
pressed.clear()
assert.equal(movementDirection(pressed), undefined)
const routeGame = run(4)
for (const [width, height] of [
  [154, 38],
  [164, 38],
  [232, 54],
] as const) {
  for (let current = 0; current < 7; current++) {
    routeGame.current = current
    const { halls, project } = routeLayout(routeGame, width, height)
    assert.equal(halls.length, 7)
    for (const [i, b] of halls.entries()) {
      assert.ok(b.x - b.w / 2 > 0 && b.x + b.w / 2 < width && b.y > b.h / 2 && b.y + b.h / 2 < height)
      if (i !== current) assert.ok(b.w < halls[current]!.w)
      assert.deepEqual(project(routeGame.rooms[i]!), point(b))
      if (!i) continue
      const prev = halls[i - 1]!,
        room = routeGame.rooms[i]!,
        edge = room.x - room.w / 2
      const middle = project({ x: edge - 300, y: room.y })
      assert.ok(middle.x > prev.x + prev.w / 2 && middle.x < b.x - b.w / 2)
      assert.ok(
        Math.abs(project({ x: edge - 0.01, y: room.y }).x - project({ x: edge + 0.01, y: room.y }).x) < 0.01,
      )
    }
  }
}
console.log('WASD direction and full route projection across seven rooms and three HUD sizes passed')

import { bestiary } from '../game/bestiary'
import { prepareTraining } from '../game/expedition'
import { die } from '../game/battle'
{
  const practice = run(4)
  prepareTraining(practice)
  assert.deepEqual(practice.book, Object.keys(specials))
  assert.equal(practice.paths.length, 0)
  const copies = new Set<number>()
  for (const p of Object.values(practice.party)) {
    p.gold = 0
    for (const code of Object.keys(scrolls)) {
      const item = practice.stock.find((i) => i.code === code)!
      transact(practice, p, { op: '购买', id: item.id })
      assert.ok(magic(p, code, practice.clock).scroll)
      copies.add(p.bag.at(-1)!.id)
    }
    assert.equal(p.gold, 0)
    die(practice, p)
  }
  assert.equal(copies.size, 4 * Object.keys(scrolls).length)
  const targets = practice.units.map(point)
  assert.equal(targets.length, 3)
  for (const u of practice.units) die(practice, u)
  tick(practice)
  assert.equal(practice.units.length, 0)
  for (let i = 0; i < 80; i++) tick(practice)
  assert.deepEqual(practice.units.map(point), targets)
  assert.ok(practice.units.every((u) => u.hp === u.max && !u.job))
  assert.ok(Object.values(practice.party).every((p) => p.hp === p.max))
  assert.equal(practice.mode, 'play')
  assert.equal(practice.drops.length, 0)
}

const themes = new Set<number>()
for (let seed = 0; seed < 100; seed++) {
  const practice = run(1, seed)
  prepareTraining(practice)
  const theme = practice.training!.region
  themes.add(theme)
  advance(practice, practice.clock + 95000, () => {})
  assert.equal(practice.training!.region, theme)
}
assert.deepEqual(themes, new Set([0, 1, 2, 3, 4]))
for (const [kind, name] of [
  ['霜蛾', '霜针'],
  ['熔甲蟹', '熔壳爆裂'],
  ['潮灵', '逆潮'],
] as const) {
  const game = run(1)
  const hero = game.party.p0!
  const foe = body('e', kind, { x: hero.x + 100, y: hero.y }, 0, 100, 24)
  game.units.push(foe)
  tick(game)
  assert.equal(foe.job?.a.name, name)
  for (let i = 0; i < 26; i++) tick(game)
  assert.ok(hero.hp < hero.max, kind)
}
console.log('Training scenery stays fixed and three new enemy attacks resolve')

{
  const practice = run(1, 7)
  prepareTraining(practice)
  const models = new Set<string>()
  for (let round = 0; round < 29; round++) {
    const before = practice.units.map((u) => u.model)
    assert.equal(new Set(before).size, 3)
    for (const target of practice.units) {
      assert.equal(target.kind, '稻草人')
      assert.ok(target.model && !target.job)
      models.add(target.model)
      die(practice, target)
    }
    tick(practice)
    advance(practice, practice.clock + 1500, () => {})
    assert.equal(practice.units.length, 3)
    practice.units.forEach((target, i) => assert.notEqual(target.model, before[i]))
  }
  assert.equal(models.size, 29)
  assert.deepEqual(practice.monsters, [...models])
  assert.deepEqual(new Set(Object.keys(bestiary)), models)
  for (let i = 0; i < 10; i++) {
    const target = practice.units[2]!
    die(practice, target)
    tick(practice)
    advance(practice, practice.clock + 1500, () => {})
    assert.notEqual(practice.units[2]!.model, target.model)
    assert.equal(new Set(practice.units.map((u) => u.model)).size, 3)
  }
}
console.log('Training targets cycle through 29 models without duplicates')

// Exercise real casts using the same clocks and collision path as the room.
import { scrollTier } from '../game/magic'
import { refreshPrice } from '../game/items'
for (let level = 0; level < 3; level++) {
  const game = run(2)
  game.level = level
  stage(game)
  game.current = level === 2 ? 3 : 2
  game.rooms[game.current]!.done = true
  const buyer = game.party.p0!,
    other = game.party.p1!
  for (const p of [buyer, other]) Object.assign(p, vendor(game), { room: game.current, gold: 300 })
  stock(game, 2, randomStream(game, game.current, 153))
  const before = game.stock.map((x) => x.id)
  const initialCodes = game.stock.flatMap((x) => (x.code ? [x.code] : []))
  const cost = refreshPrice(game)
  transact(game, buyer, { op: '刷新', id: 0 })
  const after = game.stock.map((x) => x.id)
  transact(game, other, { op: '刷新', id: 0 })
  assert.deepEqual(
    game.stock.map((x) => x.id),
    after,
  )
  assert.ok(!after.some((x) => before.includes(x)))
  assert.equal(buyer.gold, 300 - cost)
  assert.equal(other.gold, 300)
  assert.ok(refreshPrice(game) > cost)
  const codes = game.stock.flatMap((x) => (x.code ? [x.code] : []))
  assert.equal(codes.length, level + 1)
  assert.ok(codes.every((c) => scrollTier[c]! <= level && !initialCodes.includes(c)))
}
{
  const game = run(1)
  const p = game.party.p0!
  const q = { x: p.x + 170, y: p.y }
  const foe = body('bubble', '守卫', q, 0, 400, 22)
  game.units.push(foe)
  cast(game, p, '水盾水', q)
  effects(game, 0.05, () => {})
  assert.ok(foe.flags.水泡)
  cast(game, p, '水冰', q)
  effects(game, 0.05, () => {})
  assert.ok(!foe.flags.水泡 && foe.flags.冻! >= game.clock + 3000)
  game.fx = []
  cast(game, p, '水雷水', q)
  cast(game, p, '火火', q)
  effects(game, 0.05, () => {})
  assert.equal(game.fx.find((f) => f.a.name === '龙卷风')?.imbue, '火')
  game.fx = []
  assert.equal(base('火岩火岩').form, '飞弹')
  assert.equal(scrollTier.火岩火岩, 1)
  assert.equal(scrolls.火岩火岩!.cooldown, 30000)
  prepareTraining(game)
  const storm = game.stock.find(item => item.code === '火岩火岩')!
  transact(game,p,{op:'购买',id:storm.id})
  cast(game, p, '火岩火岩', q)
  assert.ok(!game.book.includes('火岩火岩'))
  assert.equal(game.fx.filter((f) => f.a.name === '陨石').length, 9)
  assert.equal(new Set(game.fx.map((f) => f.born)).size, 9)
  const chief = body('chief', '首领', q, 0, 1600, 58)
  for (let i = 0; i < 3; i++)
    strike(game, chief, { a: base('水盾水'), owner: p.id, enemy: false, ...q } as any)
  assert.ok(chief.flags.失衡 && !chief.flags.水泡)
}
for (const [code, a] of Object.entries({ ...specials, ...scrolls })) {
  const game = run(1)
  const p = game.party.p0!
  p.hp = p.max = 10000
  const q = { x: p.x + 160, y: p.y }
  game.units.push(body('test', '稻草人', q, 0, 10000, 26))
  p.job = { code, a, target: q, at: game.clock }
  activate(game, p)
  for (let i = 0; i < 60; i++) tick(game)
  for (const u of [...game.units, p]) assert.ok(Number.isFinite(u.x + u.y + u.hp), code)
  for (const f of game.fx) assert.ok(Number.isFinite(f.x + f.y + f.angle), code)
}
console.log('Tiered rerolls, stale purchases, control, elemental reactions and 65 cast simulations passed')
