import { type Studio, tau, gold, light } from './atelier'
import { type Body, type Effect } from './shared'
import { colors } from './elements'
type Place = ReturnType<Studio['local']>
export function aura(p: Place, u: Body, t: number) {
  const r = u.r * 1.65
  if (u.flags.bubble || u.flags.iceCoffin) {
    const c = u.flags.iceCoffin ? '#79faff' : '#ac92ff'
    const h = r + 11 + Math.sin(t * 4) * 5
    p('rock', c, 0, h, 0, r, r * 1.12, r, t * 0.3, 0, 0, 'pool')
    for (let i = 0; i < 3; i++) p('wire', c, 0, h, 0, r, r, r, t * 0.8 + i, 0, i * 0.85, 'shine')
    p('gem', light, -r * 0.45, h + r * 0.71, r * 0.48, 5, 10, 3, 0, -0.65, 0, 'fire')
    if (u.flags.iceCoffin)
      for (let i = 0; i < 7; i++)
        p('gem', '#97eaff', Math.sin(i * 2.4) * r, 13, Math.cos(i * 2.4) * r, 8, 23, 8, i)
  }
  if (u.flags.reflect || u.flags.earthBlessing || u.flags.thorns || u.flags.avatarBuff || u.flags.phoenix || u.flags.link) {
    const c = u.flags.reflect ? '#92edff' : u.flags.phoenix ? '#ff7644' : u.flags.link ? '#73ffbd' : gold
    p('wire', c, 0, 36, 0, r, r, r, t, 0, 0.52, 'fire')
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8 + t
      p(
        'gem',
        c,
        Math.sin(a) * r,
        36 + Math.cos(a) * 19,
        Math.cos(a) * r,
        4,
        u.flags.thorns ? 14 : 7,
        5,
        a,
        0,
        0.85,
        'fire',
      )
    }
  }
  if (u.flags.stagger)
    for (let i = 0; i < 4; i++)
      p(
        'gem',
        gold,
        Math.sin(i * 1.57 + t * 3) * r * 0.44,
        3 * r,
        Math.cos(i * 1.57 + t * 3) * r * 0.44,
        7,
        11,
        7,
        t,
        0,
        0,
        'fire',
      )
}
export function invocation(p: Place, f: Effect, t: number, age: number) {
  const { spellId: name, r } = f.a
  const a = t * 5
  const fade = Math.max(0.01, Math.min(1, age * 9, (1 - age) * 7))
  if(name==='flare'||name==='undercurrent'){
    const sun=name==='flare',color=sun?'#ff9e36':'#84eeff'
    for(let i=0;i<12;i++){
      const theta=i*tau/12+a
      p(sun?'gem':'drop',color,r*.8*Math.cos(theta),sun?32:9,r*.8*Math.sin(theta),7,sun?28:8,16,theta,0,.6,'fire')
    }
    if(sun)p('rock','#ff5424',0,38,0,41,41,41,t,t,0,'magma')
    p('disc',color,0,2,0,r,1,r,0,0,0,'pool')
    return true
  }
  if (name === 'rewind' || name === 'slowTime') {
    for (let i = 0; i < 12; i++) {
      const b = (i * tau) / 12 - age * tau
      p('gem', gold, Math.sin(b) * r, 11, Math.cos(b) * r, 3, 4, 11, b, 0, 0, 'fire')
    }
    for (const side of [-1, 1])
      p('spike', '#ac8aff', 0, 48 + side * 14, 0, 19, 28, 19, 0, side === 1 ? Math.PI : 0, 0, 'shine')
  } else if (name === 'tornado') {
    for (let i = 0; i < 54; i++) {
      const v = i / 54,
        b = v * tau * 3.35 - a * 1.9,
        w = r * (0.13 + 0.74 * v) * fade
      const c = colors[f.imbue?.[i % f.imbue.length] ?? ''] ?? '#bcb4ff'
      const x = w * Math.sin(b) + v * 12 * Math.sin(a),
        z = Math.cos(b) * w,
        h = 7 + v * 175 * fade
      p('gem', i % 4 ? c : light, x, h, z, w * 0.59, 7 + v * 10, 5, b, -0.18, 0, 'shine')
      if (!(i % 6))
        p(
          f.imbue?.includes('T') ? 'bolt' : f.imbue?.includes('F') ? 'flame' : f.imbue ? 'gem' : 'rock',
          f.imbue ? c : '#aa8173',
          x * 1.26,
          h,
          z * 1.26,
          6,
          10,
          6,
          b,
          a,
        )
    }
    p('band', '#c7baff', 0, 4, 0, r * 0.8, 12, r * 0.8, a, 0, 0, 'shine')
  } else if (name === 'tsunami') {
    for (let i = 0; i < 15; i++) {
      const x = ((i - 7) * r) / 8,
        h = (0.55 + 0.08 * Math.sin(i + a)) * r * fade
      p('gem', '#1985de', x, h * 0.48, 0, 36, h * 0.65, 44, 0, 0, -0.24, 'shine')
      p('rock', '#9affff', x, h, 17, 28, 20, 34, t + i, 0, 0, 'shine')
      p('flame', light, x, h - 12, 49, 10, 29, 9, 0, 0, 2.3, 'shine')
    }
  } else if (name === 'boilingSpring' || name === 'geyser') {
    for (let i = 0; i < 16; i++) {
      const k = (i / 16 + age * 1.5) % 1,
        w = k * k * r,
        h = Math.sin(k * Math.PI) * 168 * fade
      p(
        'drop',
        i % 2 ? '#72eaff' : light,
        Math.sin(i * 2.4) * w,
        h,
        Math.cos(i * 2.4) * w,
        12,
        25,
        12,
        i,
        0,
        k * 3,
        'shine',
      )
    }
  } else if (name === 'stormOrb' || name === 'vortex' || name === 'starCore' || name === 'mirror') {
    p('rock', name === 'vortex' ? '#241338' : '#a352ff', 0, 49, 0, 32, 32, 32, t)
    for (let i = 0; i < 4; i++)
      p('band', i % 2 ? '#bd76ff' : light, 0, 49, 0, 46, 45, 46, a + i, 0, 0.8 * i, 'shine')
  } else if (['lavaRift', 'lavaPool', 'fireTrail', 'iceFloor', 'thorns', 'puddle', 'poisonFog', 'torrent'].includes(name)) {
    const water = ['iceFloor', 'puddle', 'torrent'].includes(name)
    const c = water ? '#49c8ff' : name === 'poisonFog' ? '#bcef69' : name === 'thorns' ? '#56b672' : '#ff792f'
    p('disc', c, 0, 6, 0, r, 1, r, 0, 0, 0, 'pool')
    for (let i = 0; i < 11; i++) {
      const b = i * 2.4,
        w = r * (0.26 + 0.052 * i)
      if (name === 'poisonFog')
        p(
          'rock',
          c,
          Math.sin(b + t) * w,
          18 + 18 * Math.sin(i + t),
          Math.cos(b + t) * w,
          28,
          26,
          33,
          t,
          0,
          0,
          'pool',
        )
      else if (name === 'thorns') p('spike', c, Math.sin(b) * w, 15, Math.cos(b) * w, 7, 42, 7, b, 0, 0.48)
      else if (water) p('wire', c, 0, 8, 0, w, 1, w, a, 0, 0, 'shine')
      else
        p(
          'gem',
          i % 2 ? gold : '#ff4d0f',
          Math.sin(b) * w,
          8,
          Math.cos(b) * w,
          5,
          7,
          r * 0.34,
          b + 0.45,
          0,
          0,
          'fire',
        )
    }
  } else if (name === 'phoenixRush') {
    for (const side of [-1, 1])
      for (let i = 0; i < 6; i++)
        p(
          'gem',
          i % 2 ? gold : '#ff5022',
          side * (9 + i * 8),
          35 + Math.sin(a * 3) * i * 4,
          -i * 6,
          9,
          8,
          41 - i * 3,
          side * -0.62,
          0,
          0.25,
          'fire',
        )
    p('flame', light, 0, 37, 0, 12, 45, 10, 0, 0, 1.57, 'fire')
    return true
  } else if (name === 'iceBoomerang') {
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 6; i++) {
        const b = (j * tau) / 3 + a * 4 + i * 0.24
        p(
          'gem',
          i % 2 ? light : '#958bff',
          Math.sin(b) * 26,
          32,
          Math.cos(b) * 26,
          12,
          4,
          9 - i,
          b,
          0,
          0,
          'fire',
        )
      }
    return true
  } else if (name === 'thunderSpear') {
    p('gem', light, 0, 32, 0, 9, 9, 88, 0, 0, 0, 'fire')
    for (let i = 0; i < 6; i++)
      p(
        'bolt',
        i % 2 ? '#bc84ff' : gold,
        Math.sin(i * 3 + a) * 10,
        31,
        i * 18 - 68,
        6,
        14,
        5,
        0,
        0,
        1.57,
        'fire',
      )
    return true
  } else if (['thunderPrison', 'skyBolt', 'lightning', 'thunderStep'].includes(name)) {
    for (let i = 0; i < 6; i++)
      p(
        'bolt',
        i % 2 ? '#c089ff' : light,
        Math.sin(i * 1.047) * r * 0.8,
        80 * fade,
        Math.cos(i * 1.047) * r * 0.8,
        9,
        45 * fade,
        7,
        i,
        0,
        0,
        'shine',
      )
  } else if (name === 'crystalBlast' || name === 'frostNova' || name === 'pop' || name === 'quake') {
    for (let i = 0; i < 14; i++) {
      const b = (i * tau) / 14,
        w = r * Math.sqrt(age)
      p(
        'gem',
        name === 'quake' ? '#ab7756' : '#97edff',
        Math.sin(b) * w,
        18 + 18 * fade,
        Math.cos(b) * w,
        10,
        43 * fade,
        11,
        b,
        0,
        0.7,
      )
    }
  } else if (name === 'cleansingRain') {
    for (let i = 0; i < 18; i++)
      p(
        'drop',
        '#6bffbb',
        (Math.sin(i * 2.4) * r * i) / 19,
        155 - ((i * 21 + t * 214) % 155),
        (Math.cos(i * 2.4) * r * i) / 19,
        3,
        9,
        3,
        0,
        0,
        0,
        'fire',
      )
  }
  return false
}
