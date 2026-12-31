import { loot } from './regalia'
import {gesture} from './gesture'
import {links} from './arena'
import {shot} from './cinema'
import { shatter } from './comboVisuals'
import { ambience } from './habitats'
import { Snowfall } from './snow'
import { weatherMix } from './surfaces'
import { Pipeline } from './pipeline'
import { duration, gather, ritualColor } from './rituals'
import { scatter, mote, clamp } from './elements'
import * as T from 'three'
import {aura} from './invocations'
import { descent, along, inside, dir, dist, vendorRoom, vendor, type Body, type Pt, type RoomState } from './shared'
import { Studio, ink, ivory, gold, light, tau } from './atelier'
import { actor, merchant, ranks } from './actors'
import { bridge, gateway, regions, terrace } from './ruins'
import { height, intersectDecks, terrain, type Deck } from './terrain'
import { release, parchment, circle, colors, spell, trace } from './spells'
import { move, landing, sceneRegion } from './map'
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
  live = new Studio(true)
  private scenery: Deck[] = []
  private beams = new Map<string, RoomState['fx'][number]>()
  private latestHits = new Map<string, number>()
  private bodyIds = new Set<string>()
  private view = new T.Frustum()
  private projection = new T.Matrix4()
  private particle = new T.Sphere()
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
    for (const b of this.land.decks) if (inside(q, b, -0.01)) return height(b, q)
    return 0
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
  private shotTime=0
  private shotFrame=-1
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
    const palette = lobby ? 0 : sceneRegion(s)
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
      this.beams.clear()
      this.latestHits.clear()
      this.bodyIds.clear()
      this.bursts = []
      this.hits = []
      this.pulses = []
      this.land = terrain(lobby ? { rooms: [], paths: [] } : s)
      this.scenery = lobby ? [stage] : [...this.land.decks]
      for (const hall of this.land.halls)
        if (hall.feature.kind === 'tower')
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
    const rain = weather?.kind === 'rain'
    this.pipeline.begin(t, weather?.kind, rain ? specials.FWWF!.life - (weather.end - visualClock) : 0)
    a.reset()
    const focus = lobby ? stage : (me ?? s.rooms[0]!)
    const normal=this.extent/Math.tan(cam.fov*Math.PI/360)
    if(this.shotFrame!==s?.reveal?.elapsed){this.shotTime=t;this.shotFrame=s?.reveal?.elapsed??-1}
    const sceneShot=s?.reveal?shot(s,focus,normal,a,g,t,(s.reveal.elapsed+Math.min(50,(t-this.shotTime)*1000))/s.reveal.length):undefined
    this.center.x = sceneShot?.x??focus.x + Math.sin(t * 137) * shake * 0.48
    this.center.y = sceneShot?.y??focus.y
    const { x, y: z } = this.center
    const distance=sceneShot?.distance??normal
    const elevation = sceneShot?.elevation??(lobby ? 0.44 : 0.94),
      orbit = sceneShot?.orbit??(lobby ? 0.13 * Math.sin(t * 0.21) : 0)
    const centerHeight = g(this.center)
    const targetY = centerHeight + (sceneShot?.height??(lobby ? 72 : 16))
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
    const storm = s?.fx.some(f => f.a.spellId === 'meteor' && f.born <= s.clock && s.clock < f.born + f.a.life)
      && s.fx.some(f => f.a.spellId === 'meteor' && f.born > s.clock + 700)
    const flare=s?.reveal?.boss==='solarFurnace'?Math.sin(Math.PI*(sceneShot?.k??0)):0
    sun.intensity=storm?1.25:2.5+1.6*flare
    sun.position.set(x - 560, 1040, z + 380)
    sun.target.position.set(x, 0, z)
    this.lamp.color.set(c)
    this.lamp.position.set(x, targetY + 70, z)
    this.lamp.intensity = lobby ? 96000 : 23000 + 3000 * Math.sin(t * 3)
    const d = Math.min(devicePixelRatio, 1.75, Math.sqrt(3200000 / (w * h)))
    if (gl.domElement.width !== Math.round(w * d) || gl.domElement.height !== Math.round(h * d))
      gl.setSize(Math.round(w * d), Math.round(h * d), false)
    for (const b of this.scenery) {
      let chunk = this.chunks.get(b)
      const show = lobby || this.visible(b, Math.max(b.w, b.h) / 2 + 170)
      if (!chunk && show) {
        chunk =
          b.dx || b.dz || this.land.bridges.includes(b)
            ? bridge(b, pal)
            : terrace(b, this.land.bridges, pal, lobby, s?.seed)
        this.chunks.set(b, chunk)
        scene.add(chunk.group)
      }
      if (chunk) chunk.group.visible = show
      if (!lobby && show && !this.land.bridges.includes(b))
        ambience(a.local(b.x, b.base, b.y), b, palette, t)
    }
    if (!lobby) {
      // A continuous ground plane fills the view beyond the walkable perimeter.
      const ground = ['#143547', '#163a42', '#15131e', '#608698', '#955337'][palette]!
      a.put('box', ground, x, -92, z, 6000, 12, 6000)
      for (let i = 0; i < 50; i++) {
        const u = Math.floor(x / 225) * 225 + (i % 10 - 5) * 225
        const v = Math.floor(z / 320) * 320 + (Math.floor(i / 10) - 2) * 320
        const seed = Math.sin(u * .137 + v * .014)
        if (palette === 1) {
          const r = 32 + 21 * Math.sin(t * 1.4 + seed * 8)
          a.put('wire', '#39645b', u, -84, v, r, 1, r)
        } else if (palette !== 2) {
          a.put('rock', palette === 0 ? '#295469' : palette === 3 ? '#aecbd6' : '#c48541', u, -105, v, 170, 48 + seed * 13, 120, seed)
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
          'mage',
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
          if (f.kind === 'pillar' || f.kind === 'runeWall') {
            const wall = f.kind === 'runeWall'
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
            if(!wall && palette===1){
              p('ruinPillar','#ffffff',0,0,0,f.r/24,.72,f.r/24,f.x)
              p('thicket','#fffbb7',0,8,0,f.r*1.12,21,f.r)
              continue
            }
            if(wall && palette===2)p('chain','#ffffff',-24,31,0,1.41,1,1,Math.PI/2)
            if (wall) p('block', pal.rock, 0, 31, 0, 42, 62, 220)
            for (let i = 0; i < 7; i++) {
              const u = wall ? 0 : Math.sin(i * 2.4) * f.r * 0.55,
                v = wall ? (i - 3) * 30 : Math.cos(i * 2.4) * f.r * 0.55
              const radius = wall ? 19 : f.r * 0.5,
                h = wall ? 74 : 46 + Math.sin(i * 12) * 32
              p('cap', pal.rock, u, 0, v, radius, h, radius, i)
              p('cap', pal.rim, u, h, v, radius * 0.88, 8, radius * 0.88, i)
              p(palette===3?'iceCluster':palette===4?'ivoryCrest':palette===2?'emberCluster':'thicket', '#ffffff', u, h + 6, v, 13, 21, 13, i, .29)
            }
          } else if (f.kind === 'start') seal(f, f.r, c)
          else if (f.kind === 'tower') {
            const base = a.local(f.x, g(r), f.y)
            base('drum', pal.rock, 0, 42, 0, 88, 84, 88)
            base('drum', gold, 0, 82, 0, 91, 6, 91)
            base('shock',pal.magic,0,66,0,89,235,89,t*.31,0,0,'fire')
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
            grille('buckler',pal.rim,0,47,0,22,24,37,Math.PI/2)
            for (const h of [20, 65]) grille('block', gold, 0, h, 0, 14, 6, b.h)
          }
        }
      }
      const room=s.rooms[s.current]!
      if(room.label==='boss'&&room.done&&s.level<2){
        const q=descent(room)
        gateway(a,q.x,g(q),q.y,96,c,t)
        circle(a,g,q,112,c)
      }
      for (const d of s.drops) {
        const p = a.local(d.x, g(d), d.y)
        const tint = ranks[d.item.tier]!
        if (d.item.slot === 'scroll') parchment(a, d, g(d) - 28, t, 0.45)
        else loot(p,d.item,t,tint)
        p('drum', light, 0, 54, 0, 2, 108, 2, 0, 0, 0, 'pool')
        p('mist', tint, 0, 2, 0, 53, 1, 53, 0, 0, 0, 'aura')
      }
      const bodies = s.reveal?.preview?[]:[...s.units, ...Object.values(s.party)]
      if(storm){
        this.lamp.color.set('#ff682c');this.lamp.intensity=96000
      }
      if(!s.reveal)for(const {a:start,b:end,kind} of links(s)){
        const chain=kind==='anchor',star=kind==='starLine'
        const tint=chain?'#83ebff':star&&room.phase===2?'#ff4384':'#c794ff'
        const n=Math.ceil(dist(start,end)/(chain?22:42)),angle=dir(start,end)
        trace(a,g,start,end,tint,star?6:3,21,'shine')
        for(let i=0;i<n;i++){
          const q=along(start,angle,(i+(t*2)%1)*dist(start,end)/n)
          const draw=a.local(q.x,g(q),q.y,Math.PI/2-angle)
          draw(chain?'wire':'gem',tint,0,21,0,chain?7:4,chain?8:5,12,0,0,i*1.57,'fire')
        }
        if(chain)a.local(end.x,g(end),end.y)('spike','#89e7ff',0,28,0,23,65,23)
      }
      this.beams.clear()
      for (const f of s.fx)
        if ((f.a.form === 'ray' || f.a.form === 'spray') && !this.beams.has(f.owner))
          this.beams.set(f.owner, f)
      this.latestHits.clear()
      for (const h of this.hits)
        if (h.n > 0 && !this.latestHits.has(h.id)) this.latestHits.set(h.id, h.start)
      this.bodyIds.clear()
      for (const u of bodies) {
        this.bodyIds.add(u.id)
        if (!this.visible(u) || ('online' in u && !u.online)) continue
        const p = a.local(u.x, g(u), u.y)
        if (!u.hp) {
          p('facets', '#cceaff', 0, 21 + Math.sin(t*2)*3, 0, 16, 19, 16, t*.47)
          continue
        }
        if(u.kind==='mirrorCrystal'){
          p('buckler','#ddfaff',0,54,0,29,46,34,t,0,0,'fire')
          p('wire','#e0fbff',0,54,0,37,48,37,t,0,1,'fire')
        }else if(u.kind==='rootWall'){
          for(let i=-3;i<=3;i++){
            p('spike','#6d412e',0,8,i*20,18,96-6*Math.abs(i),21,0,i*.1)
            p('thicket','#c2ffbc',0,38,i*20,17,19,14,i)
          }
        }else if (u.expires) {
          if(u.kind==='spike'||u.kind==='solidRock'){
            p('rock','#805450',0,20,0,22,27,23)
            p('basalt','#ffffff',0,42,0,18,27,17,t*.09)
            p('thicket','#b79463',0,9,0,24,17,21)
          }else if (u.kind === 'rockWall') {
            for (let i=-2;i<=2;i++){
              const h=44+Math.cos(i)*14
              p('rock','#80504a',0,h*.47,i*28,21,h*.67,21,i)
              p('basalt','#fff4cc',0,h,i*28,18,21,19,i)
            }
          } else {
            for (let i=-2;i<=2;i++){
              p('splinter','#ffffff',0,27,i*28,89,52+Math.cos(i)*12,91,0,i*.09,0,'fire')
              p('iceCluster','#ffffff',0,4,i*28,25,18,22,i)
            }
          }
          continue
        }
        if(u.kind==='rootWall'||u.kind==='mirrorCrystal')continue
        if(u.underground&&u.model==='deepDevourer'){
          for(let i=0;i<3;i++)circle(a,g,u,45+(t*72+32*i)%96,'#88eaff')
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
        if(['lifeTree','starCore'].includes(u.kind)){
          const boss=s.units.find(x=>x.kind==='boss')
          if(boss)trace(a,g,u,boss,u.kind==='lifeTree'?'#80ff83':'#b784ff',4+2*Math.sin(t*4),26,'shine')
        }
        aura(p,u,t)
        if(u.flags.invisible)continue
        if (u.flags.guarding) {
          const shield = a.local(u.x, g(u), u.y, Math.PI / 2 - u.angle)
          shield('block', '#754329', 0, 40, 34, 58, 78, 9)
          shield('buckler','#ffddad',0,40,42,31,36,20)
          shield('gem', '#ffb533', 0, 42, 44, 12, 17, 6, 0, 0, 0, 'fire')
          circle(a, g, u, 44, '#ffcc63', u.angle - Math.PI / 2, Math.PI)
        }
        if (u.elite) circle(a, g, u, u.r + 7, '#ff9344')
        if (u.flags.shelter) circle(a, g, u, u.r + 10, '#88ffde')
        const pose = this.poses.get(u.id) ?? { x: u.x, y: u.y, stride: 0, cast: 0, angle: u.angle, hp: u.hp }
        const beam = this.beams.get(u.id)
        const k = u.job?.code.at(-1) ?? s.party[u.id]?.hand.at(-1) ?? Object.keys(beam?.a.hit ?? {})[0] ?? ''
        const color = colors[k] ?? c
        pose.stride += ((dist(u, pose) > 0.03 ? 1 : 0) - pose.stride) * 0.25
        pose.cast += ((u.job || beam ? 1 : 0) - pose.cast) * 0.31
        pose.angle += Math.atan2(Math.sin(u.angle - pose.angle), Math.cos(u.angle - pose.angle)) * 0.32
        const hit = this.latestHits.get(u.id)
        const impact = hit !== undefined ? Math.max(0, 1 - (t - hit) * 6) : 0
        if (pose.hp > u.hp && hit === undefined) this.burst(u, 'R')
        if (u.flags.frozen) pose.stride = 0
        const directWater = u.flags.W && !rain && weatherMix.x === 0
        if (u.flags.F || u.flags.fast || u.flags.T || directWater)
          for (let i = 0; i < 6; i++) {
            const key = u.flags.F ? 'F' : u.flags.T ? 'T' : directWater ? 'W' : 'L'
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
        a.coat = u.flags.frozen ? 'frozen' : u.flags.I ? 'chill' : directWater ? 'wet' : 'base'
        const intro=u.kind==='boss'?sceneShot?.k:undefined
        const dark=u.model==='darkWizard'
        if(dark){
          circle(a,g,u,35,'#cc75ff')
          if(u.afterimage&&u.afterimage.end>visualClock){
            const q=u.afterimage,fade=(q.end-visualClock)/420
            const shadow=a.local(q.x,g(q),q.y)
            shadow('robe','#7848b5',0,16,0,22,48,20,t,0,0,'pool')
            for(let j=0;j<10;j++)shadow('gem','#d6aeff',32*Math.sin(j),j*8+(1-fade)*37,32*Math.cos(j),4*fade,9*fade,4*fade,t,j,0,'fire')
          }
          if(u.job?.a.form==='blink')circle(a,g,u.job.target,36,'#cf8cff')
          if(intro!==undefined&&intro>.74&&intro<.97){
            const echo=a.local(u.x+58,g(u),u.y)
            echo('robe','#b696fa',0,14,0,22,42,21,0,0,0,'pool')
            for(let j=0;j<12;j++)echo('gem','#deacff',Math.sin(j)*40,35+(intro-.74)*j*26,Math.cos(j)*40,3,7,3,t,j,0,'fire')
          }
        }
        const motion=u.kind==='boss'?gesture(u.model!,intro,u,visualClock):undefined
        if(motion&&motion.lift>.1){
          const tint=colors[Object.keys(u.job?.a.hit??{})[0]??'']??(dark?'#c08cff':'#ffd07c')
          const size=u.r*motion.lift
          for(let j=0;j<6;j++){
            const angle=j*tau/6+t*3
            const radius=u.r*(1.75-motion.lift*.85)
            p('gem',tint,Math.sin(angle)*radius,u.r*(.65+motion.lift*1.45),Math.cos(angle)*radius,size*.07,size*.17,size*.07,t,j,0,'fire')
          }
        }
        actor(
          a,
          u.x+(dark&&intro!==undefined&&intro<.8?58:0),
          g(u)+(u.flags.airborne||u.flags.bubble?24+6*Math.sin(t*5):0),
          u.y,
          u.r,
          u.model ?? u.kind,
          intro===undefined?pose.angle:dark?Math.PI*(intro-.5):1.57,
          u.flags.frozen ? 0 : t,
          pose.stride,
          intro??pose.cast,
          costume(s, u.id),
          color,
          s.party[u.id]?.wear,
          impact,
          s.rooms[u.room]?.phase,u.guardHits,motion,
        )
        a.coat = 'base'
        if (u === me) circle(a, g, u, u.r + 5, '#9bffe1')
        if (u.job) {
          if (!s.party[u.id] && u.job.a.spellId !== 'meteor' && ['impact','field'].includes(u.job.a.form)) circle(a, g, u.job.target, u.job.a.r, '#ff593c')
          if(!s.party[u.id]&&u.job.a.form==='ray')trace(a,g,u,along(u,u.angle,u.job.a.range),'#ff7658',4)
          if (u.job.a.form === 'dash')
            for (const sign of [-1, 1])
              trace(
                a,
                g,
                along(u, u.angle + (sign * Math.PI) / 2, u.r),
                along(u.job.target, u.angle + (sign * Math.PI) / 2, u.r),
                '#ff593c',
                4,
              )
          if (!s.party[u.id] && u.job.a.form === 'claw') {
            const half = (u.job.a.r * Math.PI) / 360
            circle(a, g, u, u.job.a.range, '#ff6b40', u.angle - half, 2 * half)
            for (const sign of [-1, 1])
              trace(a, g, u, along(u, u.angle + sign * half, u.job.a.range), '#ff7443', 2)
          }
          const progress = clamp(1 - (u.job.at - visualClock) / u.job.a.cast)
          if (scrolls[u.job.code]?.spellId === u.job.a.spellId) {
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
          p('shock',colors[u.armor.at(-1)?.element ?? 'S']!,0,14,0,33,100,33,-t,0,0,'shine')
          const tint = colors[u.armor.at(-1)?.element ?? 'S']!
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
      for (const id of this.poses.keys()) if (!this.bodyIds.has(id)) this.poses.delete(id)
      for (const f of s.fx) {
        if(f.a.spellId==='meteor'&&s.clock<f.born-700)continue
        if (!this.visible(f, Math.max(f.a.range, f.a.r) + 128)) continue
        // Never show an impact before the simulation confirms its start.
        const clock =
          s.clock < f.born ? Math.min(f.born - 0.01, visualClock) : Math.min(f.born + f.a.life, visualClock)
        if(f.a.spellId==='sunlight'&&clock<f.born)trace(a,g,f,along(f,f.angle,f.a.range),'#ff994d',4)
        if(f.ghost){
          const q=f.ghost
          a.local(q.x,g(q),q.y,f.angle)('robe','#c482ff',0,18,0,28,58,26,0,0,0,'pool')
          if(clock<f.born)trace(a,g,q,f.a.form==='missile'||f.a.form==='ray'||f.a.form==='spray'?along(q,f.angle,f.a.range):f,'#d990ff',4)
        }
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
        if (f.a.spellId === 'blackHole' || f.a.spellId === 'ruinFlame') {
          const hole = f.a.spellId === 'blackHole'
          this.pipeline.add(
            hole ? 'blackHole' : 'explosion',
            f,
            g(f),
            f.a.r * (hole ? 1 : 1.32),
            (clock - f.born) / f.a.life,
            cam,
          )
        }
        if (f.a.spellId === 'blackHole' && this.visible(f, f.a.r)) {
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
        if(art.spellId==='meteorStorm'){
          const room=s.rooms[s.current]!
          for(const sign of [-1,1]){
            const corner={x:room.x+sign*room.w/2,y:room.y+sign*room.h/2}
            trace(a,g,corner,{...corner,x:room.x-sign*room.w/2},light,3)
            trace(a,g,corner,{...corner,y:room.y-sign*room.h/2},light,3)
          }
        }else if (art.form === 'spray') {
          const half = (art.r * Math.PI) / 360
          circle(a, g, me, art.range, light, angle - half, 2 * half)
          for (const k of [-1, 1]) trace(a, g, me, along(me, angle + k * half, art.range), light, 2)
        } else if(art.speed && art.form==='field'||art.spellId==='lavaRift'){
          const origin=landing(s,me,target,art.range)
          const reach=art.spellId==='lavaRift'?560:art.speed*art.life/1000
          const end=landing(s,me,along(origin,angle,reach),reach+art.range)
          circle(a,g,origin,art.r,light)
          for(let i=0;i<dist(origin,end);i+=32)trace(a,g,along(origin,angle,i),along(origin,angle,i+16),light,2)
        } else if (['ray', 'missile'].includes(art.form)) {
          for (let i = 0; i < art.range; i += 21)
            trace(a, g, along(me, angle, i), along(me, angle, Math.min(art.range, i + 12)), light, 2)
        } else {
          const q = { ...me, r: art.form === 'blink' ? 24 : 0 }
          if (art.form === 'blink') move(s, q, target, art.range, true)
          else if (art.range) Object.assign(q, landing(s, me, target, art.range))
          circle(a, g, q, art.form === 'shield' ? 32 : Math.max(24, art.r), light)
        }
      }
    }
    this.hits = this.hits.filter((h) => t - h.start < 0.48)
    this.pulses = this.pulses.filter((v) => t - v.start < duration(v.form))
    for (const v of this.pulses) {
      const k = clamp((t - v.start) / duration(v.form))
      const global = v.form === 'halve' || v.form === 'balance'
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
          v.form === 'annihilate' ? (v.targets[0] ?? v) : global ? source : this.visible(v, 0) ? v : this.center
        if (v.form === 'halve' || v.form === 'balance' || (v.form === 'annihilate' && v.targets.length))
          this.pipeline.add(
            v.form,
            loc,
            g(loc),
            v.form === 'halve' ? 585 : v.form === 'balance' ? Math.min(650, this.extent * 1.48, this.extent * cam.aspect * 1.3) : 229,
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
      if (h.projectile === 'lavaBolt' || h.projectile === 'iceRockBolt')
        shatter(a.local(h.x, g(h), h.y), k, h.projectile === 'lavaBolt')
      if (h.element === 'F' && h.n >= 18) this.pipeline.add('explosion', h, g(h), Math.min(126, 50 + h.n), k, cam)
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
    this.snow.update(t, weather?.kind === 'snow', x, centerHeight, z, this.extent, w / h, d)
    if(weather){
      for(let i=0;i<22;i++){
        const phase=(t*(rain?1.65:.48)+i*.618)%1
        const q={x:x+Math.sin(i*11)*this.extent*.82,y:z+Math.cos(i*16)*this.extent*.52}
        const radius=(rain?11:6)*Math.sin(phase*Math.PI)
        if(radius>.1) a.put(rain?'wire':'spark',rain?'#9adbff':'#ecfaff',q.x,g(q)+3+(rain?0:78*(1-phase)),q.y,radius,rain?24:radius,radius,i,0,0,'shine')
      }
    }
    if (weather?.kind !== 'snow') {
      // Weather gems are unlit, opaque and never cast shadows.
      this.view.setFromProjectionMatrix(this.projection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
      this.particle.radius = rain ? 11 : 3
      for (let i = 0; i < (rain ? 260 : 132); i++) {
        const u = (((i * 0.618 + t * 0.016) % 1) - 0.5) * 2000,
          v = (((i * 0.4137) % 1) - 0.5) * 1700
        const h = ((((i * 0.754 - t * (rain ? 1.35 : 0.042)) % 1) + 1) % 1) * 410
        this.particle.center.set(x + u, h, z + v)
        if (!this.view.intersectsSphere(this.particle)) continue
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
    }
    a.flush()
    this.pipeline.render(scene, cam)
  }
}
