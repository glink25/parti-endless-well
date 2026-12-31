import { forestMeshes } from './forest.mjs'
import { build } from 'esbuild'
const output = await build({
  entryPoints: ['tests/rules.ts'],
  bundle: true,
  platform: 'node',
  define: { __FOREST_MESHES__: JSON.stringify(forestMeshes()) },
  format: 'esm',
  write: false,
})
await import(
  'data:text/javascript;base64,' + Buffer.from(output.outputFiles[0].contents).toString('base64')
)
