import { catalog, t as translate } from './i18n'
import { itemName, recipeName } from './names'
import { bestiary, monsterName } from './bestiary'
import { descent, hasVendor, vendorRoom, vendor } from './shared'
import type { RoomState, Mage, Pt, Hit } from './shared'
import type { Vault } from './world'
import { glyphs } from './icons'
import { keys } from './magic'
import { colors } from './elements'

const symbols: Record<string, Path2D> = {}
function showRecipe(c: CanvasRenderingContext2D, code: string, x: number, y: number) {
  c.save()
  c.translate(Math.round(x - (code.length - 1) * 11), Math.round(y))
  c.scale(0.5, 0.5)
  c.lineJoin = c.lineCap = 'round'
  for (const key of code) {
    c.beginPath()
    c.arc(0, 0, 20, 0, Math.PI * 2)
    c.fillStyle = '#081629'
    c.fill()
    c.strokeStyle = colors[key]!
    c.lineWidth = 2
    c.stroke()
    c.translate(-16, -16)
    c.lineWidth = 3
    c.stroke(symbols[key] ??= new Path2D(glyphs[keys.indexOf(key)]!))
    c.translate(60, 16)
  }
  c.restore()
}

const statusNames: Record<string, string> = catalog.status.flags satisfies Record<
  import('./ids').StatusId,
  string
>
const traitNames: Record<string, string> = catalog.status.traits
const rescueLabel = translate('hud.overlay.rescue', { recipe: recipeName('TLT') })
export const floats: (Hit & { n: number; end: number })[] = []
export function paint(c: CanvasRenderingContext2D, v: Vault, s: RoomState, p: Mage, w: number, h: number, hand: string) {
  const t = performance.now()
  function label(q: Pt, text: string, color = '#fff2cc', size = 12) {
    if (!text) return
    c.font = 'bold ' + size + 'px system-ui'
    c.textAlign = 'center'
    c.lineJoin = 'round'
    c.lineWidth = 3
    c.strokeStyle = '#091323cb'
    c.strokeText(text, q.x, q.y)
    c.fillStyle = color
    c.fillText(text, q.x, q.y)
  }
  const room = s.rooms[s.current]!
  if (room.label === 'boss' && room.done && s.level < 2)
    label(v.project(descent(room), 110), translate('hud.overlay.descend'))
  const chiefs = s.units.filter((u) => u.kind === 'boss' && u.hp)
  const main = chiefs[0]
  if (main) {
    const width = Math.min(300, w * 0.56),
      left = (w - width) / 2,
      y = h < 500 ? 83 : w <= 440 ? 194 : w <= 760 ? 182 : 99
    const name = main.model!
    const extra =
      name === 'darkWizard'
        ? main.hp / main.max <= 0.3
          ? translate('hud.overlay.forbidden')
          : main.hp / main.max <= 0.65
            ? translate('hud.overlay.counter')
            : translate('hud.overlay.probe')
        : name === 'solarFurnace'
          ? translate('hud.overlay.heat', { value: main.meter.heat ?? 0 })
          : name === 'ancientTreeHeart'
            ? translate('hud.overlay.roots', {
                count: s.units.filter((u) => u.kind === 'lifeTree' && u.hp).length,
              })
            : ''
    label(
      { x: w / 2, y: y - 6 },
      translate('hud.overlay.stagger', {
        boss: monsterName(name),
        extra,
        value: Math.round(main.meter.stagger ?? 0),
      }),
      '#ffe7a8',
    )
    c.fillStyle = '#241835'
    c.fillRect(left - 1, y - 1, width + 2, 8)
    c.fillStyle = '#ff7354'
    c.fillRect(
      left,
      y,
      (width * chiefs.reduce((n, u) => n + u.hp, 0)) / (main.max * (name === 'mirrorTwins' ? 2 : 1)),
      6,
    )
    label(
      { x: w / 2, y: y + 22 },
      main.job?.a.spellId === 'overheat'
        ? translate('hud.overlay.cool')
        : main.flags.stagger
          ? translate('hud.overlay.exposed')
          : main.underground
            ? translate('hud.overlay.underground')
            : bestiary[name]!.tactic,
      '#ffe9cb',
      11,
    )
  }
  if (s.current === vendorRoom(s) && s.rooms[s.current]!.done)
    label(v.project(vendor(s), 130), translate('hud.overlay.merchant'))
  for (const u of [...Object.values(s.party), ...s.units]) {
    if (('online' in u && !u.online) || !v.visible(u)) continue
    const hero = s.party[u.id],
      foot = v.project(u)
    const head = v.project(u, u.hp ? u.r * (hero ? 3.65 : u.kind === 'chaser' ? 2.25 : 3.6) : 55)
    const y = Math.round(Math.min(foot.y - 23, head.y - 8)),
      width = u.kind === 'boss' ? 102 : hero ? 46 : 34,
      x = Math.round(head.x - width / 2)
    if (u.hp && (hero || !u.expires || u.hp < u.max)) {
      c.fillStyle = '#0a1222'
      c.fillRect(x - 1, y - 1, width + 2, 6)
      c.fillStyle = hero ? '#51f5cc' : '#ff6551'
      c.fillRect(x, y, (width * u.hp) / u.max, 4)
    }
    label(
      { x: head.x, y: y - 5 },
      !u.hp
        ? s.training
          ? translate('hud.overlay.rising')
          : rescueLabel
        : hero
          ? u === p
            ? ''
            : hero.name
          : u.expires
            ? ''
            : (u.traits?.join(' ') ? u.traits.map((k) => traitNames[k]).join(' ') + ' ' : '') +
              (u.underground ? translate('hud.overlay.burrow') : monsterName(u.model ?? u.kind)),
    )
    if (u.hp) {
      const statuses = Object.keys(u.flags)
        .map((key) => statusNames[key])
        .filter(Boolean)
        .join(' ')
      label({ x: foot.x, y: foot.y + 29 }, statuses, '#ffce76')
      if (!hero && u.job?.code) label({ x: head.x, y: y - 21 }, recipeName(u.job.code), '#f9beff')
      if (hero) {
        const code = (hero === p ? hand : hero.hand) || hero.job?.code
        if (code) showRecipe(c, code, head.x, y - (hero === p ? 15 : 31))
      }
    }
  }
  for (const d of s.drops) label(v.project(d, 62), itemName(d.item), '#ffcc76')
  for (const f of floats)
    if (f.end > t) {
      const q = v.project(f, 74)
      if (f.blocked)
        label(
          { x: q.x + 18, y: q.y + 9 - (800 - f.end + t) * 0.05 },
          f.broken
            ? translate('hud.overlay.broken')
            : translate('hud.overlay.blocked', { amount: Math.ceil(f.blocked) }),
          '#ffe29a',
          13,
        )
      if (f.n)
        label(
          { x: q.x, y: q.y - 12 - (800 - f.end + t) * 0.064 },
          (f.n < 0 ? '+' : '−') + Math.max(1, Math.round(Math.abs(f.n))),
          f.n < 0 ? '#92ffb3' : '#ffe4ab',
          f.n >= 35 ? 22 : 15,
        )
    }
  while (floats[0] && floats[0].end < t) floats.shift()
  for (const u of s.units)
    if (u.room === p.room && !u.expires) {
      const q = v.project(u),
        dx = q.x - w / 2,
        dy = q.y - h / 2
      const scale = Math.max(Math.abs(dx) / (w / 2 - 16), Math.abs(dy) / (h / 2 - 24))
      if (scale > 1) {
        c.save()
        c.translate(w / 2 + dx / scale, h / 2 + dy / scale)
        c.rotate(Math.atan2(dy, dx))
        c.fillStyle = '#ff7855'
        c.beginPath()
        c.moveTo(9, 0)
        c.lineTo(-5, -6)
        c.lineTo(-2, 0)
        c.lineTo(-5, 6)
        c.fill()
        c.restore()
      }
    }
}

// Compress distant halls but keep every bridge continuous in map space.
export function routeLayout(s: RoomState, w: number, h: number) {
  const gap = Math.min(14, w * 0.041, (w * 0.28) / Math.max(1, s.paths.length)),
    margin = 7
  const weights = s.rooms.map((r, i) =>
    i === s.current ? 4 : i === s.current - 1 && !s.rooms[s.current]!.lock ? 2 : 1,
  )
  const unit = (w - margin * 2 - gap * s.paths.length) / weights.reduce((sum, n) => sum + n, 0)
  let left = margin
  const halls = s.rooms.map((r, i) => {
    const width = weights[i]! * unit
    const height = Math.min(h - 10, width * Math.min(1, r.h / r.w) + 5)
    const box = { x: left + width / 2, y: h / 2, w: width, h: height }
    left += width + gap
    return box
  })
  const { rooms, paths } = s
  function project(p: Pt) {
    for (let i = 0; i < rooms.length; i++) {
      const r = rooms[i]!
      const q = halls[i]!,
        dx = p.x - r.x,
        dy = p.y - r.y
      if (dx <= r.w / 2 || i === halls.length - 1)
        return { x: q.x + (dx * q.w) / r.w, y: q.y + (dy * q.h) / r.h }
      const next = rooms[i + 1]!,
        run = next.x - next.w / 2 - r.x - r.w / 2
      if (dx < r.w / 2 + run)
        return { x: q.x + q.w / 2 + ((dx - r.w / 2) * gap) / run, y: h / 2 + (dy * 6) / paths[i]!.h }
    }
    return { x: margin, y: h / 2 }
  }
  return { halls, project }
}

function path(c: CanvasRenderingContext2D, points: number[][], fill: string, edge = '#081625') {
  c.beginPath()
  points.forEach(([x, y], i) => (i ? c.lineTo(x!, y!) : c.moveTo(x!, y!)))
  c.closePath()
  c.fillStyle = fill
  c.fill()
  c.strokeStyle = edge
  c.lineWidth = 1
  c.stroke()
}

// Geometry, features and shops are fixed for each generated floor.
export function routeKey(s: RoomState, w: number, h: number, d: number) {
  let done = 0
  for (let i = 0; i < s.rooms.length; i++) if (s.rooms[i]!.done) done |= 1 << i
  return [s.seed, s.level, !!s.training, s.current, s.rooms[s.current]!.lock, done, w, h, d].join('/')
}

let routeCache: { key: string; image: HTMLCanvasElement; project: (p: Pt) => Pt } | undefined

function drawRoute(c: CanvasRenderingContext2D, s: RoomState, w: number, h: number) {
  const { halls, project } = routeLayout(s, w, h)
  const gold = '#f6cc84'
  c.beginPath()
  c.roundRect(1, 1, w - 2, h - 2, 6)
  const backdrop = c.createLinearGradient(0, 0, 0, h)
  backdrop.addColorStop(0, '#142b3e55')
  backdrop.addColorStop(1, '#07121e69')
  c.fillStyle = backdrop
  c.fill()
  c.strokeStyle = '#c99d5d4d'
  c.lineWidth = 1
  c.stroke()
  for (const [i, b] of halls.entries()) {
    const r = s.rooms[i]!,
      active = i === s.current
    const l = b.x - b.w / 2,
      t = b.y - b.h / 2,
      right = l + b.w,
      bottom = t + b.h,
      cut = Math.min(4, b.w * 0.18)
    if (i) {
      const prev = halls[i - 1]!,
        start = prev.x + prev.w / 2
      c.fillStyle = s.rooms[i - 1]!.done ? '#5aab9fb0' : '#42536599'
      c.fillRect(start, b.y - 2, l - start, 4)
    }
    path(
      c,
      [
        [l + cut, t],
        [right - cut, t],
        [right, t + cut],
        [right, bottom - cut],
        [right - cut, bottom],
        [l + cut, bottom],
        [l, bottom - cut],
        [l, t + cut],
      ],
      active ? '#21535585' : r.done ? '#183c426b' : '#24314366',
      active ? gold : r.done ? '#539f96' : '#586879',
    )
    if (active)
      for (const feature of [r.feature, ...r.extras]) {
        if (!['tower', 'pillar', 'runeWall'].includes(feature.kind)) continue
        const q = project(feature)
        c.fillStyle = '#101d29'
        c.fillRect(q.x - 2, q.y - 3, 4, 6)
      }
    if (hasVendor(s, i) && (!active || r.done)) {
      const { x, y } = active ? project(vendor(s)) : b
      path(
        c,
        [
          [x - 4, y - 1],
          [x, y - 5],
          [x + 4, y - 1],
          [x + 3, y + 3],
          [x - 3, y + 3],
        ],
        gold,
      )
    }
    if (r.label === 'boss' && !active) {
      const { x, y } = b
      path(
        c,
        [
          [x - 5, y - 3],
          [x - 2, y],
          [x, y - 5],
          [x + 2, y],
          [x + 5, y - 3],
          [x + 4, y + 3],
          [x - 4, y + 3],
        ],
        '#ff8c72',
      )
    }
  }
  return project
}

export function map(c: CanvasRenderingContext2D, s: RoomState, p: Mage, d: number) {
  const canvas = c.canvas,
    w = canvas.clientWidth,
    h = canvas.clientHeight
  if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
    canvas.width = Math.round(w * d)
    canvas.height = Math.round(h * d)
  }
  if (!canvas.width || !canvas.height) return
  const key = routeKey(s, w, h, d)
  if (routeCache?.key !== key) {
    const image = routeCache?.image ?? document.createElement('canvas')
    image.width = canvas.width
    image.height = canvas.height
    const background = image.getContext('2d')!
    background.scale(d, d)
    routeCache = { key, image, project: drawRoute(background, s, w, h) }
  }
  const { image, project } = routeCache
  c.resetTransform()
  c.clearRect(0, 0, canvas.width, canvas.height)
  c.drawImage(image, 0, 0)
  c.setTransform(d, 0, 0, d, 0, 0)
  const mint = '#65e6ca',
    ink = '#081625'
  function gem({ x, y }: Pt, r: number, color: string) {
    path(
      c,
      [
        [x, y - r],
        [x + r, y],
        [x, y + r],
        [x - r, y],
      ],
      color,
    )
  }
  for (const u of s.units)
    if (u.hp && !u.expires && !u.underground)
      gem(project(u), u.elite || u.kind === 'boss' ? 4 : 2.4, '#ff8067')
  for (const drop of s.drops) gem(project(drop), 3, '#e0acff')
  for (const m of Object.values(s.party)) {
    if (!m.online) continue
    const { x, y } = project(m)
    if (!m.hp) {
      c.fillStyle = '#ff6373'
      c.fillRect(x - 5, y - 1.5, 10, 3)
      c.fillRect(x - 1.5, y - 5, 3, 10)
    } else if (m !== p) {
      c.beginPath()
      c.arc(x, y, 3.4, 0, Math.PI * 2)
      c.fillStyle = mint
      c.fill()
      c.strokeStyle = ink
      c.stroke()
    }
  }
  if (p.hp) {
    const q = project(p)
    c.save()
    c.translate(q.x, q.y)
    c.rotate(p.angle)
    path(
      c,
      [
        [6, 0],
        [-4, -4],
        [-2, 0],
        [-4, 4],
      ],
      '#fffcdd',
    )
    c.restore()
  }
}
