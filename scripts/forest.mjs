import { expansion } from './expansion.mjs'
// Build-only geometry. +Z is forward. All rigid ornaments share one vertex-coloured mesh per pivot.
import * as T from 'three'

const white = 0xffffff
function mesh(draw) {
  const vertices = [],
    faces = [],
    ids = new Map()
  function vertex(p, color) {
    const v = p.map((x) => Math.round(x * 128))
    if (v.some((x) => !Number.isFinite(x) || Math.abs(x) > 32767)) throw Error('Forest vertex out of range')
    const key = [...v, color].join('/')
    if (!ids.has(key)) {
      ids.set(key, vertices.length)
      vertices.push([...v, color])
    }
    return ids.get(key)
  }
  function tri(a, b, c, color) {
    const f = [a, b, c].map((p) => vertex(p, color))
    if (new Set(f).size === 3) faces.push(...f)
  }
  // Rows: height, radii, centre offsets, alternating hem drop.
  function loft(n, rows, colors, angle = 0) {
    let lower
    rows.forEach(([y, w, d = w, x = 0, z = 0, drop = 0], j) => {
      const ring = Array.from({ length: n }, (_, i) => {
        const t = angle + (i * 2 * Math.PI) / n
        return [x + w * Math.sin(t), y - (i % 2) * drop, z + d * Math.cos(t)]
      })
      if (lower)
        for (let i = 0; i < n; i++) {
          const k = (i + 1) % n,
            c = colors[j - 1] ?? colors[0]
          tri(lower[i], lower[k], ring[i], c)
          tri(lower[k], ring[k], ring[i], c)
        }
      lower = ring
    })
  }
  function part(g, c, x, y, z, w, h, d, roll = 0, pitch = 0, turn = 0) {
    g.scale(w, h, d).rotateZ(roll).rotateX(pitch).rotateY(turn).translate(x, y, z)
    const pos = g.attributes.position
    const point = (i) => new T.Vector3().fromBufferAttribute(pos, g.index?.getX(i) ?? i).toArray()
    for (let i = 0; i < (g.index?.count ?? pos.count); i += 3) tri(point(i), point(i + 1), point(i + 2), c)
  }
  const stone = (...args) => part(new T.DodecahedronGeometry(), ...args)
  const shard = (...args) => part(new T.OctahedronGeometry(), ...args)
  const box = (...args) => part(new T.BoxGeometry(), ...args)
  draw({ tri, loft, stone, shard, box, part })
  if (!faces.length || vertices.length > 65535) throw Error('Invalid forest mesh')
  // Bake normals for shadow bias as well as positions. The surface shader
  // derives hard face normals; the shadow pass still needs vertex normals.
  const geometry = new T.BufferGeometry()
  geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      vertices.flatMap((v) => v.slice(0, 3)),
      3,
    ),
  )
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  const normals = geometry.attributes.normal.array
  // Little endian: count, signed 1/128 positions, sRGB, signed unit normals, indices.
  const bytes = Buffer.alloc(2 + 12 * vertices.length + 2 * faces.length)
  bytes.writeUInt16LE(vertices.length)
  let offset = 2
  let j = 0
  for (const [x, y, z, c] of vertices) {
    for (const n of [x, y, z]) offset = bytes.writeInt16LE(n, offset)
    offset = bytes.writeUIntBE(c, offset, 3)
    for (let i = 0; i < 3; i++) offset = bytes.writeInt8(Math.round(127 * normals[j++]), offset)
  }
  for (const i of faces) offset = bytes.writeUInt16LE(i, offset)
  return bytes.toString('base64')
}

// Bevels follow the chipped perimeter. Coordinates span 100 units per tile.
function pavingStone(cuts, split) {
  return mesh(({ tri }) => {
    const [a, b, c, d] = cuts
    const rim = [
      [-50 + a, 50],
      [50 - b, 50],
      [50, 50 - b],
      [50, -50 + c],
      [50 - c, -50],
      [-50 + d, -50],
      [-50, -50 + d],
      [-50, 50 - a],
    ]
    const top = rim.map(([x, z]) => [x * 0.96, 1.35, z * 0.96])
    const base = rim.map(([x, z]) => [x, -0.3, z])
    for (let j = 0; j < 8; j++) {
      const k = (j + 1) % 8
      tri([4, 1.43, -6], top[j], top[k], j === split ? 0xe7ecf4 : white)
      const shade = j < 3 ? 0xabbccb : 0xd8ebec
      tri(base[j], base[k], top[j], shade)
      tri(base[k], top[k], top[j], shade)
    }
    if (split === 0) return
    const points =
      split === 2
        ? [
            [48, 17],
            [29, 9],
            [19, 16],
            [2, 5],
            [-8, 7],
          ]
        : [
            [-23, -48],
            [-13, -27],
            [-17, -20],
            [-6, -9],
          ]
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [u, v] = points[i]
      const dx = (v - z) * 0.065,
        dz = (x - u) * 0.065
      tri([x, 1.55, z], [u, 1.55, v], [x + dx, 1.55, z + dz], split === 2 ? 0x68f4eb : 0x758290)
    }
  })
}

export function forestMeshes() {
  return {
    ...expansion(mesh),
    crookedHat: mesh(({ loft }) => {
      loft(
        14,
        [
          [0, 0],
          [-2, 32, 29, 0, 0, 2],
          [1, 33, 30, 0, 0, 2],
          [4, 19],
          [10, 17],
          [22, 11, 12, -3, -2],
          [29, 7, 8, -11, -5],
          [27, 4, 5, -20, -6],
          [19, 0, 0, -29, -8],
        ],
        [0xb277ff, 0xf2d9ff, 0x9972ca, white, 0xbdb0e1, 0x9889bb, 0xa896cb, 0x8977ad],
      )
    }),
    mantle: mesh(({ loft, shard }) => {
      loft(
        12,
        [
          [0, 0],
          [1, 24, 21, 0, 0, 5],
          [3, 24, 21, 0, 0, 5],
          [16, 15, 14],
          [27, 13],
          [31, 19],
          [32, 0],
        ],
        [0x9054da, 0xdecfff, white, 0xd7cef4, 0xc4b6e1, white],
      )
      for (const side of [-1, 1]) shard(0xb9a0fa, side * 10, 7, -15, 9, 14, 4, -side * 0.35, 0.26)
    }),
    fork: mesh(({ shard, loft }) => {
      loft(
        7,
        [
          [0, 0],
          [0, 4],
          [4, 5],
          [8, 3],
          [8, 0],
        ],
        [white, 0xc7aacf, white, white],
      )
      for (const s of [-1, 1]) {
        shard(white, s * 5, 9, 0, 3, 9, 3, -s * 0.78)
        shard(0xe9dfff, s * 10, 17, 0, 2.5, 8, 2.5, -s * 0.16)
      }
    }),
    signet: mesh(({ part, shard }) => {
      part(new T.TorusGeometry(7, 1.4, 5, 12), white, 0, 0, 0, 1, 1, 1, 0, -0.47)
      shard(white, 0, 6, -3, 5, 5, 3)
      shard(0xdf97ff, 0, 8, -4, 3, 4, 3)
    }),
    mushroomHood: mesh(({ loft, stone }) => {
      loft(
        12,
        [
          [-7, 0],
          [-4, 29, 29, 0, 0, 3],
          [0, 32, 32, 0, 0, 4],
          [12, 24],
          [20, 13, 12, -3],
          [22, 0, 0, -4],
        ],
        [0xffd49c, 0xffb66c, 0xff5148, 0xff7161, 0xff8766],
      )
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4,
          r = i ? 21 : 4,
          s = i % 3 ? 4 : 7
        stone(0x61fbe1, r * Math.sin(a), i ? 14 : 21, r * Math.cos(a), s, 4, s, 0, i ? 0.6 : 0, a)
      }
    }),
    moss: mesh(({ stone, loft }) => {
      for (const s of [-1, 1]) {
        stone(0x94c843, s * 10, 6, 10, 10, 8, 11)
        stone(0x659a43, s * 17, 7, -5, 9, 10, 10)
        loft(
          7,
          [
            [2, 0, 0, s * 19],
            [4, 4, 4, s * 21],
            [14, 3, 3, s * 24],
            [14, 8, 8, s * 24],
            [19, 6, 6, s * 24],
            [22, 0, 0, s * 24],
          ],
          [0xffebbc, 0xffebbc, 0xe2b3ff, 0x9962e7, 0xc989ff],
        )
      }
    }),
    crown: mesh(({ shard, loft }) => {
      for (const s of [-1, 1]) {
        loft(
          5,
          [
            [0, 0, 0, s * 6, 6],
            [7, 5, 5, s * 13, 3],
            [14, 4, 4, s * 26, -2],
            [24, 3, 3, s * 38, -9],
            [38, 0, 0, s * 45, -15],
          ],
          [0xffad37, 0xffcb52, 0xffdf71, 0xffee9c],
        )
        for (const [x, y, z] of [
          [14, 8, 3],
          [26, 14, -2],
          [36, 22, -8],
        ]) {
          loft(
            5,
            [
              [y - 3, 0, 0, s * x, z],
              [y + 6, 3, 3, s * (x - 4), z],
              [y + 18, 0, 0, s * (x - 7), z - 7],
            ],
            [0xffc136, 0xffe28a],
          )
        }
        shard(0xffdc75, s * 39, 18, -7, 2, 11, 3, -s * 1.09)
      }
    }),
    mane: mesh(({ shard, stone }) => {
      stone(0x692745, 0, 0, 0, 22, 18, 31)
      for (const s of [-1, 1]) {
        shard(0x9d3755, s * 16, 5, 12, 11, 17, 14, s * 0.3)
        shard(0xffb540, s * 24, 7, 14, 4, 10, 9)
        shard(0xff409e, s * 26, 7, 14, 4, 7, 6)
        for (let j = 0; j < 4; j++)
          shard(
            j % 2 ? 0xffdea6 : 0xffeed1,
            s * (6 + j * 2),
            17 - j * 2,
            15 - j * 10,
            9,
            18,
            7,
            -s * 0.55,
            -1.03,
          )
      }
      shard(0xffe1ac, 0, 1, -34, 8, 21, 7, 0, 0.98)
    }),
    slate: pavingStone([4, 7, 2, 3], 0),
    splitSlate: pavingStone([12, 3, 8, 5], 4),
    veinSlate: pavingStone([3, 13, 6, 9], 2),
    crater: mesh(({ tri }) => {
      const ring = (r, y, i) => {
        const a = (i * Math.PI) / 6
        return [Math.sin(a) * r, y, Math.cos(a) * r]
      }
      for (let i = 0; i < 12; i++) {
        const inner = ring(29, 0, i),
          next = ring(29, 0, i + 1)
        tri([0, 0, 0], inner, next, i % 2 ? 0x372334 : 0x482538)
        const h = 5 + ((i * 11) % 15)
        const tip = ring(32, h, i + 0.48)
        const left = ring(61 + ((i * 17) % 21), 0, i + 0.04),
          right = ring(62 + ((i * 7) % 18), 0, i + 0.95)
        tri(inner, tip, next, 0xff7825)
        tri(inner, left, tip, 0x4a3949)
        tri(tip, left, right, 0x647080)
        tri(tip, right, next, 0x394153)
        tri([0, 0.3, 0], ring(66, 1, i - 0.06), ring(66, 1, i + 0.06), 0xffaf37)
      }
    }),
    arch: mesh(({ box, shard }) => {
      for (const s of [-1, 1]) {
        box(0x52677c, s * 53, 37, 0, 21, 74, 23)
        for (const y of [8, 68]) box(0x8299a1, s * 53, y, 0, 30, 13, 30)
        for (let j = 0; j < 3; j++) shard(0x89aa36, s * (45 + j * 6), 65 - j * 5, -15, 5, 14, 4)
      }
      for (let j = -4; j <= 4; j++) {
        const a = (j * Math.PI) / 9
        box(j % 2 ? 0x738b9a : 0x637c90, 53 * Math.sin(a), 73 + 53 * Math.cos(a), 0, 18, 19, 24, -a)
      }
    }),
    tree: mesh(({ loft, stone, shard }) => {
      loft(
        8,
        [
          [-12, 40],
          [29, 22, 22, -8],
          [69, 18, 18, 9],
          [109, 14, 14, 2],
          [142, 0],
        ],
        [0x392c46, 0x463450, 0x31283e, 0x40304b],
      )
      for (const s of [-1, 1]) {
        shard(0x49334b, s * 33, 103, 0, 16, 65, 14, -s * 0.85)
        shard(0x453149, s * 28, 12, -22, 15, 53, 13, s * 1.18, 0.85)
        for (let j = 0; j < 4; j++)
          stone(
            [0x90205c, 0xc42b77, 0xec4586, 0xab235f][j],
            s * (20 + j * 19),
            166 - j * 11,
            j % 2 ? 12 : -18,
            49,
            33,
            44,
            j,
          )
      }
      shard(0x36ffe1, 1, 47, -20, 4, 28, 4, -0.38)
      shard(0x36ffe1, 3, 78, -16, 3, 18, 3, 0.35)
    }),
    flare: mesh(({ loft }) => {
      loft(
        5,
        [
          [0, 0],
          [0.21, 0.19, 0.13],
          [0.44, 0.12, 0.09, 0.17],
          [0.7, 0.072, 0.06, -0.03],
          [0.86, 0.045, 0.04, -0.05],
          [1, 0, 0, 0.14],
        ],
        [0xfff394, 0xffca32, 0xff751c, 0xff4024, 0xe72b31],
      )
    }),
    shock: mesh(({ box }) => {
      for (let j = 0; j < 24; j++) {
        const a = (j * Math.PI) / 12
        box(j % 3 ? 0xffb632 : 0xffe079, Math.sin(a), 0, Math.cos(a), 0.216, 0.016, 0.036, 0, 0, a)
      }
    }),
    meteor: mesh(({ stone, shard }) => {
      stone(0x452f46, 0, 0, 0, 1, 1.08, 1)
      for (let j = 0; j < 7; j++) {
        const a = (j * 2 * Math.PI) / 7
        shard(
          0xff9926,
          0.89 * Math.sin(a),
          0,
          0.89 * Math.cos(a),
          0.06,
          0.72,
          0.09,
          j % 2 ? 0.32 : -0.32,
          0,
          a,
        )
      }
    }),
  }
}
