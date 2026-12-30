import assert from 'node:assert/strict'
import { createTranslator } from '../game/i18n/core'
import { catalog, escapeHtml, t } from '../game/i18n'
import { itemActions, isItemAction } from '../game/ids'
import { base, keys, scrolls, specials } from '../game/magic'
import { itemName, recipeName, spellName } from '../game/names'
import { bestiary } from '../game/bestiary'
import { floors } from '../game/shared'
import { shots } from '../game/reveal'
import { traits } from '../game/foes'

const warnings: string[] = []
const en = createTranslator(
  'en-US',
  {
    items: { zero: 'Empty', one: '{count} item', other: '{count} items' },
    cost: '{item}: {gold, number} ({rate, percent})',
    lines: '{first}\n{second} {first}',
    home: { title: 'Test' },
  },
  catalog,
  (key) => warnings.push(key),
)
assert.equal(en('items', { count: 0 }), 'Empty')
assert.equal(en('items', { count: 1 }), '1 item')
assert.equal(en('items', { count: 5 }), '5 items')
assert.equal(en('cost', { gold: 1234, rate: 0.4, item: 'X' }), 'X: 1,234 (40%)')
assert.equal(en('lines', { first: 'a', second: 'b' }), 'a\nb a')
assert.equal(en('home.title'), 'Test')
assert.equal(en('home.start'), catalog.home.start)
for (let i = 0; i < 2; i++) assert.equal(en('unknown'), 'unknown')
assert.deepEqual(warnings, ['home.start', 'unknown'])
assert.equal(escapeHtml('<b>&"\n'), '&lt;b&gt;&amp;&quot;<br>')
assert.equal(t('home.start'), catalog.home.start)
assert.equal(recipeName(keys), Array.from(keys, (k) => catalog.elements[k]).join(''))
for (const action of itemActions) {
  assert.ok(isItemAction(action))
  assert.ok(catalog.inventory.actions[action])
}
assert.ok(!isItemAction('unknown'))
for (const [id, entry] of Object.entries(bestiary)) {
  assert.ok(entry.name && entry.attack && entry.habit && entry.tactic, id)
  assert.ok(catalog.elements[entry.mark], id)
}
for (const floor of floors)
  for (const id of [floor.id, ...floor.bosses]) {
    assert.ok(shots[id] && catalog.expedition.subtitles[id], id)
  }
for (const trait of traits) assert.ok(catalog.status.traits[trait], trait)
for (const [code, art] of Object.entries(scrolls)) {
  assert.ok(catalog.scrolls.effects[code] || catalog.scrolls.effects[art.form], code)
  assert.ok(catalog.scrolls.names[art.spellId], code)
}
for (const [code, art] of Object.entries(specials)) {
  assert.ok(catalog.spells.forms[art.form], code)
  assert.ok(catalog.spells.details[code] || catalog.spells.effects[art.form] || art.form === 'field', code)
}
for (const itemId of Object.keys(catalog.equipment.affixes)) {
  if (itemId === 'windwalk') continue
  assert.ok(catalog.equipment.labels[itemId], itemId)
  const name = itemName({ id: 1, itemId, slot: 'staff', tier: 0, value: 1, mods: { [itemId]: 1 } })
  assert.ok(name.includes(catalog.equipment.affixes[itemId]) && !name.includes('{'), itemId)
}
const renamed = createTranslator('en-US', { spells: { names: { tornado: 'Test spell' } } })
assert.equal(renamed('spells.names.tornado'), 'Test spell')
assert.equal(base('WTW').spellId, 'tornado')
assert.equal(spellName('tornado'), catalog.spells.names.tornado)
console.log('Translation, interpolation, plural rules, fallback and catalog coverage passed')
