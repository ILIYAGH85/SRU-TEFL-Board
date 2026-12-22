import { shift, today, week } from '../public/domain.js'
export function sample(d = today()) {
  const records = []
  const add = (type, id, title, fields = {}) =>
    records.push({
      id,
      type,
      title,
      semester: 'demo',
      visibility: 'Public',
      publication: 'Published',
      source: 'Sample · course office',
      verification: 'Verified',
      updated: d + 'T00:00:00Z',
      ...fields,
    })
  add('Semester', 'demo', '4051', { active: true, semester: undefined })
  const names = [
    'French I',
    'Introduction to Fiction',
    'Specialized Conversation on Language Teaching',
    'Speech and Debate',
    'Applied Linguistics',
    'Psychology of Language Learning II',
  ]
  names.forEach((name, i) => add('Course', 'c' + i, name, { order: String(i + 1) }))
  const schedule = [
    [1, 0, '08:00', '10:00'],
    [2, 4, '10:00', '12:00'],
    [2, 3, '13:30', '15:00'],
    [3, 0, '08:00', '10:00'],
    [3, 1, '10:00', '12:00'],
    [3, 2, '13:30', '15:30'],
    [4, 5, '10:00', '12:00'],
  ]
  schedule.forEach(([day, i, time, end], j) =>
    add('Session', 'session-' + j, names[i], {
      course: 'c' + i,
      date: shift(week(d), day - 7),
      time,
      end,
      repeat: 'Weekly',
      state: 'Scheduled',
    }),
  )
  const tue = shift(week(d), 3)
  add('Announcement', 'advisory', 'French I · start time awaiting confirmation', {
    course: 'c0',
    date: shift(tue, -1),
    expires: tue,
    subject: 'Schedule',
    verification: 'Unverified',
    body: 'The 08:00 start is under review. Check with the course office before travelling.',
    related: 'session-3',
    effect: 'Uncertain',
    effective: tue,
  })
  add('Work', 'review', 'Review the dialogue', {
    course: 'c0',
    category: 'Exercises',
    kind: 'Task',
    date: shift(d, -1),
    time: '18:00',
    certainty: 'Confirmed',
    body: 'Review the dialogue and mark unfamiliar expressions.',
  })
  add('Work', 'reading', 'Compare two short stories', {
    course: 'c1',
    kind: 'Assignment',
    date: shift(d, 1),
    time: '00:00',
    certainty: 'Confirmed',
    category: 'Writing',
    effort: '60',
  })
  add('Work', 'questions', 'Prepare discussion questions', {
    course: 'c3',
    kind: 'Task',
    date: shift(d, 2),
    certainty: 'Confirmed',
    category: 'Reading',
  })
  add('Work', 'plan', 'Outline the group presentation', {
    course: 'c5',
    kind: 'Assignment',
    category: 'Presentation',
    certainty: 'Tentative',
    date: shift(d, 3),
  })
  add('Work', 'notes', 'تمرین واژگان · Vocabulary notes', {
    course: 'c0',
    category: 'Reading',
    kind: 'Task',
    certainty: 'Unknown',
  })
  add('Material', 'guide', 'Reading guide', {
    course: 'c1',
    resource: 'Study guide',
    access: 'Metadata only',
    pageCount: '8',
  })
  add('Presentation', 'talk', 'Group discussion', {
    course: 'c3',
    date: shift(d, 4),
    progress: 'Planned',
    team: 'Group',
  })
  return {
    records,
    version: 'preview-' + d,
    preview: true,
    calendar: true,
    registration: false,
    webhook: false,
    admin: false,
    changes: [],
    users: [],
    queue: [],
    audit: [],
    account: { role: 'Guest', name: '' },
    items: records.filter((x) => x.type === 'Work'),
    courses: names,
  }
}
