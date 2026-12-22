import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyIndex } from '../server/index4051.js'
import { migrate, project } from '../server/academic.js'
import { ics } from '../public/domain.js'
const ids = [
  '13556d58-2aea-4387-b034-e735235cc641',
  'c2786812-e789-4709-9033-7c5794ee811d',
  '77eb7992-e7df-4e56-8339-3c810c1b4e00',
]
function baseline() {
  return migrate({
    version: 'v1',
    items: ids.map((id, i) => ({
      id,
      kind: 'Task',
      title: 'Exercise ' + i,
      course: i === 2 ? 'Applied Linguistics' : 'Specialized Conversation',
      date: ['2026-12-26', '2026-12-20', '2026-12-21'][i],
      time: i ? '22:00' : '00:00',
    })),
  })
}
test('4051 import preserves IDs, corrects course and dates, keeps sources separate from personal data', () => {
  const db = applyIndex(baseline())
  const view = project(db, { role: 'Guest' })
  assert.equal(view.courses.length, 7)
  assert.equal(view.items.length, 10)
  const [cahier, lesson, yule] = ids.map((id) => view.items.find((x) => x.id === id))
  assert.equal(cahier.course, 'French I')
  assert.equal(lesson.course, 'French I')
  assert.equal(cahier.time, '00:00')
  assert.equal(yule.date, '')
  assert.equal(yule.time, '')
  assert(!ics([yule], [], true).includes('VEVENT'))
  assert.equal(db.history.find((x) => x.id === yule.id).before.time, '22:00')
  assert.equal(view.items.find((x) => x.id === '4051-scenario').certainty, 'Tentative')
  assert(
    !/Iliya|Morg|t\.me|ble\.ir|submitted for grading|message ID/i.test(JSON.stringify(view.records)),
  )
  const count = db.records.length
  db.records.find((x) => x.id === cahier.id).archived = true
  applyIndex(db)
  assert.equal(db.records.length, count)
  assert(!project(db, { role: 'Guest' }).items.some((x) => x.id === cahier.id))
})
test('4051 import skips unrelated boards and preserves newer staff edits', () => {
  const blank = migrate()
  assert.deepEqual(applyIndex(blank), migrate())
  const db = baseline()
  const task = db.records.find((x) => x.id === ids[2])
  task.updated = '2026-12-22T00:00:00Z'
  applyIndex(db)
  assert.equal(db.records.find((x) => x.id === task.id).time, '22:00')
})

import { applyTimetable } from '../server/timetable4051.js'
import { occurrences, nextClass, validSession } from '../public/domain.js'
test('4051 timetable: six courses, seven sessions, 810 minutes, one cancellation', () => {
  const db = applyTimetable(applyIndex(baseline()))
  applyTimetable(db)
  const records = project(db, { role: 'Guest' }).records
  const initial = occurrences(records, '2026-12-19', 7)
  assert.equal(initial.length, 7)
  assert.equal(initial.filter(validSession).length, 5)
  assert.equal(initial.filter((x) => x.state === 'Cancelled').length, 1)
  assert.equal(initial.find((x) => x.date === '2026-12-22' && x.time === '08:00').state, 'Uncertain')
  assert.equal(nextClass(initial, '2026-12-21 09:30').title, 'Speech and Debate')
  const week = occurrences(records, '2026-12-26', 7)
  assert.equal(new Set(week.map((x) => x.course)).size, 6)
  assert.deepEqual(
    week.map((x) => x.date.slice(8) + ' ' + x.time + '-' + x.end),
    [
      '27 08:00-10:00',
      '28 10:00-12:00',
      '28 13:30-15:00',
      '29 08:00-10:00',
      '29 10:00-12:00',
      '29 13:30-15:30',
      '30 10:00-12:00',
    ],
  )
  const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
  assert.equal(
    week.filter(validSession).reduce((total, x) => total + minutes(x.end) - minutes(x.time), 0),
    810,
  )
  const term = records.find((x) => x.id === 'legacy')
  term.until = '2026-12-28'
  assert.equal(occurrences(records, '2026-12-26', 7).length, 3)
  term.until = ''
  term.active = false
  assert.equal(occurrences(records, '2027-01-02', 7).length, 0)
})
