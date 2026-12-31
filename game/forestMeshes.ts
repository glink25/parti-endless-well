import * as T from 'three'

type Library = ReturnType<typeof import('../scripts/forest.mjs').forestMeshes>
declare const __FOREST_MESHES__: Library

// Vite embeds the compact build output. Decode once, then share it across all rooms and instances.
function unpack(encoded: string) {
  const data = new DataView(Uint8Array.from(atob(encoded), (ch) => ch.charCodeAt(0)).buffer)
  const count = data.getUint16(0, true)
  const positions = new Float32Array(count * 3)
  const normals = new Int8Array(count * 3)
  const colors = new Float32Array(count * 3)
  const tint = new T.Color()
  let offset = 2
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < 3; j++, offset += 2) positions[3 * i + j] = data.getInt16(offset, true) / 128
    tint.setRGB(
      data.getUint8(offset) / 255,
      data.getUint8(offset + 1) / 255,
      data.getUint8(offset + 2) / 255,
      T.SRGBColorSpace,
    )
    tint.toArray(colors, 3 * i)
    offset += 3
    for (let j = 0; j < 3; j++) normals[3 * i + j] = data.getInt8(offset++)
  }
  const index = new Uint16Array((data.byteLength - offset) / 2)
  for (let i = 0; i < index.length; i++) index[i] = data.getUint16(offset + i * 2, true)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
  geometry.setAttribute('normal', new T.BufferAttribute(normals, 3, true))
  geometry.setIndex(new T.BufferAttribute(index, 1))
  return geometry
}

export const forestMeshes = Object.fromEntries(
  Object.entries(__FOREST_MESHES__).map(([name, encoded]) => [name, unpack(encoded)]),
) as Record<keyof Library, T.BufferGeometry>
