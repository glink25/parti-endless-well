import { AudioMixer } from './audioMixer'
import { maps, bosses, cues, elements, monsters, spells, type Material } from './soundDesign'
import { sceneRegion } from './map'
import { dist, type RoomState, type Pt, type Hit, type Body } from './shared'
import type { SpellId } from './ids'
import { channel } from './magic'
import { elementalLayers } from './timbres'

type Cue = keyof typeof cues
type Bus = 'music' | 'effects'
function preference(bus: Bus) {
  try {
    const value = sessionStorage.getItem('well.' + bus)
    if (value && Number(value) >= 0 && Number(value) <= 3) return Number(value)
  } catch { /* Embedded storage is optional. */ }
  return 2
}

class Sound {
  levels = { music: preference('music'), effects: preference('effects') }
  private mixer?: AudioMixer
  private latest?: { state: RoomState; id: string }
  private ctx?: AudioContext
  private buses!: Record<Bus, GainNode>
  private deadlines = new Map<string, number>()
  private stride = 0
  private boss = ''

  constructor() {
    const unlock = () => {
      if (!window.AudioContext || document.hidden) return
      if (!this.ctx) {
        try { this.ctx = new AudioContext() } catch { return }
        const c = this.ctx
        const master = c.createDynamicsCompressor()
        master.threshold.value = -16
        master.ratio.value = 6
        master.connect(c.destination)
        this.buses = { music: c.createGain(), effects: c.createGain() }
        for (const bus of ['music', 'effects'] as const) {
          this.buses[bus].gain.value = this.levels[bus] / 3
          this.buses[bus].connect(master)
        }
        this.mixer = new AudioMixer(c, this.buses)
        if (this.latest) this.scene(this.latest.state, this.latest.id)
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
    }
    for (const event of ['pointerdown', 'keydown', 'click', 'touchend'])
      window.addEventListener(event, unlock, { capture: true, passive: true })
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return
      if (document.hidden) {
        this.mixer?.silenceWindups()
        void this.ctx.suspend().catch(() => {})
      } else unlock()
    })
  }
  set(bus: Bus, value: number) {
    this.levels[bus] = value
    if (this.ctx) this.buses[bus].gain.setTargetAtTime(value / 3, this.ctx.currentTime, .025)
    try { sessionStorage.setItem('well.' + bus, String(value)) } catch { /* Memory only. */ }
  }

  private allow(key: string, ms: number) {
    const now = performance.now()
    if (!this.ctx || document.hidden || now < (this.deadlines.get(key) ?? 0)) return false
    this.deadlines.set(key, now + ms)
    return true
  }

  cue(name: Cue) {
    if (this.allow(name, name === 'move' ? 145 : 62)) this.mixer?.play(cues[name], undefined, 1, true)
  }

  element(key: string, count: number) {
    if (key === 'S') {
      this.mixer?.shot(['ward', .39, 1.06 - count * .045, 0, .32], undefined, true)
      return
    }
    if (key === 'F') {
      this.mixer?.shot(['jet', .31, 1.01 - count * .042, 0, .22], undefined, true)
      return
    }
    const material = elements[key]
    if (material) this.mixer?.shot([material, .18, 1.21 - count * .057, 0, .12], undefined, true)
  }

  spell(name: SpellId, code: string, pos: Pt, hostile = false) {
    // Shards, triple bolts and chained impacts in a single snapshot share one attack.
    const interval = name === 'shard' || name === 'lavaRift' ? 140 : name === 'meteor' ? 190 : 64
    if (!this.allow((hostile ? 'enemy.' : 'cast.') + name, interval)) return
    const fire = !hostile && code.includes('F')
    this.mixer?.play(spells[name], pos, hostile ? .77 : 1, fire)
    if (!['missile','spray','ray','personalShield','elementalImpact'].includes(name)) return
    this.mixer?.play(elementalLayers(name === 'personalShield' ? code.replaceAll('S', '') : code), pos, hostile ? .72 : 1, fire)
  }

  hit(h: Hit, s: RoomState | null, id: string) {
    const self = id === h.id
    if (h.projectile && this.allow(h.projectile, 80)) {
      this.mixer?.shot(['rock', .64, .91], h)
      this.mixer?.shot([h.projectile === 'lavaBolt' ? 'jet' : 'ice', .38, 1.24, .045, .43], h)
    }
    if (!this.allow(h.broken ? 'break' : self ? 'hurt' : h.dead ? 'kill' : 'impact', 90)) return
    if (h.n < 0) return this.mixer?.shot(['bloom', .3, 1.28, 0, .46], h)
    if (h.blocked || h.broken) {
      this.mixer?.shot(['ward', h.broken ? .65 : .48, h.broken ? .72 : 1.07, 0, .35], h, true)
      if (h.broken) this.mixer?.shot(['split', .52, .86, .07], h, true)
      if (!h.n) return
    }
    const sample = elements[h.element]
    if (sample && !h.blocked) {
      if (sample === 'jet') this.mixer?.shot(['jet', .26, 1.02, .015, .25], h)
      else this.mixer?.shot([sample, .21, 1.34, .015, .23], h)
    }
    this.mixer?.shot(['hit', self ? .48 : .3, self ? .76 : 1.07], h, self)
    const target = s?.units.find(u => u.id === h.id)
    if (target && !target.expires && target.kind !== 'boss' && (h.dead || this.allow('pain', 470)))
      this.creature(target, h.dead ? .37 : .19, h.dead ? .72 : 1.27)
  }

  private creature(u: Body, gain: number, speed: number, warning = false) {
    const chief = u.kind === 'boss' ? bosses[u.model ?? ''] : undefined
    const [sample, rate] = monsters[u.kind] ?? ['snarl', 1]
    this.mixer?.shot([chief?.[0] ?? sample, gain, (chief?.[2] ?? rate) * speed, 0, warning ? .68 : .4], u, warning)
  }

  private scene(s: RoomState, id: string) {
    const p = s.party[id], room = s.rooms[p?.room ?? s.current]
    const boss = s.mode === 'play' && room?.active && room.label === 'boss' ? room.encounter ?? '' : ''
    const region = s.mode === 'play' ? sceneRegion(s) : 0
    this.mixer?.sync(s, p, region, boss)
    if (boss && this.boss !== boss) this.entrance(boss, false)
    if (this.mixer) this.boss = boss
    return region
  }

  private entrance(name: string, hard: boolean) {
    const voice = bosses[name]
    if (!voice) return
    const [cry, impact, speed] = voice
    this.mixer?.shot([cry, .73, speed * (hard ? 1.25 : 1), 0, 1.75], undefined, true)
    this.mixer?.shot([impact, .47, hard ? .75 : 1.03, .22, 1.4], undefined, true)
    if (hard) this.mixer?.shot(['drum', .43, .69], undefined, true)
  }

  sync(s: RoomState, old: RoomState | null, id: string) {
    this.latest = {state: s, id}
    const p = s.party[id], prev = old?.party[id], region = this.scene(s, id)
    if (!old || old.mode !== s.mode || old.level !== s.level) {
      this.stride = 0
      if (old && s.mode !== 'wait') this.cue(s.mode === 'play' ? 'start' : s.mode)
      return
    }
    if (s.mode !== 'play' || !p || !prev || !this.ctx || document.hidden) return
    if (!!p.hp !== !!prev.hp) this.cue(p.hp ? 'revive' : 'down')
    if (p.job?.a.spellId === 'meteorStorm' && p.job.at !== prev.job?.at)
      this.spell('meteorStorm', p.job.code, p)
    if (p.goal && p.hp) {
      this.stride += Math.min(40, dist(p, prev))
      if (this.stride >= 74) {
        this.stride = 0
        const ground = maps[region]!.ground
        this.mixer?.shot([ground, .145, region === 4 ? 1.22 : .96, 0, .21], p)
        this.mixer?.shot(['bag', .076, 1.18, .045, .12], p)
      }
    }
    if (s.book.length > old.book.length) this.cue('discover')
    const room = s.rooms[p.room], before = old.rooms[p.room]
    if (room && before) {
      if (s.reveal?.victory && !old.reveal?.victory) {
        const voice = bosses[s.reveal.boss]
        if (voice) this.mixer?.shot([voice[0], .56, voice[2] * .71, 0, 1.85], undefined, true)
        this.mixer?.play([['rock',.43,.76],['wing',.31,.67,.35],['bloom',.36,.85,.57]])
      } else if (room.done && !before.done) this.cue('seal')
      if (this.boss && room.phase === 2 && before.phase !== 2) this.entrance(this.boss, true)
    }
    if (p.gold !== prev.gold) this.cue('coin')
    else if (Object.keys({ ...p.wear, ...prev.wear }).some(k => p.wear[k]?.id !== prev.wear[k]?.id))
      this.cue('equip')
    else if (p.bag.length !== prev.bag.length) this.cue(p.bag.length > prev.bag.length ? 'pickup' : 'drop')

    const units = new Map(old.units.map(u => [u.id, u]))
    for (const u of s.units) {
      if (dist(p, u) > 760) continue
      const last = units.get(u.id)
      if (u.dash && !last?.dash) this.creature(u, .54, 1.19, true)
      if (u.dash && this.allow('hooves', 148)) this.mixer?.shot(['step',.42,.64], u)
      if (last?.dash && !u.dash && u.flags.stagger && dist(last.dash, u) >= 5)
        this.mixer?.shot(['rock', .88, .85], u, true)
      if (!last && (u.kind === 'iceWall' || u.kind === 'rockWall')) this.spell(u.kind, '', u)
      else if (!last && !u.expires && u.kind !== 'boss' && this.allow('spawn', 420)) this.creature(u, .31, 1)
      if (u.job && u.job.at !== last?.job?.at && this.allow('warn.' + u.kind, 180))
        this.creature(u, u.kind === 'boss' ? .52 : .32, .91, true)
    }
    const prior = new Set(old.fx.map(f => f.id))
    for (const f of s.fx) {
      if (dist(p, f) > 800) continue
      const name = f.a.spellId
      if (f.born > s.clock) {
        const lead = Math.min(f.a.delay, 700)
        if (f.born - s.clock <= lead && (!prior.has(f.id) || f.born - old.clock > lead) && this.allow('warning', 160))
          this.mixer?.shot([name === 'crystalBlast' ? 'split' : 'gust', .28, .81, 0, lead / 1000], f, true)
        continue
      }
      if (!prior.has(f.id) || f.born > old.clock) {
        this.spell(name, f.code || Object.keys(f.a.hit).join(''), f, f.enemy)
        continue
      }
      const interval = channel(f.a) ? 535 : 1120
      if (Math.floor((s.clock - f.born) / interval) === Math.floor((old.clock - f.born) / interval)) continue
      const material: Material | undefined = name === 'blackHole' ? 'void'
        : name === 'tornado' ? 'gust' : name === 'freezingStream' ? 'split'
        : name === 'stormField' || name === 'stormOrb' ? 'spark'
        : name === 'tidalSurge' ? 'splash' : name === 'fireRing' ? 'jet' : undefined
      if (material && this.allow('sustain.' + name, 270))
        this.mixer?.shot([material, .21, .89 + .27 * Math.random(), 0, .56], f)
    }
  }
}
export const sound = new Sound()
