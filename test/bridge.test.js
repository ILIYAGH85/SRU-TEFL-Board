import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { handler } from '../server/handler.js'
import { run } from '../integrations/bridge/bridge.mjs'

test('bridge exports the queue and applies guarded decisions', async () => {
  const files = new Map()
  const store = {
    read: async (k) => structuredClone(files.get(k) || {}),
    write: async (k, data) => void files.set(k, { data: structuredClone(data), etag: randomUUID() }),
  }
  const env = { APP_ORIGIN: 'https://x', TEFL_ADMIN_PASSWORD: randomUUID(), TELEGRAM_WEBHOOK_SECRET: randomUUID(), NEXUS_REVIEW_TOKEN: randomUUID() }
  const api = handler(store, env)
  const send = async (body, headers) => {
    const out = { status: 200, headers: {} }
    const res = { setHeader: (k, v) => (out.headers[k] = v), status: (n) => ((out.status = n), res), json: (v) => (out.body = v), end: (v) => (out.body = v) }
    await api({ method: 'POST', url: '/api/board', body, headers, socket: {} }, res)
    return out
  }
  const web = { origin: 'https://x', 'x-tefl': '1', 'content-type': 'application/json' }
  const login = await send({ action: 'login', username: 'admin', password: env.TEFL_ADMIN_PASSWORD }, web)
  const admin = (body) => send({ version: files.get('coursework-v2.json')?.data.version || 'empty', ...body }, { ...web, cookie: login.headers['Set-Cookie'].split(';')[0] })
  for (const title of ['French', 'Fiction', 'Applied Linguistics', 'Psychology II'])
    await admin({ action: 'save', item: { type: 'Course', title, semester: 'legacy', publication: 'Published' } })
  assert.equal((await admin({ action: 'configureNexus' })).status, 200)
  for (const [i, text] of ['class note one', 'class note two'].entries())
    await send({ message: { message_id: i + 1, chat: { id: -1003081974531 }, from: { id: 9 }, message_thread_id: 101, text } }, { 'x-telegram-bot-api-secret-token': env.TELEGRAM_WEBHOOK_SECRET })

  const fetch = async (url, init) => {
    const headers = Object.fromEntries(Object.entries(init.headers).map(([k, v]) => [k.toLowerCase(), v]))
    const out = await send(JSON.parse(init.body), headers)
    return new Response(JSON.stringify(out.body), { status: out.status })
  }
  const dir = await mkdtemp(join(tmpdir(), 'bridge-'))
  const options = { dir, fetch, env: { NEXUS_URL: 'https://x', NEXUS_REVIEW_TOKEN: env.NEXUS_REVIEW_TOKEN } }
  const read = async (p) => JSON.parse(await readFile(join(dir, p), 'utf8'))
  await run(options)
  const { queue } = await read('queue.json')
  assert.equal(queue.length, 2)
  assert(!('sender' in queue[0]) && !('chat' in queue[0]))

  await mkdir(join(dir, 'decisions'), { recursive: true })
  const [a, b] = queue
  await writeFile(join(dir, 'decisions', '1.json'), JSON.stringify({ decisions: [
    { id: a.id, action: 'approve', type: 'Announcement', title: 'Checked note', effect: 'Closure', visibility: 'Morg' },
    { id: b.id, action: 'clarify' },
    { id: 'missing', action: 'reject' },
  ] }))
  await run(options)
  assert.deepEqual((await read('results/1.json')).results.map((r) => r.ok), [true, true, false])
  assert.equal((await read('queue.json')).queue.length, 0)
  const record = files.get('coursework-v2.json').data.records.find((x) => x.title === 'Checked note')
  assert.equal(record.visibility, 'Public')
  assert(!record.effect)
})
