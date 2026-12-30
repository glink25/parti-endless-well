import { bestiary, monsterName } from './bestiary'
import { descent, hasVendor, vendorRoom, vendor } from './shared'
import type { RoomState, Mage, Pt, Hit } from './shared'
import type { Vault } from './world'
const statusNames: Record<string, string> = {
  地佑: '地佑',
  涅槃: '涅槃',
  化身: '化身',
  反射: '反射',
  水泡: '水泡',
  冰棺: '冰棺',
  链接: '链接',
  荆棘: '荆棘',
  浮空: '浮空',
  失衡: '失衡',
  冻链: '冻链',
  断链: '断链',
  折射: '反射射线',
  吸收: '反弹飞弹',
  破甲: '破甲',
  结界: '结界',
  缓流: '缓流',
  水: '潮湿',
  火: '燃烧',
  冰: '寒冷',
  冻: '冻结',
  雷: '带电',
  速: '加速',
  庇: '庇护',
  举盾: '举盾',
  防火: '防火',
  防冰: '防冰',
  防水: '防水',
  防雷: '防雷',
}
export const floats: (Hit & { n: number; end: number })[] = []
export function paint(c: CanvasRenderingContext2D, v: Vault, s: RoomState, p: Mage, w: number, h: number) {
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
  if (room.label === '首领' && room.done && s.level < 2) label(v.project(descent(room), 110), '下井')
  const chiefs = s.units.filter((u) => u.kind === '首领' && u.hp)
  const main = chiefs[0]
  if (main) {
    const width = Math.min(300, w * 0.56),
      left = (w - width) / 2,
      y = h < 500 ? 83 : w <= 440 ? 194 : w <= 760 ? 182 : 99
    const name = main.model!
    const extra =
      name === '太阳熔炉'
        ? '　热量 ' + (main.meter.热 ?? 0)
        : name === '古树之心'
          ? '　根须 ' + s.units.filter((u) => u.kind === '生命树' && u.hp).length
          : ''
    label({ x: w / 2, y: y - 6 }, name + extra + '　失衡 ' + Math.round(main.meter.失衡 ?? 0), '#ffe7a8')
    c.fillStyle = '#241835'
    c.fillRect(left - 1, y - 1, width + 2, 8)
    c.fillStyle = '#ff7354'
    c.fillRect(
      left,
      y,
      (width * chiefs.reduce((n, u) => n + u.hp, 0)) / (main.max * (name === '镜湖双生' ? 2 : 1)),
      6,
    )
    label(
      { x: w / 2, y: y + 22 },
      main.job?.a.name === '过热'
        ? '过热！立即用水或冰连续降温'
        : main.flags.失衡
          ? '核心暴露，集中攻击'
          : main.underground
            ? '雷击水面或用陨石震出首领'
            : bestiary[name]!.tactic,
      '#ffe9cb',
      11,
    )
  }
  if (s.current === vendorRoom(s) && s.rooms[s.current]!.done)
    label(v.project(vendor(s), 130), '灯火商行 · 掌柜')
  for (const u of [...Object.values(s.party), ...s.units]) {
    if (('online' in u && !u.online) || !v.visible(u)) continue
    const hero = s.party[u.id],
      foot = v.project(u)
    const head = v.project(u, u.hp ? u.r * (hero ? 3.65 : u.kind === '追击者' ? 2.25 : 3.6) : 55)
    const y = Math.round(Math.min(foot.y - 23, head.y - 8)),
      width = u.kind === '首领' ? 102 : hero ? 46 : 34,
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
          ? '即将起身'
          : '待救援 · 雷生雷'
        : hero
          ? u === p
            ? ''
            : hero.name
          : u.expires
            ? ''
            : (u.traits?.join(' ') ? u.traits.join(' ') + ' ' : '') +
              (u.underground ? '潜地' : monsterName(u.model ?? u.kind)),
    )
    if (u.hp) {
      const statuses = Object.keys(u.flags)
        .map((key) => statusNames[key])
        .filter(Boolean)
        .join(' ')
      label({ x: foot.x, y: foot.y + 29 }, statuses, '#ffce76')
      if (!hero && u.job?.code) label({ x: head.x, y: y - 21 }, u.job.code, '#f9beff')
      if (hero && u !== p && hero.hand)
        label({ x: foot.x, y: foot.y + (statuses ? 45 : 29) }, '咒式 ' + hero.hand, '#a4e5ff', 11)
    }
  }
  for (const d of s.drops) label(v.project(d, 62), d.item.name, '#ffcc76')
  for (const f of floats)
    if (f.end > t) {
      const q = v.project(f, 74)
      if (f.blocked)
        label(
          { x: q.x + 18, y: q.y + 9 - (800 - f.end + t) * 0.05 },
          f.broken ? '破盾' : '格挡 ' + Math.ceil(f.blocked),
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
  function project(p: Pt) {
    for (const [i, r] of s.rooms.entries()) {
      const q = halls[i]!,
        dx = p.x - r.x,
        dy = p.y - r.y
      if (dx <= r.w / 2 || i === halls.length - 1)
        return { x: q.x + (dx * q.w) / r.w, y: q.y + (dy * q.h) / r.h }
      const next = s.rooms[i + 1]!,
        run = next.x - next.w / 2 - r.x - r.w / 2
      if (dx < r.w / 2 + run)
        return { x: q.x + q.w / 2 + ((dx - r.w / 2) * gap) / run, y: h / 2 + (dy * 6) / s.paths[i]!.h }
    }
    return { x: margin, y: h / 2 }
  }
  return { halls, project }
}

export function map(c: CanvasRenderingContext2D, s: RoomState, p: Mage, d: number) {
  const canvas = c.canvas,
    w = canvas.clientWidth,
    h = canvas.clientHeight
  if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
    canvas.width = Math.round(w * d)
    canvas.height = Math.round(h * d)
  }
  c.setTransform(d, 0, 0, d, 0, 0)
  c.clearRect(0, 0, w, h)
  const { halls, project } = routeLayout(s, w, h)
  const gold = '#f6cc84',
    mint = '#65e6ca',
    ink = '#081625'
  function path(points: number[][], fill: string, edge = ink) {
    c.beginPath()
    points.forEach(([x, y], i) => (i ? c.lineTo(x!, y!) : c.moveTo(x!, y!)))
    c.closePath()
    c.fillStyle = fill
    c.fill()
    c.strokeStyle = edge
    c.lineWidth = 1
    c.stroke()
  }
  function gem({ x, y }: Pt, r: number, color: string) {
    path(
      [
        [x, y - r],
        [x + r, y],
        [x, y + r],
        [x - r, y],
      ],
      color,
    )
  }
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
        if (!['高台', '岩柱', '符墙'].includes(feature.kind)) continue
        const q = project(feature)
        c.fillStyle = '#101d29'
        c.fillRect(q.x - 2, q.y - 3, 4, 6)
      }
    if (hasVendor(s, i) && (!active || r.done)) {
      const { x, y } = active ? project(vendor(s)) : b
      path(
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
    if (r.label === '首领' && !active) {
      const { x, y } = b
      path(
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
  for (const u of s.units)
    if (u.hp && !u.expires && !u.underground)
      gem(project(u), u.elite || u.kind === '首领' ? 4 : 2.4, '#ff8067')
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
