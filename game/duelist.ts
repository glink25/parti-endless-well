import { along, dist, living, point, type Body, type Mage, type RoomState } from './shared'
import { base, keys, scrolls, specials, channel } from './magic'
import { move, open, randomStream } from './map'
import { touches } from './conjure'

// All recipes are legal. Sample ordinary combinations to keep evaluation bounded.
export function duel(s: RoomState, u: Body, p: Mage, dt: number) {
  const now = s.clock,
    hp = u.hp / u.max,
    d = dist(u, p),
    ai = (u.duel ??= { cd: {}, next: 0, burst: 0, recovered: 0 })
  const history = (u.history ??= [])

  if (u.flags.iceCoffin) return
  const recovering = u.until > now
  if (recovering) {
    if (s.fx.some((f) => f.owner === u.id && channel(f.a)) || u.flags.respite! > now) return

    move(
      s,
      u,
      along(u, u.angle + (d < 210 ? Math.PI : d > 500 ? 0 : u.cycle! % 2 ? 1.57 : -1.57), 100),
      dt * (u.flags.fast ? 230 : 128),
    )
    if (ai.cd.blinkStep! > now) return
  }
  if (now < ai.next) return
  ai.next = now + 200
  const roll = randomStream(s, (u.cycle ?? 0) + 1, Math.floor(now / 200) % 997)
  const threat = s.fx.some(
    (f) =>
      !f.enemy &&
      !f.a.hit.L &&
      f.born < now + 650 &&
      touches(f.a.form === 'missile' ? { ...f, ...along(f, f.angle, f.a.speed * 0.28) } : f, u, 60),
  )
  if (recovering && !threat) return
  const crowded = living(s).some((x) => x !== p && dist(x, p) < 280)
  const options = new Set([
    ...Object.keys(specials),
    ...'FIWTRLS',
    'TL',
    'RS',
    'FFR',
    'TTL',
    'TTT',
  ])
  for (let i = 0; i < 8; i++) {
    let code = ''
    const count = 2 + Math.floor(roll() * 3)
    for (let j = 0; j < count; j++) code += keys[Math.floor(roll() * keys.length)]
    if (!scrolls[code]) options.add(code)
  }
  if (hp <= 0.65 && !(ai.cd.scroll! > now)) for (const code in scrolls) options.add(code)
  let best = -Infinity
  for (const code of options) {
    if (ai.cd[code]! > now) continue
    const a = scrolls[code] ?? base(code),
      form = a.form,
      heal = a.hit.L || form === 'selfHeal' || a.spellId === 'rewind'
    if (recovering && form !== 'blink') continue
    let target = point(p),
      score = roll() * 6
    const ally = s.units.find(
      (b) => b !== u && !b.expires && (form === 'revive' ? !b.hp : b.hp > 0 && b.hp < b.max),
    )
    if (form === 'revive' || (form === 'ray' && a.hit.L) || a.spellId === 'lifeLink') {
      if (!ally || dist(u, ally) > a.range + a.r) continue
      target = point(ally)
      score += 7
    } else if (heal) {
      if (
        hp > 0.86 ||
        ai.recovered >= u.max * 0.25 ||
        (a.spellId === 'rewind' && (history[0]?.hp ?? 0) <= u.hp)
      )
        continue
      target = point(u)
      score += hp < 0.35 ? 6 : 1
    } else if (form === 'blink') {
      if (ai.cd.blinkStep! > now || !threat || roll() > 0.76) continue
      target = along(u, u.angle + (roll() < 0.5 ? 1.8 : -1.8), Math.min(310, a.range))
      if (!open(s, target, u.r, u.room, true)) continue
      score += 14
    } else if (form === 'wall') {
      if (!threat || d < 210) continue
      target = along(u, u.angle, 110)
      score += 6
    } else if (form === 'shield' || form === 'buff' || form === 'haste') {
      if (u.armor.length >= 2 || (a.spellId === 'rebirth' && ai.phoenix)) continue
      score += threat ? 6 : -1
    } else {
      if (
        a.range &&
        d > a.range + a.r + ((a.speed * a.life) / 1000) * (form === 'field' ? 1 : 0) &&
        form !== 'rain' &&
        form !== 'snow'
      )
        continue
      if (!a.range && a.r && d > a.r && ['field', 'impact'].includes(form) && !scrolls[code]) continue
      if ((p.flags.W && a.hit.T) || (p.flags.frozen && a.hit.R)) score += 6
      if (form === 'annihilate' && living(s).filter((x) => dist(x, p) <= a.r).length !== 1) continue
      if (crowded && ['field', 'impact'].includes(form)) score += 4
      if (p.job && (a.hit.T || a.spellId === 'bubbleCage')) score += 3
      if (d < 230 && (a.push || form === 'spray')) score += 3
      if (scrolls[code]) score += hp < 0.3 ? 7 : 4
    }
    if (scrolls[code] && ['buff', 'haste'].includes(form)) score += threat || hp < 0.4 ? 6 : 3
    if (code === u.lastSpell) score -= 8
    if (score <= best) continue
    best = score
    const cast =
      form === 'blink' ? 250 : Math.max(scrolls[code] ? 1050 : 510, a.cast * (u.flags.avatarBuff ? 0.55 : 1))
    const charge = u.flags.avatarBuff
      ? Object.fromEntries(Object.entries(a.charge).map(([key, v]) => [key, 2 * v]))
      : a.charge
    u.job = {
      target,
      code,
      at: now + cast,
      a: {
        ...a,
        cast,
        charge,
        rest: Math.max(hp <= 0.3 ? 400 : 700, a.rest),
        life: channel(a) ? Math.min(1350, a.life) : a.life,
      },
    }
  }
  if (!u.job) return
  const { code, a } = u.job
  u.lastSpell = code
  u.cycle = (u.cycle ?? 0) + 1
  if (a.form === 'blink') ai.cd.blinkStep = now + 7000
  if (scrolls[code]) {
    ai.cd.scroll = now + 12000
    ai.cd[code] = now + a.cooldown!
    if (a.spellId === 'rebirth') ai.phoenix = true
  }
  ai.burst = scrolls[code] || a.r >= 125 ? ai.burst + 1 : 0
  if (ai.burst >= 2) {
    a.rest = Math.max(1200, a.rest)
    u.flags.respite = u.job.at + a.rest
    ai.burst = 0
  }
}
