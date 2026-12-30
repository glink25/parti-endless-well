import { along, dir, dist, living, point, type RoomState, type Pt } from './shared'
import { art } from './magic'
import { pulseAt } from './conjure'
import { move, open } from './map'
import { summon } from './foes'

// Keep the rendered links and the damaging segments on the same snapshot.
export function links(s: RoomState) {
  const chief = s.units.find((u) => u.kind === 'boss' && u.hp)
  if (!chief) return []
  const nodes = s.units.filter((u) => u.kind === 'starCore' && u.hp)
  if (nodes.length > 1)
    return nodes
      .slice(0, nodes.length === 2 ? 1 : undefined)
      .map((a, i) => ({ a, b: nodes[(i + 1) % nodes.length]!, kind: 'starLine' }))
  const prism = s.units.find((u) => u.kind === 'mirrorCrystal' && u.hp)
  if (prism) return s.units.filter((u) => u.kind === 'boss').map((a) => ({ a, b: prism, kind: 'mirrorBridge' }))
  if (
    chief.model === 'tideWarden' &&
    !chief.flags.chainBreak &&
    chief.flags.bind &&
    chief.flags.bind - s.clock <= 4200
  ) {
    const r = s.rooms[s.current]!
    return living(s).map((a, i) => ({
      a,
      b: {
        x: r.x + (i % 2 ? 1 : -1) * r.w * 0.34,
        y: r.y + (chief.cycle! % 4 === 1 ? 1 : -1) * (i % 2 ? -1 : 1) * r.h * 0.37,
      },
      kind: 'anchor',
    }))
  }
  return []
}

export function arena(s: RoomState, dt: number) {
  const r = s.rooms[s.current]!,
    now = s.clock,
    hard = r.phase === 2
  const chief = s.units.find((u) => u.kind === 'boss' && u.hp)
  if (!chief) return
  const heroes = living(s)
  for (const f of s.fx) {
    if (!f.enemy || f.born > now || !f.a.life) continue
    if (f.a.spellId === 'rootVein') {
      f.a.life = 0
      if (
        open(s, f, 25, s.current, true) &&
        !heroes.some((p) => Math.abs(p.x - f.x) < 62 && Math.abs(p.y - f.y) < 112)
      ) {
        const wall = summon(s, 'rootWall', f, 72, 27)
        wall.expires = now + 4300
      }
    }
    if (f.a.spellId === 'flare') Object.assign(f, along(chief, f.angle + (now - f.born) * 0.0012, 290))
    if (f.a.spellId === 'poisonFog' && hard) f.a.r = Math.min(225, f.a.r + dt * 11)
  }
  if (chief.flags.stagger) return
  if (chief.underground && heroes.length) move(s, chief, heroes[0]!, dt * 136)
  if (chief.model === 'starWeaver') {
    for (const u of s.units.filter((x) => x.kind === 'starCore')) {
      const q = along(r, dir(r, u) + dt * (hard ? 0.51 : 0.18), hard ? 275 + 75 * Math.sin(now / 850) : 335)
      if (open(s, q, u.r, u.room, true)) Object.assign(u, q)
    }
  }
  for (const { a, b, kind } of links(s)) {
    if (kind === 'anchor') {
      if (!chief.flags.frostChain && dist(a, b) > 200) move(s, a, b, dt * (hard ? 105 : 70))
      continue
    }
    if (kind !== 'starLine') continue
    const near = (q: Pt) =>
      dist(
        q,
        along(a, dir(a, b), Math.max(0, Math.min(dist(a, b), dist(q, a) * Math.cos(dir(a, q) - dir(a, b))))),
      )
    for (const f of s.fx) if (f.a.form === 'missile' && near(f) < 45) f.angle += dt * 3
    if (!hard || now < (chief.flags.cut ?? 0)) continue
    for (const p of heroes)
      if (near(p) < p.r + 7 && !(p.flags.starMark! > now)) {
        p.flags.starMark = now + 900
        pulseAt(s, chief, p, art('starCut', 'impact', 0, 0, 0, 32, 120, { T: 8 })).only = p.id
      }
  }
}
