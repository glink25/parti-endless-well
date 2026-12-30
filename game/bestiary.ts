import { catalog } from './i18n'
const marks: Record<string, string> = {
  chaser: 'R',
  archer: 'T',
  guard: 'S',
  burrower: 'R',
  towerMage: 'F',
  frostMoth: 'I',
  magmaCrab: 'F',
  tideSpirit: 'W',
  thornCub: 'R',
  mushroom: 'F',
  forestPriest: 'L',
  woodGiant: 'R',
  bubbleSprite: 'W',
  eel: 'T',
  mirrorMage: 'T',
  abyssDevourer: 'R',
  sunKnight: 'F',
  prismGuard: 'S',
  voidWalker: 'T',
  starPriest: 'L',
  ancientTreeHeart: 'L',
  hornKing: 'R',
  sporeQueen: 'F',
  deepDevourer: 'W',
  mirrorTwins: 'I',
  tideWarden: 'R',
  solarFurnace: 'F',
  starWeaver: 'T',
  darkWizard: 'S',
  wellKing: 'S',
}
const entries = { ...catalog.monsters.entries, ...catalog.bosses.entries }
const checkedEntries: Record<import('./ids').MonsterId, Omit<Entry, 'mark'>> = entries
type Entry = { name: string; mark: string; attack: string; habit: string; tactic: string; note: string }
export const bestiary: Record<string, Entry> = Object.fromEntries(
  Object.entries(checkedEntries).map(([id, entry]) => [id, { ...entry, mark: marks[id]! }]),
)
const units: Record<string, string> = catalog.monsters.units
export function monsterName(kind: string) {
  return bestiary[kind]?.name ?? units[kind] ?? kind
}
