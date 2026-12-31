import type { Place } from './elements'
import type { Item } from './shared'

export function ornament(item: Item) {
  const m = item.mods
  if (m.windwalk || m.speed || m.agility || m.swiftBolt || m.quickCast) return 'feathers'
  if (m.iceBurial || m.shatter || m.conduction || m.stormCore) return 'glacial'
  if (m.ember || m.ignite || m.dragonBreath || m.overload || m.aftershock) return 'embers'
  if (m.prism || m.refraction || m.echo || m.split || m.chain || m.pierce || m.homing) return 'facets'
  return 'ivoryCrest'
}

export function loot(p: Place, item: Item, t: number, tint: string) {
  const y = 24 + Math.sin(3 * t) * 5
  if (item.slot === 'staff') {
    p('drum', '#683c35', 0, y - 6, 0, 2, 34, 2, t, 0, 0.38)
    p('fork', tint, -5, y + 6, 0, 0.68, 0.68, 0.68, 0, 0, 0.38, 'metal')
  } else if (item.slot === 'ring') {
    p('signet', tint, 0, y, 0, 1.8, 1.8, 1.8, t, 0, -0.32, 'metal')
  } else {
    p('mantle', tint, 0, y - 14, 0, 0.76, 0.93, 0.76, t)
  }
  p(ornament(item), '#ffffff', 0, y + 12, 0, 10, 12, 9, t, 0, 0, 'fire')
}
