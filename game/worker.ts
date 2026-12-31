declare const __ART_PREVIEW__: number
import { defineRoom, type RoomContext, type RoomPlayer } from '@parti/worker-sdk'
import { celebrate, reveal, showing, roster } from './reveal'
import { point, dir, type Mage, type Pt, type Actions } from './shared'
import { isItemAction } from './ids'
import { channel } from './magic'
import { body, stop } from './battle'
import { stage, enter } from './map'
import { advance, prepareTraining } from './expedition'
import { magic, transact, mobileCast } from './items'
function mage(p: RoomPlayer): Mage {
  return {
    ...body(p.id, 'mage', { x: 0, y: 0 }, 0, 100, 24),
    name: p.name,
    online: true,
    gold: 50,
    bag: [],
    wear: {},
    cd: {},
    hand: '',
  }
}
function join({ state: s }: RoomContext, p: RoomPlayer) {
  if (p.role === 'spectator') return
  if (!s.host) s.host = p.id
  const old = s.party[p.id]
  if (old) {
    const room = s.rooms[s.current]
    if (room?.lock && old.x < room.x - room.w / 2 + old.r) enter(s, old, Object.keys(s.party).indexOf(p.id))
    old.online = true
    old.name = p.name
    return
  }
  const m = mage(p)
  if (s.rooms.length) enter(s, m, Object.keys(s.party).length)
  s.party[p.id] = m
}
function loop(c: RoomContext) {
  c.setTimer('pulse', 50, () => {
    if (c.state.mode !== 'play') return
    const s = c.state,
      now = c.now(),
      level = s.level,
      index = s.current
    if (showing(s, now)) {
      loop(c)
      return
    }
    if (c.state.mode !== 'play') return
    const chief = s.units.find((u) => u.kind === 'boss' && u.hp > 0)
    advance(
      c.state,
      now - (s.paused ?? 0),
      (_, n, hit) => {
        if (n || hit.blocked) c.broadcast('hit', hit)
      },
      (pulse) => c.broadcast('pulse', pulse),
    )
    if (chief && s.rooms[index]?.done) celebrate(s, now, chief)
    else if (level !== s.level) reveal(s, now)
    else if (index !== s.current && s.rooms[s.current]?.label === 'boss')
      reveal(s, now, s.rooms[s.current]!.encounter)
    if (c.state.mode === 'play') loop(c)
  })
}
function actor(c: RoomContext, user: RoomPlayer) {
  const p = c.state.party[user.id]
  return !c.state.reveal && c.state.mode === 'play' && p?.online && p.hp > 0 ? p : null
}
function valid(v: unknown): v is Pt {
  const p = v as Pt
  return Number.isFinite(p?.x) && Number.isFinite(p?.y) && Math.abs(p.x) < 40000 && Math.abs(p.y) < 20000
}
const recipe = (x: unknown): x is string => typeof x === 'string' && /^[RFILTWS]{0,4}$/.test(x)
export default defineRoom({
  initialState: () => ({
    host: '',
    mode: 'wait',
    current: 0,
    seed: 0,
    clock: 0,
    serial: 0,
    level: 0,
    party: {},
    rooms: [],
    paths: [],
    units: [],
    fx: [],
    stock: [],
    drops: [],
    book: ['TLT'],
    monsters: [],
  }),

  onRestore(c) {
    if (c.state.mode === 'play') loop(c)
  },
  onJoin: join,
  onReconnect: join,
  onLeave({ state: s }, user) {
    const p = s.party[user.id]
    if (!p) return
    p.online = false
    p.hand = ''
    delete p.goal
    if (p.job || s.fx.some((f) => f.owner === p.id && channel(f.a))) stop(s, p)
    if (s.host === p.id) s.host = Object.values(s.party).find((x) => x.online)?.id ?? ''
  },
  actions: {
    preview(c, { player, payload }) {
      const s = c.state
      if (
        !s.training ||
        s.host !== player.id ||
        !actor(c, player) ||
        typeof payload !== 'number' ||
        !Number.isInteger(payload) ||
        !roster[payload]
      )
        return
      reveal(s, c.now(), roster[payload], true)
    },
    leaveTraining(c, { player }) {
      const s = c.state
      if (s.reveal || !s.training || s.mode !== 'play' || s.host !== player.id || !s.party[player.id]?.online)
        return
      c.clearTimer('pulse')
      delete s.reveal
      delete s.training
      delete s.weather
      s.mode = 'wait'
      s.rooms = []
      s.units = []
      s.fx = []
      s.stock = []
      s.drops = []
      s.book = ['TLT']
      s.monsters = []
    },
    start(c, { player, payload }) {
      if (payload != null && payload !== 'training') return
      const s = c.state
      if (s.host !== player.id || s.mode === 'play' || !s.party[player.id]?.online) return
      for (const p of Object.values(s.party))
        s.party[p.id] = { ...mage({ ...p, role: 'player' }), online: p.online }
      s.mode = 'play'
      const preview = typeof __ART_PREVIEW__ === 'number' ? __ART_PREVIEW__ : -1
      // Seed 0 offers a staff, a ring and the wind robe together in training.
      s.seed = preview >= 0 && payload === 'training' ? 0 : preview === 0 ? 77 : Math.floor(c.random() * 2147483647)
      s.level = 0
      delete s.previous
      delete s.refresh
      s.paused = 0
      s.clock = c.now()
      s.book = ['TLT']
      s.monsters = []
      delete s.weather
      delete s.triggers
      if (payload === 'training') prepareTraining(s, preview)
      else {
        stage(s)
        reveal(s, c.now())
      }
      loop(c)
    },
    halt(c, { player }) {
      const p = actor(c, player)
      if (p) delete p.goal
    },
    walk(c, { player, payload: v }) {
      const p = actor(c, player)
      if (!p || !valid(v)) return
      const casting = !!p.job || c.state.fx.some((f) => f.owner === p.id && channel(f.a) && f.a.life > 0)
      if (casting && !mobileCast(p)) return
      p.goal = point(v)
      if (!casting) p.angle = dir(p, v)
    },
    hand(c, { player, payload: v }) {
      const p = actor(c, player)
      if (p && recipe(v)) {
        p.hand = v
      }
    },
    cast(c, { player, payload: v }) {
      const p = actor(c, player),
        code = (v as { code: string })?.code
      if (!p || !valid(v) || !recipe(code) || !code) return
      p.hand = ''
      if (p.flags.bubble || p.flags.iceCoffin || p.flags.airborne || p.job || p.until > c.state.clock) return
      const { a, scroll } = magic(p, code, c.state.clock)
      if ((!a.hit.L && Object.keys(a.hit).length) || ['balance', 'halve', 'annihilate'].includes(a.form))
        delete p.flags.shelter
      if (scroll) p.cd[code] = c.state.clock + (a.cooldown ?? 20000)
      if (!mobileCast(p)) delete p.goal
      p.angle = dir(p, v)
      p.job = { code, a, target: point(v), at: c.state.clock + a.cast }
    },
    aim(c, { player, payload: v }) {
      const p = actor(c, player)
      if (!p || !valid(v)) return
      if (p.job && channel(p.job.a)) {
        p.job.target = point(v)
        p.angle = dir(p, v)
      } else if (c.state.fx.some((f) => f.owner === p.id && channel(f.a))) p.angle = dir(p, v)
    },
    release(c, { player }) {
      const p = actor(c, player)
      if (p && ((p.job && channel(p.job.a)) || c.state.fx.some((f) => f.owner === p.id && channel(f.a))))
        stop(c.state, p)
    },
    item(c, { player, payload: v }) {
      const p = actor(c, player),
        a = v as Actions['item']
      if (p && Number.isInteger(a?.id) && isItemAction(a.op)) transact(c.state, p, a)
    },
  },
})
