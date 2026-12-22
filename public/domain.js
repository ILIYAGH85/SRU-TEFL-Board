export const zone = 'Asia/Tehran'
export const clock = (now = new Date()) => now.toLocaleString('sv-SE', { timeZone: zone })
export const today = () => clock().slice(0, 10)
export const date = (d) => new Date(d + 'T12:00:00Z')
export const shift = (d, n) => new Date(+date(d) + n * 86400000).toISOString().slice(0, 10)
export const distance = (a, b) => Math.round((+date(b) - +date(a)) / 86400000)
export const week = (d, start = 6) => shift(d, -((date(d).getUTCDay() - start + 7) % 7))
export const span = (start, n) => Array.from({ length: n }, (_, i) => shift(start, i))
/** @param {Intl.DateTimeFormatOptions} [options] */
export function format(
  d,
  cal = 'gregory',
  lang = 'en',
  numbers = 'latn',
  options = { dateStyle: 'medium' },
) {
  if (!d) return ''
  return date(d).toLocaleDateString(lang, {
    calendar: cal,
    numberingSystem: numbers,
    timeZone: 'UTC',
    ...options,
  })
}
export function month(d, cal) {
  const day = (x) => Number(format(x, cal, 'en', 'latn', { day: 'numeric' }))
  const start = shift(d, 1 - day(d))
  let n = 28
  while (day(shift(start, n)) !== 1 && n < 32) n++
  return span(start, n)
}
export function instant(d, time) {
  if (!d || !time) return null
  const target = Date.parse(d + 'T' + time + ':00Z')
  let guess = target
  for (let i = 0; i < 3; i++)
    guess += target - Date.parse(clock(new Date(guess)).replace(' ', 'T') + 'Z')
  return guess
}
export const firm = (x) => Boolean(x.date && ['Confirmed', 'Extended'].includes(x.certainty))
export const overdue = (x, now = clock()) =>
  firm(x) &&
  (x.date < now.slice(0, 10) || (x.date === now.slice(0, 10) && !!x.time && x.time < now.slice(11, 16)))
export const done = (p) => ['Completed', 'Submitted', 'Not applicable'].includes(p?.status)
export const norm = (s) =>
  String(s ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[۰-۹٠-٩]/g, (c) => String(c.charCodeAt(0) & 15))
    .replace(/[\s\u200c]+/g, ' ')
    .trim()
// Claims have an explicit occurrence date. Publication dates never imply the affected day.
// This legacy notice was reviewed against the owner's December index, not inferred from free text.
export function scheduleClaim(x) {
  if (x.type !== 'Announcement') return null
  if (
    x.id === '4051-schedule' &&
    x.course === 'fr-4051' &&
    x.expires === '2026-12-22' &&
    !x.effect &&
    x.verification !== 'Verified'
  )
    return { ...x, effective: x.expires, effect: 'Uncertain' }
  return x.effect && x.effect !== 'None' && x.effective ? x : null
}
const decisive = (claim) => claim.verification === 'Verified' && claim.authority === 'Official'
export function resolveSession(item, claims) {
  const applicable = claims.filter(
    (c) =>
      c.effective === item.date &&
      c.semester === item.semester &&
      (!c.course || c.course === item.course) &&
      (!c.group || c.group === item.group) &&
      (!c.related || c.related === item.series || c.related === item.id) &&
      (!c.delivery || c.delivery === 'All' || !item.mode || c.delivery === item.mode),
  )
  const eligible = applicable.filter(
    (c) => decisive(c) && (!c.delivery || c.delivery === 'All' || item.mode === c.delivery),
  )
  const closure = eligible.find((c) => c.effect === 'Closure')
  const correction = eligible.find(
    (c) => c.effect === 'Exception' && c.related && c.supersedes === closure?.id && c.supersedes,
  )
  const unresolved = applicable.find((c) => !eligible.includes(c) || c.effect === 'Uncertain')
  const decision = correction || closure || unresolved
  if (!decision || ['Holiday', 'Cancelled', 'Postponed'].includes(item.state)) return item
  const state = correction ? item.state : closure ? 'Cancelled' : 'Uncertain'
  return {
    ...item,
    state,
    claimId: decision.id,
    updated: [item.updated, decision.updated].filter(Boolean).sort().at(-1),
    noAlarm: state === 'Uncertain',
  }
}
export function partitionWork(items, personal, now = clock(), first = 6) {
  const d = now.slice(0, 10)
  const groups = {
    Overdue: [],
    Today: [],
    Tomorrow: [],
    'This week': [],
    Upcoming: [],
    'Check the date': [],
    Done: [],
    Cancelled: [],
  }
  for (const x of items) {
    const key = ['Cancelled', 'Superseded'].includes(x.certainty)
      ? 'Cancelled'
      : done(personal(x.id))
        ? 'Done'
        : !firm(x)
          ? 'Check the date'
          : overdue(x, now)
            ? 'Overdue'
            : x.date === d
              ? 'Today'
              : x.date === shift(d, 1)
                ? 'Tomorrow'
                : week(x.date, first) === week(d, first)
                  ? 'This week'
                  : 'Upcoming'
    groups[key].push(x)
  }
  return Object.entries(groups).filter(([, list]) => list.length)
}
export function occurrences(records, start, count, group = '') {
  const rows = records.filter((x) => x.type === 'Session' && (!group || !x.group || x.group === group))
  const terms = new Map(records.filter((x) => x.type === 'Semester').map((x) => [x.id, x]))
  const claims = records.map(scheduleClaim).filter(Boolean)
  const result = []
  for (const d of span(start, count)) {
    const getHoliday = (sessionGroup, semester) =>
      rows.find(
        (x) =>
          x.state === 'Holiday' &&
          x.date === d &&
          (!x.group || x.group === sessionGroup) &&
          x.semester === semester,
      )
    for (const x of rows) {
      if (x.parent || !x.date || d < x.date) continue
      const term = terms.get(x.semester)
      if (term?.until && d > term.until) continue
      if (!x.until && x.repeat === 'Weekly' && !term?.active && !term?.until) continue
      const delta = distance(x.date, d)
      if (
        delta &&
        ((!x.until && x.repeat !== 'Weekly') ||
          (x.until && d > x.until) ||
          !['Weekly', 'Fortnightly'].includes(x.repeat) ||
          delta % (x.repeat === 'Weekly' ? 7 : 14))
      )
        continue
      const exception = rows.find((y) => y.parent === x.id && y.date === d)
      const item = { ...x, ...exception, date: d, series: x.id }
      const holiday = getHoliday(item.group, item.semester)
      if (holiday && x !== holiday)
        item.state =
          holiday.verification && holiday.verification !== 'Verified' ? 'Uncertain' : 'Cancelled'
      result.push(resolveSession(item, claims))
    }
  }
  return result.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
}
export const validSession = (x) =>
  !['Cancelled', 'Postponed', 'Holiday', 'Uncertain', 'Completed', 'Superseded'].includes(x.state) &&
  x.time &&
  x.end
export function nextClass(rows, now = clock()) {
  return rows.find((x) => validSession(x) && x.date + ' ' + x.end > now.slice(0, 16))
}
export function reminders(items, personal, hours, now = Date.now()) {
  return items.flatMap((x) => {
    if (!firm(x) || !x.time || done(personal[x.id])) return []
    const when = instant(x.date, x.time),
      left = (when - now) / 3600000
    const interval = [...hours].sort((a, b) => a - b).find((h) => left > 0 && left <= h)
    return interval ? [{ ...x, key: [x.id, when, interval].join('/'), interval }] : []
  })
}
const icsEscape = (s) =>
  s.replaceAll('\\', '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&').replaceAll('\r', '')
const stamp = (t) => new Date(t).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
export function ics(rows, hours = [], includeTentative = false) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SRU TEFL//Academic Board//EN']
  for (const x of rows) {
    const uncertain = (x.type === 'Work' && !firm(x)) || x.state === 'Uncertain'
    if (
      !x.date ||
      ['Cancelled', 'Superseded'].includes(x.certainty) ||
      x.progress === 'Cancelled' ||
      (uncertain && !includeTentative) ||
      (x.type === 'Session' && !validSession(x) && x.state !== 'Holiday' && !uncertain)
    )
      continue
    const id = x.type === 'Personal' ? 'personal-' + x.id : x.series ? x.series + '-' + x.date : x.id
    lines.push(
      'BEGIN:VEVENT',
      'UID:' + id + '@sru-tefl-board.vercel.app',
      'DTSTAMP:' + stamp(x.updated ? Date.parse(x.updated) : Date.now()),
      'SEQUENCE:' +
        (x.updated ? Math.max(0, Math.floor((Date.parse(x.updated) - Date.UTC(2020, 0, 1)) / 1000)) : 0),
      'SUMMARY:' + icsEscape((uncertain ? '[Unconfirmed] ' : '') + x.title),
      ...(uncertain ? ['STATUS:TENTATIVE', 'TRANSP:TRANSPARENT'] : []),
    )
    if (x.time) {
      lines.push('DTSTART:' + stamp(instant(x.date, x.time)))
      if (x.end) lines.push('DTEND:' + stamp(instant(x.date, x.end)))
      for (const h of uncertain || x.noAlarm ? [] : hours)
        lines.push(
          'BEGIN:VALARM',
          'ACTION:DISPLAY',
          'DESCRIPTION:Reminder',
          'TRIGGER:-PT' + h + 'H',
          'END:VALARM',
        )
    } else lines.push('DTSTART;VALUE=DATE:' + x.date.replaceAll('-', ''), 'DESCRIPTION:Time unspecified')
    lines.push('END:VEVENT')
  }
  // RFC 5545 folds by octet length, including the continuation space.
  const encoder = new TextEncoder()
  return (
    lines
      .map((line) => {
        let result = '',
          size = 0
        for (const character of line) {
          const bytes = encoder.encode(character).length
          if (size + bytes > 75) {
            result += '\r\n '
            size = 1
          }
          result += character
          size += bytes
        }
        return result
      })
      .join('\r\n') + '\r\nEND:VCALENDAR\r\n'
  )
}
