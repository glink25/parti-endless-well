import type { Art, Values } from './magic'
export type Pt = { x: number; y: number }
export type Box = Pt & { w: number; h: number }
export type Chamber = Box & {
  label: string
  links: number[]
  openedAt?: number
  lock: boolean
  active: boolean
  done: boolean
  participants: string[]
  reserves: string[]
  elite: boolean
  next: number
  count: number
  phase: number
  extras: Chamber["feature"][]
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
  model?: string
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
  cycle?: number
  elite?: boolean
  underground?: boolean
  transition?: number
  guardHits?: number
  dash?: Pt
  expires?: number
}
export type Mage = Body & {
  name: string
  online: boolean
  gold: number
  bag: Item[]
  wear: Record<string, Item>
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
  offset?: number
  root?: number
  secondary?: boolean
  only?: string
  exclude?: string
  travel: number
  hits: Values
  lines: Pt[]
}
export interface RoomState {
  host: string
  mode: 'wait' | 'play' | 'win' | 'lost'
  training?: { region: number; targets: { id: string; ready: number; model: number }[] }
  triggers?: Record<number, { start: number; count: number }>
  current: number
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
  start: null | 'training'
  leaveTraining: null
  halt: null
  walk: Pt
  aim: Pt
  cast: Pt & { code: string }
  release: null
  hand: string
  item: { op: string; id: number }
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

export const vendorRoom = (s: RoomState) => s.training ? 0 : 2
export const vendor = (s: RoomState) => {
  const r = s.rooms[vendorRoom(s)]!
  if (s.training) return { x: r.x - 300, y: r.y }
  return { x: r.x + r.w / 2 - 92, y: r.y - 72 }
}
export const shopping = (s: RoomState, p: Pt) =>
  s.current === vendorRoom(s) && s.rooms[s.current]!.done && dist(p, vendor(s)) <= 146
export function gate(s: RoomState): Box {
  const next = s.rooms[s.current + 1]!
  return { x: next.x - next.w / 2 - 110, y: next.y, w: 220, h: 260 }
}
export function gathering(s: RoomState) {
  const online = Object.values(s.party).filter((p) => p.online)
  const exit = s.paths[s.current] ? gate(s) : null
  return {
    total: online.length,
    ready: online.filter((p) => p.hp && exit && inside(p, exit)).length,
  }
}
