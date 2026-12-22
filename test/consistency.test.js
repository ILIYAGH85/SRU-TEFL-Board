import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sample } from '../preview/fixture.js'
import { occurrences, nextClass, partitionWork, ics, reminders } from '../public/domain.js'
import { change, migrate } from '../server/academic.js'
const tue = '2026-12-22',
  at = tue + ' 07:28'
const closure = {
  id: 'close',
  type: 'Announcement',
  semester: 'demo',
  authority: 'Official',
  verification: 'Verified',
  effect: 'Closure',
  effective: tue,
  source: 'Office',
  title: 'Closure',
}
const exception = {
  ...closure,
  id: 'except',
  effect: 'Exception',
  course: 'c1',
  related: 'session-4',
  supersedes: 'close',
}
test('R01 proposed times do not drive countdowns, feeds or alarms', () => {
  const { records } = sample(tue),
    items = occurrences(records, tue, 1)
  assert.equal(items[0].state, 'Uncertain')
  assert.equal(items[0].claimId, 'advisory')
  assert.equal(nextClass(items, at).time, '10:00')
  assert(!ics(items).includes('French I'))
  const manual = ics([items[0]], [24], true)
  assert(manual.includes('STATUS:TENTATIVE') && !manual.includes('VALARM'))
})
test('R02 V05 closure, duplicate, explicit exception, next Tuesday and isolated scope', () => {
  const { records } = sample(tue)
  const view = (...extra) => occurrences([...records, ...extra], tue, 1)
  assert.deepEqual(
    view(closure, closure).map((x) => x.state),
    Array(3).fill('Cancelled'),
  )
  assert.equal(nextClass(view(closure), at), undefined)
  assert.deepEqual(
    view(closure, exception).map((x) => x.state),
    ['Cancelled', 'Scheduled', 'Cancelled'],
  )
  assert.equal(nextClass(view(closure, exception), at).time, '10:00')
  assert.equal(view({ ...closure, group: 'other' })[1].state, 'Scheduled')
  assert.equal(
    occurrences([...records, closure], '2026-12-29', 1).filter((x) => x.state === 'Scheduled').length,
    3,
  )
  assert.equal(view({ ...closure, authority: 'Supporting' })[1].state, 'Uncertain')
})
test('R03 online cancellation cannot settle unknown mode or cancel an in-person session', () => {
  const { records } = sample(tue)
  const rule = { ...closure, effective: '2026-12-21', delivery: 'Online', course: 'c4' }
  const monday = () => occurrences([...records, rule], rule.effective, 1)
  assert.equal(monday()[0].state, 'Uncertain')
  records.find((x) => x.id === 'session-1').mode = 'In person'
  assert.equal(monday()[0].state, 'Scheduled')
  assert.deepEqual([monday()[1].time, monday()[1].end], ['13:30', '15:00'])
})
test('R07 midnight, date-only, tentative, personal progress and overdue are exclusive', () => {
  const { items } = sample(tue)
  const result = partitionWork(
    items,
    (id) => (id === 'review' ? { status: 'Submitted' } : {}),
    '2026-12-24 12:00',
  )
  assert.deepEqual(
    result.map(([k, v]) => [k, v.length]),
    [
      ['Overdue', 1],
      ['Today', 1],
      ['Check the date', 2],
      ['Done', 1],
    ],
  )
  assert.equal(reminders(items, {}, [48], Date.parse('2026-12-22T10:00Z')).length, 1)
})
test('Y course administrator cannot publish verified closures', () => {
  const db = migrate()
  assert.throws(
    () =>
      change(
        db,
        { role: 'Course administrator', courses: ['course-0'] },
        { item: { ...closure, course: 'course-0', semester: 'legacy' } },
      ),
    /Administrator/,
  )
})
