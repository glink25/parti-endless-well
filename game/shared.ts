import type { Art, Values } from './magic'
export type Pt = { x: number; y: number }
export type Box = Pt & { w: number; h: number }
export type Chamber = Box & {
  label: string
  links: number[]
  seen: boolean
  lock: boolean
  active: boolean
  done: boolean
  wave: number
  next: number
  count: number
  step: number
  phase: number
  runes: number[]
  feature: Pt & { kind: string; r: number; at: number }
}
export type Item = {
  id: number
  name: string
  slot: string
  tier: number
  value: number
  mods: Values
  code?: string
}
export type Body = Pt & {
  id: string
  kind: string
  hp: number
  max: number
  r: number
  room: number
  angle: number
  vx: number
  vy: number
  flags: Values
  meter: Values
  armor: { hp: number; rates: Values; element?: string }[]
  until: number
  job?: { code: string; a: Art; at: number; target: Pt }
  expires?: number
}
export type Mage = Body & {
  name: string
  online: boolean
  gold: number
  bag: Item[]
  wear: Record<string, Item>
  fees: number
  cd: Values
  hand: string
  goal?: Pt
  aim?: Pt
}
export type Pulse = Pt & { from: Pt; form: string; code: string; r: number; targets: Pt[] }
export type Hit = Pt & {
  id: string
  n: number
  element: string
  blocked: number
  broken: boolean
  dead: boolean
}
export type Effect = Pt & {
  code?: string
  id: number
  owner: string
  enemy: boolean
  a: Art
  born: number
  angle: number
  travel: number
  hits: Values
  lines: Pt[]
}
export interface RoomState {
  host: string
  mode: 'wait' | 'play' | 'win' | 'lost'
  seed: number
  level: number
  clock: number
  serial: number
  party: Record<string, Mage>
  units: Body[]
  fx: Effect[]
  rooms: Chamber[]
  paths: Box[]
  stock: Item[]
  drops: (Pt & { item: Item; owner: string; unlock: number })[]
  book: string[]
  weather?: { kind: string; end: number; next: number }
}
export interface Actions {
  start: null
  halt: null
  walk: Pt
  aim: Pt
  cast: Pt & { code: string }
  release: null
  hand: string
  item: { op: string; id: number; ids?: number[] }
}
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)
export const dir = (a: Pt, b: Pt) => Math.atan2(b.y - a.y, b.x - a.x)
export const along = (p: Pt, a: number, d: number) => ({
  x: p.x + Math.cos(a) * d,
  y: p.y + Math.sin(a) * d,
})
export const point = ({ x, y }: Pt) => ({ x, y })
export const inside = (p: Pt, b: Box, m = 0) =>
  Math.abs(p.x - b.x) <= b.w / 2 - m && Math.abs(p.y - b.y) <= b.h / 2 - m
export const living = (s: RoomState) => Object.values(s.party).filter((p) => p.online && p.hp > 0)
export const seals = (s: RoomState) =>
  s.rooms.filter((r) => r.done && ['精英', '祭坛', '解谜'].includes(r.label)).length
export const puzzle = (r: Chamber) => ({
  x: r.x + r.w * (r.step - 1) * 0.25,
  y: r.y + r.h * (r.step % 2 ? 0.18 : -0.18),
})
export const rune = (r: Chamber, i: number) => along(r, (i * Math.PI) / 2, i % 2 ? 155 : 210)
export const facility = (s: RoomState, k: string) => s.rooms.find((r) => r.label === k)!
