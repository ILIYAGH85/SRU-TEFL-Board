import { build } from 'esbuild'
import { cp, rm, writeFile, readFile } from 'node:fs/promises'
const dest = '.local/preview'
await rm(dest, { recursive: true, force: true })
await cp('.build/public', dest + '/public', { recursive: true })
await cp('.build/vercel.json', dest + '/vercel.json')
await writeFile(
  dest + '/package.json',
  JSON.stringify({ private: true, type: 'module', engines: { node: '24.x' } }),
)
await build({
  entryPoints: ['preview/api.js'],
  outfile: dest + '/api/board.js',
  platform: 'node',
  format: 'esm',
  bundle: true,
  treeShaking: true,
  minify: true,
})
const bundle = await readFile(dest + '/api/board.js', 'utf8')
if (/process\.env|BLOB_READ|@vercel|TEFL_ADMIN|telegram\.org|coursework-v2|fetch\(/.test(bundle))
  throw Error('Unexpected external dependency in preview')
