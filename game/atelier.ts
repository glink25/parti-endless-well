import { forestMeshes } from './forestMeshes'
import { flux } from './flux'
import { surface, type Coat } from './surfaces'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
export const tau = Math.PI * 2,
  gold = '#dfa451',
  ivory = '#ffedbc',
  ink = '#172038',
  light = '#fff6cb'
function profile(rows: number[][], n = 10) {
  const g = new T.LatheGeometry(
    rows.map(([r, y]) => new T.Vector2(r!, y!)),
    n,
  ).toNonIndexed()
  g.computeVertexNormals()
  return g
}
// Offset successive cross sections to give fire a curling tip.
const flame = profile(
  [
    [0, -1],
    [0.68, -0.79],
    [1, -0.43],
    [0.74, 0.02],
    [0.35, 0.48],
    [0, 1],
  ],
  7,
)
const position = flame.getAttribute('position')
for (let i = 0; i < position.count; i++) {
  const y = position.getY(i)
  position.setX(i, position.getX(i) + 0.38 * Math.sin(y * 4) * Math.max(0, y + 0.6))
}
flame.computeVertexNormals()
const bolt = new T.Shape()
bolt.moveTo(0.74, 2.1)
bolt.lineTo(-1, -0.28)
bolt.lineTo(-0.13, -0.28)
bolt.lineTo(-0.75, -2.1)
bolt.lineTo(1, 0.28)
bolt.lineTo(0.13, 0.28)
bolt.closePath()
const shapes = {
  ...forestMeshes,
  facet: profile([[0, -1], [.85, -.9], [1, .1], [.72, .9], [0, 1]], 5).rotateX(Math.PI / 2),
  bolt: new T.ExtrudeGeometry(bolt, { depth: 0.38, bevelEnabled: false }).translate(0, 0, -0.19),
  flame,
  drop: profile(
    [
      [0, -1],
      [0.76, -0.8],
      [1, -0.38],
      [0.85, 0.04],
      [0, 1],
    ],
    8,
  ),
  prism: profile(
    [
      [0, -1],
      [0.87, -0.57],
      [1, 0.38],
      [0, 1],
    ],
    5,
  ),
  leaf: profile(
    [
      [0, -1],
      [0.88, -0.3],
      [1, 0.05],
      [0.6, 0.62],
      [0, 1],
    ],
    4,
  ),
  tile: new T.CylinderGeometry(1, 1, 1, 6),
  halo: new T.PlaneGeometry(2, 2),

  block: new RoundedBoxGeometry(1, 1, 1, 1, 0.065),
  box: new T.BoxGeometry(),
  rock: new T.DodecahedronGeometry(),
  gem: new T.OctahedronGeometry(),
  drum: new T.CylinderGeometry(1, 1, 1, 12),
  spike: new T.CylinderGeometry(0.02, 1, 1, 6),
  cap: profile([
    [0, 0],
    [0.95, 0],
    [1, 0.12],
    [0.85, 0.88],
    [0.72, 1],
    [0, 1],
  ]),
  hood: profile([
    [0, 0],
    [0.86, 0],
    [1, 0.25],
    [0.89, 0.68],
    [0.55, 0.91],
    [0, 1],
  ]),
  robe: profile([
    [0, 0],
    [1, 0.02],
    [0.94, 0.19],
    [0.55, 0.73],
    [0.72, 0.9],
    [0.48, 1],
    [0, 1],
  ]),
  band: new T.TorusGeometry(1, 0.065, 5, 32).rotateX(Math.PI / 2),
  wire: new T.TorusGeometry(1, 0.016, 4, 48).rotateX(Math.PI / 2),
  disc: new T.CircleGeometry(1, 32).rotateX(-Math.PI / 2),
  mist: new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
}
type Shape = keyof typeof shapes
const data = new Uint8Array(64 * 64 * 4)
for (let i = 0; i < 4096; i++)
  data.set(
    [255, 255, 255, 255 * Math.max(0, 1 - Math.hypot((i % 64) - 31.5, (i >> 6) - 31.5) / 32) ** 2],
    i * 4,
  )
const glow = new T.DataTexture(data, 64, 64)
glow.magFilter = T.LinearFilter
glow.needsUpdate = true
const paints = {
  steam: flux('steam'),
  plume: flux('plume'),
  magma: flux('magma'),
  foam: flux('foam'),
  stone: surface(false, 'base'),
  metal: surface(true, 'base'),
  fire: new T.MeshBasicMaterial(),
  pool: new T.MeshBasicMaterial({ transparent: true, opacity: 0.23, depthWrite: false, side: T.DoubleSide }),
  aura: new T.MeshBasicMaterial({
    map: glow,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  }),
  shine: new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.46,
    blending: T.AdditiveBlending,
    depthWrite: false,
  }),
  shade: new T.MeshBasicMaterial({ map: glow, transparent: true, opacity: 0.9, depthWrite: false }),
}
type Paint = keyof typeof paints
const obj = new T.Object3D(),
  tint = new T.Color()
const palette = new Map<string, T.Color>()
function color(c: string) {
  let value = palette.get(c)
  if (!value) {
    value = new T.Color(c)
    if (palette.size < 1024) palette.set(c, value)
  }
  return value
}
const coats = {
  base: paints,
  wet: { stone: surface(false, 'wet'), metal: surface(true, 'wet') },
  chill: { stone: surface(false, 'chill'), metal: surface(true, 'chill') },
  frozen: { stone: surface(false, 'frozen'), metal: surface(true, 'frozen') },
}
// Flat shading derives face normals from screen derivatives. The baked palette
// multiplies the instance tint, including the wet and frozen surface variants.
const painted = new Map<T.Material, T.Material>()
function withPalette(base: T.Material) {
  let mat = painted.get(base)
  if (!mat) {
    mat = base.clone()
    mat.onBeforeCompile = base.onBeforeCompile
    mat.vertexColors = true
    painted.set(base, mat)
  }
  return mat
}
export class Studio {
  constructor(private readonly dynamic = false) {}
  coat: Coat = 'base'
  group = new T.Group()
  batches = new Map<string, T.InstancedMesh>()
  reset() {
    for (const m of this.batches.values()) m.count = 0
  }
  put(
    shape: Shape,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    turn = 0,
    roll = 0,
    pitch = 0,
    paint: Paint = 'stone',
  ) {
    const solid = paint === 'stone' || paint === 'metal'
    const material = solid ? coats[this.coat][paint] : paints[paint]
    const key = shape + paint + (solid ? this.coat : '')
    let m = this.batches.get(key)
    if (!m || m.count === m.instanceMatrix.count) {
      const next = new T.InstancedMesh(shapes[shape], shape in forestMeshes ? withPalette(material) : material, m ? m.count * 2 : 64)
      next.count = 0
      next.castShadow = next.receiveShadow = paint === 'stone' || paint === 'metal'
      next.frustumCulled = !this.dynamic
      next.matrixAutoUpdate = false
      if (this.dynamic) next.instanceMatrix.setUsage(T.DynamicDrawUsage)
      next.renderOrder = paint === 'shade' ? 1 : paint === 'aura' ? 3 : paint === 'pool' ? 2 : 0
      if (m) {
        next.count = m.count
        next.instanceMatrix.array.set(m.instanceMatrix.array)
        next.setColorAt(0, tint)
        next.instanceColor!.array.set(m.instanceColor!.array)
        this.group.remove(m)
        m.dispose()
      }
      this.group.add(next)
      this.batches.set(key, next)
      m = next
    }
    if (turn === 0 && roll === 0 && pitch === 0) {
      obj.matrix.makeScale(w, h, d).setPosition(x, y, z)
    } else {
      obj.position.set(x, y, z)
      obj.rotation.set(pitch, turn, roll, 'YXZ')
      obj.scale.set(w, h, d)
      obj.updateMatrix()
    }
    m.setMatrixAt(m.count, obj.matrix)
    m.setColorAt(m.count++, color(c))
  }
  flush() {
    for (const m of this.batches.values()) {
      m.visible = !!m.count
      if (!m.count) continue
      if (!this.dynamic) {
        // Immutable batches share these bounds across camera and shadow passes.
        m.computeBoundingSphere()
        continue
      }
      const colors = m.instanceColor!
      if (!colors.version) colors.setUsage(T.DynamicDrawUsage)
      this.upload(m.instanceMatrix, m.count)
      this.upload(colors, m.count)
    }
  }
  private upload(a: T.InstancedBufferAttribute, count: number) {
    a.clearUpdateRanges()
    a.addUpdateRange(0, count * a.itemSize)
    a.needsUpdate = true
  }
  dispose() {
    for (const m of this.batches.values()) m.dispose()
    this.group.removeFromParent()
  }
  local(x: number, y: number, z: number, turn = 0, scale = 1) {
    const cos = Math.cos(turn) * scale,
      sin = Math.sin(turn) * scale
    return (
      shape: Shape,
      c: string,
      u: number,
      v: number,
      q: number,
      w: number,
      h = w,
      d = w,
      a = 0,
      b = 0,
      e = 0,
      paint?: Paint,
    ) =>
      this.put(
        shape,
        c,
        x + u * cos + q * sin,
        y + v * scale,
        z + q * cos - u * sin,
        w * scale,
        h * scale,
        d * scale,
        a + turn,
        b,
        e,
        paint,
      )
  }
}
