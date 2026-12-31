import { paving } from '../game/forestLayout'
import assert from 'node:assert/strict'
import { forestMeshes } from '../game/forestMeshes'
import { descent, impact } from '../game/meteor'
import type { Place } from '../game/elements'

// Exercise the same binary decoder and indexed topology as the room bundle.
for (const [name, mesh] of Object.entries(forestMeshes)) {
  const pos = mesh.getAttribute('position')
  const index = mesh.getIndex()!.array
  assert.equal(index.length % 3, 0, name)
  assert.equal(mesh.getAttribute('color').count, pos.count, name)
  assert.equal(mesh.getAttribute('normal').count, pos.count, name)
  assert.ok(index.length > 0 && index.every((v) => v < pos.count), name)
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i]!, index[i + 1]!, index[i + 2]!]
    const x = pos.getX(b) - pos.getX(a),
      y = pos.getY(b) - pos.getY(a),
      z = pos.getZ(b) - pos.getZ(a)
    const u = pos.getX(c) - pos.getX(a),
      v = pos.getY(c) - pos.getY(a),
      w = pos.getZ(c) - pos.getZ(a)
    assert.ok(Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) > 0, name)
  }
}
const heights: number[] = []
const sample: Place = (shape, _, x, y, z, w, h = w, d = w) => {
  assert.ok([x, y, z, w, h, d].every(Number.isFinite))
  assert.ok(['meteor', 'flare', 'halo'].includes(shape))
  assert.ok(y > 0)
  if (shape === 'meteor') heights.push(y)
}
for (let remaining = 700; remaining > 0; remaining -= 10) descent(sample, remaining)
assert.ok(heights.length > 1 && heights.every((y, i) => i === 0 || y < heights[i - 1]!))
for (let ms = 0; ms < 500; ms += 10) {
  let crater = false
  impact(
    (shape, ...args) => {
      if (shape === 'crater') crater = true
      assert.ok(args.every((v) => typeof v !== 'number' || Number.isFinite(v)))
    },
    125,
    ms / 500,
  )
  assert.ok(crater)
}
impact(() => assert.fail('expired meteor'), 125, 1)
console.log('Forest mesh topology and meteor timing passed')

function layout(seed: number) {
  return paving(1100, 720, () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
}
assert.deepEqual(layout(33), layout(33))
assert.notDeepEqual(layout(33), layout(34))
for (let i = 0; i < 30; i++) {
  const tiles = layout(i)
  assert.ok(Math.abs(tiles.reduce((sum, t) => sum + t.w * t.d, 0) - 1100 * 720) < 1e-6)
  for (const [j, t] of tiles.entries()) {
    assert.ok(
      t.w > 0 && t.d > 0 && Math.abs(t.x) + t.w / 2 <= 550.00001 && Math.abs(t.z) + t.d / 2 <= 360.00001,
    )
    for (const other of tiles.slice(j + 1))
      assert.ok(
        Math.abs(t.x - other.x) >= (t.w + other.w) / 2 - 1e-6 ||
          Math.abs(t.z - other.z) >= (t.d + other.d) / 2 - 1e-6,
      )
  }
}
