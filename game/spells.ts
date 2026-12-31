import { contact } from './impactArt'
import { descent, impact } from './meteor'
import {invocation} from './invocations'
import { braidedRay, lava, wave, spiral, fountain } from './comboVisuals'
import { lightning } from './lightning'
import { Studio, light, tau } from './atelier'
import { along, dist, dir, type Pt, type Effect } from './shared'
import { colors, stroke as trace, stream, mote, glow, type Ground } from './elements'
import { infall, scrollRelease } from './rituals'
import type { Pulse } from './shared'
export { colors, trace }
export function circle(a: Studio, g: Ground, p: Pt, r: number, c: string, start = 0, span = tau) {
  const n = Math.ceil((38 * span) / tau)
  for (let i = 0; i < n; i++)
    trace(a, g, along(p, start + (i * span) / n, r), along(p, start + ((i + 1) * span) / n, r), c, 2.4)
}
export function spell(a: Studio, g: Ground, f: Effect, clock: number, t: number, bodies: readonly (Pt & { id: string })[]) {
  const { angle, a: art } = f,
    { form, r, range } = art
  const key = form === 'spray' && f.code ? f.code.at(-1)! : (Object.keys(art.hit)[0] ?? 'S')
  const c = f.enemy ? '#ff5239' : art.spellId === 'blackHole' ? '#b683ff' : (colors[key] ?? light)
  const accent =
    art.spellId === 'frostLance' ? light : (colors[[...(f.code ?? '')].find((x) => x !== key) ?? ''] ?? light)
  const p = a.local(f.x, g(f), f.y),
    age = (clock - f.born) / Math.max(1, art.life)
  if (art.spellId === 'meteor') {
    const remaining = f.born - clock
    if (remaining > 700 || age >= 1) return
    if (remaining > 0) return descent(p, remaining)
    return impact(p, r, age)
  }
  if (clock < f.born) {
    if (art.spellId === 'celestialFall') {
      const fall = Math.min(1,(f.born-clock)/1000)
      const h = 101 + 485*fall*(2-fall)
      p('meteor','#fff0de',0,h,0,96,101,96,t,t*3,0,'fire')
      p('shock','#fff5db',0,h,0,139,260,139,t*4,.4,.44,'fire')
      for(let i=0;i<6;i++)p('flare','#ffffff',Math.sin(i*1.047)*59,h+36,Math.cos(i*1.047)*59,119,197+i*9,132,i,0,.17,'fire')
    }
    // Delayed player spells have no automatic ground effect before contact.
    // Keep enemy danger indicators separate from the spell's own visuals.
    if (!f.enemy) return
    circle(a, g, f, r, c)
    circle(a, g, f, r * Math.min(1, (f.born - clock) / Math.max(1, art.delay)), light)
    p('disc', '#ff4625', 0, 2, 0, r, 1, r, 0, 0, 0, 'pool')
    return
  }
  if(invocation(a.local(f.x,g(f),f.y,Math.PI/2-angle),f,t,age))return
  if (form === 'ray') {
    for (let i = 1; i < f.lines.length; i++) {
      const u = f.lines[i - 1]!,
        v = f.lines[i]!
      const spark=a.local(v.x,g(v)+39,v.y,t*4)
      spark('spark',light,0,0,0,16,21,13,t,t,0,'fire')
      if (art.spellId === 'lifeFlame' || art.spellId === 'freezingStream') {
        braidedRay(a, g, u, v, art.spellId === 'lifeFlame', t)
        continue
      }
      const n = Math.ceil(dist(u, v) / 26)
      let prev = u
      for (let j = 1; j <= n; j++) {
        const q = along(
          along(u, dir(u, v), (dist(u, v) * j) / n),
          dir(u, v) + 1.57,
          j === n ? 0 : Math.sin(j * 61 + t * 39) * 4,
        )
        trace(a, g, prev, q, c, r * 1.65 * .8**(i-1), 26, 'shine')
        trace(a, g, prev, q, c, Math.max(5, r * 0.57 * .8**(i-1)), 26)
        if (j % 2 === 0) {
          const theta = j * 0.84 - t * 9
          const bit = a.local(q.x, g(q) + 26, q.y, Math.PI / 2 - dir(u, v))
          mote(bit, key, Math.cos(theta) * 14, Math.sin(theta) * 13, 0, 4, theta, 1.12)
        }
        trace(a, g, prev, q, accent, 4, 27 + Math.max(3, r / 2))
        a.put('mist', c, q.x, g(q) + 3, q.y, 42, 1, 42, 0, 0, 0, 'aura')
        if (j % 3 === 0) {
          const vfx = a.local(q.x, g(q) + 26, q.y, Math.PI / 2 - dir(u, v))
          vfx('shock', accent, 0, 0, 0, 12 + Math.sin(t * 9 + j) * 3, 22, 12, 0, 0, 1.57, 'fire')
        }
        prev = q
      }
    }
  } else if (form === 'missile') {
    if (art.spellId === 'lavaBolt' || art.spellId === 'frostLance' || art.spellId === 'iceRockBolt') {
      // Anchor the discharge to the muzzle even as the projectile moves away.
      const u = (clock - f.born) / 290
      if (u < 1) {
        const origin = along(f, angle, -f.travel)
        const flash = a.local(origin.x, g(origin) + 26, origin.y, Math.PI / 2 - angle)
        const molten = art.spellId === 'lavaBolt'
        glow(flash, molten ? '#ff832a' : '#95efff', 0, 0, 0, 83 * (1 - u))
        for (let i = 0; i < 10; i++) {
          const theta = i * 2.4
          const spread = (20 + i * 3) * Math.sqrt(u)
          const w = (1 - u) * 5
          flash(molten ? 'flare' : 'splinter', molten ? '#ffb147' : '#acffff',
            Math.cos(theta) * spread, Math.sin(theta) * spread - 15 * u * u, u * (i * 8 - 20),
            w*3, w * 3, w*3, 0, theta, .8, 'fire')
        }
      }
    }
    const shell = a.local(f.x, g(f) + 26, f.y, Math.PI / 2 - angle)
    for(const sign of [-1,1])
      shell('ribbon',sign===1?c:accent,sign*r*.58,0,-r*.35,r*1.65,r*3.6,r*1.6,0,.28*sign,-1.57,'fire')
    if (art.spellId === 'lavaBolt') {
      lava(shell, f.travel, t, r)
      return
    }
    if (art.spellId === 'iceRockBolt') shell('rock', '#455372', 0, 0, 0, r, r, r * 1.3, t, t * 4)
    if (art.spellId === 'frostLance') {
      shell('splinter','#ffffff',0,0,0,46,68,48,0,0,Math.PI/2,'fire')
      for (const sign of [-1, 1]) {
        shell('gem', '#9cffff', sign * 9, 0, 9, 5, 6, 26, -sign * .39, 0, 0, 'fire')
        shell('gem', '#87eaff', sign * 12, 0, -42, 1, 1, 28, 0, 0, 0, 'fire')
      }
    }
    const spear = art.spellId === 'frostLance' || art.spellId === 'frostNeedle'
    if (spear) shell('gem', light, 0, 0, 13, 8, 8, 48, 0, 0, 0, 'fire')
    else
      for (let i = 0; i < 6; i++) {
        const theta = t * 6 + (i * tau) / 6
        const ice = art.spellId === 'iceRockBolt'
        shell(
          ice ? 'gem' : 'rock',
          ice ? (i % 2 ? '#b8ffff' : '#4798cc') : i % 2 ? accent : '#643f40',
          r * Math.sin(theta),
          r * Math.cos(theta),
          0,
          r * 0.5,
          r * 0.5,
          r * (ice ? 1.46 : 0.81),
          ice ? 0 : i,
          ice ? 0 : t,
        )
      }
    for (let i = 0; i < 15; i++) {
      const z = i / 15,
        q = along(f, angle, -77 * z),
        size = (1 - z) * r * (i ? 0.74 : 1)
      const tail = a.local(q.x, g(q) + 26 + z * Math.sin(i + t * 17) * 12, q.y, Math.PI / 2 - angle)
      if (!i) {
        tail('gem', light, 0, 0, 0, r, r, r * 1.4, 0, 0, 0, 'fire')
        glow(tail, c, 0, 0, 0, 3 * r)
      } else {
        const element = spear ? 'I' : (f.code?.[i % f.code.length] ?? key)
        mote(tail, element, Math.sin(i * 2.4 + t * 8) * z * 16, 0, 0, size * 0.67, t * 5 + i, -1.57)
      }
    }
    p('mist', c, 0, 4, 0, 6 * r, 1, 6 * r, 0, 0, 0, 'aura')
  } else if (form === 'spray' || form === 'claw') {
    const half = (r * Math.PI) / 360
    circle(a, g, f, range, c, angle - half, half * 2)
    if (form === 'spray') stream(a, g, f, key, t)
    else
      for (let i = 0; i < 3; i++) {
        const d = range * (0.52 + i * 0.2)
        circle(a, g, f, d, c, angle - half, half * 2)
        circle(a, g, f, d + 3, light, angle - half, half * 2)
      }
  } else if (r > 0) {
    contact(p,art.spellId,r,age,t)
    circle(a, g, f, r, c)
    if (art.spellId === 'blackHole') return infall(p, r, age)
    p('disc', c, 0, 3.3, 0, r, 1, r, 0, 0, 0, 'pool')
    p('mist', c, 0, 4, 0, r * 1.5, 1, r * 1.5, 0, 0, 0, 'aura')
    if (art.spellId === 'chainHeal' || art.spellId === 'conductiveChain') {
      const heal = art.spellId === 'chainHeal'
      const u = (clock - f.born) % 350 / 350
      const radius = r * Math.sqrt(u)
      p('mist', heal ? '#76ffae' : '#7acfff', 0, 5, 0, radius, 1, radius, 0, 0, 0, 'foam')
      for (const target of bodies) {
        if (!(f.hits[target.id]! > clock)) continue
        const phi = dir(f, target), length = dist(f, target)
        let last: Pt = f
        for (let i = 1; i <= 12; i++) {
          const v = i / 12
          const wave = heal ? Math.sin(v * tau - u * tau) : Math.sin(i * 22 + Math.floor(t * 18))
          const q = along(along(f, phi, length * v), phi + Math.PI / 2, 14 * wave * Math.sin(Math.PI * v))
          trace(a, g, last, q, heal ? '#68ffb0' : '#ac89ff', 8, 17, 'shine')
          trace(a, g, last, q, light, 2, 18)
          if (Math.abs(u - v) < .06) glow(a.local(q.x, g(q), q.y), c, 0, 20, 0, 33)
          last = q
        }
        if (heal) a.local(target.x,g(target),target.y)('bloom','#ffffff',0,5,0,24,23,24,t,0,0,'fire')
        if (!heal) wave(a.local(target.x, g(target), target.y), 41, u, 8)
        glow(a.local(target.x, g(target), target.y), c, 0, 10 + 50 * u, 0, 64 * (1 - u))
      }
      return
    }
    signature(a, g, f, t, age, c)
    if (['gravityWell', 'steamCloud', 'fireRing', 'lightningStrike', 'stormField', 'lifeSpring', 'tidalSurge', 'reverseTide'].includes(art.spellId)) return
    for (let i = 0; i < 26; i++) {
      const z = art.life < 400 ? Math.min(age, 1) : (t + i * 0.618) % 1,
        q = along(f, i * 1.83, r * (0.25 + 0.72 * z))
      const h = key === 'L' ? 65 * z : Math.sin(z * Math.PI) * 32
      mote(
        a.local(q.x, g(q), q.y),
        key,
        0,
        h + 4,
        0,
        4 * Math.sin(z * Math.PI),
        i + t * 2,
        key === 'L' ? 0.76 : 0,
      )
    }
  }
}

export function parchment(a: Studio, q: Pt, y: number, t: number, progress: number) {
  const p = a.local(q.x, y + 57 + Math.sin(t * 4) * 3, q.y, 0)
  const w = 8 + progress * 22
  p('block', '#ffe7b2', 0, 0, 0, w * 2, 30, 2, 0, 0, -0.64)
  for (const k of [-1, 1]) {
    p('drum', '#913f31', k * w, 0, 0, 4, 38, 4, 0, 0, -0.64)
    for (const j of [-1, 1]) p('gem', '#ffcb69', k * w, j * 16, -j * 12, 4, 5, 4)
  }
  for (let j = -1; j <= 1; j++) p('block', '#923737', 0, j * 5 + 2, 2 - j * 4, w * 1.35, 1.7, 1, 0, 0, -0.64)
  p('spark','#ffab71',0,2,5,9,9,7,0,0,-.64,'fire')
}
export function release(a: Studio, g: Ground, v: Pulse, k: number, visible: (q: Pt) => boolean = () => true) {
  if (['halve', 'balance', 'annihilate'].includes(v.form)) return scrollRelease(a, g, v, k, visible)
  const warp = v.form === 'blink'
  const key =
    v.form === 'shield'
      ? (v.code.replaceAll('S', '').at(-1) ?? 'S')
      : v.form === 'snow'
        ? 'I'
        : v.form === 'rain'
          ? 'W'
          : warp || v.form === 'haste'
            ? 'T'
            : 'L'
  const c = colors[key]!,
    fade = 1 - k
  for (const q of warp ? [v.from, v] : [v]) {
    const p = a.local(q.x, g(q), q.y)
    const radius = (v.r || 66) * (1 - fade ** 3)
    if(radius>.1)p('shock', c, 0, 5, 0, radius, 64 * fade, radius, k, 0, 0, 'fire')
    if(key==='L')p('bloom','#ffffff',0,4,0,33*fade,36*fade,33*fade,k*2,0,0,'fire')
    if(warp || v.form==='haste')for(let i=0;i<3;i++)p('ribbon',c,0,7,0,42*fade,89*fade,42*fade,i*tau/3+k*5,0,.5,'fire')
    glow(p, c, 0, 30, 0, 89 * fade)
    for (let i = 0; i < 16; i++) {
      const theta = (i * tau) / 16 + (warp ? k * 3 : k)
      const d = key === 'L' ? 25 + 22 * Math.sin(k * Math.PI) : 38
      const h = v.form === 'cleanse' ? 96 * fade : 12 + 92 * k
      mote(p, key, Math.cos(theta) * d, h, Math.sin(theta) * d, 7 * fade, theta, k + 0.32)
    }
  }
  if (v.form === 'revive')
    for (const q of v.targets) {
      const p = a.local(q.x, g(q), q.y)
      p('drum', c, 0, 90, 0, 24 * fade, 180, 24 * fade, 0, 0, 0, 'pool')
      for (let i = 0; i < 8; i++) {
        const angle = (i * tau) / 8
        p(
          'leaf',
          i % 2 ? light : c,
          32 * Math.sin(angle),
          28,
          32 * Math.cos(angle),
          12 * fade,
          39 * fade,
          5,
          angle,
          0,
          1.3 * k,
          'fire',
        )
      }
    }
}
function signature(a: Studio, g: Ground, f: Effect, t: number, k: number, c: string) {
  const { spellId: name, r } = f.a,
    p = a.local(f.x, g(f), f.y)
  const size = Math.min(1,k*9,(1-k)*5)
  if(name==='celestialFall'||name==='aftershock'){
    const scale=r/100
    p('crater','#ffffff',0,2,0,scale,2*size,scale,k*.02)
    for(let i=0;i<8;i++){
      const a=i*tau/8, d=r*Math.sqrt(k)*.75
      p('flare','#ffffff',Math.sin(a)*d,4,Math.cos(a)*d,63*size,128*size,63*size,a,0,.68,'fire')
    }
  }else if(name==='gravityWell') {
    // Each stone lifts on its own, accelerates inward, then drops into the well.
    const elapsed = k * f.a.life / 1000
    spiral(p, r, elapsed, Math.min(1, k * 12, (1 - k) * 10))
    p('disc', '#23162b', 0, 4, 0, 37, 1, 37)
    for (let i = 0; i < 23; i++) {
      const u = (elapsed * .94 + i * .618) % 1
      const theta = i * 2.4 + u * 3
      const d = (.74 + .22 * Math.sin(i * 8)) * r * (1 - u ** 3)
      const h = 6 + (36 + 27 * Math.cos(i)) * Math.sin(u * Math.PI)
      const size = (7 + i % 6) * Math.sin(Math.PI * u) ** .5
      const x = Math.sin(theta) * d, z = Math.cos(theta) * d
      p('basalt', i % 4 ? '#cca7db' : '#ffcd80', x, h, z, size, size * 1.4, size, theta, u * 3)
      p('mist', '#160f21', x, 4, z, size * 2, 1, size * 2, 0, 0, 0, 'shade')
    }
    glow(p, c, 0, 14, 0, 49 + 24 * Math.sin(elapsed * 7))
  } else if (name === 'stormField' || name === 'lightningStrike') {
    lightning(a, g, f, k * f.a.life)
  } else if (name === 'steamCloud') {
    for (let i = 0; i < 14; i++) {
      const u = (i * 0.618 + t * 0.56) % 1,
        q = along(f, i * 1.93, r * (0.4 + u * 0.44))
      const size = (48 + 38 * u) * Math.sin(u * Math.PI)
      a.put('rock',u<.3?'#ffc098':'#dffaff',q.x+u*22,g(q)+u*70,q.y,size*.66,size*.51,size*.57,i,u,0,'pool')
    }
  } else if (name === 'ruinFlame') {
    glow(p, '#ff7632', 0, 21, 0, 195 * (1 - k) ** 2)
    for (let i = 0; i < 15; i++) {
      const q = along(f, i * 2.4, r * Math.sqrt(k))
      const size = 56 * Math.sin(k * Math.PI)
      a.put('halo', '#ba9286', q.x, g(q) + 20 * k, q.y, size, size * .72, 1, 0, i, -.92, 'steam')
      a.put(
        'rock',
        i % 2 ? '#5a3134' : c,
        q.x,
        g(q) + 58 * Math.sin(k * Math.PI),
        q.y,
        14 * (1 - k),
        17 * (1 - k),
        12 * (1 - k),
        i,
        k * 6,
      )
    }
  } else if (name === 'reverseTide' || name === 'tidalSurge' || name === 'lifeSpring') {
    const spring = name === 'lifeSpring'
    for (let i = 0; i < 3; i++) {
      const crest = (k * (spring ? 1 : 5) + i / 3) % 1
      const radius = r * (name === 'reverseTide' ? 1 - k : crest) * 1.13
      p('mist', spring ? '#85ffcb' : '#7ceaff', 0, 5 + i * 3, 0, radius, 1, radius, i * 2, 0, 0, 'foam')
    }
    if (name === 'tidalSurge') wave(p, r * .94, k * 5 % 1, 24)
    if(!spring)for(let i=0;i<6;i++){
      const b=i*tau/6+t
      p('curl','#ffffff',Math.sin(b)*r*.56,7,Math.cos(b)*r*.56,51,64*size,47,b,0,.68,'fire')
    }
    if (spring) {
      p('bloom','#ffffff',0,4,0,45*size,44*size,45*size,t,0,0,'fire')
      fountain(p, r, k)
      for (let i = 0; i < 36; i++) {
        const u = (k * 1.45 + (i % 6) / 6) % 1
        const theta = Math.floor(i / 6) * tau / 6
        const d = u * r * .84, h = 4 + 310 * u * (1 - u)
        const w = 8 * Math.sin(Math.PI * k)
        glow(p, i % 2 ? '#51ffc3' : '#83eaff', Math.sin(theta) * d, h, Math.cos(theta) * d, w * 2.6)
        p('drop', '#baffec', Math.sin(theta) * d, h, Math.cos(theta) * d, w * .42, w, w * .42, theta, 0, u * Math.PI, 'fire')
      }
    }
  } else if (name === 'fireRing' || name === 'shellBlast') {
    const burst = name === 'shellBlast'
    for (let i = 0; i < 28; i++) {
      const u = burst ? k : Math.min(1, k * 15)
      const theta = i * tau / 28
      const q = along(f, theta, r * .92 * Math.sqrt(u))
      const h = (28 + 13 * Math.sin(t * 11 + i * 9)) * (burst ? 1 - k : Math.min(1, (1 - k) * 9))
      if (!burst) {
        const turn = Math.PI / 2 - theta
        a.put('flare','#ffffff',q.x,g(q)+3,q.y,48,h*1.76,48,turn,-.64,0,'fire')
      }
      a.put('halo','#ffad54',q.x,g(q)+h*.65,q.y,33,h*1.65,1,0,.25*Math.sin(theta),-.76,'aura')
    }
  } else if (name === 'lifeBarrier') {
    const fade = Math.min(1, k * 12, (1 - k) * 12)
    p('wire', '#ffda71', 0, 5, 0, r * .94, 70 * fade, r * .94, 0, 0, 0, 'fire')
    for (let i = 0; i < 14; i++) {
      const theta = i * tau / 14
      const q = along(f, theta, r * .94)
      const panel = a.local(q.x, g(q), q.y, Math.PI / 2 - theta)
      const h = fade * (39 + 6 * Math.sin(t * 2 + i))
      panel('block', '#36efaa', 0, h / 2, 0, 49, h, 4, 0, 0, 0, 'pool')
      for (const side of [-1, 1]) {
        panel('gem', '#9fffd6', side * 24, h / 2, 0, 1.6, h / 2, 2, 0, 0, 0, 'fire')
        panel('gem', '#afffce', side * 12, h + 3 * fade, 0, 13, 2 * fade, 2, 0, -side * .25 * fade, 0, 'fire')
      }
      glow(panel, '#ffeb84', 0, 6, 0, 32 * fade)
    }
  }
}
