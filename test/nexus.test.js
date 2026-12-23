import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { handler } from '../server/handler.js'
import { auth, scoped, stale } from '../server/store.js'

const chat = '-1003081974531'
function memory() {
  const files = new Map()
  return {
    files,
    async read(k) {
      return structuredClone(files.get(k) || {})
    },
    async write(k, data, etag) {
      if (files.get(k)?.etag !== etag) throw stale()
      files.set(k, { data: structuredClone(data), etag: randomUUID() })
    },
  }
}
async function setup(extra = {}) {
  const store = memory()
  const env = {
    APP_ORIGIN: 'http://x',
    TEFL_ADMIN_PASSWORD: randomUUID(),
    TELEGRAM_WEBHOOK_SECRET: randomUUID(),
    NEXUS_REVIEW_TOKEN: randomUUID(),
    ...extra,
  }
  const api = handler(store, env)
  async function send(body, headers) {
    const out = { status: 200, headers: {} }
    const res = {
      setHeader: (k, v) => (out.headers[k] = v),
      status: (n) => ((out.status = n), res),
      json: (v) => (out.body = v),
      end: (v) => (out.body = v),
    }
    await api({ method: 'POST', url: '/api/board', body, headers, socket: {} }, res)
    return out
  }
  const web = { origin: 'http://x', 'x-tefl': '1', 'content-type': 'application/json' }
  const login = await send({ action: 'login', username: 'admin', password: env.TEFL_ADMIN_PASSWORD }, web)
  const cookie = login.headers['Set-Cookie'].split(';')[0]
  const db = () => store.files.get('coursework-v2.json')?.data
  const version = () => db()?.version || 'empty'
  const admin = (body) => send({ version: version(), ...body }, { ...web, cookie })
  const felix = (body, token = env.NEXUS_REVIEW_TOKEN) =>
    send({ version: version(), ...body }, { 'content-type': 'application/json', 'x-nexus-token': token })
  for (const title of ['Fiction', 'Applied Linguistics', 'Psychology II', 'French']) {
    const have = (await admin({ action: 'noop-read' }), db()?.records.some((x) => x.title === title))
    if (!have) {
      const r = await admin({ action: 'save', item: { type: 'Course', title, semester: 'legacy', publication: 'Published' } })
      assert(r.status === 200 || /already/.test(r.body.error), r.body.error)
    }
  }
  assert.equal((await admin({ action: 'configureNexus' })).status, 200)
  let message = 0
  const hook = (m, secret = env.TELEGRAM_WEBHOOK_SECRET) =>
    send(
      { message: { message_id: ++message, chat: { id: Number(chat) }, from: { id: 9 }, message_thread_id: 101, ...m } },
      { 'x-telegram-bot-api-secret-token': secret },
    )
  return { store, env, send, admin, felix, hook, db }
}
const approval = (q) => ({
  action: 'review',
  id: q.id,
  state: 'Approved',
  item: { type: 'Announcement', title: q.proposal.title, course: q.course, semester: q.semester, visibility: 'Public', publication: 'Published' },
})

test('webhook: secret, source authorization, six topics, academic filter, dedup', async () => {
  const { hook, db } = await setup()
  assert.equal((await hook({ text: 'class' }, 'wrong')).status, 403)
  for (const m of [
    { text: 'class', chat: { id: 1 } },
    { text: 'class', message_thread_id: 999 },
    { text: 'class', from: { id: 9, is_bot: true } },
    { text: '/start' },
    { text: 'hello friends', message_thread_id: 106 },
    { message_thread_id: 106, photo: [{ file_id: 'p', file_unique_id: 'p' }] },
    { message_thread_id: 106, document: { file_id: 'g', file_unique_id: 'g', file_name: 'fun.mp4', mime_type: 'video/mp4' } },
  ])
    assert.equal((await hook(m)).body.ignored, true, JSON.stringify(m))
  for (const thread of [101, 102, 103, 492, 105, 106])
    assert.equal((await hook({ text: 'class note ' + thread, message_thread_id: thread })).body.status, 'Pending')
  await hook({ message_thread_id: 106, document: { file_id: 'd', file_unique_id: 'd', file_name: 'a.pdf', mime_type: 'application/pdf' } })
  assert.equal(db().queue.length, 7)
  assert(db().queue.every((q) => q.authority === 'Unverified' && q.state === 'Pending'))
  assert(!db().records.some((x) => x.type === 'Announcement'))
  await hook({ text: 'class note 101' })
  await hook({ text: 'class note 101', message_id: 1 })
  assert.equal(db().queue.length, 7)
})

test('Felix token: authentication, allowed actions, scope', async () => {
  const { felix, hook, db } = await setup()
  await hook({ text: 'class one' })
  const q = db().queue[0]
  assert.equal((await felix({ action: 'nexusQueue' }, 'x'.repeat(36))).status, 403)
  for (const action of ['save', 'delete', 'permissions', 'reviewUndo', 'configureNexus', 'chatmate'])
    assert.equal((await felix({ action })).status, 403, action)
  assert.equal((await felix({ action: 'nexusQueue' })).body.total, 1)
  db().queue[0].chat = '5'
  assert.equal((await felix({ action: 'nexusQueue' })).body.total, 0)
  assert.equal((await felix(approval(q))).status, 403)
  assert.equal((await felix({ action: 'reviewBatch', ids: [q.id], state: 'Rejected' })).status, 403)
  db().queue[0].chat = chat
  db().queue[0].proposal.visibility = 'Morg'
  assert.equal((await felix({ action: 'nexusQueue' })).body.total, 0)
})

test('review transitions, bulk and guarded undo', async () => {
  const { felix, admin, hook, db } = await setup()
  await hook({ text: 'class one' })
  await hook({ text: 'class two' })
  const [a, b] = db().queue
  assert.equal((await felix({ action: 'reviewBatch', ids: [a.id, b.id], state: 'Approved' })).status, 400)
  assert.equal((await felix({ action: 'reviewBatch', ids: [a.id, b.id], state: 'Clarify' })).status, 200)
  assert.equal((await felix({ ...approval(a), version: 'old' })).status, 409)
  assert.equal((await felix({ ...approval(a), merge: 'legacy' })).status, 403)
  const ok = await felix(approval(a))
  assert.equal(ok.status, 200, ok.body.error)
  assert.equal((await felix({ action: 'reviewBatch', ids: [a.id], state: 'Rejected' })).status, 403)
  const undo = await admin({ action: 'reviewUndo', id: a.id })
  assert.equal(undo.status, 200, undo.body.error)
  assert.equal(db().queue.find((q) => q.id === a.id).state, 'Pending')
  assert.equal((await felix(approval(b))).status, 200)
  const id = db().queue.find((q) => q.id === b.id).record
  const record = db().records.find((x) => x.id === id)
  assert.equal((await admin({ action: 'save', id, item: { ...record, body: 'edited' } })).status, 200)
  assert.equal((await admin({ action: 'reviewUndo', id: b.id })).status, 409)
})

test('attachments: configuration, size limit and download', async (t) => {
  const { felix, hook, db, env } = await setup()
  await hook({ document: { file_id: 'd', file_unique_id: 'd', file_name: 'a.pdf', mime_type: 'application/pdf' } })
  const id = db().queue[0].id
  assert.equal((await felix({ action: 'nexusFile', id })).status, 503)
  env.TELEGRAM_BOT_TOKEN = '1:fake'
  let size = 3
  t.mock.method(globalThis, 'fetch', async (url) =>
    String(url).endsWith('/getFile')
      ? new Response(JSON.stringify({ ok: true, result: { file_path: 'docs/a.pdf' } }))
      : new Response(new Uint8Array(size)),
  )
  const ok = await felix({ action: 'nexusFile', id })
  assert.equal(ok.body.length, 3)
  size = 4 * 1024 * 1024 + 1
  assert.equal((await felix({ action: 'nexusFile', id })).status, 413)
  assert.equal((await felix({ action: 'nexusPdf', id: 'missing' })).status, 404)
})

test('preview storage never uses production keys', async () => {
  const base = memory()
  await scoped(base, { VERCEL_ENV: 'preview' }).write('coursework-v2.json', {})
  assert.deepEqual([...base.files.keys()], ['preview/coursework-v2.json'])
  assert.equal(scoped(base, { VERCEL_ENV: 'production' }), base)
})

test('PDF text extraction', async (t) => {
  const { felix, hook, db } = await setup({ TELEGRAM_BOT_TOKEN: '1:fake' })
  await hook({ document: { file_id: 'd', file_unique_id: 'd', file_name: 'a.pdf', mime_type: 'application/pdf' } })
  const stream = 'BT /F1 12 Tf 20 100 Td (Chapter one) Tj ET'
  const pdf = `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n4 0 obj<</Length ${stream.length}>>stream\n${stream}\nendstream endobj\n5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF`
  t.mock.method(globalThis, 'fetch', async (url) =>
    String(url).endsWith('/getFile')
      ? new Response(JSON.stringify({ ok: true, result: { file_path: 'docs/a.pdf' } }))
      : new Response(pdf),
  )
  const out = await felix({ action: 'nexusPdf', id: db().queue[0].id })
  assert.equal(out.status, 200, out.body.error)
  assert.match(out.body.pages[0].text, /Chapter one/)
  assert.equal(out.body.nextPage, null)
})

test('configureNexus is refused for anyone but the Superadmin', async () => {
  const { send, db } = await setup({ ALLOW_REGISTRATION: 'true' })
  const web = { origin: 'http://x', 'x-tefl': '1', 'content-type': 'application/json' }
  const password = randomUUID()
  const joined = await send({ action: 'register', username: 'student1', password }, web)
  assert.equal(joined.status, 200, joined.body.error)
  const cookie = joined.headers['Set-Cookie'].split(';')[0]
  for (const headers of [web, { ...web, cookie }])
    assert.equal((await send({ action: 'configureNexus', version: db().version }, headers)).status, 403)
})

test('queue pagination returns 40 items per page without overlap', async () => {
  const { felix, hook } = await setup()
  for (let i = 0; i < 45; i++) await hook({ text: 'class number ' + i })
  const first = (await felix({ action: 'nexusQueue' })).body
  const second = (await felix({ action: 'nexusQueue', offset: 40 })).body
  assert.equal(first.total, 45)
  assert.equal(first.queue.length, 40)
  assert.equal(second.queue.length, 5)
  assert.equal(new Set([...first.queue, ...second.queue].map((q) => q.id)).size, 45)
})

test('PDF extraction continues after ten pages', async (t) => {
  const { felix, hook, db } = await setup({ TELEGRAM_BOT_TOKEN: '1:fake' })
  await hook({ document: { file_id: 'd', file_unique_id: 'd', file_name: 'a.pdf', mime_type: 'application/pdf' } })
  const kids = Array.from({ length: 12 }, (_, i) => `${i + 3} 0 R`).join(' ')
  const pages = Array.from(
    { length: 12 },
    (_, i) => `${i + 3} 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj`,
  ).join('\n')
  const pdf = `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[${kids}]/Count 12>>endobj\n${pages}\ntrailer<</Root 1 0 R>>\n%%EOF`
  t.mock.method(globalThis, 'fetch', async (url) =>
    String(url).endsWith('/getFile')
      ? new Response(JSON.stringify({ ok: true, result: { file_path: 'docs/a.pdf' } }))
      : new Response(pdf),
  )
  const id = db().queue[0].id
  const first = (await felix({ action: 'nexusPdf', id })).body
  assert.equal(first.pages.length, 10)
  assert.equal(first.nextPage, 11)
  const rest = (await felix({ action: 'nexusPdf', id, start: first.nextPage })).body
  assert.deepEqual(rest.pages.map((p) => p.page), [11, 12])
  assert.equal(rest.nextPage, null)
})

test('only non-production uses the preview store token', () => {
  const PREVIEWBLOB_READ_WRITE_TOKEN = 'fake'
  assert.deepEqual(auth({ VERCEL_ENV: 'preview', PREVIEWBLOB_READ_WRITE_TOKEN }), { token: 'fake' })
  assert.deepEqual(auth({ VERCEL_ENV: 'production', PREVIEWBLOB_READ_WRITE_TOKEN }), {})
  assert.deepEqual(auth({ PREVIEWBLOB_READ_WRITE_TOKEN }), {})
})
