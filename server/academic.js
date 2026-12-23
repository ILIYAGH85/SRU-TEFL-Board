import { categories, choices, dates, flags, initial, long, schemaFor, types } from '../public/model.js'
import { today, shift, distance } from '../public/domain.js'
import { ensure, revision } from './store.js'
export function migrate(db = { items: [], version: 'empty' }) {
  if (db.schema === 2) return db
  ensure(!db.schema && Array.isArray(db.items), 'Unknown schema', 503)
  const names = [...new Set([...initial, ...db.items.map((x) => x.course)])]
  const courses = names.map((title, i) => ({
    id: 'course-' + i,
    type: 'Course',
    title,
    order: String(i + 1),
    semester: 'legacy',
    publication: 'Published',
  }))
  return {
    ...db,
    schema: 2,
    history: [],
    queue: [],
    users: [],
    records: [
      { id: 'legacy', type: 'Semester', title: '4051', active: true, publication: 'Published' },
      ...courses,
      ...db.items.map((x) => ({
        ...x,
        type: 'Work',
        course: courses.find((c) => c.title === x.course).id,
        semester: 'legacy',
        certainty: 'Unknown',
        verification: 'Unverified',
        publication: 'Published',
      })),
    ],
  }
}
export const manager = (u) => ['Administrator', 'Superadmin'].includes(u.role)
export const staff = (u) => manager(u) || u.role === 'Course administrator'
export const morg = (u) => u.morg === true
export const live = (x) =>
  !x.archived &&
  (x.publication === 'Published' || (x.publication === 'Scheduled' && x.release && x.release <= today()))
export function allowed(u, x) {
  if (x.visibility === 'Morg' && !morg(u)) return false
  if (x.type === 'Source') return u.role === 'Superadmin'
  return (
    manager(u) || (staff(u) && !['Semester', 'Course'].includes(x.type) && u.courses.includes(x.course))
  )
}
export function visible(db, u, x) {
  if (x.type === 'Source' || (x.visibility === 'Morg' && !morg(u)) || !live(x)) return false
  if (x.semester && !db.records.some((y) => y.id === x.semester && live(y))) return false
  if (
    x.parent &&
    !db.records.some(
      (y) => y.id === x.parent && live(y) && (!y.visibility || y.visibility !== 'Morg' || morg(u)),
    )
  )
    return false
  if (x.course && !db.records.some((y) => y.id === x.course && live(y))) return false
  return true
}
export function project(db, u) {
  const records = db.records.filter((x) => allowed(u, x) || visible(db, u, x))
  const accessible = (id) => records.find((x) => x.id === id)
  const changes = db.history.flatMap((h) => {
    const current = accessible(h.id)
    if (!current) return []
    if (allowed(u, current) && allowed(u, h.after) && (!h.before || allowed(u, h.before))) return [h]
    if (!visible(db, u, current) || !visible(db, u, h.after)) return []
    return [
      {
        id: h.id,
        at: h.at,
        date: h.after.date,
        time: h.after.time,
        previous: h.before && visible(db, u, h.before) ? h.before.date : undefined,
        previousTime: h.before && visible(db, u, h.before) ? h.before.time : undefined,
      },
    ]
  })
  const admin = staff(u)
  const safeRecords = records.map((x) => {
    if (allowed(u, x)) return x
    const safe = { ...x }
    delete safe.reason
    return safe
  })
  return {
    records: safeRecords,
    version: db.version,
    admin,
    changes,
    queue: admin
      ? db.queue.filter((x) => manager(u) || (!x.outsideScope && u.courses.includes(x.course)))
      : [],
    account: u,
    users:
      u.role === 'Superadmin'
        ? db.users.map((user) => ({
            name: user.name,
            role: user.role,
            courses: user.courses,
            morg: user.morg,
            disabled: user.disabled,
          }))
        : [],
    items: safeRecords
      .filter((x) => x.type === 'Work' && visible(db, u, x))
      .map((x) => ({ ...x, course: accessible(x.course)?.title })),
    categories,
    courses: records.filter((x) => x.type === 'Course' && live(x)).map((x) => x.title),
  }
}
function publicLink(value) {
  let url
  try {
    url = new URL(value)
  } catch {
    return false
  }
  return (
    url.protocol === 'https:' &&
    !url.username &&
    !url.password &&
    !/(^|\.)((t|telegram)\.me|telegram\.dog)$/i.test(url.hostname)
  )
}
export function validate(db, input) {
  ensure(input && types.includes(input.type))
  const x = { type: input.type }
  for (const k of schemaFor(x.type)) {
    const v = input[k]
    if (flags.includes(k)) {
      x[k] = v === true
      continue
    }
    if (!v) {
      x[k] = ''
      continue
    }
    ensure(typeof v === 'string' && v.length <= (long.includes(k) ? 8000 : 500), 'Invalid field: ' + k)
    if (choices[k]) ensure(choices[k].includes(v))
    if (dates.includes(k))
      ensure(
        /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && shift(v, 0) === v,
        'Invalid date',
      )
    if (['time', 'end'].includes(k)) ensure(/^([01]\d|2[0-3]):[0-5]\d$/.test(v), 'Invalid time')
    if (['url', 'sourceUrl', 'meeting', 'attachment'].includes(k))
      ensure(
        publicLink(v) ||
          (k === 'sourceUrl' && /^https:\/\/t\.me\/[a-zA-Z][a-zA-Z0-9_]{4,31}\/[1-9]\d*$/.test(v)),
        'Only public HTTPS links. Use source descriptions for restricted messages.',
      )
    if (['effort', 'pageCount', 'order', 'duration'].includes(k)) ensure(/^\d{1,6}$/.test(v))
    x[k] = v.trim()
  }
  ensure(x.title && x.title.length <= 160, 'Title required')
  if (x.type !== 'Semester')
    ensure(
      db.records.some((y) => y.type === 'Semester' && y.id === x.semester),
      'Select semester',
    )
  if (
    ('course' in x && !(x.type === 'Session' && x.state === 'Holiday') && !['Announcement', 'Source'].includes(x.type)) ||
    x.course
  )
    ensure(
      db.records.some((y) => y.type === 'Course' && y.semester === x.semester && y.id === x.course),
      'Select course',
    )
  if (x.related)
    ensure(
      db.records.some(
        (y) =>
          y.id === x.related &&
          y.semester === x.semester &&
          y.type !== 'Source' &&
          y.visibility !== 'Morg',
      ),
    )
  if (['Semester', 'Course'].includes(x.type)) x.visibility = 'Public'
  if (x.type === 'Source') {
    ensure(
      !x.automatic || (['Official', 'Representative'].includes(x.authority) && x.allowed === 'Work'),
      'Automatic publishing requires a trusted Work source',
    )
    ensure(x.chat && x.sender && x.allowed && x.authority, 'Missing source scope')
    ensure(x.course || (x.chat === '-1003081974531' && ['105', '106'].includes(x.thread) && !x.automatic && x.authority === 'Unverified'), 'Select course')
    return x
  }
  x.publication ||= 'Draft'
  ensure(x.publication !== 'Scheduled' || x.release, 'Publish date required')
  if (x.type === 'Announcement' && x.effect && x.effect !== 'None') {
    ensure(x.effective && x.source, 'Affected date and source required')
    if (x.related)
      ensure(
        db.records.some((r) => r.type === 'Session' && r.id === x.related && r.course === x.course),
        'Choose a matching session',
      )
    if (x.effect === 'Exception')
      ensure(
        x.related &&
          db.records.some(
            (r) =>
              r.id === x.supersedes &&
              r.effect === 'Closure' &&
              r.semester === x.semester &&
              r.effective === x.effective &&
              (!r.course || r.course === x.course),
          ),
        'Select the affected session and closure',
      )
  }
  if (x.type === 'Work') {
    ensure(x.kind, 'Choose Task or Assignment')
    x.category ||= 'Other'
    x.certainty ||= 'Unknown'
    ensure(
      !['Confirmed', 'Extended'].includes(x.certainty) ||
        (x.date && !['Approximate', 'Relative', 'Open ended'].includes(x.deadlineMode)),
      'Confirmed deadline requires a date',
    )
  }
  if (x.visibility !== 'Morg' && x.publication !== 'Draft')
    ensure(
      !Object.values(x).some(
        (v) => typeof v === 'string' && /(?:t|telegram)\.me\/(?:c\/|joinchat\/|\+)/i.test(v),
      ),
      'Remove private links',
    )
  if (x.type === 'Material' && x.access !== 'Public link') ensure(!x.url, 'Remove restricted link')
  if (x.publication !== 'Draft') {
    ensure(!x.time || x.date, 'Date required for time')
    if (x.type === 'Session') {
      ensure(
        x.date &&
          (['Cancelled', 'Holiday', 'Postponed'].includes(x.state) ||
            (x.end && x.time && x.end > x.time)),
        'Check class date and times',
      )
      if (['Weekly', 'Fortnightly'].includes(x.repeat))
        ensure((x.until || x.repeat === 'Weekly') && x.state !== 'Holiday', 'Set recurrence end')
    }
  }
  if (x.until && x.date) ensure(x.until >= x.date)
  if (x.type === 'Semester' && x.active) ensure(x.publication === 'Published')
  return x
}
function record(db, u, before, after) {
  const at = new Date().toISOString()
  after.updated = at
  after.created = before?.created || at
  if (before) db.records[db.records.indexOf(before)] = after
  else db.records.push(after)
  db.history.unshift({ id: after.id, actor: u.name, at, before, after })
  return after
}
export function change(
  db,
  u,
  {
    action = 'save',
    id = undefined,
    item,
    scope = undefined,
    occurrence = undefined,
    copy = undefined,
    revisionId = undefined,
  },
) {
  const old = db.records.find((x) => x.id === id)
  ensure(!id || old, 'Missing record', 404)
  if (old) ensure(allowed(u, old), 'Forbidden', 403)
  for (const record of [old, item])
    if (record?.type === 'Announcement' && ['Closure', 'Exception'].includes(record.effect))
      ensure(manager(u), 'Administrator required for closures', 403)
  if (!manager(u) && item?.state === 'Holiday') ensure(false, 'Administrator required for closures', 403)
  if (action === 'archive' || action === 'restore') {
    ensure(
      old && !(action === 'archive' && old.type === 'Semester' && old.active),
      'Activate another semester first',
    )
    return record(db, u, old, { ...old, archived: action === 'archive' })
  }
  if (action === 'revert') {
    const h = db.history.find((v) => v.at === revisionId && v.id === id)
    ensure(h?.before && allowed(u, h.before))
    item = h.before
  }
  const x = validate(db, item)
  if (x.type === 'Source')
    ensure(
      !db.records.some(
        (y) =>
          y.type === 'Source' &&
          y.chat === x.chat &&
          y.sender === x.sender &&
          y.thread === x.thread &&
          y.semester === x.semester &&
          y.course === x.course &&
          y.id !== id &&
          !y.archived,
      ),
      'Source already registered',
    )
  if (x.type === 'Course' && x.code)
    ensure(
      !db.records.some(
        (y) =>
          y.type === 'Course' &&
          y.semester === x.semester &&
          y.id !== id &&
          y.code === x.code &&
          !y.archived,
      ),
      'Course code already exists',
    )
  if (old?.parent)
    ensure(x.date === old.date && x.repeat === 'Once', 'Change the series to move the occurrence')
  ensure(
    allowed(u, x) &&
      (!old ||
        (old.type === x.type &&
          old.semester === x.semester &&
          (old.visibility || 'Public') === (x.visibility || 'Public') &&
          (!old.course || old.course === x.course))),
    'Forbidden or changed scope',
    403,
  )
  if (old?.type === 'Session' && scope && scope !== 'Entire series') {
    ensure(
      !old.parent &&
        occurrence &&
        occurrence >= old.date &&
        (old.until ? occurrence <= old.until : old.repeat === 'Weekly' || occurrence === old.date) &&
        distance(old.date, occurrence) % (old.repeat === 'Fortnightly' ? 14 : 7) === 0,
    )
    if (scope === 'This occurrence') {
      const prev = db.records.find((y) => y.parent === id && y.date === occurrence)
      return record(db, u, prev, {
        ...x,
        date: occurrence,
        parent: id,
        repeat: 'Once',
        until: '',
        id: prev?.id || revision(),
      })
    }
    if (scope === 'All future occurrences' && occurrence > old.date) {
      ensure(
        !db.records.some((y) => y.parent === id && y.date >= occurrence && !y.archived),
        'Resolve future exceptions first',
      )
      record(db, u, old, { ...old, until: shift(occurrence, -1) })
      return record(db, u, null, { ...x, id: revision(), date: occurrence })
    }
  }
  if (old?.type === 'Semester' && old.active && !x.active)
    ensure(
      db.records.some((y) => y.type === 'Semester' && y.active && y.id !== id),
      'Activate another semester first',
    )
  if (x.type === 'Semester' && x.active)
    for (const y of db.records.filter((y) => y.type === 'Semester' && y.active && y !== old))
      record(db, u, y, { ...y, active: false })
  const saved = record(db, u, old, {
    ...x,
    id: id || revision(),
    parent: old?.parent,
    archived: !!old?.archived,
  })
  if (!old && x.type === 'Semester' && copy)
    for (const c of db.records.filter((y) => y.type === 'Course' && y.semester === copy && !y.archived))
      record(db, u, null, {
        ...c,
        id: revision(),
        semester: saved.id,
        representative: '',
        professor: '',
        room: '',
        url: '',
        publication: 'Draft',
      })
  return saved
}
