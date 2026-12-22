import { seal, motif, tone, weekday, ribbon, welcome } from './almanac.js'
import { weekGrid } from './week.js'
import {
  state as s,
  esc,
  t,
  pick,
  caption,
  role,
  allowed,
  button,
  link,
  chip,
  empty,
  row,
  panel,
  title,
  list,
  grid,
  stack,
  field,
  form,
  pretty,
  num,
  cal,
  icon,
  external,
  visible,
  now,
} from './ui.js'
import { labels, choices, statuses, categories } from './model.js'
import {
  today,
  month,
  week,
  format,
  shift,
  span,
  distance,
  norm,
  firm,
  overdue,
  occurrences,
  partitionWork,
  scheduleClaim,
  nextClass,
  validSession,
  instant,
  done,
  reminders,
} from './domain.js'
import { progress, personal } from './personal.js'
import { add } from './admin.js'
export const pages = {
  Home: 'LayoutDashboard',
  Coursework: 'ClipboardList',
  Timetable: 'CalendarRange',
  Calendar: 'CalendarDays',
  Courses: 'BookOpen',
  Materials: 'Library',
  Announcements: 'Megaphone',
  Presentations: 'Monitor',
  Workspace: 'NotebookPen',
  Settings: 'Settings',
  Administration: 'ShieldCheck',
  Review: 'ListFilter',
  History: 'History',
  Users: 'Users',
  Import: 'Upload',
  Search: 'Search',
  Notifications: 'Bell',
  More: 'Menu',
  Morg: 'LockKeyhole',
}
export const rootPages = () =>
  Object.keys(pages)
    .slice(0, 10)
    .concat(
      s.db.account.morg ? ['Morg'] : [],
      s.db.admin ? ['Administration', 'Review', 'History'] : [],
      role() === 'Superadmin' ? ['Users'] : [],
    )
const primaryPages = ['Home', 'Coursework', 'Timetable', 'Calendar']
const destinations = {
  Work: 'Coursework',
  Session: 'Timetable',
  Presentation: 'Presentations',
  Material: 'Materials',
  Course: 'Courses',
  Announcement: 'Announcements',
}
export function nav() {
  const section = s.page === 'record' ? destinations[pick(s.id)?.type] : s.page
  const navItem = (k, mobile = false) => {
    const selected =
      section === k ||
      (mobile && section === 'Calendar' && k === 'Timetable') ||
      (k === 'More' &&
        (mobile
          ? !primaryPages.includes(section) && section !== 'Courses'
          : ['Presentations', 'Saved', 'Workspace', 'Morg'].includes(section)))
    const text = { Coursework: 'Tasks', Timetable: 'Schedule' }[k] || k
    return (
      '<a href="#' +
      k +
      '" title="' +
      esc(t(text)) +
      '" aria-label="' +
      esc(t(text)) +
      '"' +
      (selected ? ' class="active" aria-current="page"' : '') +
      '>' +
      icon(pages[k]) +
      '<span>' +
      esc(t(text)) +
      '</span></a>'
    )
  }
  const groupNav = (name, items) =>
    !items.length
      ? ''
      : '<nav aria-label="' +
        t(name) +
        '"><small>' +
        t(name) +
        '</small>' +
        items.map((k) => navItem(k)).join('') +
        '</nav>'
  const brand =
    '<a class="brand" href="#Home" aria-label="' +
    t('TEFL Board') +
    '">' +
    seal +
    '<span>' +
    t('TEFL Board') +
    '</span></a>'
  return (
    '<aside>' +
    brand +
    groupNav('Planner', ['Home', 'Coursework', 'Timetable', 'Courses']) +
    groupNav('Study', ['Calendar', 'Materials', 'Announcements']) +
    groupNav(
      'Administration',
      rootPages()
        .slice(10)
        .filter((k) => k !== 'Morg'),
    ) +
    groupNav('Personal', ['More', 'Settings']) +
    '</aside>' +
    '<header>' +
    button('Collapse', 'collapse', '', 'collapse icononly', 'PanelLeft') +
    brand +
    '<span class="uni">' +
    t('Shahid Rajaee University') +
    '</span><div class="push"></div>' +
    '<a href="#Search" title="' +
    t('Search') +
    '" class="btn search">' +
    icon('Search') +
    '<span>' +
    t('Search') +
    '</span><kbd>Ctrl K</kbd></a>' +
    button('Refresh', 'refresh', '', 'icononly', 'RefreshCw') +
    link('Notifications', 'Notifications', 'Bell', 'btn icononly notices')
      .replace('href=', 'aria-label="' + t('Notifications') + ' ' + num(changes().length) + '" href=')
      .replace(
        '</svg>' + t('Notifications'),
        '</svg>' + (changes().length ? '<b aria-hidden="true"></b>' : ''),
      ) +
    (s.db.preview
      ? chip('Sample preview', 'sampleTag')
      : s.db.account.name
        ? button('Sign out', 'logout', '', 'border')
        : button('Sign in', 'login', '', 'border', 'UserRound')) +
    '</header><nav class="bottom" aria-label="' +
    t('Planner') +
    '">' +
    ['Home', 'Coursework', 'Timetable', 'Courses', 'More'].map((k) => navItem(k, true)).join('') +
    '</nav>'
  )
}
export const data = () =>
  s.db.records.filter(
    (x) =>
      visible(x) &&
      (!x.semester || x.semester === s.term) &&
      (!x.course || visible(pick(x.course) || {})) &&
      (!x.visibility ||
        x.visibility !== 'Morg' ||
        s.page === 'Morg' ||
        (s.page === 'record' && pick(s.id)?.visibility === 'Morg')),
  )
export const rows = (type) => data().filter((x) => x.type === type)
export const courses = () => rows('Course').sort((a, b) => Number(a.order) - Number(b.order))
export const courseOptions = () => [['', t('All courses')], ...courses().map((x) => [x.id, x.title])]
const mine = (x) => !(s.prefs.hidden || []).includes(x.course)
const completed = (x) => done(personal(x.id))
const active = (x) => !completed(x) && !['Cancelled', 'Superseded'].includes(x.certainty)
const byDate = (a, b) =>
  (a.date || '9999').localeCompare(b.date || '9999') || (a.time || '').localeCompare(b.time || '')
const priority = (x) => ({ High: 0, Normal: 1, Low: 2 })[personal(x.id).priority || x.priority] ?? 1
const rank = (a, b) =>
  Number(firm(b)) - Number(firm(a)) ||
  byDate(a, b) ||
  priority(a) - priority(b) ||
  Number(b.effort || 0) - Number(a.effort || 0)
const current = (x) => (!x.expires || x.expires >= today()) && (!x.date || x.date <= today())
export function dateLabel(x) {
  if (x.type === 'Session' && x.repeat === 'Weekly' && !x.series)
    return esc(
      t('Weekly') +
        ' · ' +
        format(x.date, cal(), s.lang, 'latn', { weekday: 'long' }) +
        ' · ' +
        timeRange(x),
    )

  const work = x.type === 'Work'
  const when = x.date
    ? pretty(x.date) +
      (x.time
        ? ' · ' + num(x.time) + (x.time === '00:00' ? ' · ' + t('Start of day') : '')
        : work
          ? ' · ' + t('Time unspecified')
          : '')
    : t(work ? 'No confirmed deadline' : 'Date unknown')
  return (
    esc(when) +
    (work && !firm(x) && (x.date || x.certainty !== 'Unknown')
      ? ' ' + chip(x.certainty || 'Unknown', 'warn')
      : '')
  )
}
function entry(x) {
  const brief = s.page === 'Home'
  const work = x.type === 'Work',
    p = personal(x.id)
  const meta = [
    caption(x.course),
    work || brief || destinations[x.type] === s.page ? '' : t(x.type),
    brief ? '' : t(x.category || x.resource || x.subject || ''),
    work && p.status ? t(p.status) : '',
  ].filter(Boolean)
  const extra =
    x.type === 'Announcement'
      ? (x.pinned ? chip('Pinned') : '') +
        (!p.read ? chip('Unread', 'warn') : '') +
        chip(x.urgency || '')
      : x.type === 'Material'
        ? chip(x.access || 'Metadata only')
        : x.type === 'Presentation'
          ? chip(x.progress || '')
          : ''
  return (
    '<div class="item ' +
    (work ? 'workRow' + (completed(x) ? ' checkedRow' : '') : '') +
    '">' +
    (work
      ? button(
          completed(x) ? 'Reopen' : 'Complete',
          'complete',
          x.id,
          'icononly taskCheck ' + (completed(x) ? 'good' : ''),
          completed(x) ? 'CircleCheck' : '',
        )
      : '') +
    '<a class="grow" href="#record/' +
    esc(x.id) +
    '"><strong dir="auto">' +
    esc(x.title) +
    '</strong><small>' +
    motif(x.course) +
    esc(meta.join(' · ')) +
    '</small></a>' +
    '<div class="end' +
    (work && firm(x) && x.date === today() && active(x) ? ' dueToday' : '') +
    '">' +
    extra +
    (work || x.date
      ? '<small class="' +
        (work && active(x) && overdue(x) ? 'danger' : '') +
        '">' +
        (work && active(x) && overdue(x) ? t('Overdue') + ' · ' : '') +
        (work &&
        x.time !== '00:00' &&
        active(x) &&
        firm(x) &&
        !overdue(x) &&
        [today(), shift(today(), 1)].includes(x.date)
          ? t(x.date === today() ? 'Today' : 'Tomorrow') +
            ' · ' +
            (x.time ? num(x.time) : t('Time unspecified'))
          : brief && work && firm(x) && !overdue(x) && x.time !== '00:00'
            ? esc(
                num(format(x.date, cal(), s.lang, 'latn', { day: 'numeric', month: 'short' })) +
                  ' · ' +
                  (x.time ? num(x.time) : t('Time unspecified')),
              )
            : dateLabel(x)) +
        '</small>'
      : '') +
    (!brief && work && active(x) && x.url?.startsWith('https://lms.sru.ac.ir/mod/assign/')
      ? external('Open LMS', x.url)
      : '') +
    '</div></div>'
  )
}
export const changes = () =>
  s.db.changes.filter(
    (h) =>
      s.prefs['alert' + pick(h.id)?.type] !== false &&
      h.at > (s.prefs.seen || '') &&
      data().some((x) => x.id === h.id),
  )
function changeList(all) {
  return list(
    all,
    (h) =>
      '<div class="item"><div class="grow">' +
      link(caption(h.id), 'record/' + h.id, '', 'grow') +
      '<small>' +
      esc(new Date(h.at).toLocaleString(s.lang, { timeZone: 'Asia/Tehran' })) +
      '</small></div>' +
      ((h.previous || h.previousTime) && (h.previous !== h.date || h.previousTime !== h.time)
        ? '<div><del>' +
          esc(pretty(h.previous) + ' ' + (h.previousTime || '')) +
          '</del><br>' +
          esc(pretty(h.date) + ' ' + (h.time || t('Time unspecified'))) +
          '</div>'
        : '') +
      '</div>',
    'No new changes',
  )
}
const group = () => s.prefs.group || ''
export const sessions = (start, n) => occurrences(data().filter(mine), start, n, group())
const timeRange = (x) => num([x.time, x.end].filter(Boolean).join(' – '))
const locationText = (x) =>
  [
    t(x.mode || ''),
    x.campus,
    x.building,
    x.floor && t('Floor') + ' ' + x.floor,
    x.room && t('Room') + ' ' + x.room,
  ]
    .filter(Boolean)
    .join(' · ')
export function nextPanel() {
  const upcoming = sessions(today(), 120),
    n = nextClass(upcoming)
  const todayRows = upcoming.filter((x) => x.date === today())
  const underway = n && n.date + ' ' + n.time <= now()
  const mins = n ? Math.ceil((instant(n.date, underway ? n.end : n.time) - Date.now()) / 60000) : 0
  const label = underway
    ? mins <= 10
      ? 'Ending soon'
      : 'In progress'
    : mins <= 15
      ? 'Starting soon'
      : 'Next class'
  const remaining = underway ? t('Ends in') : t('Starts in')
  const day =
    n?.date === today()
      ? t('Today')
      : n?.date === shift(today(), 1)
        ? t('Tomorrow')
        : n
          ? pretty(n.date)
          : ''
  const length =
    mins >= 1440
      ? num(Math.floor(mins / 1440)) +
        ' ' +
        t('days') +
        ' ' +
        num(Math.floor(mins / 60) % 24) +
        ' ' +
        t('hours')
      : (mins >= 60 ? num(Math.floor(mins / 60)) + ' ' + t('hours') + ' ' : '') +
        num(mins % 60) +
        ' ' +
        t('minutes')
  const text = n
    ? motif(n.course) +
      '<div class="nextCopy"><div class="upLabel">' +
      t(label) +
      ' · ' +
      remaining +
      ' ' +
      length +
      '</div><h2>' +
      link(n.title, 'record/' + n.id, '', 'className') +
      '</h2><div class="classTime">' +
      (n.date === today() ? '' : esc(day) + ' · ') +
      '<bdi>' +
      esc(timeRange(n)) +
      '</bdi>' +
      (locationText(n) ? ' · ' + esc(num(locationText(n))) : '') +
      '</div>' +
      (n.verification === 'Verified' ? external('Join class', n.meeting) : '') +
      '</div>'
    : '<h2>' +
      t(rows('Session').length ? 'No remaining classes today' : 'No classes added yet') +
      '</h2>'
  const due = rows('Work').filter((x) => mine(x) && active(x) && firm(x) && x.date === today())
  return (
    '<section class="folio">' +
    seal +
    '<div class="next">' +
    text +
    link('Timetable', 'Timetable', 'ChevronRight', 'nextArrow') +
    '</div>' +
    ribbon(todayRows, due) +
    '</section>'
  )
}
function urgentChanges() {
  const changes = sessions(today(), 2).filter(
    (x) => !validSession(x) || x.state === 'Room changed' || x.state === 'Moved online',
  )
  const notices = new Map()
  for (const x of changes) {
    const source = pick(x.claimId) || pick(x.related)
    const key = source?.id || x.id
    const when = x.date === today() ? t('Today') : t('Tomorrow')
    const line = when + ' · ' + x.title + ' · ' + timeRange(x) + ' · ' + t(x.state)
    notices.set(key, [...(notices.get(key) || []), line])
  }
  for (const x of rows('Announcement').filter(mine).filter(current)) {
    if (x.urgency === 'Urgent' && !notices.has(x.id)) notices.set(x.id, [x.title])
  }
  return notices
}
const termSelect = () =>
  s.db.records.filter((x) => x.type === 'Semester' && visible(x)).length < 2
    ? ''
    : field(
        'term',
        s.term,
        s.db.records.filter((x) => x.type === 'Semester' && visible(x)).map((x) => [x.id, x.title]),
        'Semester',
      )
export function home() {
  const d = today(),
    work = rows('Work').filter(mine).filter(active).sort(rank)
  const primaryDate = num(
    format(d, cal(), s.lang === 'en' ? 'en-GB' : s.lang, 'latn', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }),
  )
  const secondaryDate =
    (s.prefs.calendar || 'Dual') === 'Dual'
      ? num(format(d, cal() === 'gregory' ? 'persian' : 'gregory', s.lang, 'latn')) + ' · '
      : ''
  const banner =
    '<div class="dayTitle"><h1>' +
    esc(primaryDate) +
    '</h1><div>' +
    esc(secondaryDate) +
    t('Tehran') +
    ' <bdi class="clock">' +
    num(now().slice(11)) +
    '</bdi></div></div>'
  if (!rows('Session').length && !work.length && !rows('Announcement').length)
    return (
      banner +
      welcome(
        'No classes added yet',
        link('Explore courses', 'Courses', 'BookOpen') + link('Timetable', 'Timetable', 'CalendarDays'),
      )
    )
  const alerts = urgentChanges()
  const alertHtml = alerts.size
    ? '<section class="urgent" aria-label="' +
      t('Schedule changes') +
      '">' +
      [...alerts]
        .map(
          ([id, lines]) =>
            '<a href="#record/' +
            esc(id) +
            '">' +
            icon('Megaphone') +
            '<span>' +
            lines.map(esc).join('<br>') +
            '</span><strong>' +
            t('Source') +
            '</strong>' +
            icon('ChevronRight') +
            '</a>',
        )
        .join('') +
      '</section>'
    : ''
  const announcements = rows('Announcement')
    .filter((x) => !alerts.has(x.id) && !scheduleClaim(x))
    .filter(current)
    .filter(mine)
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || byDate(b, a))
  const busyDays = new Set(events(week(d, startOfWeek()), 7).map((item) => item.date))
  const strip =
    '<nav class="picker" aria-label="' +
    t('This week') +
    '">' +
    span(week(d, startOfWeek()), 7)
      .map(
        (day) =>
          '<a href="#Calendar?date=' +
          day +
          '" ' +
          (day === d ? 'aria-current="date"' : '') +
          '>' +
          weekday(day) +
          '<b>' +
          num(format(day, cal(), 'en', 'latn', { day: 'numeric' })) +
          '</b><i class="' +
          (busyDays.has(day) ? 'marked' : '') +
          '"></i></a>',
      )
      .join('') +
    '</nav>'
  const urgent = work.filter((x) => firm(x) && x.date === d)
  const others = work.filter((x) => !urgent.includes(x))
  const focus = [...urgent, ...others].slice(0, Math.max(4, urgent.length))
  const tasks = panel(
    'Due next',
    list(focus, entry, 'No open coursework'),
    link('View all', 'Coursework?semester=' + encodeURIComponent(s.term), 'ChevronRight', 'seeLink'),
  )
  const classes = '<div id="next">' + nextPanel() + '</div>'
  const daily = sessions(d, 1)
  const overview = panel(
    s.prefs.hideClasses ? 'This week' : 'Today’s classes',
    (s.prefs.hideClasses
      ? ''
      : '<div class="timeline">' +
        list(
          daily,
          (x) =>
            '<a class="slot ' +
            (validSession(x) ? '' : x.state === 'Uncertain' ? 'uncertainSlot' : 'cancelled') +
            '" href="#record/' +
            esc(x.claimId || x.id) +
            '"><bdi>' +
            num(x.time || '—') +
            '</bdi><span>' +
            motif(x.course) +
            '<b dir="auto">' +
            esc(x.title) +
            '</b><small>' +
            (validSession(x)
              ? t('Ends') + ' ' + num(x.end) + (x.mode ? ' · ' + t(x.mode) : '')
              : t(x.state)) +
            '</small></span>' +
            icon('ChevronRight') +
            '</a>',
          rows('Session').length ? 'No classes listed' : 'No classes added yet',
        ) +
        '</div>') + strip,
    link('Schedule', 'Timetable', 'ChevronRight', 'seeLink'),
  )
  const notices = announcements.filter((x) => x.pinned || !personal(x.id).read)
  const updates = notices.length
    ? panel(
        'Announcements',
        notices.slice(0, 2).map(entry).join(''),
        link('View all', 'Announcements', 'ChevronRight', 'seeLink'),
      )
    : ''
  const showUpdates = s.prefs.hideUpdates ? '' : updates
  const first = s.prefs.order || 'Classes'
  const left = (first === 'Updates' ? showUpdates : '') + (s.prefs.hidePriorities ? '' : tasks)
  const cols = grid(
    stack(left) + stack(overview + (first === 'Updates' ? '' : showUpdates)),
    'split dashboard',
  )
  const hero = s.prefs.hideClasses ? '' : classes
  return banner + alertHtml + (first === 'Classes' ? hero + cols : cols + hero)
}
export function workList() {
  if (!rows('Work').length)
    return (
      title('Tasks', add('Work')) +
      termSelect() +
      welcome('No tasks yet', link('Explore courses', 'Courses', 'BookOpen'))
    )

  const f = s.filters
  const filter = (k, items, label) => field(k, f[k], [['', t('All')], ...items], label)
  const filters = grid(
    field('course', f.course, courseOptions()) +
      filter('category', categories) +
      filter('progress', ['Open', ...statuses], 'Status'),
    'filters',
  )
  const more = grid(
    filter('kind', choices.kind) +
      filter(
        'when',
        ['Overdue', 'Upcoming', 'Missing deadline', 'This week', 'Recently changed'],
        'Deadline',
      ) +
      filter('verification', choices.verification) +
      filter('priority', choices.priority) +
      filter('team', choices.team) +
      field('from', f.from, null, 'From', '') +
      field('to', f.to, null, 'To') +
      filter('certainty', choices.certainty),
    'filters',
  )
  const options = grid(
    field(
      'sort',
      f.sort,
      ['Deadline', 'Created', 'Updated', 'Course', 'Effort', 'Priority', 'Title'],
      'Sort',
    ) + field('layout', f.layout, ['List', 'Board', 'Compact', 'By course', 'By deadline'], 'View'),
    'filters',
  )
  const when = (x) =>
    ({
      Overdue: overdue(x) && active(x),
      Upcoming: firm(x) && !overdue(x),
      'Missing deadline': !firm(x),
      'This week': firm(x) && x.date >= week(today()) && x.date <= shift(week(today()), 6),
      'Recently changed': x.updated?.slice(0, 10) >= shift(today(), -7),
    })[f.when]
  const matching = rows('Work').filter(
    (x) =>
      ['course', 'category', 'kind', 'verification', 'team', 'certainty'].every(
        (k) => !f[k] || f[k] === x[k],
      ) &&
      (!f.priority || f.priority === (personal(x.id).priority || x.priority)) &&
      (!f.progress ||
        (f.progress === 'Open' ? active(x) : f.progress === (personal(x.id).status || 'Not started'))) &&
      (!f.from || x.date >= f.from) &&
      (!f.to || (x.date && x.date <= f.to)) &&
      (!f.when || when(x)),
  )
  const sorts = {
    Course: (a, b) => caption(a.course).localeCompare(caption(b.course)),
    Title: (a, b) => a.title.localeCompare(b.title),
    Effort: (a, b) => Number(b.effort) - Number(a.effort),
    Priority: (a, b) => priority(a) - priority(b),
    Created: (a, b) => (b.created || '').localeCompare(a.created || ''),
    Updated: (a, b) => (b.updated || '').localeCompare(a.updated || ''),
  }
  matching.sort(sorts[f.sort] || rank)
  const grouped = Object.groupBy(matching, (x) =>
    f.layout === 'Board'
      ? personal(x.id).status || 'Not started'
      : f.layout === 'By course'
        ? caption(x.course)
        : f.layout === 'By deadline'
          ? firm(x)
            ? pretty(x.date)
            : t('Uncertain deadlines')
          : '',
  )
  const groups = new Map()
  for (const [group, items] of partitionWork(matching, personal, now(), startOfWeek())) {
    const key =
      group === 'Tomorrow'
        ? week(shift(today(), 1), startOfWeek()) === week(today(), startOfWeek())
          ? 'This week'
          : 'Later'
        : group === 'Upcoming'
          ? 'Later'
          : group
    groups.set(key, [...(groups.get(key) || []), ...items])
  }
  const partitions =
    (!f.layout || f.layout === 'List') && (!f.sort || f.sort === 'Deadline')
      ? [...groups]
      : Object.entries(grouped)
  return (
    title('Tasks', add('Work')) +
    '<details id="filters" class="tools" ' +
    (s.expanded ? 'open' : '') +
    '><summary>' +
    icon('ListFilter') +
    t('Filters and view') +
    (Object.values(f).filter(Boolean).length
      ? ' · ' + num(Object.values(f).filter(Boolean).length)
      : '') +
    '</summary>' +
    row(termSelect(), button('Clear filters', 'clear')) +
    filters +
    '<details ' +
    (s.moreFilters ? 'open' : '') +
    '><summary>' +
    t('More filters') +
    '</summary>' +
    more +
    '</details>' +
    options +
    link('Calendar', 'Calendar', 'CalendarDays') +
    '</details>' +
    (matching.length
      ? '<div class="stack ' +
        (f.layout === 'Board' ? 'workBoard' : f.layout === 'Compact' ? 'compact' : '') +
        '">' +
        partitions
          .map(([k, v]) =>
            k === 'Done' && !f.progress
              ? '<details class="panel"><summary>' +
                t(k) +
                ' · ' +
                num(v.length) +
                '</summary>' +
                list(v, entry) +
                '</details>'
              : panel(k, list(v, entry), chip(num(v.length))),
          )
          .join('') +
        '</div>'
      : panel('', empty('No matching coursework')))
  )
}
export function library(type, page) {
  if (!rows(type).length)
    return (
      title(page, add(type)) +
      termSelect() +
      welcome(
        type === 'Material' ? 'No materials yet' : 'Nothing published yet',
        link('Explore courses', 'Courses', 'BookOpen'),
      )
    )

  const items = rows(type).filter(
    (x) =>
      (!s.subtype || s.subtype === (x.resource || x.subject || x.progress)) &&
      (!s.query || norm(Object.values(x).join(' ')).includes(norm(s.query))) &&
      (!s.course || s.course === x.course) &&
      (!s.unread || type !== 'Announcement' || !personal(x.id).read),
  )
  const live = items
    .filter((x) => type !== 'Announcement' || current(x))
    .sort(
      (a, b) =>
        Number(!!b.pinned) - Number(!!a.pinned) ||
        (type === 'Announcement' ? byDate(b, a) : byDate(a, b)),
    )
  const archive = items.filter((x) => type === 'Announcement' && !current(x))
  return (
    title(page, add(type)) +
    field('libraryQuery', s.query, null, 'Search') +
    '<details class="tools" ' +
    (s.course || s.subtype || s.unread ? 'open' : '') +
    '><summary>' +
    t('More filters') +
    '</summary>' +
    grid(
      termSelect() +
        field('libraryCourse', s.course, courseOptions(), 'Course') +
        field(
          'subtype',
          s.subtype,
          [
            ['', t('All')],
            ...(type === 'Material'
              ? choices.resource
              : type === 'Presentation'
                ? choices.progress
                : choices.subject),
          ],
          'Category',
        ) +
        (type === 'Announcement' ? field('unread', s.unread, null, 'Unread', 'checkbox') : ''),
      'filters',
    ) +
    '</details>' +
    panel('', list(live, entry)) +
    (archive.length
      ? '<details class="tools"><summary>' +
        t('Past and scheduled') +
        '</summary>' +
        list(archive, entry) +
        '</details>'
      : '')
  )
}
function courseNext(x) {
  const n = nextClass(sessions(today(), 30).filter((a) => a.course === x.id))
  return n ? pretty(n.date) + ' · ' + timeRange(n) : t('No classes listed')
}
export function coursePage() {
  return (
    title('Courses', add('Course')) +
    termSelect() +
    grid(
      list(
        courses(),
        (x) =>
          '<a class="course m' +
          tone(x.id) +
          '" href="#record/' +
          esc(x.id) +
          '">' +
          motif(x.id) +
          '<h2>' +
          esc(x.title) +
          '</h2><small>' +
          esc([x.code, x.professor || x.persian].filter(Boolean).join(' · ')) +
          '</small><small>' +
          esc(courseNext(x)) +
          '</small>' +
          row(
            chip(
              num(rows('Work').filter((y) => y.course === x.id && active(y)).length) + ' ' + t('Open'),
            ),
            icon('ChevronRight'),
          ) +
          '</a>',
      ),
      'tiles',
    )
  )
}
const skip = [
  'id',
  'created',
  'updated',
  'title',
  'archived',
  'parent',
  'visibility',
  'publication',
  'reason',
  'sourceUrl',
  'source',
  'date',
  'time',
  'url',
  'attachment',
  'meeting',
  'related',
  'color',
  'body',
  'semester',
  'course',
]
export function nextOccurrence(id) {
  return nextClass(sessions(today(), 120).filter((x) => x.series === id))
}
export function detail() {
  const x = pick(s.id)
  if (!x) return empty('Record unavailable')
  const p = personal(x.id)
  const course = pick(x.course)
  const actions =
    (allowed(x) ? button('Edit', 'edit', x.id, 'border', 'Pencil') : '') +
    button('Copy link', 'share', '', 'border', 'ExternalLink') +
    (x.type === 'Session' && ['Weekly', 'Fortnightly'].includes(x.repeat)
      ? link('Timetable', 'Timetable') +
        (nextOccurrence(x.id) ? button('Export next class', 'single', x.id) : '')
      : x.type === 'Session' && !validSession(x) && x.state !== 'Holiday'
        ? link('Timetable', 'Timetable')
        : x.date && !['Cancelled', 'Superseded'].includes(x.certainty)
          ? button('Export ICS', 'single', x.id)
          : '')
  const fields = Object.entries(x)
    .filter(([k, v]) => labels[k] && !skip.includes(k) && v)
    .map(
      ([k, v]) =>
        '<dt>' + esc(t(labels[k])) + '</dt><dd dir="auto">' + esc(choices[k] ? t(v) : v) + '</dd>',
    )
    .join('')
  const links =
    external(x.url?.startsWith('https://lms.sru.ac.ir/') ? 'Open LMS' : 'Open material', x.url) +
    (x.verification === 'Verified' && validSession(x) ? external('Join class', x.meeting) : '') +
    external('Attachment', x.attachment) +
    (pick(x.related) ? link(caption(x.related), 'record/' + x.related) : '')
  const source =
    esc(x.source || t('Source unavailable')) +
    external('Original announcement', x.sourceUrl) +
    (!x.sourceUrl && x.source ? ' · ' + t('Restricted or unavailable') : '')
  const viewer =
    (x.type === 'Material' ? button('Local PDF', 'reader', x.id, 'border', 'BookOpen') : '') +
    (x.type === 'Material' && x.resource === 'PDF' && x.access === 'Public link' && x.url
      ? button('Preview PDF', 'pdf', x.id, 'border', 'BookOpen') + '<div id="viewer"></div>'
      : '')
  const related =
    x.type === 'Course'
      ? ['Work', 'Session', 'Presentation', 'Material', 'Announcement']
          .filter((k) => rows(k).some((y) => y.course === x.id && (k !== 'Announcement' || current(y))))
          .map((k) =>
            panel(
              k,
              list(
                rows(k).filter((y) => y.course === x.id && (k !== 'Announcement' || current(y))),
                entry,
              ),
            ),
          )
          .join('')
      : ''
  const evidence =
    (x.type === 'Material' && !x.url
      ? panel(
          'Metadata only',
          t('No file is hosted here. Ask the course team for a copy.') +
            (course?.url ? external('Open LMS', course.url) : ''),
        )
      : '') +
    panel('Source', source) +
    (s.db.changes.some((h) => h.id === x.id)
      ? '<details class="tools"><summary>' +
        t('Revision history') +
        '</summary>' +
        changeList(s.db.changes.filter((h) => h.id === x.id)) +
        '</details>'
      : '')
  return (
    '<div class="recordNav">' +
    link(destinations[x.type] || 'Home', destinations[x.type] || 'Home', 'ChevronLeft') +
    '</div>' +
    title(x.title, actions) +
    row(
      (course ? link(course.title, 'record/' + course.id) : '') + chip(x.type),
      chip(x.verification || 'Unverified', x.verification === 'Verified' ? 'good' : 'warn'),
    ) +
    grid(
      stack(
        panel(
          '',
          (x.type === 'Work' || x.date ? '<p class="note">' + dateLabel(x) + '</p>' : '') +
            (x.body ? '<p class="pre" dir="auto">' + esc(x.body) + '</p>' : '') +
            '<div class="recordActions">' +
            links +
            (x.type === 'Work'
              ? button(completed(x) ? 'Reopen' : 'Complete', 'complete', x.id, 'border', 'CircleCheck')
              : '') +
            '</div>' +
            (fields
              ? '<details class="tools" ' +
                (['Session', 'Work'].includes(x.type) ? 'open' : '') +
                '><summary>' +
                t('Details') +
                '</summary><dl>' +
                fields +
                '</dl></details>'
              : '') +
            viewer,
        ) +
          related +
          evidence,
      ) +
        stack(
          (x.type === 'Announcement'
            ? button(p.read ? 'Mark unread' : 'Mark read', 'read', x.id, 'primary')
            : '') + panel('Personal progress', progress(x)),
        ),
      'split',
    )
  )
}
export const startOfWeek = () => (s.prefs.week === 'Sunday' ? 0 : s.prefs.week === 'Monday' ? 1 : 6)
function agenda(events) {
  const next = nextClass(sessions(today(), 120))
  const clock = now().slice(11)
  const mark = s.page === 'Timetable' && events.findIndex((x) => x.date === today() && x.end > clock)
  return list(
    events,
    (x, i) => {
      const prev = events
        .slice(0, i)
        .reverse()
        .find((y) => validSession(y) && y.date === x.date)
      const hours =
        prev && validSession(x) ? (instant(x.date, x.time) - instant(prev.date, prev.end)) / 60000 : null
      const extra =
        hours === null
          ? ''
          : hours < 0
            ? chip('Conflict', 'warn')
            : hours > 0
              ? chip(t('Break') + ' · ' + num(hours) + ' ' + t('minutes'))
              : ''
      return (
        extra +
        (mark === i ? '<div class="nowRule">' + t('Now') + ' · ' + num(clock) + '</div>' : '') +
        '<div class="item lesson"><div class="hour"><bdi>' +
        num(x.time || '—') +
        '</bdi><small>' +
        num(x.end || '') +
        '</small></div>' +
        motif(x.course) +
        '<div class="grow">' +
        row(
          '',
          (x.state && x.state !== 'Scheduled' ? chip(x.state, validSession(x) ? '' : 'warn') : '') +
            (x.claimId ? link('Source', 'record/' + x.claimId) : ''),
        ) +
        link(x.title, 'record/' + x.id, '', x.state === 'Cancelled' ? 'grow struck' : 'grow') +
        (next?.id === x.id && next.date === x.date ? chip('Next class', 'good') : '') +
        '<small>' +
        esc(
          [caption(x.course) === x.title ? '' : caption(x.course), x.professor, locationText(x)]
            .filter(Boolean)
            .join(' · '),
        ) +
        '</small>' +
        (validSession(x) && x.verification === 'Verified' ? external('Join class', x.meeting) : '') +
        '</div>' +
        (allowed(x)
          ? button(
              'Edit',
              x.parent ? 'edit' : 'occurrence',
              x.parent ? x.id : x.id + '|' + x.date,
              'icononly',
              'Pencil',
            )
          : '') +
        '</div>'
      )
    },
    'No classes listed',
  )
}
const dateControls = () =>
  row(
    button('Previous', 'move', '-1', 'border icononly', 'ChevronLeft') + button('Today', 'today'),
    button('Next', 'move', '1', 'border icononly', 'ChevronRight'),
  )
const tabs = (options, selected, action) =>
  '<div class="tabs">' +
  options
    .map((k) =>
      button(k, action, k, selected === k ? 'selected' : '').replace(
        '<button',
        '<button aria-pressed="' + (selected === k) + '"',
      ),
    )
    .join('') +
  '</div>'
export const events = (d, n) => {
  const enabled = (type) => !s.prefs['off' + type]
  const end = shift(d, n - 1)
  return [
    ...(enabled('Session') ? sessions(d, n) : []),
    ...data().filter(
      (x) =>
        ['Work', 'Presentation', 'Announcement'].includes(x.type) &&
        x.date >= d &&
        x.date <= end &&
        enabled(x.type) &&
        mine(x) &&
        !['Superseded', 'Cancelled'].includes(x.certainty) &&
        x.progress !== 'Cancelled',
    ),
    ...(enabled('Personal')
      ? Object.entries(s.p).flatMap(([id, p]) =>
          p.remind && p.remind >= d && p.remind <= end
            ? [
                {
                  type: 'Personal',
                  id,
                  date: p.remind,
                  title: p.title || caption(id) || t('Personal reminder'),
                },
              ]
            : [],
        )
      : []),
  ].sort(byDate)
}
function scheduleSwitch() {
  return (
    '<nav class="switcher" aria-label="' +
    t('Schedule') +
    '">' +
    ['Timetable', 'Calendar']
      .map(
        (k) =>
          '<a href="#' +
          k +
          '?date=' +
          s.day +
          '" ' +
          (s.page === k ? 'aria-current="page"' : '') +
          '>' +
          icon(pages[k]) +
          t(k) +
          '</a>',
      )
      .join('') +
    '</nav>'
  )
}
export function timetable() {
  const d = s.day,
    start = s.mode === 'Day' ? d : week(d, startOfWeek()),
    n = s.mode === 'Day' ? 1 : 7
  const all = sessions(start, n)
  s.exportRows = all
  return (
    scheduleSwitch() +
    (s.db.admin
      ? title('Timetable', add('Session'))
      : '<h1 class="srOnly">' + t('Timetable') + '</h1>') +
    row(
      tabs(['Week', 'Day', 'Agenda'], s.mode || 'Week', 'mode'),
      '<details class="printMenu"><summary>' +
        icon('MoreHorizontal') +
        '<span>' +
        t('Print and export') +
        '</span></summary><div>' +
        button('Print', 'print', '', 'border', 'Printer') +
        button('Export ICS', 'ics', '', 'border', 'Download') +
        '<small>' +
        t('Export range') +
        ' · ' +
        pretty(start) +
        ' – ' +
        pretty(shift(start, n - 1)) +
        '</small></div></details>',
    ) +
    row(
      '<strong>' +
        num(format(start, cal(), s.lang, 'latn', { day: 'numeric', month: 'short' })) +
        ' · ' +
        t('Tehran') +
        ' <bdi class="clock">' +
        num(now().slice(11)) +
        '</bdi></strong>',
      dateControls(),
    ) +
    '<div class="daySelector">' +
    span(week(d, startOfWeek()), 7)
      .map(
        (day) =>
          '<a href="#Timetable?date=' +
          day +
          '" ' +
          (day === d ? 'aria-current="date"' : '') +
          '>' +
          weekday(day) +
          '<br>' +
          num(format(day, cal(), 'en', 'latn', { day: 'numeric' })) +
          '</a>',
      )
      .join('') +
    '</div>' +
    (!rows('Session').length
      ? welcome('No classes added yet', link('Explore courses', 'Courses', 'BookOpen'))
      : (n === 7 && s.mode !== 'Agenda' && !s.db.admin && !all.some((x) => !x.time || !x.end)
          ? weekGrid(start, all)
          : '') +
        grid(
          span(start, n)
            .filter((day) => s.mode !== 'Agenda' || all.some((x) => x.date === day))
            .map((day) =>
              panel(
                format(day, cal(), s.lang, 'latn', { weekday: 'long' }) + ' · ' + pretty(day),
                agenda(all.filter((x) => x.date === day)),
                day === today() ? chip('Today') : '',
              ),
            )
            .join('') || empty('No classes listed'),
          'stack weekAgenda',
        )) +
    '<details class="scheduleOptions" ' +
    (group() ? 'open' : '') +
    '><summary>' +
    t('More options') +
    (group() ? ' · ' + esc(group()) : '') +
    '</summary>' +
    (!pick(s.term)?.until && rows('Session').some((x) => x.repeat === 'Weekly' && !x.until)
      ? '<small class="muted">' +
        t('Weekly schedule · Tehran time · Semester end unconfirmed') +
        '</small>'
      : '') +
    termSelect() +
    (group() || rows('Session').some((x) => x.group)
      ? field(
          'group',
          group(),
          [
            ['', t('All')],
            ...[
              ...new Set(
                rows('Session')
                  .map((x) => x.group)
                  .filter(Boolean),
              ),
            ],
          ],
          'Academic group',
        )
      : '') +
    '</details>'
  )
}
export function calendar() {
  const d = s.day,
    mode = s.mode || 'Month',
    c = cal(),
    first = startOfWeek()
  const days =
    mode === 'Month'
      ? month(d, c)
      : mode === 'Week'
        ? span(week(d, first), 7)
        : mode === 'Upcoming'
          ? span(today(), 30)
          : [d]
  const all = events(days[0], days.length)
  s.exportRows = all
  const names = span(week(d, first), 7)
    .map((x) => '<small>' + weekday(x) + '</small>')
    .join('')
  const buttons = days
    .map((day) => {
      const entries = all.filter((x) => x.date === day)
      const n = entries.length
      const secondary =
        (s.prefs.calendar || 'Dual') === 'Dual'
          ? '<small>' +
            num(format(day, c === 'gregory' ? 'persian' : 'gregory', 'en', 'latn', { day: 'numeric' })) +
            '</small>'
          : ''

      return (
        '<button data-act="date" data-id="' +
        day +
        '" aria-pressed="' +
        (day === d) +
        '" title="' +
        esc(pretty(day)) +
        '" class="' +
        (day === d ? 'active ' : '') +
        (day === today() ? 'now ' : '') +
        (n ? 'event' : '') +
        '">' +
        num(format(day, c, 'en', 'latn', { day: 'numeric' })) +
        secondary +
        (n
          ? '<span class="calMarks">' + motif(entries.find((x) => x.course)?.course) + num(n) + '</span>'
          : '') +
        '<span class="srOnly"> · ' +
        esc(pretty(day)) +
        ' · ' +
        num(n) +
        ' ' +
        t('events') +
        '</span></button>'
      )
    })
    .join('')
  const selected =
    mode === 'Month' || mode === 'Day' ? [d] : days.filter((x) => all.some((y) => y.date === x))
  const content = selected
    .map((day) =>
      panel(
        pretty(day),
        list(
          all.filter((x) => x.date === day),
          (x) =>
            x.type === 'Personal'
              ? link(x.title, 'Workspace')
              : x.type === 'Session'
                ? agenda([x])
                : entry(x),
          'No events',
        ),
        all.some((x) => x.date === day) ? button('Export day', 'dayICS', day, 'border', 'Download') : '',
      ),
    )
    .join('')
  return (
    scheduleSwitch() +
    title('Calendar', button('Export ICS', 'ics', '', 'primary', 'Download')) +
    '<details class="tools"><summary>' +
    t('More options') +
    '</summary><small>' +
    t('Export range') +
    ' · ' +
    pretty(days[0]) +
    ' – ' +
    pretty(days.at(-1)) +
    '</small>' +
    (all.some((x) => (x.type === 'Work' && !firm(x)) || x.state === 'Uncertain')
      ? '<small>' + t('Unconfirmed dates export as tentative events without reminders.') + '</small>'
      : '') +
    (s.db.calendar
      ? row(
          '<small>' +
            t(
              'Public feed includes all groups in the active semester. Calendar apps set refresh times.',
            ) +
            ' ' +
            t('Open weekly series project 14 days ahead in the feed.') +
            '</small>',
          button('Copy subscription URL', 'subscribe', '', 'border'),
        )
      : '') +
    '</details>' +
    tabs(['Month', 'Week', 'Day', 'Upcoming'], mode, 'mode') +
    grid(
      stack(
        panel(
          '',
          row(
            '<strong>' +
              num(format(d, c, s.lang, 'latn', { month: 'long', year: 'numeric' })) +
              '</strong>',
            mode === 'Upcoming' ? '' : dateControls(),
          ) +
            (!['Month', 'Week'].includes(mode)
              ? ''
              : '<div class="week">' +
                names +
                '<span></span>'.repeat(distance(week(days[0], first), days[0])) +
                buttons +
                '</div>'),
        ) +
          '<details class="panel calOptions"><summary>' +
          t('Calendar options') +
          '</summary>' +
          (field('calendar', s.prefs.calendar, ['Dual', 'Persian', 'Gregorian'], 'Calendar') +
            grid(
              ['Work', 'Session', 'Presentation', 'Announcement', 'Personal']
                .map((k) => field('show' + k, !s.prefs['off' + k], null, k, 'checkbox'))
                .join(''),
              'filters',
            )) +
          '</details>',
      ) + stack(content || empty('No events')),
      'split calendarLayout',
    )
  )
}
export function hours() {
  return [
    ...new Set(
      (s.prefs.hours ?? '48,24')
        .split(',')
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0 && n <= 720),
    ),
  ]
}
export function notifications() {
  const due = s.prefs.alertWork === false ? [] : reminders(rows('Work').filter(mine), s.p, hours())
  return (
    title('Notifications', button('Acknowledge', 'seen', '', 'primary', 'Check')) +
    panel(
      'Reminders',
      list(due, (x) => entry(x), 'No reminders') +
        list(
          Object.values(s.p).filter((p) => p.remind === today()),
          (p) => esc(p.title || p.notes || t('Personal reminder')),
          'No personal reminders',
        ),
    ) +
    panel('Since your last visit', changeList(changes()))
  )
}
export function workspace() {
  const targets = rows('Work').filter(active).filter(mine).sort(rank)
  const recent = rows('Material')
    .filter((x) => personal(x.id).viewed)
    .sort((a, b) => personal(b.id).viewed - personal(a.id).viewed)
    .slice(0, 6)
  const minutes = targets.reduce((a, x) => a + Number(x.effort || 0), 0)
  const notes = Object.entries(s.p)
    .filter(
      ([, p]) =>
        (p.notes || p.remind || p.bookmark || p.checklist || p.title) &&
        (!s.query || norm(JSON.stringify(p)).includes(norm(s.query))),
    )
    .sort(([, a], [, b]) => Number(!!b.bookmark) - Number(!!a.bookmark))
  const capacity = Number(s.prefs.capacity) || 120
  const load = span(today(), 7).map((d) => [
    d,
    targets
      .filter((x) => (personal(x.id).target || (firm(x) ? x.date : '')) === d)
      .reduce((n, x) => n + Number(x.effort || 0), 0),
  ])
  return (
    title('Workspace', button('Add note', 'note', '', 'primary', 'Plus')) +
    grid(
      stack(
        panel(
          'Personal notes',
          list(
            notes,
            ([id, p]) =>
              '<div class="item"><div class="grow">' +
              (pick(id) ? link(caption(id), 'record/' + id) : button(p.title || 'Note', 'note', id)) +
              (p.bookmark ? chip('Pinned') : '') +
              '<p dir="auto" class="pre">' +
              esc(p.notes) +
              '</p><small>' +
              esc([p.tags, p.remind, p.target].filter(Boolean).join(' · ')) +
              '</small>' +
              (p.checklist || '')
                .split('\n')
                .filter(Boolean)
                .map((line, i) =>
                  field(
                    'step_' + i,
                    p.steps?.includes(line),
                    null,
                    line,
                    'checkbox data-note="' + esc(id) + '" data-line="' + esc(line) + '"',
                  ),
                )
                .join('') +
              '</div></div>',
            'No notes yet',
          ),
        ),
      ) +
        stack(
          panel(
            'Estimated workload',
            row(
              '<strong>' + num(minutes) + ' ' + t('minutes') + '</strong>',
              chip(num(targets.filter((x) => !x.effort).length) + ' ' + t('Missing estimates')),
            ) +
              load
                .filter(([, n]) => n > 0)
                .map(([day, n]) =>
                  row(esc(pretty(day)), chip(num(n) + ' ' + t('minutes'), n > capacity ? 'warn' : '')),
                )
                .join('') +
              '<small>' +
              t(
                'Estimates by target or confirmed deadline. Highlighted days exceed your daily capacity.',
              ) +
              '</small>',
          ) +
            panel('Suggested study order', list(targets, entry), '') +
            panel('Account sync', syncControls()) +
            (recent.length ? panel('Recently opened', list(recent, entry)) : ''),
        ),
      'split',
    )
  )
}
export function syncControls() {
  if (s.db.preview) return chip('Device only')
  return s.db.account.name
    ? stack(
        '<small>' +
          esc(s.changed ? t('Pending changes') : s.lastSync || t('No sync yet')) +
          '</small>' +
          button('Sync now', 'sync', '', 'border') +
          button('Import guest data', 'migrate'),
      )
    : button('Sign in', 'login', '', 'border', 'UserRound')
}
export function settings() {
  const p = s.prefs
  return (
    title('Settings') +
    grid(
      stack(
        panel(
          'Preferences',
          form(
            'settings',
            grid(
              field('language', p.language, ['English', 'فارسی', 'Automatic'], 'Language') +
                field('theme', p.theme, ['System', 'Light', 'Dark'], 'Theme') +
                field('calendar', p.calendar, ['Dual', 'Persian', 'Gregorian'], 'Calendar'),
            ) +
              '<details class="tools"><summary>' +
              t('More options') +
              '</summary>' +
              grid(
                field('numbers', p.numbers, ['Automatic', 'English', 'Persian'], 'Numerals') +
                  field('week', p.week, ['Saturday', 'Sunday', 'Monday'], 'Week starts') +
                  field('density', p.density, ['Balanced', 'Comfortable', 'Compact'], 'Density') +
                  field('opaque', p.opaque, null, 'Opaque surfaces', 'checkbox') +
                  field('still', p.still, null, 'Reduce motion', 'checkbox') +
                  field('start', p.start, rootPages().slice(0, 9), 'Start page') +
                  field('order', p.order, ['Classes', 'Priorities', 'Updates'], 'First section') +
                  field(
                    'capacity',
                    p.capacity || 120,
                    null,
                    'Daily capacity in minutes',
                    'pattern="[1-9][0-9]{0,3}"',
                  ) +
                  field('low', p.low, null, 'Low data', 'checkbox') +
                  field('cache', p.cache !== false, null, 'Save public data offline', 'checkbox'),
              ) +
              '<h3>' +
              t('Hide sections') +
              '</h3>' +
              grid(
                ['Classes', 'Priorities', 'Updates']
                  .map((k) => field('hide' + k, p['hide' + k], null, k, 'checkbox'))
                  .join(''),
              ) +
              '<h3>' +
              t('Hide from dashboard') +
              '</h3>' +
              grid(
                courses()
                  .map((c) => field('hide_' + c.id, p.hidden?.includes(c.id), null, c.title, 'checkbox'))
                  .join(''),
              ) +
              '</details><details class="tools"><summary>' +
              t('Reminders') +
              '</summary>' +
              field('hours', p.hours ?? '48,24', null, 'Hours before exact deadlines') +
              grid(
                field(
                  'quietStart',
                  p.quietStart || '22:00',
                  null,
                  'Quiet from',
                  'pattern="([01][0-9]|2[0-3]):[0-5][0-9]"',
                ) +
                  field(
                    'quietEnd',
                    p.quietEnd || '08:00',
                    null,
                    'Quiet until',
                    'pattern="([01][0-9]|2[0-3]):[0-5][0-9]"',
                  ),
              ) +
              (s.db.preview
                ? ''
                : field('notify', p.notify, null, 'Browser reminders while open', 'checkbox')) +
              grid(
                ['Work', 'Announcement', 'Session', 'Presentation', 'Material']
                  .map((k) => field('alert' + k, p['alert' + k] !== false, null, k, 'checkbox'))
                  .join(''),
                'filters',
              ) +
              '<small>' +
              t('Closed app? Export ICS for calendar reminders. No continuous sync.') +
              '</small></details>',
          ),
        ),
      ) +
        stack(
          panel('Account sync', syncControls()) +
            panel(
              'Personal data',
              '<p>' +
                t('Clearing this browser can erase local data. Export first.') +
                '</p>' +
                button('Export', 'export') +
                button('Import', 'restorePersonal') +
                button('Reset', 'reset', '', 'danger'),
            ) +
            panel(
              'Offline',
              esc(s.last || t('No sync yet')) +
                '<p>' +
                t('Use Install app or Add to Home Screen from your browser menu.') +
                '</p>',
            ),
        ),
      'split',
    )
  )
}
function closeWord(a, b) {
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] === b[i]) continue
    return a.slice(i + (a.length >= b.length ? 1 : 0)) === b.slice(i + (b.length >= a.length ? 1 : 0))
  }
  return true
}
export function results(q) {
  const needle = norm(q)
  if (/what.*submit.*week|این هفته/.test(needle))
    return panel(
      'This week',
      list(
        rows('Work').filter(
          (x) =>
            firm(x) &&
            active(x) &&
            x.date >= today() &&
            x.date <= shift(week(today(), startOfWeek()), 6),
        ),
        entry,
      ),
    )
  if (/no confirmed deadline|unknown deadline|مهلت نامشخص/.test(needle))
    return panel(
      'Uncertain deadlines',
      list(
        rows('Work').filter((x) => !firm(x) && active(x)),
        entry,
      ),
    )
  if (/what changed|تغییرات اخیر/.test(needle))
    return panel('Since your last visit', changeList(changes()))
  if (/next class|کلاس بعدی/.test(needle)) return nextPanel()
  if (!needle) return empty('Search by course, deadline, topic or professor')
  const personalNotes = Object.entries(s.p)
    .filter(([, v]) => v.notes || v.title)
    .map(([id, p]) => ({ ...p, id, type: 'Personal', title: p.title || caption(id) || t('Note') }))
  const matches = [...data(), ...personalNotes]
    .map((x) => {
      const hay = norm(
        [caption(x.course), ...Object.values(x), x.date ? pretty(x.date, true) : ''].join(' '),
      )
      const score = norm(x.title).includes(needle)
        ? 3
        : hay.includes(needle)
          ? 2
          : needle
                .split(' ')
                .every((w) => hay.includes(w) || hay.split(' ').some((v) => closeWord(w, v)))
            ? 1
            : 0
      return { x, score }
    })
    .filter((a) => a.score)
    .sort((a, b) => b.score - a.score || (b.x.updated || '').localeCompare(a.x.updated || ''))
  return (
    Object.entries(Object.groupBy(matches, (m) => m.x.type))
      .map(([type, items]) =>
        panel(
          type,
          items
            .map(({ x }) =>
              link(
                x.title,
                x.type === 'Personal' && !pick(x.id) ? 'Workspace' : 'record/' + x.id,
                '',
                'item',
              ),
            )
            .join(''),
        ),
      )
      .join('') || empty('No matching results')
  )
}
export function studentPage() {
  switch (s.page) {
    case 'Home':
      return home()
    case 'Coursework':
      return workList()
    case 'Courses':
      return coursePage()
    case 'Timetable':
      return timetable()
    case 'Calendar':
      return calendar()
    case 'Announcements':
      return library('Announcement', s.page)
    case 'Materials':
      return library('Material', s.page)
    case 'Presentations':
      return library('Presentation', s.page)
    case 'record':
      return detail()
    case 'Saved':
      return (
        title('Saved items') +
        panel(
          '',
          list(
            data().filter((x) => personal(x.id).bookmark),
            entry,
            'No matching results',
          ),
        )
      )
    case 'Workspace':
      return workspace()
    case 'Notifications':
      return notifications()
    case 'Settings':
      return settings()
    case 'Search':
      return (
        title('Search') +
        field('query', s.query, null, 'Search') +
        '<div class="stack" id="results">' +
        results(s.query) +
        '</div>'
      )
    case 'Morg':
      return s.db.account.morg
        ? title('Morg') +
            panel(
              '',
              list(
                data().filter((x) => x.visibility === 'Morg'),
                entry,
              ),
            )
        : empty('Access denied')
    default:
      return (
        title('More') +
        link('Saved items', 'Saved', 'Bookmark', 'btn border moreLink') +
        grid(
          rootPages()
            .filter((k) => !primaryPages.includes(k) && k !== 'Courses')
            .map((k) => link(k, k, pages[k], 'btn border moreLink'))
            .join(''),
          'tiles menuList',
        )
      )
  }
}
