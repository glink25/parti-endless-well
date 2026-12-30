import { dist, shopping, point, type Item, type Mage, type RoomState, type Actions } from './shared'
import { randomStream } from './map'
import { base, scrollTier, scrolls, type Values } from './magic'
type Affix = [import('./ids').AffixId, number, number, number]
const pools: Affix[][] = [
  [
    ['stormCore', 1, 1, 1],
    ['chain', 1, 2, 4],
    ['aftershock', 25, 45, 80],
    ['multiMissile', 1, 2, 6],
    ['pierce', 1, 1, 1],
    ['refraction', 2, 4, 4],
    ['swiftBolt', 30, 60, 60],
    ['split', 1, 1, 1],
    ['homing', 1, 1, 1],
    ['prism', 1, 1, 3],
    ['dragonBreath', 25, 55, 120],
    ['expansion', 20, 40, 100],
  ],
  [
    ['iceBurial', 25, 45, 90],
    ['ignite', 22, 38, 80],
    ['resonance', 15, 25, 50],
    ['ember', 25, 45, 100],
    ['conduction', 1, 2, 5],
    ['shatter', 20, 40, 100],
  ],
  [
    ['echo', 10, 18, 35],
    ['buildup', 20, 40, 80],
    ['duration', 15, 30, 60],
    ['overload', 20, 35, 70],
    ['quickCast', 12, 22, 55],
    ['agility', 10, 20, 50],
  ],
  [
    ['vitality', 20, 40, 100],
    ['protection', 20, 45, 100],
    ['speed', 8, 16, 45],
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
  source = 'normal',
  staff = false,
  used: string[] = [],
  affordable = false,
): Item {
  const q = Math.min(affordable ? 0.949 : 1, rand() + s.level * 0.105)
  const tier =
    source === 'boss'
      ? q < 0.25
        ? 3
        : 2
      : Math.max(source === 'elite' ? 1 : 0, q < 0.4 ? 0 : q < 0.75 ? 1 : q < 0.95 ? 2 : 3)
  const slot = staff ? 'staff' : (['staff', 'robe', 'ring'] as const)[Math.floor(rand() * 3)]!
  const values: Values = {}
  for (let i = 0; i <= tier; i++) {
    const n = rand(),
      pool = pools[n < 0.35 ? 0 : n < 0.65 ? 1 : n < 0.85 ? 2 : 3]!
    const valid = ([k]: Affix) =>
      (!['pierce', 'refraction', 'split', 'homing', 'swiftBolt'].includes(k) ||
        (slot === 'staff' && (tier >= 2 || k === 'swiftBolt'))) &&
      !((k === 'refraction' && values.pierce) || (k === 'pierce' && values.refraction)) &&
      !(k in values) &&
      (i > 0 || !used.includes(k))
    let list = pool.filter(valid)
    if (!list.length) list = pools.flat().filter(valid)
    const [k, min, max] = list[Math.floor(rand() * list.length)]!
    if (!i) used.push(k)
    values[k] = min + Math.floor(rand() * (max - min + 1))
  }
  return {
    id: ++s.serial,
    itemId: Object.keys(values)[0]!,
    slot,
    tier,
    value: [40, 70, 100, 150][tier]!,
    mods: values,
  }
}
export function windRobe(s: RoomState): Item {
  return {
    id: ++s.serial,
    itemId: 'windwalkerRobe',
    slot: 'robe',
    tier: 4,
    value: 220,
    mods: { windwalk: 1, speed: 12, protection: 20 },
  }
}
export const mobileCast = (p: Mage) => !!p.wear.robe?.mods.windwalk
export function stock(s: RoomState, n: number, rand: () => number) {
  s.stock = Array.from({ length: n + 2 + s.level }, (_, i) => gear(s, rand, 'normal', false, [], i < n))
  if (s.training || (s.level > 0 && rand() < 0.12)) s.stock[s.stock.length - 1] = windRobe(s)
  const values: Values = { TLSF: 180, RSIL: 160, RIL: 220, SRRS: 200 }
  const pool = Object.keys(scrolls).filter((code) => scrollTier[code]! <= s.level)
  const picks: string[] = []
  while (picks.length <= s.level) {
    const fresh = pool.filter((k) => !s.previous?.includes(k))
    const choices = fresh.length ? fresh : pool
    const code = choices[Math.floor(rand() * choices.length)]!
    pool.splice(pool.indexOf(code), 1)
    picks.push(code)
  }
  s.previous = s.training ? Object.keys(scrolls) : picks
  for (const code of s.previous)
    s.stock.push({
      id: ++s.serial,
      slot: 'scroll',
      itemId: scrolls[code]!.spellId,
      code,
      tier: 2,
      value: values[code] ?? 100 + scrollTier[code]! * 55,
      mods: {},
    })
}
export function magic(p: Mage, code: string, now: number) {
  const scroll = scrolls[code] && p.bag.some((i) => i.code === code) && !(p.cd[code]! > now)
  const m = mods(p)
  const a = { ...(scroll ? scrolls[code]! : base(code)), mods: scroll ? {} : m }
  a.cast = Math.max(60, a.cast * (1 - (m.quickCast ?? 0) / 100))
  a.rest = Math.max(80, a.rest * (1 - (m.agility ?? 0) / 100))
  if (p.flags.avatarBuff! > now) {
    a.cast *= 0.55
    a.charge = Object.fromEntries(Object.entries(a.charge).map(([k, v]) => [k, v * 2]))
  }
  if (!scroll && a.form === 'field') a.life *= 1 + (m.duration ?? 0) / 100
  if (a.form === 'missile') a.speed *= 1 + (m.swiftBolt ?? 0) / 100
  if (a.form === 'ray' && !a.hit.L && !m.pierce) a.bounce = m.refraction ?? 0
  if (a.form === 'spray') a.range *= 1 + (m.dragonBreath ?? 0) / 100
  if (!scroll && ['field', 'impact'].includes(a.form)) a.r *= 1 + (m.expansion ?? 0) / 100
  if (a.form === 'shield') a.r *= 1 + (m.protection ?? 0) / 100
  return { a, scroll }
}
export const refreshPrice = (s: RoomState) => 25 + 20 * (s.refresh ?? 0)
export const price = (_s: RoomState, i: Item) => i.value
export function transact(s: RoomState, p: Mage, { op, id }: Actions['item']) {
  const bag = p.bag,
    full = bag.length >= (s.training ? 18 : 9),
    shop = shopping(s, p)
  const drop = (item: Item) => s.drops.push({ ...point(p), item, owner: p.id, unlock: s.clock + 1800 })
  const take = (item: Item) => (full ? drop(item) : bag.push(item))
  if (op === 'refresh' && shop && !s.training && id === (s.refresh ?? 0) && p.gold >= refreshPrice(s)) {
    p.gold -= refreshPrice(s)
    s.refresh = id + 1
    stock(
      s,
      Object.values(s.party).filter((x) => x.online).length,
      randomStream(s, s.current, 153 + s.refresh),
    )
  }
  if (op === 'buy' && shop && !full) {
    const i = s.stock.findIndex((x) => x.id === id),
      item = s.stock[i]
    if (item && s.training) {
      bag.push({ ...item, id: ++s.serial })
    } else if (item && p.gold >= price(s, item)) {
      p.gold -= price(s, item)
      bag.push(...s.stock.splice(i, 1))
    }
  }
  if (op === 'pickup' && !full) {
    const i = s.drops.findIndex(
      (d) => d.item.id === id && dist(d, p) <= 115 && (!d.owner || d.owner === p.id || d.unlock <= s.clock),
    )
    if (i >= 0) bag.push(s.drops.splice(i, 1)[0]!.item)
  }
  const safe = !s.rooms[p.room]?.active
  if (op === 'unequip' && safe)
    for (const x of Object.values(p.wear))
      if (x.id === id) {
        delete p.wear[x.slot]
        take(x)
      }
  const i = bag.findIndex((x) => x.id === id),
    item = bag[i]
  if (item) {
    if (op === 'equip' && safe && ['staff','robe','ring'].includes(item.slot)) {
      const old = p.wear[item.slot]
      bag.splice(i, 1, ...(old ? [old] : []))
      p.wear[item.slot] = item
    }
    if (op === 'sell' && shop) {
      if (!s.training) p.gold += Math.floor(item.value * 0.35)
      bag.splice(i, 1)
    }
    if (op === 'discard') drop(bag.splice(i, 1)[0]!)
  }

  const max = 100 + (mods(p).vitality ?? 0)
  if (p.max !== max) {
    p.hp = (p.hp * max) / p.max
    p.max = max
  }
}
