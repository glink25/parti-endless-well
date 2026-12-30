import { defineRoom, type RoomContext, type RoomPlayer } from '@parti/worker-sdk'
import { point, dir, type Mage, type Pt, type Actions } from './shared'
import { channel } from './magic'
import { body, stop } from './battle'
import { stage } from './map'
import { advance } from './expedition'
import { magic, transact } from './items'
function mage(p: RoomPlayer): Mage {
  return {
    ...body(p.id, '巫师', { x: 0, y: 0 }, 0, 100, 24),
    name: p.name,
    online: true,
    gold: 50,
    bag: [],
    wear: {},
    fees: 50,
    cd: {},
    hand: '',
  }
}
function join({ state: s }: RoomContext, p: RoomPlayer) {
  if (p.role === 'spectator') return
  if (!s.host) s.host = p.id
  const old = s.party[p.id]
  if (old) {
    old.online = true
    old.name = p.name
    return
  }
  const m = mage(p)
  if (s.rooms[0]) {
    Object.assign(m, point(s.rooms[0]))
    m.x += 54 * (Object.keys(s.party).length % 4)
  }
  s.party[p.id] = m
}
function loop(c: RoomContext) {
  c.setTimer('pulse', 50, () => {
    if (c.state.mode !== 'play') return
    advance(
      c.state,
      c.now(),
      () => c.random(),
      (_, n, hit) => {
        if (n || hit.blocked) c.broadcast('hit', hit)
      },
      (pulse) => c.broadcast('pulse', pulse),
    )
    if (c.state.mode === 'play') loop(c)
  })
}
function actor(c: RoomContext, user: RoomPlayer) {
  const p = c.state.party[user.id]
  return c.state.mode === 'play' && p?.online && p.hp > 0 ? p : null
}
function valid(v: unknown): v is Pt {
  const p = v as Pt
  return Number.isFinite(p?.x) && Number.isFinite(p?.y) && Math.abs(p.x) < 20000 && Math.abs(p.y) < 20000
}
const recipe = (x: unknown): x is string => typeof x === 'string' && /^[岩火冰生雷水盾]{0,4}$/.test(x)
export default defineRoom({
  initialState: () => ({
    host: '',
    mode: 'wait',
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
    book: ['雷生雷'],
  }),
  onCreate(c) {
    c.state.seed = Math.floor(c.random() * 2147483647)
  },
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
    start(c, { player }) {
      const s = c.state
      if (s.host !== player.id || s.mode === 'play' || !s.party[player.id]?.online) return
      for (const p of Object.values(s.party))
        s.party[p.id] = { ...mage({ ...p, role: 'player' }), online: p.online }
      s.mode = 'play'
      s.level = 0
      s.clock = c.now()
      s.book = ['雷生雷']
      delete s.weather
      stage(s)
      loop(c)
    },
    halt(c, { player }) {
      const p = actor(c, player)
      if (p) delete p.goal
    },
    walk(c, { player, payload: v }) {
      const p = actor(c, player)
      if (!p || !valid(v)) return
      if ((p.job && channel(p.job.a)) || c.state.fx.some((f) => f.owner === p.id && channel(f.a)))
        return
      p.goal = point(v)
      p.angle = dir(p, v)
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
      if (p.job || p.until > c.now()) return
      const { a, scroll } = magic(p, code, c.now())
      if (scroll) p.cd[code] = c.now() + 20000
      delete p.goal
      p.angle = dir(p, v)
      p.job = { code, a, target: point(v), at: c.now() + a.cast }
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
      if (p && Number.isInteger(a?.id) && typeof a.op === 'string') transact(c.state, p, a, () => c.random())
    },
  },
})
