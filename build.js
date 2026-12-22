import { build } from 'esbuild'
import { readFile, writeFile, cp, mkdir, rm } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
const base = '.build'
await rm(base, { recursive: true, force: true })
await mkdir(base + '/public', { recursive: true })
await cp('public', base + '/public', { recursive: true })
await build({
  entryPoints: ['public/main.js', 'public/style.css', 'public/almanac.css'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  external: ['*.woff2', '*.svg'],
  outdir: base + '/public',
})
await build({
  entryPoints: ['api/board.js'],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node24',
  packages: 'external',
  outfile: base + '/api/board.js',
})
const hash = createHash('sha256')
for (const f of [
  'main.js',
  'index.html',
  'style.css',
  'almanac.css',
  'boot.js',
  'manrope.woff2',
  'vazirmatn.woff2',
  'fraunces.woff2',
  'sw.js',
]) {
  const bytes = await readFile(base + '/public/' + f)
  console.log(f, bytes.length, gzipSync(bytes).length, 'gzip')
  hash.update(bytes)
}
const sw = await readFile('public/sw.js', 'utf8')
await writeFile(
  base + '/public/sw.js',
  sw.replace('tefl-shell-v2', 'tefl-shell-' + hash.digest('hex').slice(0, 14)),
)
const pkg = JSON.parse(await readFile('package.json', 'utf8'))
await writeFile(
  base + '/package.json',
  JSON.stringify(
    { private: true, type: 'module', engines: { node: '24.x' }, dependencies: pkg.dependencies },
    null,
    2,
  ),
)
// Standalone uploads already contain the compiled assets at public/.
const standalone = JSON.parse(await readFile('vercel.json', 'utf8'))
delete standalone.buildCommand
delete standalone.outputDirectory
await writeFile(base + '/vercel.json', JSON.stringify(standalone, null, 2))
const { default: handler } = await import('./.build/api/board.js')
if (typeof handler !== 'function') throw Error('Missing function')
