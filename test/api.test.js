import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { start } from '../local.js'
test('HTTP permissions, independent account sync, concurrency, imports, history and rollback', async (t) => {
  const dir = await mkdtemp(tmpdir() + '/tefl-')
  const origin = 'http://localhost:4348',
    password = randomUUID(),
    hook = randomUUID()
  const server = await start(4348, dir, password, hook)
  t.after(async () => {
    server.close()
    await rm(dir, { recursive: true, force: true })
  })
  async function call(cookie = '', body, expected = 200, extra = {}) {
    const r = await fetch(origin + '/api/board', {
      method: body ? 'POST' : 'GET',
      headers: { origin, cookie, 'Content-Type': 'application/json', 'X-TEFL': '1', ...extra },
      body: JSON.stringify(body),
    })
    const data = await r.json()
    assert.equal(r.status, expected, data.error)
    return r.headers.get('set-cookie')?.split(';')[0] || data
  }
  const admin = await call('', { action: 'login', username: 'admin', password })
  const a = await call('', { action: 'register', username: 'test_a', password })
  const b = await call('', { action: 'register', username: 'test_b', password })
  const profile = { p: { sample: { notes: 'personal-only' } }, prefs: {}, filters: {} }
  await call(a, { action: 'personal', version: 'empty', profile })
  await call(a, { action: 'personal', version: 'empty', profile }, 409)
  assert.equal((await call(b, { action: 'personal' })).profile, undefined)
  assert.equal((await call(admin, { action: 'personal', username: 'test_a' })).profile, undefined)
  await call(a, { action: 'permissions', role: 'Superadmin' }, 403)
  await call('', { action: 'save' }, 401)
  await call(admin, { action: 'save' }, 403, { origin: 'https://example.org' })
  let db = await call(admin)
  assert.equal(db.account.role, 'Superadmin')
  const item = {
    type: 'Work',
    course: 'course-0',
    semester: 'legacy',
    kind: 'Task',
    title: 'Test item',
    publication: 'Published',
  }
  db = await call(admin, { action: 'save', item, version: db.version })
  const id = db.items[0].id
  await call(admin, { action: 'save', item, version: 'empty' }, 409)
  db = await call(admin, {
    action: 'save',
    id,
    item: { ...item, body: 'revision' },
    version: db.version,
  })
  db = await call(admin, { action: 'archive', id, version: db.version })
  assert.equal((await call()).items.length, 0)
  db = await call(admin, { action: 'restore', id, version: db.version })
  assert.equal((await call()).items[0].body, 'revision')
  db = await call(admin, {
    action: 'permissions',
    name: 'test_a',
    role: 'Course administrator',
    courses: ['course-0'],
    version: db.version,
  })
  assert.equal((await call(a)).account.role, 'Guest')
  const scoped = await call('', { action: 'login', username: 'test_a', password })
  await call(scoped, { action: 'save', item: { ...item, course: 'course-1' }, version: db.version }, 403)
  await call(scoped, { action: 'save', item: { ...item, visibility: 'Morg' }, version: db.version }, 403)
  db = await call(admin, {
    action: 'import',
    messages: [{ text: 'تکلیف فردا', course: 'course-0' }],
    version: db.version,
  })
  assert.equal((await call()).queue.length, 0)
  assert.equal(db.queue[0].ambiguous, true)
  await call('', { message: { chat: { id: 8 }, from: { id: 9 }, text: 'Unverified' } }, 403, {
    'X-Telegram-Bot-Api-Secret-Token': hook,
  })
  db = await call(admin, {
    action: 'save',
    item: { ...item, title: 'Public event', certainty: 'Confirmed', date: '2027-01-20' },
    version: db.version,
  })
  await call(admin, {
    action: 'save',
    item: {
      ...item,
      title: 'Private event',
      certainty: 'Confirmed',
      date: '2027-01-20',
      visibility: 'Morg',
    },
    version: db.version,
  })
  const calendar = await (
    await fetch(origin + '/api/board?calendar=1', { headers: { cookie: admin } })
  ).text()
  assert(calendar.includes('Public event') && !calendar.includes('Private event'))
  assert(!JSON.stringify(await call()).includes('epoch'))
})
test('Webhook authorization, structured publication, duplicate delivery and draft imports', async (t) => {
  const dir = await mkdtemp(tmpdir() + '/tefl-'),
    password = randomUUID(),
    hook = randomUUID()
  const origin = 'http://localhost:4349',
    server = await start(4349, dir, password, hook)
  t.after(async () => {
    server.close()
    await rm(dir, { recursive: true, force: true })
  })
  const post = (body, headers) =>
    fetch(origin + '/api/board', {
      method: 'POST',
      headers: { origin, 'Content-Type': 'application/json', 'X-TEFL': '1', ...headers },
      body: JSON.stringify(body),
    })
  const cookie = (await post({ action: 'login', username: 'admin', password })).headers
    .get('set-cookie')
    .split(';')[0]
  const read = async () => (await fetch(origin + '/api/board', { headers: { cookie } })).json()
  let db = await read()
  const c = db.records.find((x) => x.id === 'course-0')
  db = await (
    await post(
      { action: 'save', id: c.id, item: { ...c, code: 'APPL' }, version: db.version },
      { cookie },
    )
  ).json()
  await (
    await post(
      {
        action: 'save',
        item: {
          title: 'Class',
          type: 'Source',
          chat: '55',
          sender: '88',
          course: c.id,
          semester: 'legacy',
          enabled: true,
          automatic: true,
          authority: 'Official',
          allowed: 'Work',
        },
        version: db.version,
      },
      { cookie },
    )
  ).json()
  const msg = {
    message: {
      message_id: 22,
      from: { id: 88 },
      chat: { id: 55 },
      text: 'TEFL|APPL|Task|Chapter review|unknown',
    },
  }
  const signature = { 'X-Telegram-Bot-Api-Secret-Token': hook }
  for (let i = 0; i < 5; i++) assert.equal((await post(msg, signature)).status, 200)
  db = await read()
  assert.equal(db.items.length, 1)
  assert.equal(db.queue[0].duplicates, 4)
  assert.equal(db.items[0].certainty, 'Unknown')
  const status = await (await post({ action: 'probe' }, { cookie })).json()
  assert(status.received)
  const item = {
    type: 'Work',
    kind: 'Assignment',
    course: c.id,
    semester: 'legacy',
    title: 'Import',
    publication: 'Published',
  }
  const draft = await (
    await post({ action: 'drafts', version: db.version, rows: [item] }, { cookie })
  ).json()
  assert.equal(draft.records.at(-1).publication, 'Draft')
  const archived = await (
    await post(
      { action: 'batch', operation: 'archive', ids: [draft.records.at(-1).id], version: draft.version },
      { cookie },
    )
  ).json()
  assert.equal(archived.records.at(-1).archived, true)
})
