import { ics, occurrences, shift, today } from '../public/domain.js'
import { visible } from './academic.js'
export function publicCalendar(db) {
  const guest = { role: 'Guest' }
  const term = db.records.find((x) => x.type === 'Semester' && x.active && visible(db, guest, x))
  if (!term) return ics([])
  const rows = db.records.filter((x) => x.semester === term.id && visible(db, guest, x))
  const events = rows.filter(
    (x) => x.type === 'Work' || (x.type === 'Presentation' && x.progress !== 'Cancelled'),
  )
  return ics([
    ...events,
    ...occurrences([term, ...rows], shift(today(), -30), 396).filter(
      (x) => x.until || x.repeat !== 'Weekly' || term.until || x.date <= shift(today(), 14),
    ),
  ])
}
