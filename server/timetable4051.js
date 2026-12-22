import { validate } from './academic.js'

// Sunday through Wednesday of the supplied timetable week. No inferred rooms,
// meeting links or teaching end date. Keep the two French series independent.
const weekly = [
  ['sun-fr', 'fr-4051', 'French I', '2026-12-20', '08:00', '10:00'],
  ['mon-al', 'course-0', 'Applied Linguistics', '2026-12-21', '10:00', '12:00'],
  ['mon-sd', 'course-5', 'Speech and Debate', '2026-12-21', '13:30', '15:00'],
  ['tue-fr', 'fr-4051', 'French I', '2026-12-22', '08:00', '10:00'],
  ['tue-fiction', 'course-1', 'Introduction to Fiction', '2026-12-22', '10:00', '12:00'],
  [
    'tue-conversation',
    'course-4',
    'Specialized Conversation on Language Teaching',
    '2026-12-22',
    '13:30',
    '15:30',
  ],
  ['wed-psych', 'course-2', 'Psychology of Language Learning II', '2026-12-23', '10:00', '12:00'],
]
export function applyTimetable(db) {
  if (
    !db.index4051 ||
    db.timetable4051 ||
    db.records.some((x) => x.type === 'Session' && x.semester === 'legacy')
  )
    return db
  const at = '2026-12-21T19:13:48.000Z'
  function insert(id, input, parent = undefined) {
    const after = { ...validate(db, input), id, parent, created: at, updated: at }
    db.records.push(after)
    db.history.unshift({ id, actor: '4051 timetable import', at, after })
  }
  for (const [key, course, title, date, time, end] of weekly) {
    const id = '4051-class-' + key
    const item = {
      type: 'Session',
      course,
      title,
      date,
      time,
      end,
      semester: 'legacy',
      state: 'Scheduled',
      repeat: 'Weekly',
      publication: 'Published',
      visibility: 'Public',
      source: 'Semester 4051 · final weekly timetable supplied by board owner',
      verification: 'Verified',
    }
    insert(id, item)
    if (key === 'mon-al')
      insert(
        id + '-cancel-20261221',
        {
          ...item,
          repeat: 'Once',
          state: 'Cancelled',
          source: 'Course representative · 21 Dec 2026',
          related: '4051-cancel',
        },
        id,
      )
  }
  db.timetable4051 = 1
  db.version += '-weekly'
  return db
}
