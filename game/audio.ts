import { rate, renderTexture, type Texture } from './timbres'
import { dist, type RoomState, type Pt, type Hit } from './shared'
import { channel, keys } from './magic'

type Wave = OscillatorType | 'noise'
const pitch = (n: number) => 73.42 * 2 ** (n / 12)
const voices: Record<string, number> = { 追击者: 155, 射手: 370, 守卫: 89, 首领: 58 }
const motifs = {
  open: [19, 26], close: [24, 17], bag: [7, 12], book: [21, 28, 26],
  page: [26, 31], select: [24], slot: [12, 19], undo: [19, 12],
  error: [10, 9], move: [14], ready: [19, 24, 31], start: [0, 7, 14, 15],
  discover: [24, 31, 38, 39], coin: [31, 38], equip: [7, 19, 24],
  pickup: [19, 26], drop: [12, 5], seal: [12, 19, 26, 31], rune: [24, 29, 36],
  win: [0, 7, 12, 16, 19, 26, 28, 31], lost: [15, 14, 10, 7, 0],
  down: [12, 7, 3, 0], revive: [12, 19, 24, 27, 38],
}
type Cue = keyof typeof motifs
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
  private ctx?: AudioContext
  private buses!: Record<Bus, GainNode>
  private noise!: AudioBuffer
  private pending = 0
  private deadlines = new Map<string, number>()
  private beat = 0
  private next = 0
  private scene = 'wait'
  private depth = 0
  private listener?: Pt
  private stride = 0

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
        this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
        const data = this.noise.getChannelData(0)
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
        window.setInterval(() => this.score(), 55)
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
    }
    for (const event of ['pointerdown', 'keydown', 'click', 'touchend'])
      window.addEventListener(event, unlock, { capture: true, passive: true })
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return
      if (document.hidden) void this.ctx.suspend().catch(() => {})
      else unlock()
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

  // Each voice has a finite envelope, including sustained spells refreshed by snapshots.
  private play(wave: Wave | AudioBuffer, hz: number, end: number, length: number, volume: number,
    at?: Pt, delay = 0, attack = .006, bus: Bus = 'effects') {
    const c = this.ctx
    if (!c || !this.levels[bus] || document.hidden || this.pending >= 52) return
    const ear = this.listener
    if (ear && at) volume *= Math.max(0, 1 - dist(ear, at) / 760) ** 1.6
    if (volume < .002) return
    const t = c.currentTime + delay
    const env = c.createGain()
    if (typeof wave === 'string') {
      env.gain.setValueAtTime(0, t)
      env.gain.linearRampToValueAtTime(volume, t + attack)
      env.gain.exponentialRampToValueAtTime(.0001, t + length)
    } else env.gain.value = volume
    if (at && ear && c.createStereoPanner) {
      const pan = c.createStereoPanner()
      pan.pan.value = Math.max(-.8, Math.min(.8, (at.x - ear.x) / 490))
      env.connect(pan).connect(this.buses[bus])
    } else env.connect(this.buses[bus])
    let source: AudioScheduledSourceNode
    let frequency: AudioParam | undefined
    if (typeof wave !== 'string') {
      const buffer = c.createBufferSource()
      buffer.buffer = wave
      buffer.playbackRate.value = hz
      buffer.connect(env)
      length /= hz
      source = buffer
    } else if (wave === 'noise') {
      const buffer = c.createBufferSource(), filter = c.createBiquadFilter()
      buffer.buffer = this.noise
      filter.type = 'bandpass'
      filter.Q.value = 1.4
      buffer.connect(filter).connect(env)
      source = buffer
      frequency = filter.frequency
    } else {
      const osc = c.createOscillator()
      osc.type = wave
      osc.connect(env)
      source = osc
      frequency = osc.frequency
    }
    frequency?.setValueAtTime(hz, t)
    frequency?.exponentialRampToValueAtTime(end, t + length)
    this.pending++
    source.onended = () => { this.pending-- }
    source.start(t)
    source.stop(t + length + .01)
  }

  private score() {
    const c = this.ctx
    if (!c || c.state !== 'running' || document.hidden || !this.levels.music) return
    const boss = this.scene === 'boss', battle = boss || this.scene === 'fight'
    const step = boss ? .238 : battle ? .29 : .405
    this.next = Math.max(this.next, c.currentTime)
    while (this.next < c.currentTime + .16) {
      const i = this.beat++ % 64, bar = i >> 3, k = i % 8
      const progression = this.scene === 'win' ? [0,5,7,0] : this.scene === 'lost' ? [0,-2,-5,-7]
        : this.scene === 'wait' ? [0,3,5,-2] : [0,-5,-2,-7,0,3,-2,-5]
      const root = progression[bar % progression.length]! - this.depth
      const note = (n: number, len: number, gain: number, attack: number, wave: Wave = 'sine') => {
        const f = pitch(root + n)
        this.play(wave, f, f * 1.003, len, gain, undefined, this.next - c.currentTime, attack, 'music')
      }
      if (!k) {
        note(0, step * 10, .137, .21, 'triangle')
        note(19, step * 9, .068, .37)
        note(12, step * 9, .074, .29)
      }
      if (battle || [0,3,5].includes(k)) {
        const n = [24,19,31,26,19,27,31,19][(k + bar * 3) % 8]!
        note(n, step * 3, .058, .015, 'triangle')
        note(n + 12, step * 2, .016, .009)
      }
      if (battle && (k % 4 === 0 || (boss && (k === 3 || k === 6)))) {
        this.play('sine', 142, 39, .31, .18, undefined, this.next - c.currentTime, .004, 'music')
        note(0, .26, .09, .01, 'triangle')
      }
      if (battle && k % 2) this.play('noise', 4600, 1600, .12, .042, undefined, this.next - c.currentTime, .005, 'music')
      this.next += step
    }
  }

  cue(name: Cue) {
    if (!this.allow(name, 48)) return
    const notes = motifs[name], long = notes.length >= 4
    if (['bag','page','book','equip','slot'].includes(name))
      this.play('noise', name === 'page' ? 3400 : 980, 260, .19, .125)
    notes.forEach((n, i) => {
      const f = pitch(n), d = i * (long ? .128 : .049)
      this.play('triangle', f, f * .99, long ? .75 : .17, name === 'move' ? .033 : .105, undefined, d)
      if (long) this.play('sine', f * 2.01, f * 2, .97, .038, undefined, d + .05)
    })
  }

  private textures = new Map<string, AudioBuffer>()
  private texture(name: Texture, at: Pt | undefined, gain: number, delay = 0, speed = 1) {
    const c = this.ctx
    if (!c || !this.levels.effects || document.hidden) return
    const variant = ['水','火','雷','岩','碎裂','电弧'].includes(name) ? Math.floor(Math.random() * 3) : 0
    const key = name + variant
    let buffer = this.textures.get(key)
    if (!buffer) {
      const samples = renderTexture(name)
      buffer = c.createBuffer(1, samples.length, rate)
      buffer.getChannelData(0).set(samples)
      this.textures.set(key, buffer)
    }
    this.play(buffer, speed * (.965 + .07 * Math.random()), 1, buffer.duration, gain, at, delay)
  }

  element(key: string, count: number) {
    const f = pitch([12,19,26,27,31,22,17][keys.indexOf(key)]! + count * 2)
    this.play('sine', f * .95, f, .16, .078)
    this.texture(key === '雷' ? '电弧' : key as Texture, undefined, .113, 0, 1.85 + count * .1)
  }

  spell(code: string, form: string, pos: Pt, name = '') {
    const sound = (kind: Texture, volume = .32, delay = 0, speed = 1) =>
      this.texture(kind, pos, volume, delay, speed)
    // Use the resolved art, since a scroll on cooldown can cast a normal recipe.
    if (form === '减半' || form === '均衡' || form === '湮灭') {
      this.texture(form, form === '湮灭' ? pos : undefined, .39)
      return
    }
    switch (name) {
      case '龙卷风': sound('吸入',.32,0,.65);return sound('蒸汽',.18,.24,.68)
      case '水泡囚笼':case '囚泡':sound('水',.28,0,1.36);return sound('盾',.18,.1,1.4)
      case '破泡':sound('碎裂',.27);return sound('水',.22,.08)
      case '海啸':sound('海浪',.44,0,.7);return sound('海浪',.27,.4,1.2)
      case '天体坠落':sound('熔岩',.43,0,.52);return sound('岩',.4,.22,.61)
      case '冰晶爆破':case '冰霜新星':sound('冰');return sound('碎裂',.26,.11)
      case '黑洞': return sound('黑洞', .42)
      case '重力井': sound('吸入'); return sound('岩', .26, .34)
      case '熔岩弹': return sound('熔岩', .38)
      case '陨石': sound('岩', .42); return sound('熔岩', .35, .105, .73)
      case '碎冰岩弹': sound('岩'); return sound('碎裂', .27, .09)
      case '寒冰长矛': sound('冰', .29, 0, 1.26); return sound('碎裂', .21, .13)
      case '蒸汽云': return sound('蒸汽')
      case '潮汐冲击': sound('海浪', .4); return sound('岩', .24, .39, .72)
      case '导电水链': sound('水'); sound('电弧', .29, .08); return sound('电弧', .21, .24, 1.3)
      case '雷击术': sound('电弧'); return sound('雷', .43, .11)
      case '雷暴领域': sound('海浪', .18); return sound('雷', .37)
      case '火焰环': sound('火'); return sound('火', .26, .16, .68)
      case '生命之泉': sound('水'); return sound('生', .25, .14)
      case '生命屏障': sound('盾'); return sound('生', .27, .17, .81)
      case '连锁治疗':
        for (let i = 0; i < 3; i++) sound('生', .21, i * .14, 1 + i * .25)
        return
    }
    switch (form) {
      case '复活': sound('生', .34, 0, .72); return sound('生', .28, .37, 1.08)
      case '闪现': sound('电弧'); return sound('吸入', .21, .01, 2.5)
      case '消除': sound('碎裂'); return sound('生', .19, .11)
      case '加速': sound('电弧'); return sound('蒸汽', .17, .06, 2)
      case '雨': return sound('海浪')
      case '雪': sound('蒸汽', .21, 0, .56); return sound('冰')
      case '墙': sound('岩', .22, .12, .78); break
      case '飞弹': this.play('noise', 400, 4600, .29, .29, pos); break
      case '射线': this.play('triangle', 190, 530, .23, .063, pos); break
      case '冲击': case '爪': this.play('sine', 175, 36, .52, .23, pos); break
    }
    const types = [...new Set(code)].filter(k => keys.includes(k))
    types.forEach((key, i) => {
      const count = code.split(key).length - 1
      sound(key as Texture, (.31 + .035 * count) / Math.sqrt(types.length), i * .065, 1 / (1 + .09 * (count - 1)))
    })
  }

  private sustain(code: string, form: string, pos: Pt, tick: number) {
    const types = [...new Set(code)]
    const key = types[tick % types.length] as Texture
    const texture = key === '雷' ? '电弧' : key === '冰' ? '碎裂' : key
    this.texture(texture, pos, .145, 0, 1.18 + Math.random() * .46)
    if (form === '射线') this.play('sine', 219, 221, .38, .063, pos, 0, .11)
  }

  hit(h: Hit, s: RoomState | null, id: string) {
    const self = id === h.id
    if (!this.allow(h.broken ? 'break' : self ? 'hurt' : h.dead ? 'kill' : 'impact', 89)) return
    if (h.n < 0) return this.play('sine', 519, 784, .36, .093, h)
    if (h.blocked || h.broken) {
      this.play('triangle', 890, h.broken ? 115 : 865, .32, .14, h)
      if (h.broken) this.play('noise', 6100, 820, .57, .41, h)
      if (!h.n) return
    }
    if (keys.includes(h.element) && h.element && !h.blocked) {
      const kind = h.element === '雷' ? '电弧' : h.element === '冰' ? '碎裂' : h.element as Texture
      this.texture(kind, h, .135, 0, 1.87)
    }
    this.play('noise', self ? 480 : 1670, 130, .19, self ? .3 : .14, h)
    this.play('sine', self ? 185 : 263, 55, self ? .38 : .18, self ? .27 : .14, h)
    const kind = s?.units.find(u => u.id === h.id)?.kind
    if (kind && voices[kind]) this.growl(kind, h, h.dead ? .76 : .17, true)
  }

  private growl(kind: string, at: Pt, length: number, fall = false) {
    const f = (voices[kind] ?? 110) * (.93 + Math.random() * .14)
    this.play('triangle', f, f * (fall ? .37 : 1.56), length, .18, at, 0, length * .18)
    this.play('noise', f * 5, f * (fall ? 1 : 9), length, .31, at)
    if (kind === '首领') this.play('sawtooth', 94, 39, length * 1.6, .095, at)
  }

  sync(s: RoomState, old: RoomState | null, id: string) {
    const p = s.party[id], prev = old?.party[id]
    this.listener = p
    const room = p && s.rooms[p.room]
    const scene = s.mode !== 'play' ? s.mode : room?.active ? room.label === '首领' ? 'boss' : 'fight' : 'explore'
    if (scene !== this.scene || this.depth !== s.level) {
      this.beat = 0
      this.scene = scene
      this.depth = s.level
    }
    if (!old || old.mode !== s.mode || old.level !== s.level) {
      this.stride = 0
      if (old && s.mode !== 'wait') this.cue(s.mode === 'play' ? 'start' : s.mode)
      return
    }
    if (s.mode !== 'play' || !p || !prev || !this.ctx || document.hidden) return
    if (!!p.hp !== !!prev.hp) this.cue(p.hp ? 'revive' : 'down')
    if (p.job && p.job.at !== prev.job?.at) {
      const duration = Math.max(.08, (p.job.at - s.clock) / 1000)
      this.play('triangle', 147, 588, duration, .09, p, 0, duration * .78)
    }
    if (p.goal && p.hp) {
      this.stride += Math.min(40, dist(p, prev))
      if (this.stride >= 74) {
        this.stride = 0
        this.play('noise', 580 + Math.random() * 200, 130, .115, .108)
      }
    }
    if (s.weather && this.allow('weather', 410))
      this.play('noise', s.weather.kind === '雨' ? 4700 : 700, 1100, .95, .065, undefined, 0, .35)
    if (s.book.length > old.book.length) this.cue('discover')
    const before = old.rooms[p.room]
    if (room && before) {
      if (room.done && !before.done) this.cue('seal')
      if (room.phase > before.phase) this.growl('首领', p, 1.05)
    }
    if (p.gold !== prev.gold) this.cue('coin')
    else if (Object.keys({ ...p.wear, ...prev.wear }).some(k => p.wear[k]?.id !== prev.wear[k]?.id))
      this.cue('equip')
    else if (p.bag.length !== prev.bag.length) this.cue(p.bag.length > prev.bag.length ? 'pickup' : 'drop')

    const units = new Map(old.units.map(u => [u.id, u]))
    for (const u of s.units) {
      if (dist(p, u) > 670) continue
      const last = units.get(u.id)
      if (!last && u.expires) this.spell(u.kind.includes('冰') ? '冰' : '岩', '墙', u)
      else if (!last && u.kind !== '首领' && this.allow('spawn', 340)) this.growl(u.kind, u, .5)
      if (u.job && u.job.at !== last?.job?.at && this.allow('warn' + u.kind, 175))
        this.growl(u.kind, u, u.job.a.cast / 1000)
    }
    const prior = new Set(old.fx.map(f => f.id))
    for (const f of s.fx) {
      if (dist(p, f) > 750) continue
      if (f.born > s.clock) {
        if (!prior.has(f.id)) this.play('triangle', 110, 330, (f.born - s.clock) / 1000, .14, f)
        continue
      }
      if (!prior.has(f.id) || f.born > old.clock) {
        if (!f.enemy || this.allow('attack' + f.a.form, 105))
          this.spell(f.code || Object.keys(f.a.hit).join(''), f.a.form, f, f.a.name)
      } else {
        const interval = channel(f.a) ? 193 : f.a.name === '黑洞' ? 760 : 1150
        const tick = Math.floor((s.clock - f.born) / interval)
        if (tick === Math.floor((old.clock - f.born) / interval)) continue
        if (channel(f.a) && f.code) this.sustain(f.code, f.a.form, f, tick)
        else if (f.a.name === '黑洞') this.texture('吸入', f, .22, 0, .86)
        else if(f.a.name==='龙卷风')this.texture('吸入',f,.16,0,.74)
        else if (f.a.name === '雷暴领域') this.texture(tick % 2 ? '电弧' : '雷', f, .19)
        else if (f.a.name === '火焰环') this.texture('火', f, .18)
        else if (f.a.name === '潮汐冲击') this.texture('海浪', f, .17)
      }
    }
  }
}
export const sound = new Sound()
