import { dist, shopping, point, type Item, type Mage, type RoomState, type Actions } from './shared'
import { base, scrolls, type Values } from './magic'
type Affix = [string, number, number, number]
const pools: Affix[][] = [
  [
    ['多重飞弹', 1, 2, 6],
    ['棱镜', 1, 1, 3],
    ['龙息', 25, 55, 120],
    ['扩域', 20, 40, 100],
  ],
  [
    ['余烬', 25, 45, 100],
    ['导电', 1, 2, 5],
    ['碎冰', 20, 40, 100],
  ],
  [
    ['疾咏', 12, 22, 55],
    ['轻灵', 10, 20, 50],
  ],
  [
    ['强韧', 20, 40, 100],
    ['守护', 20, 45, 100],
    ['迅捷', 8, 16, 45],
  ],
]
export function mods(p: Mage) {
  const out: Values = {}
  for (const item of Object.values(p.wear))
    for (const [key, v] of Object.entries(item.mods)) out[key] = (out[key] ?? 0) + v
  for (const pool of pools)
    for (const [key, , , cap] of pool) if (out[key]) out[key] = Math.min(cap, out[key]!)
  return out
}
export function gear(
  s: RoomState,
  rand: () => number,
  source = '普通',
  staff = false,
  used: string[] = [],
  affordable = false,
): Item {
  const q = rand() * (affordable ? 0.95 : 1)
  const tier =
    source === '首领'
      ? q < 0.25
        ? 3
        : 2
      : Math.max(source === '精英' ? 1 : 0, q < 0.4 ? 0 : q < 0.75 ? 1 : q < 0.95 ? 2 : 3)
  const slot = staff ? '杖' : ['杖', '袍', '戒'][Math.floor(rand() * 3)]!
  const values: Values = {}
  for (let i = 0; i <= tier; i++) {
    const n = rand(),
      pool = pools[n < 0.35 ? 0 : n < 0.65 ? 1 : n < 0.85 ? 2 : 3]!
    const valid = ([k]: Affix) => !(k in values) && (i > 0 || !used.includes(k))
    let list = pool.filter(valid)
    if (!list.length) list = pools.flat().filter(valid)
    const [k, min, max] = list[Math.floor(rand() * list.length)]!
    if (!i) used.push(k)
    values[k] = min + Math.floor(rand() * (max - min + 1))
  }
  return {
    id: ++s.serial,
    name: Object.keys(values)[0] + '法' + slot,
    slot,
    tier,
    value: [40, 70, 100, 150][tier]!,
    mods: values,
  }
}
export function stock(s: RoomState, n: number, rand: () => number) {
  s.stock = Array.from({ length: n + 3 }, (_, i) => gear(s, rand, '普通', false, [], i < n))
  const values: Values = { 雷生盾火: 180, 岩盾冰生: 160, 岩冰生: 220, 盾岩岩盾: 200 }
  for (const [code, a] of Object.entries(scrolls))
    s.stock.push({ id: ++s.serial, slot: '卷', name: a.name, code, tier: 2, value: values[code]!, mods: {} })
}
export function magic(p: Mage, code: string, now: number) {
  const scroll = scrolls[code] && p.bag.some((i) => i.code === code) && !(p.cd[code]! > now)
  const m = mods(p)
  const a = { ...(scroll ? scrolls[code]! : base(code)), mods: scroll ? {} : m }
  a.cast = Math.max(60, a.cast * (1 - (m.疾咏 ?? 0) / 100))
  a.rest = Math.max(80, a.rest * (1 - (m.轻灵 ?? 0) / 100))
  if (a.form === '喷射') a.range *= 1 + (m.龙息 ?? 0) / 100
  if (!scroll && ['场', '冲击'].includes(a.form)) a.r *= 1 + (m.扩域 ?? 0) / 100
  if (a.form === '盾') a.r *= 1 + (m.守护 ?? 0) / 100
  return { a, scroll }
}
export const price = (_s: RoomState, i: Item) => i.value
export function transact(s: RoomState, p: Mage, { op, id }: Actions['item']) {
  const bag = p.bag,
    full = bag.length >= 9,
    shop = shopping(s, p)
  const drop = (item: Item) => s.drops.push({ ...point(p), item, owner: p.id, unlock: s.clock + 1800 })
  const take = (item: Item) => (full ? drop(item) : bag.push(item))
  if (op === '购买' && shop && !full) {
    const i = s.stock.findIndex((x) => x.id === id),
      item = s.stock[i]
    if (item && s.training) {
      bag.push({ ...item, id: ++s.serial })
    } else if (item && p.gold >= price(s, item)) {
      p.gold -= price(s, item)
      bag.push(...s.stock.splice(i, 1))
    }
  }
  if (op === '拾取' && !full) {
    const i = s.drops.findIndex(
      (d) => d.item.id === id && dist(d, p) <= 115 && (!d.owner || d.owner === p.id || d.unlock <= s.clock),
    )
    if (i >= 0) bag.push(s.drops.splice(i, 1)[0]!.item)
  }
  const safe = !s.rooms[p.room]?.active
  if (op === '卸下' && safe)
    for (const x of Object.values(p.wear))
      if (x.id === id) {
        delete p.wear[x.slot]
        take(x)
      }
  const i = bag.findIndex((x) => x.id === id),
    item = bag[i]
  if (item) {
    if (op === '穿戴' && safe && '杖袍戒'.includes(item.slot)) {
      const old = p.wear[item.slot]
      bag.splice(i, 1, ...(old ? [old] : []))
      p.wear[item.slot] = item
    }
    if (op === '出售' && shop) {
      if (!s.training) p.gold += Math.floor(item.value * 0.35)
      bag.splice(i, 1)
    }
    if (op === '丢弃') drop(bag.splice(i, 1)[0]!)
  }

  const max = 100 + (mods(p).强韧 ?? 0)
  if (p.max !== max) {
    p.hp = (p.hp * max) / p.max
    p.max = max
  }
}
