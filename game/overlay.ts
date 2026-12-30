import type { RoomState, Mage, Pt, Hit } from './shared'
import type { Vault } from './world'
import type { Deck } from './terrain'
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
  for (const r of s.rooms)
    if (!['遗迹', '起点'].includes(r.label) && !r.active) {
      label(v.project(r, 130), r.label === '首领' && r.done ? '集合传送' : r.label, '#ffdc91', 14)
    }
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
      !u.hp ? '等待复活' : hero ? (u === p ? '' : hero.name) : u.r >= 31 ? u.kind : '',
    )
    label(
      { x: foot.x, y: foot.y + 29 },
      Object.keys(u.flags).join(' ') + (hero && u !== p ? hero.hand : ''),
      '#ffce76',
    )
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
export function map(c: CanvasRenderingContext2D, s: RoomState, p: Mage, w: number, bridges: Deck[]) {
  const scale = Math.min(0.023, w * 0.000035, c.canvas.clientHeight * 0.000044)
  const x = w - 16 - 7800 * scale,
    y = 62
  c.save()
  c.translate(x, y)
  c.beginPath()
  c.roundRect(-6, -6, 7800 * scale + 12, 5100 * scale + 12, 9)
  c.fillStyle = '#071823c7'
  c.fill()
  c.strokeStyle = '#c9b67d70'
  c.lineWidth = 1
  c.stroke()
  for (const b of bridges) {
    const linked = s.rooms.filter(
      (r) => Math.abs(b.x - r.x) <= (b.w + r.w) / 2 + 0.1 && Math.abs(b.y - r.y) <= (b.h + r.h) / 2 + 0.1,
    )
    if (!linked.some((r) => r.seen)) continue
    c.fillStyle = linked.every((r) => r.seen) ? '#8ab5ae' : '#ffd285'
    c.fillRect(
      (b.x - b.w / 2) * scale,
      (b.y - b.h / 2) * scale,
      Math.max(2, b.w * scale),
      Math.max(2, b.h * scale),
    )
  }
  s.rooms.forEach((r, i) => {
    if (!r.seen) return
    const x = r.x * scale,
      y = r.y * scale
    c.fillStyle = i === p.room ? '#268b82' : r.done ? '#416871' : '#514863'
    c.fillRect(x - (r.w * scale) / 2, y - (r.h * scale) / 2, r.w * scale, r.h * scale)
    c.fillStyle = '#ffe28e'
    c.font = 'bold 10px system-ui'
    c.textAlign = 'center'
    c.fillText(
      r.label === '首领'
        ? r.done
          ? '门'
          : '王'
        : r.label === '商人'
          ? '商'
          : r.label === '合成台'
            ? '铸'
            : !r.done && r.label !== '遗迹' && i
              ? '◆'
              : '',
      x,
      y + 3,
    )
  })
  for (const m of Object.values(s.party))
    if (m.online) {
      c.fillStyle = m === p ? 'white' : m.hp ? '#56fcca' : '#f44'
      c.beginPath()
      c.arc(m.x * scale, m.y * scale, 2.6, 0, Math.PI * 2)
      c.fill()
    }
  c.restore()
}
