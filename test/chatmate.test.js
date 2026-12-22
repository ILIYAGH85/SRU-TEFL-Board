import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { start } from '../local.js'
import { chatmate } from '../server/import.js'
import { migrate } from '../server/academic.js'
const item = {
  kind: 'Assignment',
  course: 'course-1',
  title: 'Reading ۲',
  evidence: 'Course representative',
  wording: 'Before next class',
}
const batch = (...items) => ({ semester: 'legacy', items })
test('ChatMate validates roles, scope, private links and deadline evidence', () => {
  const u = { role: 'Course administrator', courses: ['course-1'] }
  for (const fields of [
    { course: 'course-0' },
    { time: '12:00' },
    { date: '2026-02-29' },
    { date: '2027-01-01', wording: undefined },
    { evidence: 'https://t.me/c/123/4' },
    { publication: 'Published' },
    { kind: 'Session' },
    { body: '@someone' },
  ])
    assert.throws(() => chatmate(migrate(), u, batch({ ...item, ...fields })))
  assert.throws(() => chatmate(migrate(), { role: 'Student' }, batch(item)))
  assert.throws(() => chatmate(migrate(), u, { semester: 'old', items: [item] }))
})
test('ChatMate handoff is atomic, review-only, duplicate-aware and preserves corrections', async (t) => {
  const dir = await mkdtemp(tmpdir() + '/sru-chatmate-'),
    password = randomUUID(),
    server = await start(4893, dir, password)
  t.after(async () => {
    server.close()
    await rm(dir, { recursive: true, force: true })
  })
  const origin = 'http://localhost:4893'
  async function call(cookie = '', body = undefined, status = 200) {
    const r = await fetch(origin + '/api/board', {
      method: body ? 'POST' : 'GET',
      headers: { origin, cookie, 'X-TEFL': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await r.json()
    assert.equal(r.status, status, data.error)
    return r.headers.get('set-cookie')?.split(';')[0] || data
  }
  const admin = await call('', { action: 'login', username: 'admin', password })
  const d = await call(admin)
  const post = (...items) => ({ action: 'chatmate', version: d.version, batch: batch(...items) })
  await call('', post(item), 401)
  await call(admin, post(item, { ...item, course: 'missing' }), 403)
  assert.equal((await call(admin)).queue.length, 0)
  const a = await call(
    admin,
    post(
      item,
      { ...item, title: 'Reading 2' },
      { ...item, date: '2027-02-01', wording: 'February 1' },
      {
        kind: 'Material',
        title: 'Handout',
        course: item.course,
        evidence: 'Course files',
        attachment: 'Handout.pdf',
      },
      { kind: 'Announcement', title: 'News', course: item.course, evidence: 'Class notice' },
    ),
  )
  assert.deepEqual(a.records, d.records)
  assert.equal(a.queue.length, 4)
  assert.equal(a.queue[3].duplicates, 1)
  assert.equal(a.queue[3].proposal.certainty, 'Awaiting clarification')
  assert.equal(a.queue[2].proposal.time, '')
  assert.equal(a.queue[2].conflict, true)
  assert.equal(a.queue[1].proposal.access, 'Metadata only')
  assert.ok(
    a.queue.every((x) => x.state === 'Pending' && !x.verified && x.proposal.publication === 'Draft'),
  )
  await call(admin, post(item), 409)
  const guest = await call()
  assert.equal(guest.queue.length, 0)
  assert.ok(!JSON.stringify(guest).includes('Handout.pdf'))
})
