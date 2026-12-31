import * as T from 'three'
const gold = 0xffbd48,
  ivory = 0xffedc1,
  ice = 0x90edff,
  wine = 0x7c2643,
  pearl = 0xffffff
const sides = [-1, 1]
const tau = Math.PI * 2
// Shared silhouettes use the same attachment coordinates across enemies, summons and gear.
export function expansion(mesh) {
  function rosette(n, outer, inner, tilt = 0.8) {
    return mesh(({ shard }) => {
      for (let i = 0; i < n; i++) {
        const a = (i * tau) / n
        shard(
          i % 2 ? outer : inner,
          Math.sin(a) * 0.52,
          0.3,
          Math.cos(a) * 0.52,
          0.23,
          0.68,
          0.18,
          0,
          tilt,
          a,
        )
      }
      shard(inner, 0, 0.45, 0, 0.3, 0.6, 0.3)
    })
  }
  function sweep(stops, colors) {
    return mesh(({ loft }) => loft(5, stops, colors))
  }
  function crest(c, tip, spread) {
    return mesh(({ shard }) => {
      for (const s of sides)
        for (let j = 0; j < 3; j++) {
          const x = s * (0.45 + j * 0.21)
          shard(
            j === 0 ? tip : c,
            x,
            0.35 - j * 0.18,
            -j * 0.18,
            0.22,
            0.66 - j * 0.075,
            0.17,
            -s * (spread + j * 0.24),
            -0.45,
          )
        }
      shard(tip, 0, 0, 0.35, 0.29, 0.49, 0.2)
    })
  }
  return {
    ruinPillar: mesh(({ box, shard, loft }) => {
      loft(
        8,
        [
          [0, 0],
          [0, 24],
          [14, 23],
          [18, 17],
          [100, 15],
          [103, 23],
          [116, 22],
          [116, 0],
        ],
        [0x506887, 0x83989e, 0xe5e4d3, 0xb9cbd4, 0x668298, 0xdbe3de, 0xe2eddf],
      )
      for (let j = 0; j < 5; j++) {
        box(0x448761, -13 + j * 6, 107, -18, 4, 13, 6)
        shard(j % 2 ? 0x79b641 : 0xa6cf55, -13 + j * 6, 96 - j * 4, -21, 5, 15 + j * 3, 5, 0.14)
      }
    }),
    cascade: mesh(({ loft }) => {
      for (let i = -2; i <= 2; i++) {
        const x = i * 9
        loft(
          4,
          [
            [-88, 0, 0, x, -16],
            [-76, 9, 9, x, -13],
            [-31, 7, 6, x, -5],
            [6, 7, 6, x, 1],
            [7, 0, 0, x, 14],
          ],
          [0xd7ffff, 0x1287ae, i % 2 ? 0x32ceec : 0x85f7ff, 0xd0ffff],
        )
      }
    }),
    furnaceGate: mesh(({ box, shard }) => {
      box(0x292234, 0, 48, 0, 128, 104, 45)
      box(0xee4c1d, 0, 36, -24, 80, 66, 6)
      for (let i = -3; i <= 3; i++) {
        const a = i * 0.43
        box(0x51495f, 49 * Math.sin(a), 57 + 49 * Math.cos(a), -25, 20, 24, 26, -a)
        box(0x2b2237, i * 12, 37, -30, 5, 74, 6)
        shard(0xffbf31, i * 12, 13, -28, 6, 24 + (i % 2) * 12, 2, 0.16)
      }
      for (const s of sides) {
        box(0x57495b, s * 52, 30, -27, 23, 60, 25)
        box(0x986344, s * 52, 48, -28, 27, 11, 28)
        shard(gold, s * 52, 48, -44, 4, 5, 4)
      }
    }),
    chain: mesh(({ part }) => {
      for (let i = -4; i <= 4; i++)
        part(
          new T.TorusGeometry(6, 1.65, 4, 8),
          i % 2 ? 0xb69585 : 0x887b86,
          i * 14,
          i * i * 1.32,
          0,
          1.55,
          1,
          1,
          0.16 * i,
          i % 2 ? 0.94 : 0.05,
        )
    }),
    fir: mesh(({ loft, shard }) => {
      loft(
        6,
        [
          [0, 0],
          [0, 17],
          [68, 11],
          [84, 0],
        ],
        [0x332e41, 0x624758, 0x744958],
      )
      for (let i = 0; i < 4; i++) {
        const w = 68 - i * 11,
          y = 44 + i * 34,
          x = i * i * 1.5
        loft(
          10,
          [
            [y, 0, 0, x],
            [y, w, w, x, 0, 16],
            [y + 11, w * 0.94, w * 0.94, x, 0, 11],
            [y + 34, w * 0.67, w * 0.67, x],
            [y + 84, 0, 0, x + 8],
          ],
          [0x24455d, 0x156174, 0xaacef4, 0xeffaff],
        )
      }
      for (const s of sides) shard(0x98d6f8, s * 32, 32, -38, 6, 20, 5)
    }),
    sundial: mesh(({ part, shard, box }) => {
      for (const s of sides) {
        box(0xffe2ac, s * 69, 61, 0, 24, 120, 31)
        for (const y of [9, 108]) box(gold, s * 69, y, 0, 33, 12, 39)
        shard(0xe98b24, s * 69, 78, -17, 8, 25, 4)
      }
      part(new T.CylinderGeometry(60, 60, 15, 16), 0xd28e4c, 0, 92, 0, 1, 1, 1, 0, Math.PI / 2)
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12
        shard(i % 2 ? gold : ivory, Math.sin(a) * 48, 92 + Math.cos(a) * 48, -12, 9, i % 2 ? 24 : 34, 6, -a)
      }
      part(new T.TorusGeometry(36, 5, 4, 16), gold, 0, 92, -16, 1, 1, 1)
      shard(0xfff688, 0, 92, -21, 30, 35, 13)
    }),
    lotus: rosette(8, 0xff81b4, 0xffd8b2),
    bloom: rosette(7, 0x43ee9a, 0xfff794),
    iceCluster: rosette(5, 0x55adff, 0xaafaff, 0.5),
    emberCluster: rosette(5, 0xfc4931, 0xffbd44, 0.52),
    thicket: rosette(7, 0x318968, 0x9bd955, 1.12),
    feathers: crest(0x20b9b8, 0x86fff2, 0.69),
    glacial: crest(0x428ce3, ice, 0.21),
    embers: crest(0xca382d, 0xffaf4a, 0.54),
    facets: crest(0x9663ea, 0xf3c3ff, 0.88),
    ivoryCrest: crest(0xf7c668, ivory, 0.57),
    bramble: mesh(({ part, shard }) => {
      for (let j = -1; j <= 1; j++) {
        part(new T.TorusGeometry(19, 2.3, 4, 9), 0x18866f, 0, 0, j * 11, 1.14, 0.83, 1, 0, 0.23, 0.12 * j)
        for (const s of sides) shard(gold, s * 15, 14, j * 11, 4, 11, 4, -s * 0.48, -0.44)
      }
    }),
    talons: mesh(({ shard, stone }) => {
      for (const s of sides) {
        stone(0x7a473a, s * 20, 11, 18, 11, 10, 13)
        for (let j = -1; j <= 1; j++) shard(ivory, s * (20 + j * 6), 8, 30, 4, 12, 4, 0, 1.24, s * 0.12 * j)
      }
    }),
    ravager: mesh(({ shard }) => {
      for (const s of sides)
        for (let j = 0; j < 4; j++) {
          shard(j === 0 ? 0xffc578 : 0xac4c3b, s * (10 + j), 10, 10 - j * 8, 7, 12, 10, -s * 0.48, -0.52)
          shard(0x5c3843, s * 9, 13, 9 - j * 8, 8, 5, 10, 0, 0.26)
        }
    }),
    buckler: mesh(({ shard, loft }) => {
      for (let i = 0; i < 6; i++) {
        const a = (tau * i) / 6
        shard(gold, Math.sin(a) * 0.78, Math.cos(a) * 0.89, 0, 0.13, 0.58, 0.14, -a - 1.57)
      }
      shard(0x62dfee, 0, 0, 0, 0.86, 1.06, 0.32)
      shard(0xe0c2ff, 0, 0, 0.23, 0.53, 0.76, 0.18)
      shard(pearl, 0, 0.1, 0.37, 0.2, 0.43, 0.08)
    }),
    carapace: mesh(({ shard }) => {
      for (const s of sides)
        for (let j = 0; j < 3; j++) {
          shard(0x923243, s * (6 + 6 * j), 1 - j * 2, 0, 9, 11, 17, -s * 0.58)
          shard(j % 2 ? 0xffc647 : 0xfb6018, s * (6 + 6 * j), 9 - j * 2, -5, 4, 13, 6, -s * 0.58, -0.38)
        }
    }),
    tiara: mesh(({ shard, part }) => {
      part(new T.CylinderGeometry(18, 16, 5, 10), gold, 0, 0, 0, 1, 1, 1)
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8
        shard(i % 2 ? ivory : gold, 17 * Math.sin(a), 5, 17 * Math.cos(a), 5, i % 2 ? 8 : 14, 4, 0, 0.22, a)
      }
      shard(0xff388b, 0, 4, 19, 5, 8, 4)
    }),
    barnacles: mesh(({ stone, shard }) => {
      for (const s of sides)
        for (let j = 0; j < 3; j++) {
          stone(0xa13076, s * (16 - j * 2), 4 + j * 6, 12 - j * 4, 6, 6, 6)
          shard(0xffbc65, s * (17 - j * 2), 8 + j * 6, 13 - j * 4, 4, 10, 4, -s * 0.41)
        }
    }),
    hourglass: mesh(({ loft, box }) => {
      loft(
        8,
        [
          [-26, 0],
          [-26, 18],
          [-21, 18],
          [-20, 14],
          [0, 2],
          [20, 14],
          [21, 18],
          [26, 18],
          [26, 0],
        ],
        [ivory, gold, ivory, 0x7e79ff, 0xd9afff, gold, ivory, gold],
      )
      for (const s of sides) box(gold, 16 * s, 0, 0, 2, 47, 2)
    }),
    balanceBeam: mesh(({ box, shard, loft }) => {
      box(gold, 0, 16, 0, 4, 58, 5)
      box(ivory, 0, 32, 0, 88, 3, 4)
      shard(ice, 0, 33, 0, 8, 14, 6)
      for (const s of sides) {
        for (const k of sides) box(gold, s * 36 + k * 7, 17, 0, 1.5, 34, 2, k * 0.42)
        loft(
          8,
          [
            [-7, 0, 0, s * 36],
            [0, 17, 17, s * 36],
            [2, 0, 0, s * 36],
          ],
          [gold, ivory],
        )
        shard(s > 0 ? 0x3fffea : 0xff7636, s * 36, 9, 0, 7, 10, 6)
      }
    }),
    phoenix: mesh(({ shard }) => {
      shard(0xffc737, 0, 0, 0, 6, 6, 25)
      shard(ivory, 0, 4, 21, 4, 4, 9)
      for (const s of sides)
        for (let j = 0; j < 5; j++) {
          shard(
            j % 2 ? 0xff6c23 : 0xffbb22,
            s * (7 + 5 * j),
            j * 2,
            6 - j * 4,
            6,
            3,
            19 - j,
            0,
            0.22,
            -s * 0.69,
          )
          if (j < 3)
            shard(j === 1 ? gold : 0xff4222, s * j * 5, 0, -19 - j * 5, 4, 3, 19, 0, -0.15, -s * j * 0.19)
        }
    }),
    curl: sweep(
      [
        [0, 0],
        [0.16, 0.27, 0.19],
        [0.48, 0.18, 0.12, 0.08],
        [0.73, 0.12, 0.09, 0.23],
        [0.9, 0.07, 0.06, 0.06],
        [1, 0, 0, -0.19],
      ],
      [0x2460cd, 0x199ef9, 0x50ebff, 0xacffff, pearl],
    ),
    ribbon: sweep(
      [
        [0, 0],
        [0.22, 0.18, 0.06, 0.17],
        [0.53, 0.15, 0.06, 0.09],
        [0.77, 0.09, 0.04, -0.16],
        [1, 0, 0, -0.08],
      ],
      [0x9999bd, 0xe9dfff, pearl, 0xc1cbff],
    ),
    splinter: sweep(
      [
        [-1, 0],
        [-0.3, 0.25, 0.22],
        [0, 0.22, 0.17, 0.04],
        [1, 0, 0, 0.12],
      ],
      [0x407adf, 0x7ae4ff, 0xcfffff],
    ),
    petal: sweep(
      [
        [-1, 0],
        [-0.1, 0.42, 0.18],
        [0.5, 0.27, 0.1, 0.09],
        [1, 0, 0, 0.32],
      ],
      [0x269979, 0x65ec85, 0xecffc0],
    ),
    spark: mesh(({ shard }) => {
      shard(0xffffcf, 0, 0, 0, 0.24, 1, 0.16)
      shard(0xffcc53, 0, 0, 0, 0.14, 0.64, 0.13, 1.57)
      shard(0xfffaff, 0.39, 0.56, 0, 0.1, 0.19, 0.1)
    }),
    arcBolt: mesh(({ shard }) => {
      for (const s of sides) {
        shard(0xffd645, s * 0.26, s * 0.46, 0, 0.17, 0.71, 0.12, -0.54)
        shard(0xfffabb, s * 0.26, s * 0.46, 0.09, 0.075, 0.71, 0.06, -0.54)
      }
      shard(0xffcc31, 0, 0, 0, 0.17, 0.48, 0.13, 1.73)
    }),
    basalt: mesh(({ shard }) => {
      shard(0x976254, 0, 0, 0, 0.85, 1, 0.86)
      shard(0xffb464, 0.3, 0.05, 0.18, 0.64, 0.86, 0.64, 0.41)
      shard(0x663947, 0.37, 0.2, 0.32, 0.59, 0.8, 0.57, 0.44)
    }),
  }
}
