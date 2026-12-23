import test from 'node:test'
import assert from 'node:assert/strict'
import { migrate, project, change } from '../server/academic.js'
import { intake } from '../server/import.js'
import {
  clock,
  month,
  week,
  overdue,
  reminders,
  ics,
  instant,
  norm,
  occurrences,
  nextClass,
} from '../public/domain.js'
const root = { name: 'admin', role: 'Superadmin', morg: true, courses: [] }
const guest = { role: 'Guest' }
const sample = {
  type: 'Work',
  course: 'course-0',
  semester: 'legacy',
  kind: 'Assignment',
  title: 'Reading',
  publication: 'Published',
  visibility: 'Public',
}
const event = {
  id: 'a',
  type: 'Session',
  date: '2026-12-21',
  time: '09:00',
  end: '10:00',
  room: 'A',
  until: '2027-01-30',
  repeat: 'Weekly',
}
test('D E: no invented times or deadlines', () => {
  const db = migrate(),
    x = change(db, root, { item: sample })
  assert.equal(x.certainty, 'Unknown')
  assert.deepEqual(reminders([x], {}, [48]), [])
  assert(!ics([x]).includes('VEVENT'))
  const y = { ...sample, certainty: 'Confirmed', date: '2026-12-21', id: 'one' }
  assert(!overdue(y, '2026-12-21 23:59'))
  assert(overdue(y, '2026-12-22 00:00'))
  assert(ics([y]).includes('VALUE=DATE:20261221'))
  assert(!overdue({ ...y, certainty: 'Conflicting' }, '2027-01-01 12:00'))
  assert.throws(() => change(db, root, { item: { ...sample, date: '2026-02-29' } }))
})
test('F: extension changes reminder and preserves evidence', () => {
  const db = migrate(),
    item = { ...sample, date: '2026-12-21', time: '00:00', certainty: 'Confirmed', source: 'notice 1' }
  const x = change(db, root, { item })
  const now = instant('2026-12-20', '01:00')
  assert.equal(reminders([x], {}, [48, 24], now)[0].interval, 24)
  const y = change(db, root, {
    id: x.id,
    item: { ...item, date: '2026-12-29', certainty: 'Extended', source: 'notice 2' },
  })
  assert.equal(reminders([y], {}, [48, 24], now).length, 0)
  assert.equal(db.history[0].before.source, 'notice 1')
  assert.equal(project(db, guest).items.length, 1)
  assert.equal(project(db, guest).changes[0].previous, '2026-12-21')
})
test('G H I J K: corrections, repeats, source scope and review', () => {
  const db = migrate()
  const c = db.records[1]
  c.code = 'LING'
  change(db, root, {
    item: {
      type: 'Source',
      title: 'Source',
      semester: 'legacy',
      course: c.id,
      chat: '44',
      sender: '22',
      allowed: 'Work',
      authority: 'Official',
      automatic: true,
      enabled: true,
    },
  })
  const msg = {
    chat: '44',
    sender: '22',
    course: c.id,
    message: '88',
    text: 'TEFL|LING|Assignment|Essay|2026-12-24|13:00',
  }
  for (let i = 0; i < 5; i++) intake(db, root, msg, true)
  assert.equal(db.queue.length, 1)
  assert.equal(db.queue[0].duplicates, 0)
  assert.equal(project(db, guest).items.length, 1)
  assert.equal(intake(db, root, { ...msg, text: msg.text.replace('24', '25') }, true).conflict, true)
  assert.equal(intake(db, root, { ...msg, text: 'شوخی امتحان لغو شد' }).state, 'Pending')
  assert.equal(
    intake(
      db,
      root,
      { ...msg, message: '89', course: 'course-1', text: 'TEFL|LING|Assignment|Study|unknown' },
      true,
    ).state,
    'Pending',
  )
  assert.equal(
    intake(db, root, { ...msg, message: '90', text: 'TEFL|LING|Assignment|Revision|unknown' }).state,
    'Pending',
  )
  assert.equal(project(db, guest).items.length, 1)
  assert(!JSON.stringify(project(db, guest)).includes('شوخی'))
  assert.throws(() => intake(db, root, { ...msg, sender: '00' }, true))
})
test('L M: one Monday cancellation, move, holiday and next class', () => {
  const rows = occurrences(
    [
      event,
      { ...event, id: 'b', parent: 'a', state: 'Cancelled' },
      { ...event, id: 'c', parent: 'a', room: 'B', date: '2026-12-28' },
    ],
    event.date,
    21,
  )
  assert.equal(rows.length, 3)
  assert.equal(rows[2].room, 'A')
  assert.equal(nextClass(rows, '2026-12-21 08:00').room, 'B')
  assert.equal(nextClass(rows, '2026-12-28 09:50').id, 'c')
  assert.equal(nextClass(rows, '2026-12-28 10:00').id, 'a')
  assert.equal(
    occurrences(
      [event, { type: 'Session', id: 'h', state: 'Holiday', date: event.date }],
      event.date,
      1,
    )[0].state,
    'Cancelled',
  )
  assert.equal(occurrences([{ ...event, repeat: 'Fortnightly' }], event.date, 21).length, 2)
})
test('N O: Tehran, Persian leap year, Nowruz and Saturday', () => {
  assert.equal(month('2025-03-20', 'persian').length, 30)
  assert.equal(month('2025-03-21', 'persian')[0], '2025-03-21')
  assert.equal(month('2026-03-20', 'persian').length, 29)
  assert.equal(month('2024-02-01', 'gregory').length, 29)
  assert.equal(week('2026-12-21'), '2026-12-19')
  assert.equal(clock(new Date('2026-12-20T20:30:00Z')).slice(0, 16), '2026-12-21 00:00')
  assert.equal(new Date(instant('2026-12-21', '00:00')).toISOString(), '2026-12-20T20:30:00.000Z')
  assert.equal(norm('ي ك‌۱۲٣'), 'ی ک 123')
})
test('P Y: private scope and least privilege', () => {
  const db = migrate(),
    x = change(db, root, { item: { ...sample, title: 'Restricted title', visibility: 'Morg' } })
  for (const u of [
    guest,
    { role: 'Student' },
    { role: 'Administrator' },
    { role: 'Course administrator', courses: ['course-0'] },
  ]) {
    assert(!JSON.stringify(project(db, u)).includes('Restricted title'))
    assert.throws(() => change(db, u, { id: x.id, action: 'archive' }))
  }
  assert.equal(project(db, { role: 'Student', morg: true }).items.length, 1)
  assert.throws(() =>
    change(db, { role: 'Course administrator', courses: ['course-1'] }, { item: sample }),
  )
  assert.throws(() => change(db, root, { item: { ...sample, url: 'https://t.me/c/124/21' } }))
})
test('Q R W: migration, archive, restore, semester rollover', () => {
  const old = {
    version: 'old',
    items: [
      {
        ...sample,
        id: 'original',
        course: 'Fiction',
        category: 'Reading',
        date: '2026-12-21',
        body: 'https://example.org',
      },
    ],
  }
  const db = migrate(old)
  assert.equal(migrate(db), db)
  const [x] = project(db, guest).items
  for (const key of Object.keys(old.items[0])) assert.equal(x[key], old.items[0][key])
  change(db, root, { action: 'archive', id: x.id })
  assert.equal(project(db, guest).items.length, 0)
  change(db, root, { action: 'restore', id: x.id })
  const term = change(db, root, {
    item: { type: 'Semester', title: 'Next', active: true, publication: 'Published' },
    copy: 'legacy',
  })
  assert.equal(db.records.filter((x) => x.semester === term.id).length, 6)
  assert.equal(project(db, guest).items[0].id, 'original')
  assert.equal(db.records.filter((x) => x.active).length, 1)
})
test('Single and future series edits retain history and recurrence boundaries', () => {
  const db = migrate(),
    course = 'course-0'
  const original = change(db, root, {
    item: {
      ...event,
      course,
      title: 'Seminar',
      semester: 'legacy',
      state: 'Scheduled',
      publication: 'Published',
    },
  })
  const move = change(db, root, {
    id: original.id,
    scope: 'This occurrence',
    occurrence: '2026-12-28',
    item: { ...original, state: 'Room changed', room: 'C' },
  })
  assert.equal(move.parent, original.id)
  const split = change(db, root, {
    id: original.id,
    scope: 'All future occurrences',
    occurrence: '2027-01-04',
    item: { ...original, room: 'D' },
  })
  const days = occurrences(project(db, guest).records, event.date, 28)
  assert.deepEqual(
    days.map((x) => x.room),
    ['A', 'C', 'D', 'D'],
  )
  assert.notEqual(split.id, original.id)
})
test('X: a public Telegram permalink is permitted, invitation links are blocked', () => {
  const db = migrate()
  const item = { ...sample, sourceUrl: 'https://t.me/example_channel/1234' }
  change(db, root, { item })
  assert.equal(project(db, guest).records.at(-1).sourceUrl, item.sourceUrl)
  assert.throws(() => change(db, root, { item: { ...sample, sourceUrl: 'https://t.me/+example' } }))
})
test('Web calendar lines fold by UTF-8 byte count and exact times use UTC', () => {
  const content = ics([{ ...event, title: 'آموزش زبان انگلیسی '.repeat(12) }])
  assert(content.includes('DTSTART:20261221T053000Z'))
  assert(content.split('\r\n').every((line) => Buffer.byteLength(line) <= 75))
})
test('Manual export preserves unconfirmed dates without alarms, feed stays confirmed only', () => {
  const item = { ...sample, id: 'item', date: '2026-12-21', time: '22:00', certainty: 'Unknown' }
  const file = ics([item], [24], true)
  assert.match(file, /STATUS:TENTATIVE/)
  assert.match(file, /DTSTART:20261221T183000Z/)
  assert(!file.includes('VALARM'))
  assert(!ics([item]).includes('VEVENT'))
  assert(!ics([{ ...item, certainty: 'Cancelled' }], [], true).includes('VEVENT'))
})
