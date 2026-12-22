import { swipeDay, alignWeek } from './interaction.js'
import {
  state as s,
  esc,
  t,
  pick,
  role,
  button,
  empty,
  panel,
  stack,
  field,
  form,
  values,
  modal,
  close,
  toast,
  download,
  request,
  $,
  pretty,
  num,
  cal,
  visible,
  now,
} from './ui.js'
import { today, month, shift, done, reminders, ics } from './domain.js'
import {
  load,
  write,
  readLocal,
  saveLocal,
  update,
  personal,
  sync,
  snapshot,
  loadProfile,
  resolveConflict,
  migrateGuest,
  clearConflict,
} from './personal.js'
import {
  nextOccurrence,
  studentPage,
  timetable,
  nav,
  results,
  nextPanel,
  hours,
  courses,
  rows,
} from './views.js'
import {
  adminAction,
  adminSubmit,
  administration,
  historyPage,
  imports,
  review,
  users,
  manage,
} from './admin.js'
const cacheKey = 'tefl-public-cache'
const scrolls = {}
const priorFocus = new Map()
let saving = false,
  loading = false,
  session = 0,
  initial = true
function route() {
  const [page, params] = location.hash.slice(1).split('?')
  const [key, id] = page.split('/')
  s.day = today()
  s.mode = ''
  s.course = ''
  s.subtype = ''
  s.unread = false
  s.query = ''
  s.page = key || s.prefs.start || 'Home'
  s.id = id
  if (key === 'Timetable' && matchMedia('(max-width:760px)').matches) s.mode = 'Day'
  if (['Calendar', 'Timetable'].includes(key) && params) {
    const requested = new URLSearchParams(params).get('date')
    if (
      /^\d{4}-\d{2}-\d{2}$/.test(requested) &&
      Number.isFinite(Date.parse(requested)) &&
      shift(requested, 0) === requested
    ) {
      s.day = requested
      s.mode = 'Day'
    }
  }
  if (key === 'Coursework' && params) {
    const q = new URLSearchParams(params)
    s.filters = Object.fromEntries(
      [...q].filter(([k]) =>
        [
          'category',
          'course',
          'kind',
          'team',
          'verification',
          'layout',
          'priority',
          'progress',
          'when',
          'from',
          'to',
          'sort',
          'certainty',
        ].includes(k),
      ),
    )
    if (q.has('semester')) s.term = q.get('semester')
  }
  if (id && pick(id)?.semester) s.term = pick(id).semester
}
function ui() {
  const prefs = s.prefs
  s.lang =
    prefs.language === 'فارسی' || (prefs.language === 'Automatic' && navigator.language.startsWith('fa'))
      ? 'fa'
      : 'en'
  const html = document.documentElement
  html.dir = s.lang === 'fa' ? 'rtl' : 'ltr'
  html.lang = s.lang
  html.classList.toggle(
    'dark',
    prefs.theme === 'Dark' ||
      ((!prefs.theme || prefs.theme === 'System') && matchMedia('(prefers-color-scheme: dark)').matches),
  )
  html.classList.toggle('small', !!prefs.collapse)
  html.classList.toggle('opaque', !!(prefs.opaque || prefs.low))
  html.classList.toggle('still', !!(prefs.still || prefs.low))
  html.classList.toggle('comfortable', prefs.density === 'Comfortable')
  html.classList.toggle('tight', prefs.density === 'Compact')
  $('.skip').textContent = t('Skip to content')
}
function render() {
  ui()
  if (!pick(s.term) || !visible(pick(s.term)))
    s.term =
      s.db.records.find((x) => x.type === 'Semester' && x.active && visible(x))?.id ||
      s.db.records.find((x) => x.type === 'Semester' && visible(x))?.id
  $('#shell').innerHTML = nav()
  const adminViews = {
    Administration: administration,
    History: historyPage,
    Users: users,
    Review: review,
    Import: imports,
  }
  const output = Object.hasOwn(adminViews, s.page)
    ? s.db.admin && (s.page !== 'Users' || role() === 'Superadmin')
      ? adminViews[s.page]()
      : empty('Access denied')
    : studentPage()
  $('#content').innerHTML = stack(
    (s.offline
      ? '<div class="note">' +
        t('Offline or stale data') +
        ' · ' +
        esc(s.last) +
        button('Retry', 'refresh') +
        '</div>'
      : '') + output,
  )
  alignWeek()
  $('#content').dataset.page = s.page
  const heading = $('main h1')
  if (heading) heading.tabIndex = -1
  document.title = ($('#content h1')?.textContent || t(s.page)) + ' · SRU TEFL'
  if (s.page === 'Search') $('input[name=query]').focus()
}
function apply(db) {
  const user = s.db.account.name
  s.db = db
  if (initial || user !== db.account.name) {
    readLocal()
    s.term = s.prefs.term
    route()
    initial = false
  }
  s.offline = false
  s.last = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Tehran' })
  if (!db.account.name && s.prefs.cache !== false) write(cacheKey, { db, last: s.last })
  if (user && user !== db.account.name) {
    clearConflict()
    priorFocus.clear()
    s.management = {}
    close()
    s.exportRows = []
    s.query = ''
  }
  render()
}
async function refresh(force = false) {
  if (loading || (saving && !force) || ($('dialog').open && !force)) return
  loading = true
  const ticket = session
  try {
    const result = await request()
    if (ticket !== session) return
    if (!force && ($('dialog').open || saving)) return
    if (
      force ||
      initial ||
      s.offline ||
      result.version !== s.db.version ||
      JSON.stringify(result.account) !== JSON.stringify(s.db.account) ||
      result.account.name !== s.db.account.name
    )
      apply(result)
    else {
      s.last = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Tehran' })
      const stamp = $('.fresh')
      if (stamp) stamp.textContent = t('Last sync') + ' · ' + s.last + ' · ' + t('Tehran')
      if (!s.db.account.name && s.prefs.cache !== false) write(cacheKey, { db: result, last: s.last })
    }
  } catch {
    if (ticket !== session) return
    const cached = load(cacheKey, null)
    if (initial && cached && !cached.db.account.name) {
      s.db = cached.db
      s.last = cached.last
      initial = false
      route()
    }
    s.offline = true
    if (initial)
      $('#content').innerHTML = panel('Service unavailable', button('Retry', 'refresh', '', 'primary'))
    else render()
  } finally {
    loading = false
  }
}
function login() {
  modal(
    'Sign in',
    form(
      'login',
      field('username', '', null, 'Username', 'required autocomplete="username"') +
        field('password', '', null, 'Password', 'required autocomplete="current-password"') +
        (s.db.registration ? button('Create student account', 'register', '', 'border') : '') +
        empty('No account needed to view coursework.'),
      'Sign in',
    ),
  )
}
function personalNote(id = '') {
  const x = personal(id)
  s.noteId = id || 'note-' + crypto.randomUUID()
  modal(
    'Personal notes',
    form(
      'note',
      field('title', x.title) +
        field('tags', x.tags) +
        field('notes', x.notes) +
        field('checklist', x.checklist) +
        field('remind', x.remind) +
        field('bookmark', x.bookmark) +
        (id ? button('Delete note', 'deleteNote', id, 'danger') : '') +
        empty('Autosaved on this device.'),
    ),
  )
}
function inform(err) {
  const msg =
    err.name === 'TimeoutError' || err instanceof TypeError ? 'Service unavailable. Retry.' : err.message
  if ($('dialog').open) $('#err').textContent = t(msg)
  else toast(msg)
}
async function guard(fn) {
  if (saving) return
  saving = true
  try {
    await fn()
  } catch (e) {
    inform(e)
  } finally {
    saving = false
  }
}
async function handleResult(db) {
  if (db?.records) {
    close()
    apply(db)
    toast('Saved')
  }
}
function backup() {
  download('tefl-personal.json', JSON.stringify(snapshot()))
}
function exportEvents(all) {
  const file = ics(
    all.map((x) => ({ ...x, noAlarm: done(personal(x.id)) })),
    hours(),
    true,
  )
  if (!file.includes('BEGIN:VEVENT')) {
    toast('No events')
    return
  }
  download('tefl.ics', file, 'text/calendar;charset=utf-8')
  toast('Calendar file downloaded')
}
async function click(a, id) {
  if (a === 'close') {
    close()
    return
  }
  if (s.db.preview && ['login', 'register', 'permission'].includes(a)) return
  if (a === 'login') {
    login()
    return
  }
  if (a === 'register') {
    modal(
      'Create student account',
      form(
        'register',
        empty('Use a lowercase username and a unique password. No email recovery.') +
          field(
            'username',
            '',
            null,
            'Username',
            'required pattern="[a-z0-9_\\-]{4,32}" autocomplete="username"',
          ) +
          field('password', '', null, 'Password', 'required minlength="12" autocomplete="new-password"'),
        'Create student account',
      ),
    )
    return
  }
  if (a === 'logout') {
    if (s.changed && !confirm(t('Unsynced data remains only in this browser. Sign out?'))) return
    session++
    try {
      await request({ action: 'logout' })
    } catch {
      throw Error('Sign out failed. Reconnect and retry.')
    }
    clearConflict()
    s.db = { records: [], account: {}, changes: [], queue: [] }
    initial = true
    s.exportRows = []
    close()
    readLocal()
    s.term = null
    history.replaceState(null, '', '#Home')
    route()
    $('#content').textContent = ''
    $('#shell').replaceChildren()
    await refresh(true)
    return
  }
  if (a === 'refresh') {
    await refresh(true)
    return
  }
  if (a === 'collapse') {
    s.prefs.collapse = !s.prefs.collapse
    saveLocal()
  } else if (a === 'mode') s.mode = id
  else if (a === 'date') {
    s.day = id
    if (s.mode === 'Week') s.mode = 'Day'
  } else if (a === 'today') s.day = today()
  else if (a === 'move') {
    if (s.mode === 'Day' || s.mode === 'Week' || s.mode === 'Agenda' || s.page === 'Timetable')
      s.day = shift(s.day, Number(id) * (s.mode === 'Day' ? 1 : 7))
    else {
      const days = month(s.day, cal())
      s.day = shift(Number(id) < 0 ? days[0] : days.at(-1), Number(id))
    }
  } else if (a === 'complete') {
    const previous = personal(id)
    const status = done(previous) ? 'Not started' : 'Completed'
    update(id, { status })
    toast(status)
    document.querySelector('#toast').classList.add('finished')
    const undo = document.createElement('button')
    undo.textContent = t('Undo')
    const account = s.db.account.name
    undo.onclick = () => {
      if (s.db.account.name !== account || personal(id).status !== status) return
      update(id, { status: previous.status || 'Not started', completed: previous.completed || '' })
      toast('Saved')
      render()
    }
    $('#toast').append(undo)
  } else if (a === 'read') update(id, { read: !personal(id).read })
  else if (a === 'clear') {
    s.filters = {}
    s.expanded = false
    filterURL()
    saveLocal()
  } else if (a === 'seen') {
    s.prefs.seen = new Date().toISOString()
    saveLocal()
  } else if (a === 'subscribe') {
    await navigator.clipboard.writeText(location.origin + '/api/board?calendar=1')
    toast('Copied')
    return
  } else if (a === 'share') {
    await navigator.clipboard.writeText(location.href)
    toast('Copied')
    return
  } else if (a === 'print') {
    print()
    return
  } else if (a === 'dayICS') {
    exportEvents(s.exportRows.filter((x) => x.date === id))
    return
  } else if (a === 'ics') {
    exportEvents(s.exportRows)
    return
  } else if (a === 'single') {
    const item = pick(id)
    exportEvents(
      item.type === 'Session' && ['Weekly', 'Fortnightly'].includes(item.repeat)
        ? [nextOccurrence(id)].filter(Boolean)
        : [item],
    )
    return
  } else if (a === 'note') {
    personalNote(id)
    return
  } else if (a === 'deleteNote') {
    if (!confirm(t('Delete note?'))) return
    delete s.p[id]
    saveLocal()
    close()
  } else if (a === 'export') {
    backup()
    return
  } else if (a === 'restorePersonal') {
    modal(
      'Import',
      form('restorePersonal', '<label>JSON<input required type="file" accept=".json"></label>'),
    )
    return
  } else if (a === 'reset') {
    if (!confirm(t('Replace your personal data?'))) return
    backup()
    loadProfile({ p: {}, prefs: {}, filters: {} })
    saveLocal()
  } else if (a === 'reader') {
    const { reader } = await import('./reader.js')
    await reader(id)
    return
  } else if (a === 'pdf') {
    const x = pick(id)
    if (x.access !== 'Public link' || !x.url.startsWith('https://')) return
    const frame = document.createElement('iframe')
    frame.title = x.title
    frame.src = x.url.split('#')[0] + '#page=' + (parseInt(personal(id).page) || 1)
    frame.referrerPolicy = 'no-referrer'
    frame.setAttribute('sandbox', 'allow-same-origin')
    frame.allowFullscreen = true
    $('#viewer').replaceChildren(frame)
    return
  } else if (a === 'sync') {
    await sync()
  } else if (a === 'migrate') {
    migrateGuest()
    toast('Saved')
  } else if (a === 'resolve') {
    resolveConflict(id)
    close()
    await sync()
  } else {
    await handleResult(await adminAction(a, id))
    return
  }
  render()
  if (['mode', 'date', 'move', 'layout', 'collapse', 'today'].includes(a)) {
    const current = [...document.querySelectorAll('[data-act]')].find(
      (el) => el.dataset.act === a && el.dataset.id === id && el.offsetWidth,
    )
    current?.focus({ preventScroll: true })
  }
}
async function submit(f) {
  const key = f.dataset.form,
    v = values(f)
  if (key === 'login' || key === 'register') {
    await request({ ...v, action: key })
    session++
    close()
    await refresh(true)
    if (s.db.account.name) await sync()
  } else if (key === 'progress') {
    update(s.id, v)
    toast('Saved')
  } else if (key === 'note') {
    update(s.noteId, v)
    close()
  } else if (key === 'settings') {
    if (
      v.notify &&
      (!('Notification' in window) || (await Notification.requestPermission()) !== 'granted')
    ) {
      v.notify = false
      toast('Notification permission unavailable')
    }
    if (!v.cache) write(cacheKey, null)
    s.prefs = {
      ...s.prefs,
      ...v,
      hidden: courses()
        .filter((c) => v['hide_' + c.id])
        .map((c) => c.id),
    }
    saveLocal()
  } else if (key === 'restorePersonal') {
    const file = f.querySelector('input').files[0]
    if (file.size > 350000) throw Error('File too large')
    const data = JSON.parse(await file.text())
    if (!confirm(t('Replace your personal data?'))) return
    backup()
    loadProfile(data)
    saveLocal()
    close()
  } else {
    await handleResult(await adminSubmit(key, f))
    return
  }
  render()
}
function filterURL() {
  const params = new URLSearchParams({ ...s.filters, semester: s.term || '' })
  history.replaceState(null, '', '#Coursework?' + params)
}
document.addEventListener('submit', (e) => {
  e.preventDefault()
  guard(() => submit(e.target))
})
document.addEventListener('click', (e) => {
  const destination = e.target.closest('a[href^="#"]')
  if (destination) priorFocus.set(location.href, destination.getAttribute('href'))
  const el = e.target.closest('[data-act]')
  if (el) guard(() => click(el.dataset.act, el.dataset.id))
})
document.addEventListener('change', (e) => {
  const el = e.target,
    k = el.name
  if (el.classList.contains('bulk')) {
    $('#selection').hidden = !$('.bulk:checked')
    return
  }
  if (el.form || !k) return
  if (['manageType', 'manageStatus', 'manageCourse'].includes(k)) {
    s.management = { ...s.management, [k]: el.value }
    $('#manage').innerHTML = manage()
    return
  }
  if (el.closest('#filters') && k !== 'term') {
    s.filters[k] = el.value
    s.expanded = true
    s.moreFilters = $('#filters details').open
    filterURL()
    saveLocal()
  } else if (k === 'term') {
    s.term = el.value
    s.prefs.term = el.value
    s.filters.course = ''
    s.course = ''
    if (s.page === 'Coursework') filterURL()
    saveLocal()
  } else if (k === 'group' || k === 'calendar') {
    s.prefs[k] = el.value
    saveLocal()
  } else if (k.startsWith('show')) {
    s.prefs['off' + k.slice(4)] = !el.checked
    saveLocal()
  } else if (k === 'subtype') s.subtype = el.value
  else if (k === 'libraryCourse') s.course = el.value
  else if (k === 'unread') s.unread = el.checked
  else if (k.startsWith('step_')) {
    const { note, line } = el.dataset
    const names = new Set(personal(note).steps || [])
    if (el.checked) names.add(line)
    else names.delete(line)
    update(note, { steps: [...names] })
  } else return
  render()
})
document.addEventListener('input', (e) => {
  const el = e.target
  if (el.form?.dataset.form === 'note') update(s.noteId, values(el.form))
  if (el.form?.dataset.form === 'progress' && ['notes', 'checklist', 'submission'].includes(el.name))
    update(s.id, { [el.name]: el.value })
  if (el.name === 'query') {
    s.query = el.value
    $('#results').innerHTML = results(el.value)
  }
  if (el.name === 'find') {
    s.management = { ...s.management, find: el.value }
    $('#manage').innerHTML = manage()
  }
  if (el.name === 'libraryQuery') {
    s.query = el.value
    const pos = el.selectionStart
    render()
    const search = $('[name=libraryQuery]')
    search.focus()
    search.setSelectionRange(pos, pos)
  }
})
addEventListener('hashchange', (e) => {
  scrolls[e.oldURL] = scrollY
  close()
  route()
  render()
  const target = priorFocus.get(location.href)
  const previous =
    target && [...document.links].find((x) => x.getAttribute('href') === target && x.offsetWidth)
  if (s.page !== 'Search')
    (previous || $('.switcher a[aria-current]') || $('main h1') || $('#content')).focus({
      preventScroll: true,
    })
  $('#content').classList.remove('arrived')
  requestAnimationFrame(() => $('#content').classList.add('arrived'))
  scrollTo(0, scrolls[location.href] || 0)
  if (s.page === 'record' && pick(s.id)?.type === 'Material') update(s.id, { viewed: Date.now() })
})
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !$('dialog').open) {
    e.preventDefault()
    location.hash = 'Search'
  }
})
function notify() {
  if (s.db.preview) return
  if (
    s.prefs.alertWork === false ||
    !s.prefs.notify ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  )
    return
  const { quietStart: a, quietEnd: b } = s.prefs,
    tm = now().slice(11)
  if (a < b ? tm >= a && tm < b : tm >= a || tm < b) return
  for (const x of reminders(rows('Work'), s.p, hours())) {
    if (personal(x.id).notified === x.key) continue
    try {
      new Notification(x.title, { body: pretty(x.date) + ' · ' + x.time, tag: x.id })
      update(x.id, { notified: x.key })
    } catch {
      return
    }
  }
}
swipeDay((delta) => {
  if (s.page === 'Timetable' && s.mode === 'Day') location.hash = 'Timetable?date=' + shift(s.day, delta)
})
let lastDay = today()
function tick() {
  if (initial || $('dialog').open) return
  if (lastDay !== today()) {
    if (s.day === lastDay) s.day = today()
    lastDay = today()
    render()
  }
  if ($('#next') && !$('#next').contains(document.activeElement)) $('#next').innerHTML = nextPanel()
  const clock = $('.clock')
  const minute = num(now().slice(11))
  if (clock && clock.textContent !== minute) {
    // Keep scroll position, open menus and keyboard focus when the minute changes.
    const agenda = $('.weekAgenda')
    if (s.page === 'Timetable' && agenda) {
      if (agenda.contains(document.activeElement)) return notify()
      const updated = document.createElement('template')
      updated.innerHTML = timetable()
      agenda.replaceWith(updated.content.querySelector('.weekAgenda'))
      const grid = $('.proportional')
      if (grid) {
        grid.querySelector('.timeLine')?.remove()
        const marker = updated.content.querySelector('.timeLine')
        if (marker) grid.append(marker)
        alignWeek()
      }
    }
    clock.textContent = minute
  }
  notify()
}
function resume() {
  tick()
  if (!document.hidden && !initial && !saving && !$('dialog').open && !$('form:focus-within')) refresh()
}
addEventListener('focus', resume)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) resume()
})
addEventListener('offline', () => {
  s.offline = true
  if (!initial && !$('dialog').open) render()
})
addEventListener('online', async () => {
  await refresh()
  if (s.db.account.name && s.changed && !$('dialog').open) guard(sync)
})
setInterval(tick, 30000)
setInterval(() => {
  if (!document.hidden && !s.prefs.low && !$('form') && !$('dialog').open) refresh()
}, 600000)
readLocal()
ui()
refresh()
if ('serviceWorker' in navigator) {
  const controlled = Boolean(navigator.serviceWorker.controller)
  let changed = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!controlled || changed) return
    changed = true
    if (!$('dialog').open && !$('form') && !saving) location.reload()
    else toast('Update ready. Refresh after saving.')
  })
  navigator.serviceWorker
    .register('/sw.js', { updateViaCache: 'none' })
    .then((reg) => {
      addEventListener('online', () => reg.update().catch(() => {}))
    })
    .catch(() => toast('Offline installation unavailable'))
}
