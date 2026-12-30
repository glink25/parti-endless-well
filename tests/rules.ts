import { PerspectiveCamera, Vector3 } from 'three'
import { terrain, height, intersectDecks } from '../game/terrain'
import { inside } from '../game/shared'
import assert from 'node:assert/strict'
import { base, keys, specials } from '../game/magic'
import { stage, solid } from '../game/map'
import { body, strike, activate } from '../game/battle'
import { transact } from '../game/items'
import { facility, rune, puzzle, type RoomState } from '../game/shared'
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
assert.equal(Object.keys(specials).length, 29)
assert.equal(base('火火').hit.火, 40)
assert.equal(base('火火火').hit.火, 24)
assert.equal(base('岩生盾').hit.生, 22)
assert.equal(base('盾岩').form, '盾')
assert.equal(base('岩盾').form, '墙')
const s = { clock: 100, serial: 0, units: [], party: {}, book: [], fx: [] } as unknown as RoomState
const target = body('1', '巫师', { x: 0, y: 0 }, 0, 1000, 24)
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
let blocked = 0
for (let seed = 0; seed < 300; seed++)
  for (let level = 0; level < 3; level++) {
    Object.assign(s, { level, seed })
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
    assert.equal(s.rooms.length, 14)
    const found = new Set([0])
    for (const n of found) for (const j of s.rooms[n].links) found.add(j)
    assert.equal(found.size, 14)
    assert.ok(s.paths.length >= 13 && s.paths.length <= 16)
    const boss = facility(s, '首领'),
      r = facility(s, '解谜')
    for (let j = 0; j < 4; j++) if (solid(s, rune(boss, j), 24)) blocked++
    for (let step = 0; step < 3; step++) if (solid(s, puzzle({ ...r, step }), 24)) blocked++
  }
console.log(total, 'ordered inputs, 900 stages, blocked objectives', blocked)
assert.equal(blocked, 0)
const forge = facility(s, '合成台')
const p = {
  ...forge,
  bag: [1, 2, 3].map((id) => ({ id, slot: '杖', mods: {}, tier: 0, value: 40, name: '活根' })),
  gold: 50,
  fees: 50,
} as any
transact(s, p, { op: '合成', ids: [1, 2, 3], id: 0 }, () => 0.5)
assert.deepEqual([p.gold, p.fees, p.bag.length, p.bag[0].value, p.bag[0].tier], [0, 100, 1, 120, 1])
import { wavePlan, vitality } from '../game/expedition'
for (let n = 1; n <= 4; n++) {
  const waves = [1, 2, 3].map((j) => wavePlan(n, j, false))
  assert.deepEqual(
    waves.map((x) => x.length),
    [2 * n + 2, 2 * n + 4, 2 * n + 6],
  )
  assert.ok(waves[0].every((x) => x === '追击者'))
  assert.equal(waves[1][1], '射手')
  assert.equal(waves[2].at(-1), '守卫')
  assert.equal(wavePlan(n, 3, true).filter((x) => x === '守卫').length, 2)
}
assert.deepEqual(
  [0, 1, 2].map((i) => [1, 2, 3, 4].map((n) => vitality('首领', i, n))),
  [
    [1109, 1420, 1730, 2041],
    [1420, 1817, 2215, 2613],
    [1797, 2300, 2803, 3306],
  ],
)
console.log('Damage, shields, fusion, wave counts and boss scaling passed')

import { scrolls } from '../game/magic'
import { magic, price } from '../game/items'
import { effects } from '../game/battle'
import type { Hit, Mage, Pulse } from '../game/shared'
const vendor = facility(s, '商人')
const buyer = {
  ...body('buyer', '巫师', vendor, s.rooms.indexOf(vendor), 100, 24),
  bag: [],
  wear: {},
  cd: {},
  online: true,
  gold: 2000,
} as Mage
s.party[buyer.id] = buyer
for (const [code, art] of Object.entries(scrolls)) {
  const item = s.stock.find((x) => x.code === code)!
  const initial = buyer.gold
  assert.equal(magic(buyer, code, s.clock).a.name, base(code).name)
  transact(s, buyer, { op: '购买', id: item.id }, () => 0)
  transact(s, buyer, { op: '购买', id: item.id }, () => 0)
  assert.equal(initial - buyer.gold, price(s, item))
  assert.equal(buyer.bag.filter((x) => x.code === code).length, 1)
  assert.equal(magic(buyer, code, s.clock).a.name, art.name)
  buyer.cd[code] = s.clock + 20000
  assert.equal(magic(buyer, code, s.clock + 19999).a.name, base(code).name)
  assert.equal(magic(buyer, code, s.clock + 20000).a.name, art.name)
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
assert.equal(buyer.hp, 0.5)
assert.equal(s.fx[0]?.code, '盾岩岩盾')
buyer.hp = 100
buyer.armor = [{ hp: 3, rates: { 纯: 1 } }]
const hits: Hit[] = []
effects(s, 0.05, (_, n, h) => hits.push(h))
assert.deepEqual(
  hits.map((h) => [h.n, h.blocked, h.broken, h.dead]),
  [[5, 3, true, false]],
)
console.log('Four scroll purchases, cooldown fallback, activation events and shield break passed')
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
