import { defineRoom, type RoomContext, type RoomPlayer } from '@parti/worker-sdk'
import { point, dir, type Mage, type Pt, type Actions } from './shared'
import { channel } from './magic'
import { body, stop } from './battle'
import { stage, enter } from './map'
import { advance, prepareTraining } from './expedition'
import { magic, transact } from './items'
function mage(p: RoomPlayer): Mage {
  return {
    ...body(p.id, '巫师', { x: 0, y: 0 }, 0, 100, 24),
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
    advance(
      c.state,
      c.now(),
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
  return Number.isFinite(p?.x) && Number.isFinite(p?.y) && Math.abs(p.x) < 40000 && Math.abs(p.y) < 20000
}
const recipe = (x: unknown): x is string => typeof x === 'string' && /^[岩火冰生雷水盾]{0,4}$/.test(x)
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
    book: ['雷生雷'],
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
    leaveTraining(c, { player }) {
      const s = c.state
      if (!s.training || s.mode !== 'play' || s.host !== player.id || !s.party[player.id]?.online) return
      c.clearTimer('pulse')
      delete s.training
      delete s.weather
      s.mode = 'wait'
      s.rooms = []
      s.units = []
      s.fx = []
      s.stock = []
      s.drops = []
      s.book = ['雷生雷']
      s.monsters = []
    },
    start(c, { player, payload }) {
      if (payload != null && payload !== 'training') return
      const s = c.state
      if (s.host !== player.id || s.mode === 'play' || !s.party[player.id]?.online) return
      for (const p of Object.values(s.party))
        s.party[p.id] = { ...mage({ ...p, role: 'player' }), online: p.online }
      s.mode = 'play'
      s.seed = Math.floor(c.random() * 2147483647)
      s.level = 0
      delete s.previous
      delete s.refresh
      s.clock = c.now()
      s.book = ['雷生雷']
      s.monsters = []
      delete s.weather
      delete s.triggers
      if (payload === 'training') prepareTraining(s)
      else stage(s)
      loop(c)
    },
    halt(c, { player }) {
      const p = actor(c, player)
      if (p) delete p.goal
    },
    walk(c, { player, payload: v }) {
      const p = actor(c, player)
      if (!p || !valid(v)) return
      if ((p.job && channel(p.job.a)) || c.state.fx.some((f) => f.owner === p.id && channel(f.a))) return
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
      if (p.flags.水泡 || p.flags.冰棺 || p.flags.浮空 || p.job || p.until > c.now()) return
      const { a, scroll } = magic(p, code, c.now())
      if ((!a.hit.生 && Object.keys(a.hit).length) || ['均衡', '减半', '湮灭'].includes(a.form))
        delete p.flags.庇
      if (scroll) p.cd[code] = c.now() + (a.cooldown ?? 20000)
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
      if (p && Number.isInteger(a?.id) && typeof a.op === 'string') transact(c.state, p, a)
    },
  },
})
