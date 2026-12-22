import { createServer } from 'node:http'
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises'
import { randomUUID, randomBytes } from 'node:crypto'
import { handler } from './server/handler.js'
import { stale } from './server/store.js'
import config from './vercel.json' with { type: 'json' }
const lock = new Set()
export function disk(dir) {
  return {
    async read(k) {
      try {
        return JSON.parse(await readFile(dir + '/' + k.replaceAll('/', '_'), 'utf8'))
      } catch (e) {
        if (e.code === 'ENOENT') return {}
        throw e
      }
    },
    async write(k, data, etag) {
      if (lock.has(k)) throw stale()
      lock.add(k)
      try {
        if ((await this.read(k)).etag !== etag) throw stale()
        await mkdir(dir, { recursive: true, mode: 0o700 })
        const dest = dir + '/' + k.replaceAll('/', '_')
        await writeFile(dest + '.tmp', JSON.stringify({ data, etag: randomUUID() }), { mode: 0o600 })
        await rename(dest + '.tmp', dest)
      } finally {
        lock.delete(k)
      }
    },
  }
}
export async function start(port, dir, admin, hook, webroot = 'public') {
  const origin = 'http://localhost:' + port
  const api = handler(disk(dir), {
    APP_ORIGIN: origin,
    TEFL_ADMIN_PASSWORD: admin,
    SESSION_SECRET: randomBytes(40).toString('hex'),
    ALLOW_REGISTRATION: 'true',
    PUBLIC_CALENDAR: 'true',
    TELEGRAM_WEBHOOK_SECRET: hook,
  })
  const server = createServer(async (req, res) => {
    try {
      const path = new URL(req.url, origin).pathname
      res.status = (n) => {
        res.statusCode = n
        return res
      }
      res.json = (v) => {
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(v))
      }
      for (const { key, value } of config.headers[0].headers) res.setHeader(key, value)
      if (path === '/api/board') {
        let body = ''
        for await (const chunk of req) {
          body += chunk
          if (body.length > 400000) return res.status(413).end()
        }
        req.body = JSON.parse(body || '{}')
        return await api(req, res)
      }
      const file = path === '/' ? 'index.html' : path.slice(1)
      if (!/^[\w.-]+$/.test(file)) return res.status(404).end()
      const buf = await readFile(webroot + '/' + file)
      const mime = {
        mjs: 'text/javascript',
        js: 'text/javascript',
        html: 'text/html',
        css: 'text/css',
        woff2: 'font/woff2',
        svg: 'image/svg+xml',
        png: 'image/png',
        webmanifest: 'application/manifest+json',
      }
      res.setHeader('Content-Type', mime[file.split('.').pop()] || 'application/octet-stream')
      res.end(buf)
    } catch {
      res.statusCode = 404
      res.end()
    }
  })
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))
  return server
}
if (process.argv[1]?.endsWith('/local.js')) {
  if (!process.env.LOCAL_ADMIN_PASSWORD || process.env.LOCAL_ADMIN_PASSWORD.length < 32)
    throw Error('Set LOCAL_ADMIN_PASSWORD to a random 32+ byte value')
  await start(4317, '.local', process.env.LOCAL_ADMIN_PASSWORD, process.env.LOCAL_HOOK)
  console.log('http://localhost:4317')
}
