import assert from 'node:assert/strict'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { posix } from 'node:path'
import { parse } from 'acorn'
import { simple } from 'acorn-walk'
import { deflateRawSync } from 'node:zlib'
import { Zip, ZipPassThrough, unzipSync } from 'fflate'

function files(dir = '') {
  const result = Object.create(null)
  for (const item of readdirSync('dist/' + dir, { withFileTypes: true })) {
    const key = dir + item.name
    assert(!item.isSymbolicLink(), '不支持符号链接 ' + key)
    if (item.isDirectory()) Object.assign(result, files(key + '/'))
    else if (!['.gitkeep', '.DS_Store'].includes(item.name)) result[key] = readFileSync('dist/' + key)
  }
  return result
}

const nonempty = value => typeof value === 'string' && value.trim().length > 0

const sdkImport = "import { defineRoom } from '@parti/worker-sdk';"

// esbuild may emit bundled dependencies before the external SDK binding.
export function normalizeWorker(source) {
  const ast = parse(source, { sourceType: 'module', ecmaVersion: 'latest' })
  const binding = ast.body.find(node => node.type === 'ImportDeclaration' && node.source.value === '@parti/worker-sdk')
  assert(binding && binding.specifiers.length === 1 && binding.specifiers[0].imported?.name === 'defineRoom' &&
    binding.specifiers[0].local.name === 'defineRoom', 'Worker SDK 导入异常')
  const body = (source.slice(0, binding.start) + source.slice(binding.end)).trimStart()
  return sdkImport + '\n' + body.replace(/var ([\w$]+)=defineRoom\(([\s\S]*)\);export\{\1 as default\};\s*$/, '\nexport default defineRoom($2);\n')
}

export function verify(tag) {
  const pack = files()
  const room = JSON.parse(pack['parti.room.json'])
  assert.deepEqual(room, JSON.parse(readFileSync('parti.room.json')), '请重新构建 manifest')
  for (const key of ['id', 'name', 'version', 'partiVersion']) assert(nonempty(room[key]), key)
  assert.equal(room.protocolVersion, 1)
  assert(['blob', 'filesystem'].includes(room.packageMode), 'packageMode')
  for (const values of [room.tags, room.permissions?.sensors]) {
    if (values !== undefined) assert(Array.isArray(values) && values.every(nonempty) &&
      values.length === new Set(values).size, '检查 tags 或 sensors')
  }
  for (const sensor of room.permissions?.sensors ?? []) {
    assert(['accelerometer', 'gyroscope', 'magnetometer'].includes(sensor), '未知传感器 ' + sensor)
  }
  const { minPlayers: min = 1, maxPlayers: max = Infinity } = room.room ?? {}
  assert(Number.isInteger(min) && min > 0 && (max === Infinity || Number.isInteger(max)) && max >= min, '玩家人数')
  function entry(path) {
    assert(nonempty(path) && !path.includes('\\') && pack[posix.normalize(path)]?.length, '缺失或空文件 ' + path)
    return pack[posix.normalize(path)].toString()
  }
  entry(room.entry.ui)
  const code = entry(room.entry.worker)
  for (const key of ['client', 'style']) if (key in room.entry) entry(room.entry[key])
  if (room.cover && !/^https?:\/\//i.test(room.cover)) entry(room.cover)
  const ast = parse(code, { sourceType: 'module', ecmaVersion: 'latest' })
  const imports = ast.body.filter(node => node.type === 'ImportDeclaration')
  assert(imports.length === 1 && code.startsWith(sdkImport + '\n'), 'Worker 首行必须是标准 SDK 导入')
  const entrypoint = ast.body.find(node => node.type === 'ExportDefaultDeclaration')
  assert(entrypoint && entrypoint.declaration.callee?.name === 'defineRoom' &&
    code.slice(entrypoint.start).startsWith('export default defineRoom('), 'Worker 必须直接默认导出 defineRoom 调用')
  // Verify the canonical module can be converted into an executable script by SDK injection.
  parse(code.slice(sdkImport.length).replace('export default defineRoom(', 'defineRoom('), {
    sourceType: 'script', ecmaVersion: 'latest',
  })
  simple(ast, {
    ImportExpression() { assert.fail('Worker 禁止动态导入') },
    ExportNamedDeclaration(node) { assert(!node.source, 'Worker 禁止外部重导出') },
    ExportAllDeclaration() { assert.fail('Worker 禁止外部重导出') },
    CallExpression(node) {
      assert(node.callee.name !== 'require', 'Worker 禁止 require')
      if (node.callee.name !== 'defineRoom' || node.arguments[0]?.type !== 'ObjectExpression') return
      const props = node.arguments[0].properties
      const init = props.find(p => p.key?.name === 'initialState' || p.key?.value === 'initialState')
      if (!props.some(p => p.type === 'SpreadElement')) assert(init, '缺少 initialState')
      assert(!['Literal', 'ObjectExpression', 'ArrayExpression'].includes(init?.value.type), 'initialState 必须是函数')
    },
  })
  if (tag) {
    assert.match(tag, /^v\d+\.\d+\.\d+$/)
    assert.equal(tag, 'v' + room.version)
    assert(room.id !== 'dev-room-template' && room.name !== '空白房间' &&
      nonempty(room.description) && room.description !== '验证玩家加入和房间同步。', '发布前请替换模板信息')
  }
  console.log('房间包检查通过', room.id, room.version, room.packageMode)
  return room
}

export function zipRoom() {
  const pack = files()
  const chunks = []
  const archive = new Zip((error, chunk) => {
    if (error) throw error
    chunks.push(chunk)
  })
  for (const [name, bytes] of Object.entries(pack)) {
    const entry = new ZipPassThrough(name)
    // Each entry is pushed once, so the native deflater can use the entire input.
    if (!name.endsWith('.webp')) {
      entry.compression = 8
      entry.process = (chunk, final) => entry.ondata(null, deflateRawSync(chunk, { level: 9 }), final)
    }
    archive.add(entry)
    entry.push(bytes, true)
  }
  archive.end()
  const data = Buffer.concat(chunks)
  const restored = unzipSync(data)
  for (const key of Object.keys(pack)) assert(pack[key].equals(restored[key]), key)
  writeFileSync('parti.room.zip', data)
  console.log('已生成 parti.room.zip，可在 Parti 中导入', data.length, 'bytes')
}
