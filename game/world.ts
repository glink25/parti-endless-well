import { shatter } from './comboVisuals'
import { ambience } from './habitats'
import { Snowfall } from './snow'
import { weatherMix } from './surfaces'
import { Pipeline } from './pipeline'
import { duration, gather, ritualColor } from './rituals'
import { scatter, mote, clamp } from './elements'
import * as T from 'three'
import {aura} from './invocations'
import { descent,floors, along, inside, dir, dist, vendorRoom, vendor, type Body, type Pt, type RoomState } from './shared'
import { Studio, ink, ivory, gold, light, tau } from './atelier'
import { actor, merchant, ranks } from './actors'
import { bridge, gateway, regions, terrace } from './ruins'
import { height, intersectDecks, terrain, type Deck } from './terrain'
import { release, parchment, circle, colors, spell, trace } from './spells'
import { move, landing } from './map'
import type { Pulse, Hit } from './shared'
import { scrolls, specials } from './magic'
import type { Art } from './magic'
export { colors }
const stage: Deck = { x: 0, y: 0, base: 0, dx: 0, dz: 0, w: 730, h: 440 }
const vec = new T.Vector3()
const costumes = ['#118f93', '#754ebf', '#d05641', '#3e78cc']
export function costume(s: RoomState, id: string) {
  return costumes[Object.keys(s.party).indexOf(id) % costumes.length] ?? ink
}

export class Vault {
  gl = new T.WebGLRenderer({ antialias: true })
  pipeline = new Pipeline(this.gl)
  scene = new T.Scene()
  snow = new Snowfall(this.scene)
  camera = new T.PerspectiveCamera(43, 1, 8, 6000)
  sun = new T.DirectionalLight('#ffdfae', 2.5)
  lamp = new T.PointLight('#55ffef', 42000, 340)
  live = new Studio()
  chunks = new Map<Deck, Studio>()
  land = terrain({ rooms: [], paths: [] })
  key = ''
  center = { x: 0, y: 0 }
  w = 1
  h = 1
  extent = 500
  lastTick = -1
  tickTime = 0
  pulses: (Pulse & { start: number })[] = []
  hits: (Hit & { start: number })[] = []
  bursts: (Pt & { end: number; element: string })[] = []
  poses = new Map<string, Pt & { stride: number; cast: number; angle: number; hp: number }>()
  constructor() {
    const { gl, scene, sun } = this
    document.body.prepend(gl.domElement)
    gl.shadowMap.enabled = true
    gl.shadowMap.type = T.PCFShadowMap
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    Object.assign(sun.shadow.camera, { left: -820, right: 820, top: 820, bottom: -820, near: 15, far: 2800 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = 1.1
    sun.shadow.bias = -0.00035
    const rim = new T.DirectionalLight('#84caff', 1.7)
    rim.position.set(2, 1, -4)
    scene.add(
      this.live.group,
      new T.HemisphereLight('#e2f5ff', '#976e93', 1.42),
      rim,
      sun,
      sun.target,
      this.lamp,
    )
  }
  ground = (q: Pt) => {
    const b = this.land.decks.find((d) => inside(q, d, -0.01))
    return b ? height(b, q) : 0
  }
  project(q: Pt, h = 0) {
    vec.set(q.x, this.ground(q) + h, q.y).project(this.camera)
    return { x: ((1 + vec.x) * this.w) / 2, y: ((1 - vec.y) * this.h) / 2 }
  }
  pick(x: number, y: number) {
    const o = this.camera.position,
      d = vec
        .set((x * 2) / this.w - 1, 1 - (y * 2) / this.h, 0.5)
        .unproject(this.camera)
        .sub(o)
        .normalize()
    return intersectDecks(this.land.decks, o, d, this.ground(this.center))
  }
  visible(q: Pt, r = 160) {
    return (
      Math.abs(q.x - this.center.x) < ((this.extent * this.w) / this.h) * 1.52 + r &&
      Math.abs(q.y - this.center.y) < this.extent * 1.95 + r
    )
  }
  burst(q: Pt, element: string) {
    if (this.visible(q) && this.bursts.length < 48)
      this.bursts.push({ x: q.x, y: q.y, element, end: performance.now() + 470 })
  }
  draw(
    s: RoomState | null,
    me: Body | undefined,
    w: number,
    h: number,
    shake: number,
    aim?: { target: Pt; a: Art },
  ) {
    const lobby = !s || s.mode === 'wait' || s.mode === 'win',
      t = performance.now() / 1000
    const palette = lobby ? 0 : (s.training?.region ?? floors[s.level]!.region)
    const key = lobby ? 'title' : s.seed + '-' + palette
    const pal = regions[palette]!,
      c = pal.magic
    const { camera: cam, scene, gl, live: a, sun, ground: g } = this
    if (s && this.lastTick !== s.clock) {
      this.lastTick = s.clock
      this.tickTime = t
    }
    const visualClock = (s?.clock ?? 0) + Math.min(48, (t - this.tickTime) * 1000)
    this.w = w
    this.h = h
    this.extent = lobby ? Math.max(227, (215 * h) / w) : Math.min(580, Math.max(314, (470 * h) / w))
    if (this.key !== key) {
      for (const m of this.chunks.values()) m.dispose()
      this.chunks.clear()
      this.key = key
      this.pipeline.reset()
      this.poses.clear()
      this.bursts = []
      this.hits = []
      this.pulses = []
      this.land = terrain(lobby ? { rooms: [], paths: [] } : s)
      for (const hall of this.land.halls)
        if (hall.feature.kind === '高台')
          this.land.decks.unshift({
            x: hall.feature.x,
            y: hall.feature.y,
            w: 155,
            h: 155,
            base: hall.base + 85,
            dx: 0,
            dz: 0,
          })
      scene.background = new T.Color(pal.sky)
      scene.fog = new T.Fog(pal.sky, 0, 3000)
    }
    const weather = lobby ? undefined : s.weather
    const rain = weather?.kind === '雨'
    this.pipeline.begin(t, weather?.kind, rain ? specials.火水水火!.life - (weather.end - visualClock) : 0)
    a.reset()
    const focus = lobby ? stage : (me ?? s.rooms[0]!)
    this.center = { x: focus.x + Math.sin(t * 137) * shake * 0.48, y: focus.y }
    const { x, y: z } = this.center
    const distance = this.extent / Math.tan((cam.fov * Math.PI) / 360)
    const elevation = lobby ? 0.44 : 0.94,
      orbit = lobby ? 0.13 * Math.sin(t * 0.21) : 0
    const targetY = g(this.center) + (lobby ? 72 : 16)
    cam.position.set(
      x + distance * Math.cos(elevation) * Math.sin(orbit),
      targetY + distance * Math.sin(elevation),
      z + distance * Math.cos(elevation) * Math.cos(orbit),
    )
    cam.aspect = w / h
    cam.lookAt(x, targetY, z)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    const fog = scene.fog as T.Fog
    fog.near = distance + 60
    fog.far = distance + (lobby ? 1150 : 1420)
    sun.position.set(x - 560, 1040, z + 380)
    sun.target.position.set(x, 0, z)
    this.lamp.color.set(c)
    this.lamp.position.set(x, targetY + 70, z)
    this.lamp.intensity = lobby ? 96000 : 23000 + 3000 * Math.sin(t * 3)
    const d = Math.min(devicePixelRatio, 1.75, Math.sqrt(3200000 / (w * h)))
    if (gl.domElement.width !== Math.round(w * d) || gl.domElement.height !== Math.round(h * d))
      gl.setSize(Math.round(w * d), Math.round(h * d), false)
    for (const b of lobby ? [stage] : [...this.land.halls, ...this.land.bridges]) {
      let chunk = this.chunks.get(b)
      const show = lobby || this.visible(b, Math.max(b.w, b.h) / 2 + 170)
      if (!chunk && show) {
        chunk =
          b.dx || b.dz || this.land.bridges.includes(b)
            ? bridge(b, pal)
            : terrace(b, this.land.bridges, pal, lobby)
        this.chunks.set(b, chunk)
        scene.add(chunk.group)
      }
      if (chunk) chunk.group.visible = show
      if (!lobby && show && !this.land.bridges.includes(b))
        ambience(a.local(b.x, b.base, b.y), b, palette, t)
    }
    if (!lobby) {
      // A continuous ground plane fills the view beyond the walkable perimeter.
      const ground = ['#203d2c', '#163a42', '#15131e', '#608698', '#955337'][palette]!
      a.put('box', ground, x, -92, z, 6000, 12, 6000)
      for (let i = 0; i < 50; i++) {
        const u = Math.floor(x / 225) * 225 + (i % 10 - 5) * 225
        const v = Math.floor(z / 320) * 320 + (Math.floor(i / 10) - 2) * 320
        const seed = Math.sin(u * .137 + v * .014)
        if (palette === 1) {
          const r = 32 + 21 * Math.sin(t * 1.4 + seed * 8)
          a.put('wire', '#39645b', u, -84, v, r, 1, r)
        } else if (palette !== 2) {
          a.put('rock', palette === 0 ? '#2f5131' : palette === 3 ? '#aecbd6' : '#c48541', u, -105, v, 170, 48 + seed * 13, 120, seed)
        }
      }
    }
    // Broken columns recede into the mist underneath the traversable decks.
    if (lobby) for (let i = 0; i < 96; i++) {
      const u = Math.sin(i * 13) * 1140, v = -320 - ((i * 127) % 960)
      const top = Math.sin(i * 44) * 245 - 60
      const r = 25 + ((i * 59) % 90)
      a.put('cap', pal.rock, u, -1020, v, r, 1020 + top, r, i)
      a.put('drum', pal.rim, u, top, v, r * 0.81, 16, r * 0.81, i)
      if (i % 3 === 0) a.put('gem', c, u, top + 58, v, 9, 37, 9, t, 0, 0, 'fire')
    }
    if (lobby) {
      gateway(a, 0, 0, -22, 143, c, t)
      for (const k of [-1, 1]) {
        actor(
          a,
          k * 125,
          0,
          92,
          35,
          '巫师',
          Math.PI / 2 + k * 0.46,
          t + k,
          0,
          0,
          k === 1 ? costumes[1]! : costumes[0]!,
          k === 1 ? '#ffbd70' : c,
        )
        const p = a.local(k * 229, 0, -98)
        p('cap', pal.rock, 0, 0, 0, 42, 282, 42)
        for (const h of [24, 208, 242, 278]) p('drum', gold, 0, h, 0, 42, 9, 42)
        p('spike', gold, 0, 328, 0, 34, 94, 34)
        for (let i = 0; i < 10; i++)
          p('block', '#a33234', 0, 220 - i * 16, 42 + Math.sin(i * 0.6 + t * 2) * 7, 52, 17, 4, 0, 0, 0.12)
        p('gem', gold, 0, 164, 54, 16, 34, 5)
      }
    } else {
      for (const r of s.rooms) {
        if (r !== s.rooms[s.current] && !this.visible(r, Math.max(r.w, r.h) / 2)) continue
        const seal = (q: Pt, radius: number, color: string, on = true) => {
          const b = a.local(q.x, g(q), q.y, 0, radius)
          b('disc', ink, 0, 0.016, 0, 1)
          b('band', gold, 0, 0.035, 0, 0.98, 0.32, 0.98)
          b('wire', color, 0, 0.05, 0, 0.78, 1, 0.78, 0, 0, 0, 'fire')
          for (let i = 0; i < 4; i++) {
            const angle = (i * tau) / 4 + t * 0.4
            b(
              'gem',
              color,
              0.48 * Math.sin(angle),
              0.06,
              0.48 * Math.cos(angle),
              0.09,
              0.02,
              0.27,
              angle,
              0,
              0,
              'fire',
            )
          }
          if (on) b('mist', color, 0, 0.08, 0, 1.3, 1, 1.3, 0, 0, 0, 'aura')
        }
        for (const f of [r.feature, ...r.extras]) {
          const p = a.local(f.x, g(f), f.y)
          if (f.kind === '岩柱' || f.kind === '符墙') {
            const wall = f.kind === '符墙'
            if (palette === 0) {
              if (wall) {
                for (let i = -5; i <= 5; i++) {
                  const h = 60 + 13 * Math.sin(i * 8)
                  p('cap', '#583b31', 0, 0, i * 19, 16, h, 13)
                  p('drum', '#c19158', 0, h, i * 19, 10, 2, 9)
                }
                for (const side of [-1, 1]) p('block', '#805038', side * 14, 34, 0, 9, 11, 220)
              } else {
                p('cap', '#553728', 0, 0, 0, f.r, 75, f.r)
                p('drum', '#b98049', 0, 75, 0, f.r * .67, 2, f.r * .67)
                for (let j = 1; j < 4; j++)
                  p('wire', '#815630', 0, 77, 0, j * f.r * .16, 1, j * f.r * .16)
                for (let j = 0; j < 6; j++)
                  p('rock', '#638b44', Math.sin(j) * f.r * .7, 64, Math.cos(j) * f.r * .7, 17, 12, 20, j)
              }
              continue
            }
            if (wall) p('block', pal.rock, 0, 31, 0, 42, 62, 220)
            for (let i = 0; i < 7; i++) {
              const u = wall ? 0 : Math.sin(i * 2.4) * f.r * 0.55,
                v = wall ? (i - 3) * 30 : Math.cos(i * 2.4) * f.r * 0.55
              const radius = wall ? 19 : f.r * 0.5,
                h = wall ? 74 : 46 + Math.sin(i * 12) * 32
              p('cap', pal.rock, u, 0, v, radius, h, radius, i)
              p('cap', pal.rim, u, h, v, radius * 0.88, 8, radius * 0.88, i)
              p('gem', i % 3 ? pal.leaf : c, u, h + 11, v, 8, 20, 8, i, 0.29)
            }
          } else if (f.kind === '起点') seal(f, f.r, c)
          else if (f.kind === '高台') {
            const base = a.local(f.x, g(r), f.y)
            base('drum', pal.rock, 0, 42, 0, 88, 84, 88)
            base('drum', gold, 0, 82, 0, 91, 6, 91)
            for (let j = 0; j < 8; j++)
              base(
                'block',
                pal.rim,
                Math.sin((j * tau) / 8) * 80,
                95,
                Math.cos((j * tau) / 8) * 80,
                24,
                22,
                20,
                (j * tau) / 8,
              )
          }
        }
        if (s.current === vendorRoom(s) && r === s.rooms[s.current] && r.done) {
          const shop = vendor(s)
          merchant(a, shop.x, g(shop), shop.y, t, !!me && dist(shop, me) <= 146)
        }
      }
      // The portcullis itself is the only signal that the path has opened.
      for (const [i, b] of this.land.bridges.entries()) {
        if (!this.visible(b, b.w / 2 + 120)) continue
        const y = b.y
        const far = b.x + b.w / 2
        const near = b.x - b.w / 2
        const since = s.rooms[i]!.openedAt
        const lift = since === undefined ? 0 : clamp((visualClock - since) / 440)
        const closed = s.rooms[i + 1]!.lock
        const sink = closed ? 0 : lift
        for (const x of [near, far]) {
          const floor = g({ x, y })
          for (const side of [-1, 1]) {
            const post = a.local(x, floor, y + side * (b.h / 2 + 10))
            post('block', pal.rock, 0, 44, 0, 38, 92, 32)
            post('block', gold, 0, 84, 0, 40, 5, 35)
            post('gem', c, 0, 105, 0, 9, 18, 9, t, 0, 0, 'fire')
          }
          const down = x === near ? (s.rooms[i]!.done ? 1 : 0) : sink
          if (down < 1) {
            const grille = a.local(x, floor - 108 * down, y)
            for (let j = -5; j <= 5; j++) {
              grille('block', pal.rock, 0, 38, j * 23, 12, 82, 10)
              grille('spike', gold, 0, 80, j * 23, 7, 18, 7)
            }
            for (const h of [20, 65]) grille('block', gold, 0, h, 0, 14, 6, b.h)
          }
        }
      }
      const room=s.rooms[s.current]!
      if(room.label==='首领'&&room.done&&s.level<2){
        const q=descent(room)
        gateway(a,q.x,g(q),q.y,96,c,t)
        circle(a,g,q,112,c)
      }
      for (const d of s.drops) {
        const p = a.local(d.x, g(d), d.y)
        const tint = ranks[d.item.tier]!
        if (d.item.slot === '卷') parchment(a, d, g(d) - 28, t, 0.45)
        else p('gem', tint, 0, 23 + 5 * Math.sin(t * 3), 0, 12, 17, 12, t, 0, 0, 'metal')
        p('drum', light, 0, 54, 0, 2, 108, 2, 0, 0, 0, 'pool')
        p('mist', tint, 0, 2, 0, 53, 1, 53, 0, 0, 0, 'aura')
      }
      const bodies = [...s.units, ...Object.values(s.party)]
      for (const u of bodies) {
        if (!this.visible(u) || ('online' in u && !u.online)) continue
        const p = a.local(u.x, g(u), u.y)
        if (!u.hp) {
          p('gem', '#a3a5d5', 0, 24, 0, 15, 23, 15, t)
          continue
        }
        if (u.expires) {
          if(u.kind==='地刺'||u.kind==='凝岩'){
            p('rock','#805450',0,20,0,22,27,23)
            p('gem',gold,0,50,0,13,21,13)
          }else if (u.kind === '岩墙') {
            for (let j = 0; j < 3; j++)
              for (let i = -2; i <= 2; i++)
                p('block', j === 2 ? '#bd8658' : '#875947', 0, 10 + j * 20, i * 28, 36, 19, 27, i * 0.03)
          } else
            for (let i = -2; i <= 2; i++)
              p(
                'gem',
                i % 2 ? '#83eaff' : '#bceeff',
                0,
                23,
                i * 28,
                23,
                49 + Math.cos(i) * 12,
                20,
                0,
                i * 0.09,
              )
          continue
        }
        if (u.underground) {
          for (let j = 0; j < 7; j++)
            p(
              'rock',
              '#b89770',
              Math.sin(j * 3) * 13,
              4 + Math.sin(t * 12 + j) * 5,
              Math.cos(j * 2) * 20,
              9,
              10,
              9,
              j,
            )
          continue
        }
        if(['生命树','星核'].includes(u.kind)){
          const boss=s.units.find(x=>x.kind==='首领')
          if(boss)trace(a,g,u,boss,u.kind==='生命树'?'#80ff83':'#b784ff',4+2*Math.sin(t*4),26,'shine')
        }
        aura(p,u,t)
        if(u.flags.隐身)continue
        if (u.flags.举盾) {
          const shield = a.local(u.x, g(u), u.y, Math.PI / 2 - u.angle)
          shield('block', '#754329', 0, 40, 34, 58, 78, 9)
          shield('block', gold, 0, 40, 40, 9, 78, 3)
          shield('gem', '#ffb533', 0, 42, 44, 12, 17, 6, 0, 0, 0, 'fire')
          circle(a, g, u, 44, '#ffcc63', u.angle - Math.PI / 2, Math.PI)
        }
        if (u.elite) circle(a, g, u, u.r + 7, '#ff9344')
        if (u.flags.庇) circle(a, g, u, u.r + 10, '#88ffde')
        const pose = this.poses.get(u.id) ?? { x: u.x, y: u.y, stride: 0, cast: 0, angle: u.angle, hp: u.hp }
        const beam = s.fx.find((f) => f.owner === u.id && ['射线', '喷射'].includes(f.a.form))
        const k = u.job?.code.at(-1) ?? s.party[u.id]?.hand.at(-1) ?? Object.keys(beam?.a.hit ?? {})[0] ?? ''
        const color = colors[k] ?? c
        pose.stride += ((dist(u, pose) > 0.03 ? 1 : 0) - pose.stride) * 0.25
        pose.cast += ((u.job || beam ? 1 : 0) - pose.cast) * 0.31
        pose.angle += Math.atan2(Math.sin(u.angle - pose.angle), Math.cos(u.angle - pose.angle)) * 0.32
        const hit = this.hits.find((h) => h.id === u.id && h.n > 0)
        const impact = hit ? Math.max(0, 1 - (t - hit.start) * 6) : 0
        if (pose.hp > u.hp && !hit) this.burst(u, '岩')
        if (u.flags.冻) pose.stride = 0
        const directWater = u.flags.水 && !rain && weatherMix.x === 0
        if (u.flags.火 || u.flags.速 || u.flags.雷 || directWater)
          for (let i = 0; i < 6; i++) {
            const key = u.flags.火 ? '火' : u.flags.雷 ? '雷' : directWater ? '水' : '生'
            const v = (i * 0.62 + t * 1.6) % 1
            mote(
              p,
              key,
              Math.sin(i) * u.r,
              6 + 44 * v,
              Math.cos(i) * u.r,
              4 * Math.sin(Math.PI * v),
              i + t * 2,
            )
          }
        Object.assign(pose, { x: u.x, y: u.y, hp: u.hp })
        this.poses.set(u.id, pose)
        a.coat = u.flags.冻 ? 'frozen' : u.flags.冰 ? 'chill' : directWater ? 'wet' : 'base'
        actor(
          a,
          u.x,
          g(u)+(u.flags.浮空||u.flags.水泡?24+6*Math.sin(t*5):0),
          u.y,
          u.r,
          u.model ?? u.kind,
          pose.angle,
          u.flags.冻 ? 0 : t,
          pose.stride,
          pose.cast,
          costume(s, u.id),
          color,
          s.party[u.id]?.wear,
          impact,
          s.rooms[u.room]?.phase,u.guardHits,
        )
        a.coat = 'base'
        if (u === me) circle(a, g, u, u.r + 5, '#9bffe1')
        if (u.job) {
          if (!s.party[u.id] && ['冲击','场'].includes(u.job.a.form)) circle(a, g, u.job.target, u.job.a.r, '#ff593c')
          if(!s.party[u.id]&&u.job.a.form==='射线')trace(a,g,u,along(u,u.angle,u.job.a.range),'#ff7658',4)
          if (u.job.a.form === '突进')
            for (const sign of [-1, 1])
              trace(
                a,
                g,
                along(u, u.angle + (sign * Math.PI) / 2, u.r),
                along(u.job.target, u.angle + (sign * Math.PI) / 2, u.r),
                '#ff593c',
                4,
              )
          if (!s.party[u.id] && u.job.a.form === '爪') {
            const half = (u.job.a.r * Math.PI) / 360
            circle(a, g, u, u.job.a.range, '#ff6b40', u.angle - half, 2 * half)
            for (const sign of [-1, 1])
              trace(a, g, u, along(u, u.angle + sign * half, u.job.a.range), '#ff7443', 2)
          }
          const progress = clamp(1 - (u.job.at - visualClock) / u.job.a.cast)
          if (scrolls[u.job.code]?.name === u.job.a.name) {
            parchment(a, { x: u.x, y: u.y + 34 }, g(u), t, progress)
            gather(p, u.job.a.form, progress, t)
          }
          for (const [i, key] of [...u.job.code].entries()) {
            const angle = t * 3 + (i * tau) / u.job.code.length
            mote(p, key, Math.cos(angle) * 38, 24 + progress * 35, Math.sin(angle) * 38, 7, angle)
          }
          circle(a, g, u, u.r + 11, s.party[u.id] ? color : '#ff7443', -Math.PI / 2, tau * progress)
        }
        if (u.armor.length) {
          const tint = colors[u.armor.at(-1)?.element ?? '盾']!
          for (let j = 0; j < 8; j++) {
            const theta = t * 0.78 + (j * tau) / 8
            const x = 36 * Math.sin(theta),
              z = 36 * Math.cos(theta)
            p('tile', tint, x, 35, z, 19, 2, 19, theta, 0, 1.57, 'pool')
            p('gem', tint, x, 35, z, 3, 8, 3, theta, 0, 0, 'fire')
          }
          p('wire', tint, 0, 34, 0, 38, 38, 38, t, 0, 0.35, 'fire')
        }
      }
      for (const id of this.poses.keys()) if (!bodies.some((u) => u.id === id)) this.poses.delete(id)
      for (const f of s.fx) {
        if (!this.visible(f, Math.max(f.a.range, f.a.r) + 128)) continue
        // Never show an impact before the simulation confirms its start.
        const clock =
          s.clock < f.born ? Math.min(f.born - 0.01, visualClock) : Math.min(f.born + f.a.life, visualClock)
        if(f.a.name==='日光'&&clock<f.born)trace(a,g,f,along(f,f.angle,f.a.range),'#ff994d',4)
        if (f.secondary && f.lines.length === 2) {
          const start = f.lines[0]!,
            end = f.lines[1]!
          let last = start
          for (let j = 1; j <= 6; j++) {
            const q = along(start, dir(start, end), (dist(start, end) * j) / 6)
            if (j < 6) q.y += Math.sin(j * 19 + t * 32) * 11
            trace(a, g, last, q, '#d8aaff', 4)
            last = q
          }
        }
        spell(a, g, f, clock, t, bodies)
        if (f.a.name === '黑洞' || f.a.name === '陨石' || f.a.name === '遗迹烈焰') {
          const hole = f.a.name === '黑洞'
          this.pipeline.add(
            hole ? '黑洞' : '爆炸',
            f,
            g(f),
            f.a.r * (hole ? 1 : 1.32),
            (clock - f.born) / f.a.life,
            cam,
          )
        }
        if (f.a.name === '黑洞' && this.visible(f, f.a.r)) {
          this.lamp.position.set(f.x, g(f) + 102, f.y)
          this.lamp.color.set('#ffa35a')
          this.lamp.intensity = 44000 + 22000 * Math.cos(((clock - f.born) * Math.PI) / 250)
        }
      }
      const goal = me && s.party[me.id]?.goal
      if (goal) circle(a, g, goal, 12 + 3 * Math.sin(t * 9), light)
      if (aim && me) {
        const { target, a: art } = aim,
          angle = dir(me, target)
        if (art.form === '喷射') {
          const half = (art.r * Math.PI) / 360
          circle(a, g, me, art.range, light, angle - half, 2 * half)
          for (const k of [-1, 1]) trace(a, g, me, along(me, angle + k * half, art.range), light, 2)
        } else if(art.speed && art.form==='场'||art.name==='熔岩裂隙'){
          const origin=landing(s,me,target,art.range)
          const reach=art.name==='熔岩裂隙'?560:art.speed*art.life/1000
          const end=landing(s,me,along(origin,angle,reach),reach+art.range)
          circle(a,g,origin,art.r,light)
          for(let i=0;i<dist(origin,end);i+=32)trace(a,g,along(origin,angle,i),along(origin,angle,i+16),light,2)
        } else if (['射线', '飞弹'].includes(art.form)) {
          for (let i = 0; i < art.range; i += 21)
            trace(a, g, along(me, angle, i), along(me, angle, Math.min(art.range, i + 12)), light, 2)
        } else {
          const q = { ...me, r: art.form === '闪现' ? 24 : 0 }
          if (art.form === '闪现') move(s, q, target, art.range, true)
          else if (art.range) Object.assign(q, landing(s, me, target, art.range))
          circle(a, g, q, art.form === '盾' ? 32 : Math.max(24, art.r), light)
        }
      }
    }
    this.hits = this.hits.filter((h) => t - h.start < 0.48)
    this.pulses = this.pulses.filter((v) => t - v.start < duration(v.form))
    for (const v of this.pulses) {
      const k = clamp((t - v.start) / duration(v.form))
      const global = v.form === '减半' || v.form === '均衡'
      // Keep the projected field and its 3D debris together when the caster is off camera.
      let source = v
      if (global) {
        if (!this.visible(v) && !v.targets.some((q) => this.visible(q))) continue
        vec.set(v.x, g(v), v.y).project(cam)
        if (Math.abs(vec.x) > 0.8 || Math.abs(vec.y) > 0.8 || vec.z > 1) source = { ...v, ...this.center }
      }
      release(a, g, source, k, (q) => this.visible(q))
      const tint = ritualColor[v.form]
      if (tint && (this.visible(v) || v.targets.some((q) => this.visible(q)))) {
        const loc =
          v.form === '湮灭' ? (v.targets[0] ?? v) : global ? source : this.visible(v, 0) ? v : this.center
        if (v.form === '减半' || v.form === '均衡' || (v.form === '湮灭' && v.targets.length))
          this.pipeline.add(
            v.form,
            loc,
            g(loc),
            v.form === '减半' ? 585 : v.form === '均衡' ? Math.min(650, this.extent * 1.48, this.extent * cam.aspect * 1.3) : 229,
            k,
            cam,
          )
        this.lamp.position.set(loc.x, g(loc) + 135, loc.y)
        this.lamp.color.set(tint)
        this.lamp.intensity = 23000 + 135000 * Math.sin(Math.PI * Math.sqrt(k)) * (1 - k)
      }
    }
    for (const h of this.hits) {
      const k = (t - h.start) / 0.48
      if (h.projectile === '熔岩弹' || h.projectile === '碎冰岩弹')
        shatter(a.local(h.x, g(h), h.y), k, h.projectile === '熔岩弹')
      if (h.element === '火' && h.n >= 18) this.pipeline.add('爆炸', h, g(h), Math.min(126, 50 + h.n), k, cam)
      if (h.blocked) circle(a, g, h, 32 + (h.broken ? 52 : 12) * k, '#ffe39a', 0, tau * (1 - k))
      if (h.dead || h.broken)
        for (let i = 0; i < 10; i++) {
          const q = along(h, i * 2.4, 52 * k)
          a.put(
            h.dead ? 'rock' : 'gem',
            h.dead ? '#634555' : gold,
            q.x,
            g(h) + 9 + 45 * Math.sin(k * Math.PI),
            q.y,
            7 * (1 - k),
            13 * (1 - k),
            7 * (1 - k),
            i,
            k * 4,
          )
        }
    }
    this.bursts = this.bursts.filter((b) => b.end > t * 1000)
    for (const b of this.bursts) scatter(a, g, b, b.element, clamp(1 - (b.end - t * 1000) / 470))
    this.snow.update(t, weather?.kind === '雪', x, g(this.center), z, this.extent, w / h, d)
    if (weather?.kind !== '雪')
      for (let i = 0; i < (rain ? 260 : 132); i++) {
        const u = (((i * 0.618 + t * 0.016) % 1) - 0.5) * 2000,
          v = (((i * 0.4137) % 1) - 0.5) * 1700
        const h = ((((i * 0.754 - t * (rain ? 1.35 : 0.042)) % 1) + 1) % 1) * 410
        const size = rain ? 0.85 : 1.1 + 0.65 * Math.sin(i + t * 3)
        a.put(
          'gem',
          rain ? '#c6edff' : i % 4 ? c : ivory,
          x + u,
          h,
          z + v,
          size,
          rain ? 11 : size * 1.5,
          size,
          0,
          0.22,
          0,
          'fire',
        )
      }
    a.flush()
    this.pipeline.render(scene, cam)
  }
}
