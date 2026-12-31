type Roll = () => number
type Patch = { x: number; z: number; w: number; d: number }

// Split the longer axis at an independent offset. Neighbours share edges but
// their joints stop at T junctions instead of extending across the playfield.
export function paving(width: number, depth: number, roll: Roll) {
  const cells: Patch[] = []
  function split(x: number, z: number, w: number, d: number) {
    const wide = w > d * 1.24
    if (w <= 158 && d <= 126 && (w * d < 9000 || roll() < 0.65)) {
      cells.push({ x: x + w / 2, z: z + d / 2, w, d })
      return
    }
    const t = 0.36 + 0.28 * roll()
    if (wide) {
      split(x, z, w * t, d)
      split(x + w * t, z, w * (1 - t), d)
    } else {
      split(x, z, w, d * t)
      split(x, z + d * t, w, d * (1 - t))
    }
  }
  split(-width / 2, -depth / 2, width, depth)
  return cells
}
