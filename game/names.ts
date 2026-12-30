import type { PlayerSpellId, AffixId } from './ids'
import { catalog, t } from './i18n'
import { monsterName } from './bestiary'
import type { Item } from './shared'

const elements: Record<string, string> = catalog.elements
const spells: Record<string, string> = { ...catalog.spells.names, ...catalog.scrolls.names } satisfies Record<
  PlayerSpellId,
  string
>
const places: Record<string, string> = catalog.expedition.names
const slots: Record<string, string> = catalog.equipment.slots
const affixes: Record<string, string> = catalog.equipment.affixes satisfies Record<AffixId, string>

export const elementName = (id: string) => elements[id] ?? id
export const recipeName = (code: string) => Array.from(code, elementName).join('')
export const spellName = (id: string) => spells[id] ?? id
export const placeName = (id: string) => places[id] ?? monsterName(id)
export function itemName(item: Item) {
  if (item.code) return spellName(item.itemId)
  if (item.itemId === 'windwalkerRobe') return t('equipment.windwalkerRobe')
  return t('equipment.generated', { affix: affixes[item.itemId]!, slot: slots[item.slot]! })
}
