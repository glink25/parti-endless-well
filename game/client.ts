import { isItemAction, type ItemAction } from './ids'
import { t, catalog, locale, escapeHtml, h, htmlCatalog } from './i18n'
import { elementName, spellName, itemName, placeName } from './names'
import { roster } from './reveal'
import { movementDirection } from './controls'
import { sound } from './audio'
import { icon, formula } from './icons'
import { ranks } from './actors'
import type { Hit, Pulse } from './shared'
import './style.css'
import { bestiary, monsterName } from './bestiary'
import { gearNote, notes } from './lore'
import { keys, barriers, scrolls, specials, channel, type Art } from './magic'
import { dist, shopping, type RoomState, type Actions, type Pt, type Item } from './shared'
import { sceneName } from './map'
import { gathering } from './shared'
import { mobileCast, magic, price, refreshPrice } from './items'
import { Vault, colors, costume } from './world'
import { paint, map, floats } from './overlay'
const qualityIds = ['normal', 'fine', 'rare', 'legendary', 'divine'] as const
const slotNames: Record<string, string> = htmlCatalog.equipment.slots
const actionNames = htmlCatalog.inventory.actions
const formNames: Record<string, string> = htmlCatalog.spells.forms
const subtitles: Record<string, string> = catalog.expedition.subtitles
const bagNames: Record<string, string> = { ...catalog.hud.bag, pickup: catalog.inventory.actions.pickup }
const el = (id: string) => document.getElementById(id)!
document.documentElement.lang = locale
document.title = document.querySelector('h1')!.textContent = t('home.title')
document.querySelector('#lobby header span')!.textContent = t('home.subtitle')
el('start').textContent = t('home.start')
el('train').textContent = t('home.training')
el('settings').textContent = el('audioSettings').title = t('home.settings')
el('audioSettings').setAttribute('aria-label', t('settings.open'))
el('route').setAttribute('aria-label', t('hud.map'))
el('combo').setAttribute('aria-label', t('hud.undo'))
el('close').textContent = t('common.close')
const vault = new Vault(),
  field = el('field') as HTMLCanvasElement,
  c = field.getContext('2d')!
let state: RoomState | null = null,
  id = '',
  hand = '',
  panel = '',
  page = 0,
  tipPage = 0,
  monsterPage = 0,
  selected = -1,
  html = '',
  shake = 0,
  toast = '',
  expiry = 0,
  lastAim = 0,
  walked = false
let aim: { pointer: number; target: Pt; a: Art } | undefined
let joystick = true
try {
  joystick = sessionStorage.getItem('endless-well.joystick') !== '0'
} catch {
  /* Storage may be disabled in embedded rooms. */
}
function movementTip() {
  return joystick ? h('settings.drag') : h('settings.tap')
}
const me = () => state?.party[id]
function send<K extends keyof Actions>(
  name: K,
  ...args: Actions[K] extends null ? [payload?: null] : [payload: Actions[K]]
) {
  void parti.action(name, ...args).catch(() => hint(t('messages.undelivered')))
}
function hint(message: string, kind: 'error' | 'discovery' = 'error') {
  if (kind === 'error') sound.cue('error')
  toast = message
  expiry = performance.now() + 1500
}
function button(label: string, op: string, n = -1, active = false) {
  return (
    '<button class="' +
    (active ? 'on' : '') +
    '" data-op="' +
    op +
    '" data-id="' +
    n +
    '">' +
    label +
    '</button>'
  )
}
function marginNote(note?: string) {
  return note ? `<div class="margin-note">${escapeHtml(note)}</div>` : ''
}
function describe(i: Item) {
  const quality = htmlCatalog.equipment.quality[qualityIds[i.tier]!]
  const mods = Object.entries(i.mods).map(([key, value]) => {
    if (key === 'windwalk') return '<div class="modifier">' + h('equipment.windwalk') + '</div>'
    const amount = [
      'pierce',
      'refraction',
      'split',
      'homing',
      'multiMissile',
      'prism',
      'conduction',
      'shatter',
      'vitality',
      'iceBurial',
      'ignite',
      'chain',
      'stormCore',
    ].includes(key)
      ? value
      : value + '%'
    const labels = htmlCatalog.equipment.labels
    return `<div class="modifier">${labels[key] ?? key}<strong>+${amount}</strong></div>`
  })
  return `<strong style="color:${ranks[i.tier]}">${quality}　${escapeHtml(itemName(i))}</strong>${mods.join('')}`
}
function monsterPages(monsters: string[]) {
  const kind = monsters[monsterPage] ?? monsters[0]
  if (!kind) return '<div class="vacant inspect">' + h('monsters.empty') + '</div>'
  const entry = bestiary[kind]!
  const list = monsters.map((k, i) => button(escapeHtml(monsterName(k)), 'inspect', i, k === kind)).join('')
  return `<div class="folio">
    <div class="pane spells" id="beasts">${list}</div>
    <div class="pane rune" id="creature" style="--glow:${colors[entry.mark]}">
      <div class="seal">${icon(entry.mark)}</div>
      <h2>${escapeHtml(monsterName(kind))}</h2><em>${escapeHtml(entry.attack)}</em>
      <p>${escapeHtml(entry.habit)}</p>
      <h4>${h('monsters.tactics')}</h4><p>${escapeHtml(entry.tactic)}</p>
      ${marginNote(entry.note)}
    </div></div>`
}
function codex({ book, monsters }: RoomState) {
  const tabs =
    '<div class="tabs">' +
    button(
      h('spells.tab') + book.length + '/' + Object.keys(specials).length,
      'codex',
      -1,
      panel === 'codex',
    ) +
    button(
      h('monsters.tab') + monsters.length + '/' + Object.keys(bestiary).length,
      'monsters',
      -1,
      panel === 'monsters',
    ) +
    button(h('tutorial.tab'), 'tips', -1, panel === 'tips') +
    '</div>'
  if (panel === 'monsters') return tabs + monsterPages(monsters)
  if (panel === 'tips') {
    const tips = [
      ['bag', h('tutorial.movement.title'), movementTip() + h('tutorial.movement.body')],
      ['F', h('tutorial.roles.title'), h('tutorial.roles.body')],
      ['F', h('tutorial.combination.title'), h('tutorial.combination.body')],
      ['T', h('tutorial.aiming.title'), h('tutorial.aiming.body')],
      [
        'L',
        h('tutorial.rescue.title'),
        formula('L') + h('tutorial.rescue.heal') + formula('TLT') + h('tutorial.rescue.revive'),
      ],
      [
        'T',
        h('tutorial.relay.title'),
        formula('WTW') +
          h('tutorial.relay.tornado') +
          formula('WSW') +
          h('tutorial.relay.bubble') +
          formula('FRFR') +
          h('tutorial.relay.meteor'),
      ],
      ['R', h('tutorial.terrain.title'), h('tutorial.terrain.body')],
      ['R', h('tutorial.stagger.title'), h('tutorial.stagger.body')],
      ['W', h('tutorial.wet.title'), h('tutorial.wet.body')],
      ['I', h('tutorial.cold.title'), h('tutorial.cold.body')],
      ['shop', h('tutorial.merchant.title'), h('tutorial.merchant.body')],
      ['scroll', h('tutorial.scroll.title'), h('tutorial.scroll.body')],
    ]
    const [mark, title, body] = tips[tipPage]!
    const list = tips.map(([key, name], i) => button(icon(key!) + name, 'tip', i, i === tipPage)).join('')
    return (
      tabs +
      `<div class="folio">
        <div class="pane spells" id="topics">${list}</div>
        <div class="pane rune" style="--glow:${colors[mark!] ?? '#e1bd76'}">
          <div class="seal">${icon(mark!)}</div>
          <h2>${title}</h2><p class="guidance">${body}</p>
        </div>
      </div>`
    )
  }
  const code = book[page] ?? book[0]
  if (!code) return tabs
  const a = specials[code]!
  const effects: Record<string, string> = {
    ...htmlCatalog.spells.effects,
    field:
      a.push < 0
        ? h('spells.pull')
        : a.hit.L
          ? h('spells.heal')
          : a.push
            ? h('spells.push')
            : h('spells.area'),
  }
  const details: Record<string, string> = htmlCatalog.spells.details
  const rates = Object.entries(barriers[code] ?? {})
    .map(([k, v]) => escapeHtml(elementName(k)) + ' ' + Math.round(v * 100) + '%')
    .join('　')
  const stats = [
    [
      h('spells.cast'),
      a.cast <= 360 ? h('spells.short') : a.cast <= 550 ? h('spells.medium') : h('spells.long'),
    ],
  ]
  if (a.range) stats.push([h('spells.range'), String(a.range)])
  if (a.life) stats.push([h('spells.duration'), h('common.seconds', { seconds: a.life / 1000 })])
  if (a.form === 'shield') stats.push([h('spells.shield'), String(a.r)])
  const list = book
    .map((k, i) => button(icon(k[0]!) + escapeHtml(spellName(specials[k]!.spellId)), 'read', i, k === code))
    .join('')
  const hits = Object.entries(a.hit)
    .map(([k, v]) => icon(k) + escapeHtml(elementName(k)) + ' ' + v)
    .join('　')
  return (
    tabs +
    `<div class="folio">
    <div class="pane spells" id="spells">${list}</div>
    <div class="pane rune" style="--glow:${colors[code[0]!]!}">
      <div class="seal">${icon(code[0]!)}</div>
      <h2>${escapeHtml(spellName(a.spellId))}</h2><em>${formNames[a.form]}</em>
      <div class="sequence">${formula(code)}</div>
      <p>${details[code] ?? effects[a.form] ?? ''}</p>
      ${rates ? '<div class="hits">' + h('spells.rates') + rates + '</div>' : ''}
      ${hits ? '<div class="hits">' + h('spells.hits') + hits + '</div>' : ''}
      <dl>${stats.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>
      ${marginNote(notes[code])}
    </div></div>`
  )
}
function sheet() {
  const s = state,
    p = me()
  el('sheet').hidden = !panel
  route.hidden = !!panel
  if (!panel) return
  let out = ''
  if (panel === 'settings') {
    out =
      '<h3>' +
      h('settings.movement') +
      '</h3>' +
      button(h('settings.joystick'), 'move', 1, joystick) +
      button(h('settings.point'), 'move', 0, !joystick) +
      '<p>' +
      movementTip() +
      '</p>'
    if (s?.training) {
      out =
        '<h3>' +
        h('home.training') +
        '</h3><p>' +
        h('settings.training') +
        '</p>' +
        (s.host === id
          ? button(h('settings.end'), 'endTraining') +
            '<h3>' +
            h('settings.replay') +
            '</h3>' +
            roster.map((name, i) => button(escapeHtml(monsterName(name)), 'preview', i)).join('')
          : h('settings.host')) +
        out
    }
    for (const bus of ['music', 'effects'] as const) {
      out += `<div class="volume">
        <label for="${bus}">${bus === 'music' ? h('settings.music') : h('settings.effects')}</label>
        <output for="${bus}"></output>
        <input id="${bus}" type="range" min="0" max="100" step="1">
      </div>`
    }
  } else if (!s || !p) return
  else if (panel === 'codex' || panel === 'monsters' || panel === 'tips') {
    out = codex(s)
  } else {
    const shop = shopping(s, p)
    const near = s.drops
      .filter((d) => dist(d, p) <= 115 && (d.owner === id || !d.owner || d.unlock <= s.clock))
      .map((d) => d.item)
    const equipped = Object.values(p.wear),
      stock = shop ? s.stock : []
    const card = (i?: Item, label = 'empty') => {
      if (!i) return '<button disabled class="empty">' + icon(label) + slotNames[label] + '</button>'
      const cost = stock.includes(i) ? price(s, i) : 0
      const info = cost
        ? '<em class="' + (!s.training && cost > p.gold ? 'poor' : '') + '">' + icon('coin') + cost + '</em>'
        : ''
      return button(
        '<span class="loot" style="--tier:' +
          ranks[i.tier] +
          '">' +
          icon(i.slot) +
          '<span>' +
          escapeHtml(itemName(i)) +
          '</span>' +
          info +
          '</span>',
        'select',
        i.id,
        selected === i.id,
      )
    }
    const grid = (xs: (Item | undefined)[]) =>
      '<div class="grid">' + xs.map((x) => card(x)).join('') + '</div>'
    const current = [...near, ...equipped, ...p.bag, ...stock].find((i) => i.id === selected)
    out =
      '<h3 class="shophead">' +
      icon(shop ? 'shop' : 'bag') +
      (shop
        ? h('inventory.shop.title')
        : near.length
          ? h('inventory.actions.pickup')
          : h('inventory.title')) +
      '<em>' +
      icon('coin') +
      (s.training ? '∞' : p.gold) +
      '</em></h3>'
    const capacity = s.training ? 18 : 9
    const trade = shop || near.length > 0
    out += '<div class="inventory' + (trade ? ' trade' : '') + '">'
    if (trade) {
      out += '<div class="pane" id="supply">'
      if (near.length)
        out += '<h4>' + h('inventory.nearby') + ' <em>' + near.length + '</em></h4>' + grid(near)
      if (shop) {
        const greeting = s.training
          ? t('inventory.shop.greetTraining')
          : stock.length
            ? t('inventory.shop.greetStock')
            : t('inventory.shop.greetEmpty')
        out +=
          marginNote(t('inventory.shop.speaker', { greeting })) +
          (s.training
            ? '<h4>' + h('inventory.shop.unlimited') + '</h4>'
            : '<h4>' +
              h('inventory.shop.shared') +
              '</h4>' +
              button(
                h('inventory.shop.refresh') + icon('coin') + refreshPrice(s),
                'refresh',
                s.refresh ?? 0,
              )) +
          (stock.length ? grid(stock) : h('inventory.shop.sold'))
      }
      out += '</div>'
    }
    out +=
      '<div class="pane" id="pack"><h4>' +
      h('inventory.actions.equip') +
      '</h4><div class="grid">' +
      ['staff', 'robe', 'ring'].map((k) => card(p.wear[k], k)).join('') +
      '</div><h4>' +
      h('inventory.title') +
      ' <em>' +
      p.bag.length +
      '/' +
      capacity +
      '</em></h4>' +
      grid(Array.from({ length: capacity }, (_, i) => p.bag[i])) +
      '</div>'
    if (current) {
      const i = current,
        act = (label: ItemAction, cost?: number) =>
          button(actionNames[label] + (cost === undefined ? '' : ' ' + icon('coin') + cost), label, i.id)
      out +=
        '<div class="inspect" style="--tier:' +
        ranks[i.tier] +
        '"><div class="pane" id="attributes"><h4>' +
        (near.includes(i)
          ? h('inventory.nearby')
          : stock.includes(i)
            ? h('inventory.shop.shelf')
            : equipped.includes(i)
              ? h('inventory.equipped')
              : h('inventory.title')) +
        '</h4>' +
        icon(i.slot) +
        describe(i)
      const old = p.wear[i.slot]
      if (old && old !== i)
        out += '<div class="compare">' + h('inventory.equipped') + '　' + describe(old) + '</div>'
      if (i.code) {
        const effects: Record<string, string> = htmlCatalog.scrolls.effects
        out +=
          '<div>' +
          formula(i.code) +
          ' ' +
          (effects[i.code] ?? effects[scrolls[i.code]!.form]) +
          '</div>' +
          h('scrolls.usage', { seconds: scrolls[i.code]!.cooldown! / 1000 }) +
          (effects[i.code]
            ? ''
            : scrolls[i.code]!.form === 'field'
              ? h('scrolls.friendlyFire')
              : h('scrolls.limits'))
      }
      out += marginNote(i.code ? notes[i.code] : gearNote(i.slot, i.mods))
      out += '</div><div class="actions">'
      if (
        s.rooms[p.room]?.active &&
        (equipped.includes(i) || (p.bag.includes(i) && ['staff', 'robe', 'ring'].includes(i.slot)))
      )
        out += h('messages.locked') + '　'
      if (near.includes(i)) out += p.bag.length >= capacity ? h('messages.full') : act('pickup')
      else if (stock.includes(i))
        out +=
          p.bag.length >= capacity
            ? h('messages.full')
            : !s.training && price(s, i) > p.gold
              ? h('inventory.shortGold', { amount: price(s, i) - p.gold })
              : act('buy', price(s, i))
      else if (equipped.includes(i)) {
        if (!s.rooms[p.room]?.active) out += act('unequip')
      } else {
        if (i.code)
          out += magic(p, i.code, s.clock).scroll
            ? h('inventory.ready')
            : h('inventory.cooldown', { seconds: Math.ceil((p.cd[i.code]! - s.clock) / 1000) })
        if (['staff', 'robe', 'ring'].includes(i.slot) && !s.rooms[p.room]?.active) out += act('equip')
        if (shop) out += act('sell', Math.floor(i.value * 0.35))
        out += act('discard')
      }
      out += '</div></div>'
    } else {
      out +=
        '<div class="inspect vacant">' +
        icon(shop ? 'shop' : 'bag') +
        (trade || p.bag.length || equipped.length ? h('inventory.inspect') : h('inventory.empty')) +
        '</div>'
    }
    out += '</div>'
  }
  if (html !== out) {
    const root = el('contents')
    const offsets = !html
      ? []
      : [...root.querySelectorAll<HTMLElement>('.pane[id]')].map((node) => [node.id, node.scrollTop] as const)
    root.parentElement!.classList.toggle('wide', panel !== 'settings')
    root.innerHTML = out
    // Keep live values outside the HTML cache so snapshots never interrupt a drag.
    if (panel === 'settings') {
      for (const bus of ['music', 'effects'] as const) {
        const slider = el(bus) as HTMLInputElement
        const output = slider.previousElementSibling as HTMLOutputElement
        slider.valueAsNumber = Math.round((sound.levels[bus] * 100) / 3)
        output.value = slider.value + '%'
        slider.oninput = () => {
          output.value = slider.value + '%'
          sound.set(bus, (slider.valueAsNumber * 3) / 100)
        }
        if (bus === 'effects') slider.onchange = () => sound.cue('select')
      }
    }
    for (const [key, offset] of offsets) {
      const node = el(key)
      if (node) node.scrollTop = offset
    }
    html = out
  }
}
function open(name: string) {
  if (!panel && name === 'codex') page = 0
  if (name) stopMovement()
  if (name && aim) finish()
  if (panel !== name) {
    html = ''
    sound.cue(!name ? 'close' : name === 'pack' ? 'bag' : name === 'codex' ? 'book' : 'open')
  }
  panel = name
  document.querySelector('article')!.scrollTop = 0
  selected = -1

  sheet()
}
el('contents').onclick = (e) => {
  const b = (e.target as HTMLElement).closest('button')
  if (!b) return
  const op = b.dataset.op!,
    n = Number(b.dataset.id)
  sound.cue(op === 'tip' || op === 'read' || op === 'inspect' ? 'page' : 'select')
  if (op === 'preview') {
    open('')
    return send('preview', n)
  }
  if (op === 'endTraining') {
    open('')
    return send('leaveTraining')
  }
  if (op === 'read') page = n
  else if (op === 'tip') tipPage = n
  else if (op === 'inspect') monsterPage = n
  else if (op === 'move') {
    joystick = n === 1
    try {
      sessionStorage.setItem('endless-well.joystick', joystick ? '1' : '0')
    } catch {
      /* Keep the preference in memory. */
    }
  } else if (op === 'codex' || op === 'monsters' || op === 'tips') open(op)
  else if (op === 'select') selected = n
  else {
    if (['equip', 'unequip'].includes(op) && state?.rooms[me()!.room]?.active)
      return hint(t('messages.locked'))
    if (isItemAction(op)) send('item', { op, id: n })
    selected = -1
  }
  sheet()
  if (op === 'inspect') el('creature').scrollTop = 0
  if (op === 'select' && el('attributes')) el('attributes').scrollTop = 0
}
el('audioSettings').onclick = el('settings').onclick = () => open('settings')
el('start').onclick = () => {
  sound.cue('select')
  send('start', null)
}
el('train').onclick = () => {
  sound.cue('select')
  send('start', 'training')
}
el('book').onclick = () => open('codex')
el('bag').onclick = () => open('pack')
el('close').onclick = () => open('')
function belt() {
  const p = me()
  const scroll = scrolls[hand]
  const wait =
    scroll && p?.bag.some((x) => x.code === hand) && p.cd[hand]! > state!.clock
      ? Math.ceil((p.cd[hand]! - state!.clock) / 1000)
      : 0
  const combo = hand ? formula(hand) + (wait ? h('hud.scrollWait', { seconds: wait }) : '') + '　↶' : ''
  if (el('combo').dataset.code !== combo) {
    el('combo').innerHTML = combo
    el('combo').dataset.code = combo
  }
  Array.from(el('keys').children).forEach((b, i) => {
    const count = hand.split(keys[i]!).length - 1
    b.classList.toggle('on', !!count)
    b.querySelector('sup')!.textContent = count ? String(count) : ''
  })
}
function choose(k: string) {
  if (state?.reveal || !me()?.hp || panel || aim || hand.length === 4 || state?.mode !== 'play') return
  hand += k
  sound.element(k, hand.length)
  send('hand', hand)
  belt()
}
function undo() {
  if (aim || !hand) return
  sound.cue('undo')
  hand = hand.slice(0, -1)
  send('hand', hand)
  belt()
}
el('combo').onclick = undo
Array.from(keys).forEach((k, i) => {
  const b = document.createElement('button')
  b.style.setProperty('--c', colors[k]!)
  b.setAttribute('aria-label', elementName(k))
  b.setAttribute('aria-keyshortcuts', String(i + 1))
  b.innerHTML = icon(k) + '<sup></sup>'
  b.onpointerdown = (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    choose(k)
  }
  // Keyboard and assistive activations have no preceding pointer press.
  b.onclick = (e) => {
    if (e.detail === 0) choose(k)
  }
  el('keys').append(b)
})
function world(e: PointerEvent) {
  return vault.pick(e.clientX, e.clientY)
}
const route = el('route') as HTMLCanvasElement
const routeContext = route.getContext('2d')!
const ring = el('stick')
let stick: { pointer: number; x: number; y: number; direction?: Pt } | undefined
const held = new Set<string>()
let keyboard: Pt | undefined
let nextWalk = 0
function changeMovement() {
  nextWalk = 0
  if (!stick?.direction && !keyboard) send('halt')
}
function stopMovement() {
  const moving = stick?.direction || keyboard
  held.clear()
  keyboard = undefined
  stick = undefined
  ring.hidden = true
  if (moving) changeMovement()
}
function steer(e: PointerEvent) {
  if (!stick) return
  const dx = e.clientX - stick.x,
    dy = e.clientY - stick.y
  const length = Math.hypot(dx, dy)
  // Only the input origin follows long drags so reversing takes only a thumb's travel.
  const scale = 38 / Math.max(38, length)
  stick.x = e.clientX - dx * scale
  stick.y = e.clientY - dy * scale
  ring.firstElementChild!.setAttribute('style', `transform: translate(${dx * scale}px, ${dy * scale}px)`)
  if (length < 7) {
    if (stick.direction) {
      delete stick.direction
      changeMovement()
    }
    return
  }
  if (!walked) {
    sound.cue('move')
    walked = true
    belt()
  }
  stick.direction = { x: dx / length, y: dy / length }
}
function drive() {
  const p = me(),
    direction = stick?.direction ?? keyboard
  if (
    state?.reveal ||
    !direction ||
    !p?.hp ||
    ((aim || p.job) && !mobileCast(p)) ||
    performance.now() < nextWalk
  )
    return
  nextWalk = performance.now() + 80
  send('walk', { x: p.x + 105 * direction.x, y: p.y + 105 * direction.y })
}
field.onpointerdown = (e) => {
  const p = me()
  if (!p?.hp || state?.reveal || state?.mode !== 'play' || panel || e.button !== 0) return
  e.preventDefault()
  if (joystick && !stick && (!hand || (aim && mobileCast(p)))) {
    field.setPointerCapture(e.pointerId)
    stick = { pointer: e.pointerId, x: e.clientX, y: e.clientY }
    ring.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`
    ring.hidden = false
    steer(e)
    return
  }
  if (aim) return
  const target = world(e)
  if (!hand) {
    if (joystick) return
    sound.cue('move')
    walked = true
    belt()
    send('walk', target)
    return
  }
  if (p.job || p.until > state.clock) return
  field.setPointerCapture(e.pointerId)
  const a = magic(p, hand, state.clock).a
  aim = { pointer: e.pointerId, target, a }
  if (channel(a)) send('cast', { ...target, code: hand })
  else if (!mobileCast(p)) send('halt')
}
field.onpointermove = (e) => {
  if (stick?.pointer === e.pointerId) return steer(e)
  if (aim?.pointer !== e.pointerId) return
  aim.target = world(e)
  if (channel(aim.a) && performance.now() - lastAim > 40) {
    send('aim', aim.target)
    lastAim = performance.now()
  }
}
function finish(e?: PointerEvent) {
  if (!e) stopMovement()
  else if (stick?.pointer === e.pointerId) {
    stick = undefined
    ring.hidden = true
    changeMovement()
  }
  if (!aim || (e && aim.pointer !== e.pointerId)) return
  if (channel(aim.a)) send('release')
  else if (e?.type === 'pointerup' && hand) send('cast', { ...world(e), code: hand })
  if (e?.type !== 'pointerup') send('hand', '')
  aim = undefined
  hand = ''
  belt()
}
field.onpointerup = field.onpointercancel = field.onlostpointercapture = finish
window.onblur = () => finish()
document.onvisibilitychange = () => {
  if (document.hidden) finish()
}
document.oncontextmenu = (e) => e.preventDefault()
window.onkeyup = (e) => {
  if (!held.delete(e.code)) return
  keyboard = movementDirection(held)
  changeMovement()
}
window.onkeydown = (e) => {
  if (state?.reveal || e.repeat || state?.mode !== 'play' || (panel && e.key !== 'Escape')) return
  if (joystick && /^Key[WASD]$/.test(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey && me()?.hp) {
    e.preventDefault()
    held.add(e.code)
    keyboard = movementDirection(held)
    changeMovement()
  } else if (e.key === 'Escape') {
    finish()
    open('')
    hand = ''
    send('halt')
    send('hand', '')
    belt()
  } else if (e.key === 'Backspace' && !aim) {
    e.preventDefault()
    undo()
  } else if (/^[1-7]$/.test(e.key)) choose(keys[Number(e.key) - 1]!)
}
function readout(id: string, mark: string, text: string) {
  const node = el(id)
  if (node.dataset.text === text) return
  node.dataset.text = text
  node.innerHTML = icon(mark) + text
}
function ui() {
  const s = state,
    p = me()
  if (!s) return
  el('hud').hidden = !!s.reveal || s.mode !== 'play' || !p
  el('lobby').hidden = s.mode === 'play'
  el('lobby').classList.toggle('defeat', s.mode === 'lost')
  if (s.mode !== 'play') {
    document.querySelector('h1')!.textContent =
      s.mode === 'wait' ? t('home.title') : s.mode === 'win' ? t('home.win') : t('home.lost')
    el('crew').textContent = Object.values(s.party)
      .filter((x) => x.online)
      .map((x) => x.name)
      .join('　')
    if (s.mode === 'lost') {
      const room = s.rooms[s.current]!
      const cleared = s.rooms.slice(1).filter((r) => r.done).length
      el('crew').textContent =
        placeName(sceneName(s)) +
        '　' +
        placeName(room.encounter ?? room.label) +
        '　' +
        cleared +
        ' / ' +
        (s.rooms.length - 1)
    }
    if (s.mode === 'win')
      el('crew').textContent = t('home.loot', { items: s.drops.map((d) => itemName(d.item)).join('　') })
    el('train').hidden = s.host !== id
    el('start').textContent =
      s.host === id ? (s.mode === 'wait' ? t('home.start') : t('home.restart')) : t('home.wait')
    el('start').hidden = s.mode === 'lost' && s.host !== id
    ;(el('start') as HTMLButtonElement).disabled = s.host !== id
    return
  }
  if (!p) return
  const portrait = el('audioSettings')
  const robe = p.wear.robe
  portrait.style.color = costume(s, p.id)
  portrait.style.setProperty('--trim', robe ? ranks[robe.tier]! : '#dfa451')
  const shield = Math.ceil(p.armor.reduce((n, x) => n + x.hp, 0))
  el('hp').textContent = Math.ceil(p.hp) + ' / ' + p.max
  readout('shield', 'S', String(shield))
  el('health').style.width = Math.max(0, (100 * p.hp) / p.max) + '%'
  readout('gold', 'coin', s.training ? '∞' : String(p.gold))
  el('action').textContent = p.job ? spellName(p.job.a.spellId) : p.until > s.clock ? t('hud.rest') : ''
  const nearby = shopping(s, p) ? 'store' : s.drops.some((d) => dist(p, d) <= 115) ? 'pickup' : 'pack'
  readout(
    'bag',
    nearby === 'store' ? 'shop' : 'bag',
    escapeHtml(bagNames[nearby]!) + ' ' + p.bag.length + (s.training ? '/18' : '/9'),
  )
  readout('book', 'book', h('hud.book', { count: s.book.length + s.monsters.length }))
  el('vitals').classList.toggle('danger', p.hp <= 30)
  if (hand && !aim) belt()
  const r = s.rooms[s.current]!
  const warning = r.next && r.next - s.clock <= 800 ? t('hud.incoming') : ''
  const group = gathering(s)
  const progress = s.training
    ? ''
    : r.done && r.label === 'boss'
      ? t('hud.gather', group)
      : placeName(sceneName(s)) +
        '　' +
        s.current +
        '/' +
        (s.rooms.length - 1) +
        '　' +
        (r.done ? (s.current ? t('hud.right') : t('hud.start')) : placeName(r.encounter ?? r.label))
  el('notice').textContent = performance.now() < expiry ? toast : warning || progress
  if (panel) sheet()
}
// Interpolate only the display. The worker owns world coordinates and collision.
let lastFrame = 0
const previous = new Map<string, Pt>()
function display(s: RoomState) {
  const blend = Math.min(1, (performance.now() - lastFrame) / 50)
  if (blend === 1 || !previous.size) return s
  function lerp<T extends Pt>(q: T, k: string) {
    const from = previous.get(k)
    return !from || (from.x === q.x && from.y === q.y) || dist(from, q) > 65
      ? q
      : { ...q, x: from.x + (q.x - from.x) * blend, y: from.y + (q.y - from.y) * blend }
  }
  return {
    ...s,
    party: Object.fromEntries(Object.entries(s.party).map(([k, p]) => [k, lerp(p, k)])),
    units: s.units.map((p) => lerp(p, p.id)),
    fx: s.fx.map((f) => lerp(f, 'fx' + f.id)),
  }
}
parti.onState((s) => {
  const r = s.reveal,
    opening = r && !state?.reveal
  const page = el('reveal')
  page.hidden = !r
  if (r) {
    const title = r.boss || sceneName(s)
    page.querySelector('small')!.textContent = r.victory
      ? t('expedition.defeated')
      : r.boss
        ? t('expedition.boss')
        : t('expedition.floor', {
            level: catalog.expedition.numerals[(['first', 'second', 'third'] as const)[s.level]!],
          })
    page.querySelector('strong')!.textContent = placeName(title)
    page.querySelector('span')!.textContent = r.victory
      ? s.level === 2
        ? t('expedition.win')
        : t('expedition.next')
      : subtitles[title]!
    const progress = r.elapsed / r.length
    page.style.setProperty('--veil', String(r.victory ? 0 : Math.max(0, 1 - progress * 6)))
    page.querySelector('article')!.style.opacity = String(
      Math.min(1, Math.max(0, (progress - 0.12) * 6), Math.max(0, (0.91 - progress) * 7)),
    )
  }
  if (state && s.mode === 'play' && state.mode === 'play' && s.book.length > state.book.length)
    hint(t('messages.spellDiscovered', { spell: spellName(specials[s.book.at(-1)!]!.spellId) }), 'discovery')
  else if (state?.mode === 'play' && s.mode === 'play' && s.monsters.length > state.monsters.length) {
    const fresh = s.monsters.slice(state.monsters.length)
    hint(
      t('messages.monsterDiscovered', {
        monsters:
          fresh.length > 2
            ? t('messages.manyMonsters', { first: monsterName(fresh[0]!), count: fresh.length })
            : fresh.map(monsterName).join(t('common.separator')),
      }),
      'discovery',
    )
  }
  const reset = state?.mode !== s.mode || s.level !== state.level
  if (!reset && state && s.clock !== state.clock) {
    const old = display(state)
    previous.clear()
    for (const u of [...old.units, ...Object.values(old.party)]) previous.set(u.id, { x: u.x, y: u.y })
    for (const f of old.fx) previous.set('fx' + f.id, { x: f.x, y: f.y })
    lastFrame = performance.now()
  } else if (reset) previous.clear()
  sound.sync(s, state, parti.playerId ?? '')
  state = s
  id = parti.playerId ?? ''
  if (reset) {
    monsterPage = 0
    floats.length = 0
    expiry = 0
    if (s.training) {
      toast = t('hud.training') + (s.host === id ? t('hud.host') : '')
      expiry = performance.now() + 4500
    }
  }
  if (opening || reset || !me()?.hp) {
    stopMovement()
    hand = ''
    aim = undefined
    if (panel !== 'settings' || s.mode !== 'wait') open('')
    belt()
  }
  ui()
})
parti.onEvent('pulse', (raw) => {
  const v = raw as Pulse
  sound.spell(v.spellId, v.code, v.form === 'blink' ? v.from : v)
  vault.pulses.push({ ...v, start: performance.now() / 1000 })
})
parti.onEvent('hit', (raw) => {
  const f = raw as Hit
  if (!vault.visible(f)) return
  sound.hit(f, state, id)
  vault.hits.unshift({ ...f, start: performance.now() / 1000 })
  vault.burst(f, f.n < 0 ? 'L' : f.blocked ? 'S' : f.element)
  floats.push({ ...f, end: performance.now() + 800 })
  if (f.id === id && f.n > 0) {
    if (f.n >= 35) shake = 6
    el('health').animate([{ filter: 'brightness(2.5)' }, { filter: 'none' }], { duration: 220 })
  }
})
parti.ready()
// Compile the counters out of regular room packages.
const sampleFrame = import.meta.env.MODE === 'profile' ? profiler() : undefined
function profiler() {
  const info = vault.gl.info
  info.autoReset = false
  let last = 0,
    calls = 0,
    triangles = 0
  document.addEventListener('visibilitychange', () => {
    last = 0
  })
  const times: number[] = []
  return () => {
    const now = performance.now()
    if (last && !document.hidden) {
      times.push(now - last)
      calls += info.render.calls
      triangles += info.render.triangles
    }
    last = now
    info.reset()
    if (times.length < 180) return
    times.sort((a, b) => a - b)
    console.info('无尽之井性能', {
      fps: 180000 / times.reduce((sum, ms) => sum + ms, 0),
      p95ms: times[170],
      calls: calls / 180,
      triangles: triangles / 180,
      ...info.memory,
    })
    times.length = calls = triangles = 0
  }
}
function frame() {
  drive()
  const w = innerWidth,
    h = innerHeight,
    d = Math.min(devicePixelRatio, 2),
    shown = state?.mode === 'play' ? display(state) : state,
    p = shown?.party[id]
  if (field.width !== Math.round(w * d) || field.height !== Math.round(h * d)) {
    field.width = Math.round(w * d)
    field.height = Math.round(h * d)
  }
  vault.draw(shown, p, w, h, aim ? 0 : shake, aim)
  shake *= 0.8
  c.setTransform(d, 0, 0, d, 0, 0)
  c.clearRect(0, 0, w, h)
  if (shown?.mode === 'play' && p && !shown.reveal) {
    paint(c, vault, shown, p, w, h, hand)
    if (!panel) map(routeContext, shown, p, d)
  }
  sampleFrame?.()
  requestAnimationFrame(frame)
}
frame()
