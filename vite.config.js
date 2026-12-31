import { forestMeshes } from './scripts/forest.mjs'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { normalizeWorker, verify, zipRoom } from './scripts/room.mjs'

const manifest = 'parti.room.json'
const room = JSON.parse(readFileSync(manifest))
const previewRegion = Number(process.env.ART_PREVIEW ?? (process.env.FOREST_PREVIEW === '1' ? 0 : -1))
if (!Number.isInteger(previewRegion) || previewRegion < -1 || previewRegion > 4) throw Error('ART_PREVIEW 应为 0–4')
const sdk = '@parti/worker-sdk'

export default {
  base: './',
  define: { __FOREST_MESHES__: JSON.stringify(forestMeshes()), 'import.meta.env.VITE_I18N_WARN': JSON.stringify(String(process.argv.includes('--watch'))) },
  build: { target: 'es2022', assetsInlineLimit: 0, emptyOutDir: true },
  plugins: [
    room.packageMode === 'blob' && viteSingleFile(),
    {
      name: 'parti-room',
      async buildStart() {
        this.addWatchFile(resolve(manifest))
        this.addWatchFile(resolve('public'))
        const source = readFileSync(manifest, 'utf8')
        const current = JSON.parse(source)
        if (current.packageMode !== room.packageMode) this.error('切换 packageMode 后请重启 npm run dev')
        this.emitFile({ type: 'asset', fileName: manifest, source })
        const worker = await build({
          entryPoints: ['game/worker.ts'],
          define: { __ART_PREVIEW__: JSON.stringify(previewRegion) },
          bundle: true, write: false, metafile: true,
          format: 'esm', target: 'es2022', external: [sdk], minifyWhitespace: true,
        })
        for (const path of Object.keys(worker.metafile.inputs)) this.addWatchFile(resolve(path))
        // Keep the SDK binding and default export in the form expected by the Parti loader.
        const code = normalizeWorker(worker.outputFiles[0].text)
        if (!code.includes('export default defineRoom(')) this.error('Worker 默认导出格式异常')
        this.emitFile({ type: 'asset', fileName: current.entry.worker, source: code })
      },
      writeBundle() {
        if (this.meta.watchMode) {
          verify()
          zipRoom()
        }
      },
    },
  ],
}
