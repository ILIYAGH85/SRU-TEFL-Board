import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { start, disk } from '../../local.js'
import { migrate } from '../../server/academic.js'
import { register } from '../../server/auth.js'
import { randomUUID } from 'node:crypto'
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir = await mkdtemp('./.local-test-'),
  db = migrate(),
  password = randomUUID()
await register(db, 'sru_test', password)
Object.assign(db.users[0], { role: 'Course administrator', courses: ['course-1'] })
await disk(dir).write('coursework-v2.json', db)
const s = await start(4892, dir, randomUUID())
const src = await readFile('board.mjs', 'utf8')
assert.ok(src.includes('https://sru-tefl-board.vercel.app'))
await writeFile(
  dir + '/local-test.mjs',
  src.replaceAll('https://sru-tefl-board.vercel.app', 'http://localhost:4892'),
)
let c
async function open(mode) {
  c = new Client({ name: 'test', version: '1' })
  await c.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [dir + '/local-test.mjs'],
      env: {
        SRU_MODE: mode,
        SRU_COURSES: 'course-1',
        SRU_USER: 'sru_test',
        SRU_PASSWORD: password,
        SRU_ARCHIVE: 'yes',
      },
    }),
  )
}
async function call(name, args = {}, fail = false) {
  const r = await c.callTool({ name, arguments: args })
  console.log(name, r.content[0].text.slice(0, 120))
  assert.equal(!!r.isError, fail)
  return JSON.parse(r.content[0].text)
}
try {
  await open('read')
  assert.equal((await c.listTools()).tools.length, 1)
  await c.close()
  await open('draft')
  const a = { title: 'Practice', kind: 'Task', source: 'Class', course: 'course-1' }
  await call('add_item', { ...a, publish: true }, true)
  assert.equal((await call('add_item', a)).publication, 'Draft')
  await c.close()
  await open('publish')
  await call('add_item', a, true)
  await call('add_item', { ...a, course: 'course-2' }, true)
  await call('add_item', { ...a, title: 'Test reminder', kind: 'Announcement', publish: true })
  const x = await call('add_item', {
    ...a,
    title: 'Test reading',
    kind: 'Assignment',
    date: '2027-01-01',
    wording: 'January 1',
    certainty: 'Confirmed',
    publish: true,
  })
  assert.equal(x.time, '')
  const req = {
    id: x.id,
    course: x.course,
    title: x.title,
    version: (await call('list_board')).version,
    archived: true,
  }
  await call('set_archive', { ...req, title: 'wrong' }, true)
  assert.ok((await call('set_archive', req)).archived)
  await call('set_archive', { ...req, archived: false }, true)
  assert.equal(
    (await call('set_archive', { ...req, version: (await call('list_board')).version, archived: false }))
      .archived,
    false,
  )
  console.log('PASS')
} finally {
  await c.close()
  s.close()
  await rm(dir, { recursive: true })
}
