import zh from './locales/zh-CN'
import { createTranslator } from './core'
import type { Translate, LanguagePack } from './types'
import type { Params } from './format'

// Select once at startup. Gameplay and the Worker have no locale state.
const packs = { 'zh-CN': zh } satisfies Record<string, LanguagePack>
export const locale: keyof typeof packs = 'zh-CN'
export const catalog = packs[locale]
const lookup = createTranslator(
  locale,
  catalog,
  catalog === zh ? undefined : zh,
  import.meta.env?.DEV || import.meta.env?.VITE_I18N_WARN === 'true'
    ? (key) => console.warn('Missing translation', key)
    : undefined,
)
export const t: Translate = lookup

export function escapeHtml(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
    .replaceAll('\n', '<br>')
}
export const h: Translate = (key: string, params?: Params) => escapeHtml(lookup(key, params))

// Only tables used directly inside HTML fragments need an escaped copy.
function escaped<T extends Record<string, string>>(table: T) {
  return Object.fromEntries(Object.entries(table).map(([k, v]) => [k, escapeHtml(v)]))
}
const { equipment, inventory, spells, scrolls } = catalog
export const htmlCatalog = {
  equipment: {
    slots: escaped(equipment.slots),
    quality: escaped(equipment.quality),
    labels: escaped(equipment.labels),
  },
  inventory: { actions: escaped(inventory.actions) },
  spells: {
    forms: escaped(spells.forms),
    effects: escaped(spells.effects),
    details: escaped(spells.details),
  },
  scrolls: { effects: escaped(scrolls.effects) },
}
