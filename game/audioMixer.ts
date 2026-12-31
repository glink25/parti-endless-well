import { dist, type Pt, type RoomState, type Body } from './shared'
import { maps, effects, type Layer, type Recipe } from './soundDesign'
import { channel } from './magic'
import { kindle, seamless, shieldBody, sustainedMaterial, synthesisRate, windup } from './timbres'

const files = import.meta.glob<string>('./sounds/*.mp3', { eager: true, query: '?inline', import: 'default' })
type Voice = { source: AudioBufferSourceNode; gain: GainNode; pan: StereoPannerNode; start: number }
type Loop = Voice & { name: string }
type Bus = 'effects' | 'music'
const short = new Set<string>([...effects, 'ward'])

export class AudioMixer {
  private buffers = new Map<string, AudioBuffer>()
  private beds = new Map<string, AudioBuffer>()
  private loading = new Set<string>()
  private failed = new Set<string>()
  private loops = new Map<string | number, Loop>()
  private charging = new Map<string, Voice & { at: number }>()
  private echo: GainNode
  private listener?: Body
  private active = 0
  private drum = 0
  private nextDetail = 0
  private track = ''
  private boss = false
  private hard = false
  private battle = false
  private region = 0
  private keep = new Set<string>()
  private lastState?: RoomState
  private lastBoss = ''

  constructor(private c: AudioContext, private buses: Record<Bus, GainNode>) {
    this.echo = c.createGain()
    const tail = c.createConvolver()
    const impulse = c.createBuffer(2, Math.floor(c.sampleRate * 1.45), c.sampleRate)
    for (let k = 0; k < 2; k++) {
      const data = impulse.getChannelData(k)
      for (let i = Math.floor(.032 * c.sampleRate); i < data.length; i++)
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 4
    }
    tail.buffer = impulse
    this.echo.connect(tail).connect(buses.effects)
    this.buffers.set('ward', this.generated(shieldBody()))
    for (const name of effects) this.load(name)
    window.setInterval(() => this.score(), 55)
  }

  // The room is a single blob. Decode short foley once, but retain long audio only for the current scene.
  private load(name: string) {
    if (this.loading.has(name) || this.buffers.has(name) || this.failed.has(name)) return
    const url = files['./sounds/' + name + '.mp3']
    if (!url) {
      this.failed.add(name)
      console.warn('缺少声音素材', name)
      return
    }
    this.loading.add(name)
    const bytes = Uint8Array.from(atob(url.split(',')[1]!), x => x.charCodeAt(0))
    void this.c.decodeAudioData(bytes.buffer).then(buffer => {
      if (name === 'jet') kindle(buffer.getChannelData(0), buffer.sampleRate)
      if (short.has(name) || this.keep.has(name)) this.buffers.set(name, buffer)
      // Waiting rooms and results can go quiet on the network during decoding.
      if (this.lastState && this.keep.has(name)) this.sync(this.lastState, this.listener, this.region, this.lastBoss)
    }).catch(() => {
      this.failed.add(name)
      console.warn('音频解码失败', name)
    }).finally(() => this.loading.delete(name))
  }

  private generated(data: Float32Array) {
    const buffer = this.c.createBuffer(1, data.length, synthesisRate)
    buffer.getChannelData(0).set(data)
    return buffer
  }

  // Track authoritative casts by their deadline. Aim changes must not retrigger the swell.
  private syncWindups(s: RoomState, ear?: Body) {
    const now = this.c.currentTime
    const players = s.mode === 'play' && !s.reveal && ear && !document.hidden ? Object.values(s.party) : []
    const live = new Set<string>()
    for (const p of players) {
      const job = p.job
      if (!job || !p.online || !p.hp || job.at <= s.clock || p.room !== ear?.room) continue
      const local = p.id === ear.id
      if (!local && dist(p, ear) >= 700) continue
      live.add(p.id)
      const previous = this.charging.get(p.id)
      if (previous?.at === job.at) continue
      if (previous) this.fadeWindup(previous, now)
      const remaining = (job.at - s.clock) / 1000
      const buffer = this.generated(windup(job.code, remaining))
      const voice = this.voice(buffer, 'effects', now, !local)
      this.place(voice, local ? .43 : .16, local ? undefined : p, .003)
      voice.source.start(now)
      this.charging.set(p.id, { ...voice, at: job.at })
    }
    for (const [id, v] of this.charging) if (!live.has(id)) {
      this.fadeWindup(v, now)
      this.charging.delete(id)
    }
  }

  silenceWindups() {
    for (const voice of this.charging.values()) voice.source.stop()
    this.charging.clear()
  }

  private fadeWindup(v: Voice, now: number) {
    v.gain.gain.setTargetAtTime(0, now, .006)
    v.source.stop(now + .035)
  }

  private place(v: Voice, level: number, pos?: Pt, fade = .025) {
    const ear = this.listener, t = this.c.currentTime
    if (ear && pos) {
      level *= Math.max(0, 1 - dist(ear, pos) / 900) ** 1.35
      v.pan.pan.setTargetAtTime(Math.max(-.88, Math.min(.88, (pos.x - ear.x) / 470)), t, .03)
    }
    v.gain.gain.setTargetAtTime(level, t, fade)
  }

  private voice(buffer: AudioBuffer, bus: Bus, start: number, wet: boolean) {
    const source = this.c.createBufferSource(), gain = this.c.createGain(), pan = this.c.createStereoPanner()
    gain.gain.value = 0
    source.buffer = buffer
    source.connect(gain).connect(pan).connect(this.buses[bus])
    if (wet) pan.connect(this.echo)
    return { source, gain, pan, start }
  }

  play(layers: Recipe, pos?: Pt, volume = 1, priority = false) {
    for (const [name, gain, rate, delay, duration, dx] of layers) {
      const point = pos && dx ? {x: pos.x + dx, y: pos.y} : pos
      this.shot([name, gain * volume, rate, delay, duration], point, priority)
    }
  }

  shot([name, gain, speed = 1, delay = 0, length]: Layer, pos?: Pt, priority = false, bus: Bus = 'effects') {
    const buffer = this.buffers.get(name)
    if (!buffer || document.hidden || this.active >= (priority ? 44 : 34)) return
    if (pos && this.listener && dist(pos, this.listener) >= 900) return
    const t = this.c.currentTime + delay
    const v = this.voice(buffer, bus, t, !!pos)
    this.place(v, gain, pos, .002)
    v.source.playbackRate.value = speed * (.945 + Math.random() * .11)
    this.active++
    v.source.onended = () => this.active--
    v.source.start(t)
    if (length) {
      v.gain.gain.setTargetAtTime(0, t + length, .022)
      v.source.stop(t + length + .12)
    }
  }

  private stop(key: string | number, v: Loop) {
    const moving = typeof key === 'number', t = this.c.currentTime
    v.gain.gain.setTargetAtTime(0, t, moving ? .058 : .21)
    v.source.stop(t + (moving ? .36 : 1.35))
    if (moving) v.source.playbackRate.exponentialRampToValueAtTime(.53, t + .27)
    this.loops.delete(key)
  }

  private bed(name: string, source: AudioBuffer) {
    const cached = this.beds.get(name)
    if (cached) return cached
    const overlap = Math.floor(Math.min(source.length / 4, source.sampleRate * .18))
    const result = this.c.createBuffer(source.numberOfChannels, source.length - overlap, source.sampleRate)
    for (let i = 0; i < source.numberOfChannels; i++)
      result.getChannelData(i).set(seamless(source.getChannelData(i), overlap))
    this.beds.set(name, result)
    return result
  }

  private loop(key: string | number, name: string, gain: number, pos?: Pt) {
    const buffer = this.buffers.get(name)
    if (!buffer) return
    const t = this.c.currentTime, music = key === 'score'
    let v = this.loops.get(key)
    if (v && v.name !== name) {
      this.stop(key, v)
      v = undefined
    }
    if (!v) {
      v = {...this.voice(music ? buffer : this.bed(name, buffer), music ? 'music' : 'effects', t, !!pos), name}
      v.source.loop = name !== 'win' && name !== 'lost'
      if (music) v.source.loopEnd = Math.min(buffer.duration, this.boss ? 24 : 30)
      if (pos) v.source.playbackRate.value = .93 + Math.random() * .14
      v.source.start(t, pos ? .12 : 0)
      this.loops.set(key, v)
    }
    this.place(v, gain, pos, pos ? .065 : .28)
  }

  sync(s: RoomState, ear: Body | undefined, region: number, boss: string) {
    this.lastState = s
    this.listener = ear
    this.syncWindups(s, ear)
    this.lastBoss = boss
    this.region = region
    const t = this.c.currentTime, room = s.rooms[ear?.room ?? s.current]
    const {theme, air, volume, reverb} = maps[region]!
    this.boss = !!boss
    this.battle = s.mode === 'play' && !!room?.active
    this.hard = this.boss && room?.phase === 2
    this.echo.gain.setTargetAtTime(reverb, t, .25)
    this.track = s.mode === 'wait' ? 'lobby' : s.mode !== 'play' ? s.mode : boss || theme
    const ambience = s.mode === 'play' ? air : undefined
    this.keep = new Set([this.track])
    if (ambience) this.keep.add(ambience)
    if (this.boss) this.keep.add(theme)
    if (ambience && s.weather?.kind === 'snow') this.keep.add('wind')
    for (const name of this.buffers.keys()) if (!short.has(name) && !this.keep.has(name)) this.buffers.delete(name)
    for (const name of this.beds.keys()) if (!short.has(name) && !this.keep.has(name)) this.beds.delete(name)
    for (const name of this.keep) this.load(name)

    this.loop('score', this.track, this.hard ? .62 : this.boss ? .52 : this.battle ? .49 : .43)
    if (ambience) this.loop('air', ambience, volume * (this.battle ? .35 : 1))
    const live = new Set<string | number>(['score'])
    if (ambience) live.add('air')
    if (ambience && ear && !this.battle && t >= this.nextDetail) {
      const material = maps[region]!.detail
      this.shot([material,.076,.81], {x: ear.x + (Math.random() < .5 ? -325 : 325), y: ear.y})
      this.nextDetail = t + 23 + Math.random() * 23
    }
    if (s.mode === 'play' && s.weather) {
      live.add('weather')
      this.loop('weather', s.weather.kind === 'rain' ? 'hiss' : 'wind', .044)
    }
    if (ear && s.mode === 'play') for (const f of s.fx) {
      if (f.born > s.clock || dist(ear,f) > 850 || !channel(f.a)) continue
      const name = sustainedMaterial(f.a)
      live.add(f.id)
      const level = name === 'jet' ? (f.owner === ear.id ? .49 : .36) : .24
      this.loop(f.id, name, level * (1 + .12 * Math.sin((s.clock - f.born) / 137)), f)
    }
    for (const [key,v] of this.loops) if (!live.has(key)) this.stop(key,v)
  }

  // The map keeps its playhead across encounters. Phase two adds syncopated double strokes.
  private score() {
    const v = this.loops.get('score')
    if (!v || v.name !== this.track || !this.battle || document.hidden || this.c.state !== 'running') return
    const step = this.boss ? .25 : .3125, t = this.c.currentTime
    const origin = v.start + (this.boss ? .04 : 0)
    let i = Math.ceil((Math.max(t, this.drum) - origin) / step)
    const pattern = this.boss ? (this.hard ? 'X..xX.xx' : 'X...x...') :
      maps[this.region]!.rhythm
    for (; origin + step * i < t + .14; i++) {
      const mark = pattern[i % 8]
      if (mark === '.') continue
      const strong = mark === 'X', d = origin + step * i - t
      this.shot(['drum', strong ? .29 : .15, strong ? .77 : 1.17, d], undefined, true, 'music')
      if (this.hard && strong) {
        this.shot(['hit',.24,.92,d+.056], undefined, true, 'music')
        this.shot(['drum',.17,1.37,d+.11], undefined, true, 'music')
      }
    }
    this.drum = t + .14
  }
}
