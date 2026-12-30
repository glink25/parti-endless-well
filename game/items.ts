import { dist, facility, point, type Item, type Mage, type RoomState, type Actions } from './shared'
import { base, scrolls, type Values } from './magic'
export function gear(s: RoomState, rand: () => number): Item {
  const i = Math.floor(7 * rand()),
    q = rand(),
    tier = q < 0.45 ? 0 : q < 0.82 ? 1 : 2,
    mods: Values = {}
  const slot = i < 3 ? '杖' : i < 5 ? '袍' : '戒'
  const pick = (a: string[] | string) => a[Math.floor(rand() * a.length)]!
  for (let j = 0; j < tier; j++) {
    const v = 0.08 + rand() * 0.1,
      k = rand()
    const key =
      slot === '杖'
        ? pick('岩火冰生雷水') + '增强'
        : slot === '袍'
          ? k < 0.35
            ? '移速'
            : k < 0.7
              ? '减伤'
              : pick('物岩火冰生雷水盾纯') + '抗性'
          : k < 0.2
            ? '吟唱缩短'
            : k < 0.4
              ? '后摇缩短'
              : k < 0.55
                ? '喷射距离'
                : k < 0.7
                  ? '喷射角度'
                  : k < 0.78
                    ? '反射'
                    : pick(['喷射', '射线', '飞弹', '冲击', '召唤']) + '范围'
    mods[key] ??=
      key === '反射'
        ? 1
        : v * (key === '减伤' ? 0.7 : ['移速', '吟唱缩短', '后摇缩短'].includes(key) ? 0.75 : 1)
  }
  return {
    id: ++s.serial,
    name: ['焦黑橡木', '雷纹白蜡', '活根', '踏霜', '守誓', '扩域', '疾咏'][i]! + '法' + slot,
    slot,
    tier,
    value: [40, 70, 110][tier]!,
    mods,
  }
}
export function magic(p: Mage, code: string, now: number) {
  const scroll = scrolls[code] && p.bag.some((i) => i.code === code) && !(p.cd[code]! > now)
  const a = { ...(scroll ? scrolls[code]! : base(code)) }
  const m = p.wear.戒?.mods ?? {},
    boost = 1 + (m[(['墙', '场'].includes(a.form) ? '召唤' : a.form) + '范围'] ?? 0)
  a.cast = Math.max(60, a.cast * (1 - (m.吟唱缩短 ?? 0)))
  a.rest = Math.max(80, a.rest * (1 - (m.后摇缩短 ?? 0)))
  a.range *= boost
  if (a.form === '喷射') {
    a.range *= 1 + (m.喷射距离 ?? 0)
    a.r = Math.min(100, a.r * (1 + (m.喷射角度 ?? 0)))
  }
  if (['飞弹', '冲击', '场'].includes(a.form)) a.r *= boost
  a.bounce = m.反射 ?? 0
  a.hit = { ...a.hit }
  for (const k in a.hit) a.hit[k] = a.hit[k]! * (1 + (p.wear.杖?.mods[k + '增强'] ?? 0))
  return { a, scroll }
}
export const price = (s: RoomState, i: Item) =>
  i.slot === '珠' ? 80 : Math.round(i.value * (1 + 0.12 * s.level))
export function transact(s: RoomState, p: Mage, { op, id, ids }: Actions['item'], rand: () => number) {
  const bag = p.bag,
    full = bag.length >= 9,
    shop = dist(p, facility(s, '商人')) <= 146
  const drop = (item: Item) => s.drops.push({ ...point(p), item, owner: p.id, unlock: s.clock + 1800 })
  const take = (item: Item) => (full ? drop(item) : bag.push(item))
  if (op === '购买' && shop && !full) {
    const i = s.stock.findIndex((x) => x.id === id),
      item = s.stock[i]
    if (item && p.gold >= price(s, item)) {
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
    if (op === '出售' && shop && item.slot !== '珠') {
      p.gold += Math.floor(item.value / 2)
      bag.splice(i, 1)
    }
    if (op === '丢弃') drop(bag.splice(i, 1)[0]!)
  }
  if (
    op !== '合成' ||
    dist(p, facility(s, '合成台')) > 154 ||
    !Array.isArray(ids) ||
    ids.length !== 3 ||
    new Set(ids).size !== 3 ||
    p.gold < p.fees
  )
    return
  const materials = ids.map((n) => bag.find((x) => x.id === n)).filter((x): x is Item => !!x)
  const parts = materials.filter((x) => '杖袍戒'.includes(x.slot)),
    first = parts[0]
  if (
    materials.length !== 3 ||
    parts.length < 2 ||
    !first ||
    materials.some((x) => x.slot !== '珠' && x.slot !== first.slot)
  )
    return
  const pool: Values = {},
    mods: Values = {}
  for (const x of parts) for (const [k, v] of Object.entries(x.mods)) pool[k] = Math.max(v, pool[k] ?? 0)
  const names = Object.keys(pool)
  for (const k of names)
    if ((parts.length === 2 || rand() < 0.7) && Object.keys(mods).length < 3) mods[k] = pool[k]!
  if (names.length && !Object.keys(mods).length) {
    const k = names[Math.floor(rand() * names.length)]!
    mods[k] = pool[k]!
  }
  p.gold -= p.fees
  p.fees += 50
  p.bag = bag.filter((x) => !ids.includes(x.id))
  const made = {
    ...first,
    id: ++s.serial,
    name: '熔铸' + first.name,
    tier: parts.some((x) => x.tier === 2) ? 2 : 1,
    value: parts.reduce((v, x) => v + x.value, 0),
    mods,
  }
  if (full) drop(made)
  else p.bag.push(made)
}
