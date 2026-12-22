import materials from './data/materials4051.json' with { type: 'json' }
import { validate } from './academic.js'

const lms = 'https://lms.sru.ac.ir/'
const slot = (id) => lms + 'mod/assign/view.php?id=' + id
const french = 'fr-4051',
  speech = 'course-5',
  psych = 'course-2',
  fiction = 'course-1'
const snapshot = 'SRU LMS · 21 Dec 2026'
const guide = 'Semester guide 4051 · 19 Dec 2026'
const notes = 'Psychology II lecture notes · 19 Dec 2026. LMS template and scenario not verified.'
const original = [
  '13556d58-2aea-4387-b034-e735235cc641',
  'c2786812-e789-4709-9033-7c5794ee811d',
  '77eb7992-e7df-4e56-8339-3c810c1b4e00',
]
// Versioned, deterministic read migration. The next normal board write saves the marker.
// Never reapply over a teacher's later corrections, even after archive or restore.
export function applyIndex(db) {
  if (
    db.index4051 ||
    !original.every((id) =>
      db.records.some((x) => x.id === id && x.semester === 'legacy' && x.type === 'Work'),
    )
  )
    return db
  const at = '2026-12-21T19:01:37.000Z'
  function save(id, fields) {
    const before = db.records.find((x) => x.id === id)
    if (
      before &&
      (before.updated ||
        before.archived ||
        before.visibility === 'Morg' ||
        before.publication !== 'Published')
    )
      return
    const input = {
      semester: 'legacy',
      visibility: 'Public',
      publication: 'Published',
      source: guide,
      verification: 'Unverified',
      ...before,
      ...fields,
    }
    const after = { ...validate(db, input), id, created: before?.created || at, updated: at }
    if (before) db.records[db.records.indexOf(before)] = after
    else db.records.push(after)
    db.history.unshift({ id, actor: 'Semester 4051 index', at, before, after })
  }
  const courses = [
    ['Applied Linguistics', 28754, 'Dr Cheraghi', 'George Yule · The Study of Language, 5th edition'],
    ['Fiction', 28755, 'Dr Mavadat Saeidi', '', 'Introduction to Fiction'],
    [
      'Psychology II',
      28757,
      'Dr Rahimi',
      'Williams, Mercer & Ryan · Exploring Psychology in Language Learning and Teaching',
      'Psychology of Language Learning II',
    ],
    ['Simple Text Translation', 30001],
    ['Specialized Conversation', 28753, '', '', 'Specialized Conversation in Language Teaching'],
    ['Speech and Debate', 28764, 'Soleimani'],
    [
      'French I',
      28756,
      'Dr Nikoubin',
      'Le Nouveau Taxi! 1 · Cahier · Grammaire en dialogues',
      'زبان دوم ۱',
    ],
  ]
  courses.forEach(([title, code, professor, book, aliases], i) =>
    save(i === 6 ? french : 'course-' + i, {
      type: 'Course',
      order: String(i + 1),
      title,
      professor,
      book,
      aliases,
      url: lms + 'course/view.php?id=' + code,
      code: i === 3 ? '4051-1513093-01' : '',
    }),
  )
  const confirmed = {
    certainty: 'Confirmed',
    verification: 'Verified',
    method: 'SRU LMS',
    source: snapshot,
  }
  save(original[0], {
    ...confirmed,
    course: french,
    url: slot(197761),
    body: 'Complete workbook chapters 9–13. Midnight means the start of 26 December in Tehran. Plan to upload on Friday evening, 25 December.',
  })
  save(original[1], {
    ...confirmed,
    course: french,
    url: slot(197717),
    body: 'Complete all non-oral exercises from Lesson 12. Late acceptance is unconfirmed.',
  })
  save(original[2], {
    date: '',
    time: '',
    source: 'Course representative · 21 Dec 2026, 11:08 Tehran',
    certainty: 'Awaiting clarification',
    wording: 'Send outstanding exercises for review today (21 December). No cutoff stated.',
    body: 'Send the remaining Yule Study Questions from chapters 9–14. For chapters 13 and 14, see questions 1–6 on printed pages 181 and 196. Check which chapters you already handed in, especially chapter 12. No official delivery channel was specified.',
  })
  function add(id, type, course, title, body, extra = {}) {
    save('4051-' + id, { type, course, title, body, ...extra })
  }
  const work = { kind: 'Assignment', category: 'Presentation' }
  const upload = {
    ...work,
    ...confirmed,
    source: 'SRU LMS · 19 Dec 2026',
    date: '2027-01-20',
    time: '00:00',
    wording: '00:00 on 30 Dey, at the start of the day. Two attempts per slot.',
  }
  add(
    'group',
    'Work',
    speech,
    'Group presentation files',
    'Upload all files and include every group member’s name.',
    { ...upload, team: 'Group', url: slot(196993) },
  )
  add(
    'mini',
    'Work',
    speech,
    'Mini-speech files',
    'Upload every mini-speech presentation file. This is separate from your speaking date.',
    { ...upload, url: slot(196994) },
  )
  add(
    'video',
    'Work',
    speech,
    'Review the debate video',
    'Write positive and negative academic comments for discussion.',
    { kind: 'Task', category: 'Writing', url: 'https://youtu.be/V2_zXq7nYy4' },
  )
  add('evaluation', 'Material', speech, 'Presentation evaluation', 'Course evaluation form.', {
    resource: 'Other',
    access: 'Public link',
    url: 'https://survey.porsline.ir/s/rB4SUMrm',
  })
  add(
    'scenario',
    'Work',
    psych,
    'Scenario analysis',
    'Check LMS for your group’s scenario and template. Explain the problem, causes and classroom impact. Prioritize a practical solution from a teacher’s perspective using course and scientific sources. Include midterm topics. Prepare a 3–5 minute presentation.',
    {
      ...work,
      source: notes,
      team: 'Group',
      formats: 'PowerPoint and PDF. If virtual, add a narrated MP4 (3–4 minutes).',
      date: '2026-12-29',
      time: '21:00',
      certainty: 'Tentative',
      wording: '8 Dey, 21:00 Tehran · lecture notes only',
    },
  )
  add(
    'interaction',
    'Presentation',
    psych,
    'Scenario discussion',
    'Presentation date from lecture notes. Confirm arrangements on LMS.',
    { source: notes, date: '2026-12-30', progress: 'Planned', related: '4051-scenario', team: 'Group' },
  )
  add(
    'film',
    'Work',
    fiction,
    'Characterization · The Ron Clark Story',
    'Analyze three characters in one paragraph each. Submit an image, PDF or Word document.',
    {
      kind: 'Assignment',
      category: 'Writing',
      date: '2026-12-17',
      certainty: 'Conflicting',
      wording: '17 December · LMS showed 23:59, class message said 23:00.',
      source: 'SRU LMS and course message · December 2026',
      url: slot(196979),
    },
  )
  add(
    'bonus',
    'Announcement',
    fiction,
    'Optional thesis questionnaire',
    'Bonus credit was offered. Check eligibility before sharing your name. No cutoff or amount announced.',
    {
      subject: 'Course',
      source: 'Fiction course update · 19 Dec 2026',
      date: '2026-12-19',
      sourceUrl:
        'https://docs.google.com/forms/d/e/1FAIpQLSe08HV_UIB3x01v3XBmc3A6BUO5O2-lTN1SoFYkbtGrdUOmxA/viewform',
    },
  )
  add(
    'reading',
    'Material',
    fiction,
    'Fiction · Reading guide',
    'Characterization starts on p. 82. The Japanese Quince, p. 99 and Everyday Use, p. 102. Questions on p. 260. Markings do not establish exam coverage.',
    {
      resource: 'Study guide',
      access: 'Metadata only',
      index:
        'Plot p. 48 · Theme p. 114 · Point of view p. 147 · Setting p. 172 · Symbol and allegory p. 193 · Tone p. 227',
    },
  )
  for (const [id, title, body] of [
    ['directions', 'Directions · pp. 36–37', 'Give directions to two locations on one sheet.'],
    [
      'tour',
      'Two-day tour · p. 39',
      'Communiquez, exercise 6. Plan a two-day tour with directions, sights, restaurants and museums.',
    ],
  ])
    add(id, 'Work', french, title, body, {
      kind: 'Task',
      category: 'Exercises',
      source: 'French course recap · 21 Dec 2026',
      wording: 'Earlier exercise recirculated without a new deadline.',
    })
  add(
    'schedule',
    'Announcement',
    french,
    '22 December class still unconfirmed',
    'Check LMS before class. Neither a cancellation nor a revised time has been confirmed. There is no verified notebook deadline.',
    {
      subject: 'Schedule',
      date: '2026-12-21',
      expires: '2026-12-22',
      source: 'French course update · 21 Dec 2026',
    },
  )
  add(
    'cancel',
    'Announcement',
    'course-0',
    '21 December LMS class cancelled',
    'Send outstanding exercises from chapters 9–14 for review. No exact cutoff announced.',
    {
      subject: 'Cancellation',
      source: 'Course representative · 21 Dec 2026',
      date: '2026-12-21',
      expires: '2026-12-21',
      related: original[2],
    },
  )
  const reference = {
    access: 'Metadata only',
    resource: 'PDF',
    source: 'Semester attachment register · December 2026',
  }
  materials.forEach((m, i) =>
    add('pdf-' + i, 'Material', m.course, m.title, m.body, { ...reference, ...m }),
  )
  add(
    'agency',
    'Material',
    psych,
    'Agency and self-regulation',
    'Student study guide. Includes learning strategies and cognitive styles.',
    {
      ...reference,
      origin: 'Student',
      pageCount: '24',
      index:
        'Cases p. 14 · Comparisons pp. 15–16 · Glossary pp. 17–18 · Practice pp. 19–21 · Explanations pp. 22–24',
    },
  )
  add(
    'taxi13',
    'Material',
    french,
    'Lesson 13 · Train tickets',
    'Review time, dates, weekdays and partir. Practise requesting train tickets. Five self-check questions and answers.',
    { ...reference, pageCount: '3' },
  )
  add(
    'translation',
    'Material',
    'course-3',
    'Bilingual reading notes',
    'Curiosity, gossip, the shop and the travelling fair. Start on page 28.',
    { access: 'Metadata only', resource: 'Study guide', source: 'Semester guide · 21 Dec 2026' },
  )
  db.index4051 = 1
  db.version += '-4051'
  return db
}
