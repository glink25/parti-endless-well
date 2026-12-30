import { catalog } from './i18n'
export const notes: Record<string, string> = catalog.lore.notes
const gearNotes: Record<string, Record<string, string>> = catalog.lore.gear
export function gearNote(slot: string, mods: Record<string, number>) {
  return gearNotes[Object.keys(mods)[0] ?? '']?.[slot]
}
