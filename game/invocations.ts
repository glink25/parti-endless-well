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
    if(u.flags.phoenix)p('phoenix','#ffffff',0,74+6*Math.sin(t*4),0,.64,.64,.64,t,0,.21,'fire')
    if(u.flags.link)p('bloom','#ffffff',0,6,0,26,15,26,t,0,0,'fire')
    const count=u.flags.avatarBuff?7:5
    const spectrum=['#f49654','#ff5027','#89fcff','#4eff80','#af81ff','#328aff','#ffe94c']
    for(let i=0;i<count;i++){
      const a=t+i*tau/count
      const shape=u.flags.avatarBuff?'spark':u.flags.earthBlessing?'basalt':u.flags.thorns?'petal':u.flags.reflect?'buckler':'ribbon'
      const tint=u.flags.avatarBuff?spectrum[i]!:u.flags.earthBlessing||u.flags.reflect||u.flags.thorns?'#ffffff':c
      p(shape,tint,Math.sin(a)*r,36+Math.cos(a)*16,Math.cos(a)*r,9,shape==='ribbon'?26:12,8,a,0,.47,'fire')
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
    p('hourglass',name==='rewind'?'#93ffff':'#fff3ea',0,67,0,fade,fade,fade,t,age*Math.PI,0,'fire')
    p('shock','#ccafff',0,67,0,38*fade,165,38*fade,-a,0,.52,'fire')
  } else if (name === 'tornado') {
    for(let i=0;i<5;i++){
      const b=i*tau/5-a
      p('ribbon',colors[f.imbue?.[i%f.imbue.length]??'']??'#c4acff',0,7,0,r*.75,158*fade,83,b,.3,.28,'fire')
    }
    for (let i = 0; i < 36; i++) {
      const v = i / 36,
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
      p('curl','#ffffff',x,7,-12,99,h*1.26,102,1.57,0,.33,'fire')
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
    if(name==='lavaRift'||name==='lavaPool')p('crater','#ffffff',0,7,0,r/92,.75*fade,r/92,0)
    if(name==='iceFloor')p('iceCluster','#e2ffff',0,7,0,r*.33,21*fade,r*.33)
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
    p('phoenix','#ffffff',0,37,0,1.58,1.4+.55*Math.sin(t*17),1.46,0,.15*Math.sin(a),0,'fire')
    for(const side of [-1,1])p('flare','#ffffff',side*14,31,-14,52,90,34,0,side*.32,-1.56,'fire')
    return true
  } else if (name === 'iceBoomerang') {
    p('glacial','#ffffff',0,26,0,28,25,17,t*9,0,1.57,'fire')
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
    p('arcBolt','#ffffff',0,25,-19,16,51,14,0,t,1.57,'fire')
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
    const prison=name==='thunderPrison'
    if(prison)for(const y of [6,122])p('shock','#ffffff',0,y*fade,0,r*.8,180*fade,r*.8,t,0,0,'fire')
    for(let i=0;i<6;i++){
      const b=i*tau/6
      p('arcBolt',prison?'#fff48a':'#d2b5ff',Math.sin(b)*r*.8,65*fade,Math.cos(b)*r*.8,17,61*fade,13,b,0,0,'fire')
    }
  } else if (name === 'crystalBlast' || name === 'frostNova' || name === 'pop' || name === 'quake') {
    if(name==='quake')p('crater','#ffffff',0,3,0,r/99,fade,r/99)
    else if(name!=='pop')p('iceCluster','#ffffff',0,5,0,r*.48,84*fade,r*.48)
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
    p('bloom','#ffffff',0,5,0,38*fade,25*fade,38*fade,t*.6,0,0,'fire')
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
