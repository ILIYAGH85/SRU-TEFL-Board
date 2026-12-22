import { icons } from './icons.js'
import { choices, labels, dates, flags, long } from './model.js'
import { format, clock, today } from './domain.js'
import { fa } from './fa.js'
export const $ = (s) => document.querySelector(s)
export const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
export const icon = (n) =>
  n
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      icons[n] +
      '</svg>'
    : ''
export const state = {
  db: { records: [], account: {}, changes: [], queue: [] },
  p: {},
  prefs: {},
  filters: {},
  offline: false,
}
export const t = (s) => (state.lang === 'fa' && Object.hasOwn(fa, s) ? fa[s] : s)
export const num = (n) =>
  state.prefs.numbers === 'Persian' || (state.lang === 'fa' && state.prefs.numbers !== 'English')
    ? String(n).replace(/\d/g, (v) => '۰۱۲۳۴۵۶۷۸۹'[v])
    : String(n)
export const cal = () =>
  state.prefs.calendar === 'Persian' || (state.lang === 'fa' && state.prefs.calendar !== 'Gregorian')
    ? 'persian'
    : 'gregory'
export function pretty(d, both = false) {
  if (!d) return ''
  const f = (c) => num(format(d, c, state.lang, 'latn'))
  return (
    f(cal()) +
    (both || (state.prefs.calendar || 'Dual') === 'Dual'
      ? ' · ' + f(cal() === 'gregory' ? 'persian' : 'gregory')
      : '')
  )
}
export const pick = (id) => state.db.records.find((x) => x.id === id)
export const caption = (id) => pick(id)?.title || ''
export const visible = (x) =>
  !x.archived &&
  (x.publication === 'Published' || (x.publication === 'Scheduled' && x.release && x.release <= today()))
export const role = () => state.db.account.role
export const manager = () => ['Administrator', 'Superadmin'].includes(role())
export const allowed = (x) =>
  state.db.admin &&
  (x.type === 'Source'
    ? role() === 'Superadmin'
    : manager() ||
      (state.db.account.courses.includes(x.course) && !['Course', 'Semester'].includes(x.type)))
export const button = (text, action, id = '', cls = '', ico = '') =>
  '<button type="button" class="' +
  cls +
  '" data-act="' +
  action +
  '" data-id="' +
  esc(id) +
  '" aria-label="' +
  esc(t(text)) +
  '" title="' +
  esc(t(text)) +
  '">' +
  icon(ico) +
  (cls.includes('icononly') ? '' : esc(t(text))) +
  '</button>'
export const link = (text, path, ico = '', cls = 'btn') =>
  '<a class="' + cls + '" href="#' + esc(path) + '">' + icon(ico) + esc(t(text)) + '</a>'
export const external = (text, url) =>
  /^https:\/\//i.test(url)
    ? '<a class="btn" target="_blank" rel="noopener noreferrer" href="' +
      esc(url) +
      '">' +
      esc(t(text)) +
      icon('ExternalLink') +
      '</a>'
    : ''
export const chip = (s, cls = '') => (s ? '<span class="chip ' + cls + '">' + esc(t(s)) + '</span>' : '')
export const empty = (s = 'Nothing published yet') => '<p class="empty">' + esc(t(s)) + '</p>'
export const row = (a, b = '') => '<div class="row">' + a + b + '</div>'
export const panel = (title, content, extra = '') =>
  '<section class="panel">' +
  (title ? row('<h2>' + esc(t(title)) + '</h2>', extra) : '') +
  (content || empty()) +
  '</section>'
export const title = (s, a = '') => row('<h1>' + esc(t(s)) + '</h1>', a)
export const list = (a, fn, msg) => a.map((x, i) => fn(x, i)).join('') || empty(msg)
export const grid = (content, cls = 'fields') => '<div class="' + cls + '">' + content + '</div>'
export const stack = (content) => grid(content, 'stack')
export function field(k, value = '', options, label = labels[k] || k, extra = '') {
  const attrs = ' name="' + k + '" ' + extra
  const a = options || choices[k]
  const v = esc(value)
  let html
  if (a)
    html =
      '<select' +
      attrs +
      '>' +
      a
        .map((x) => {
          const [id, txt] = Array.isArray(x) ? x : [x, t(x)]
          return (
            '<option value="' +
            esc(id) +
            '" ' +
            (String(value) === String(id) ? 'selected' : '') +
            '>' +
            esc(txt) +
            '</option>'
          )
        })
        .join('') +
      '</select>'
  else if (flags.includes(k) || extra.includes('checkbox'))
    html = '<input type="checkbox" ' + attrs + (value ? ' checked' : '') + '>'
  else if (long.includes(k) || extra.includes('rows='))
    html = '<textarea dir="auto" ' + attrs + '>' + v + '</textarea>'
  else
    html =
      '<input dir="auto" ' +
      attrs +
      ' type="' +
      (dates.includes(k)
        ? 'date'
        : ['time', 'end'].includes(k)
          ? 'time'
          : k === 'password'
            ? 'password'
            : k === 'color'
              ? 'color'
              : 'text') +
      '" value="' +
      v +
      '">'
  return '<label>' + esc(t(label)) + html + '</label>'
}
export function values(form) {
  const data = Object.fromEntries(new FormData(form))
  for (const el of form.querySelectorAll('[type=checkbox]')) data[el.name] = el.checked
  return data
}
export const form = (key, content, save = 'Save') =>
  '<form data-form="' +
  key +
  '" class="stack">' +
  content +
  '<div class="foot"><button class="primary">' +
  esc(t(save)) +
  '</button></div></form>'
export const modal = (title, html) => {
  const d = $('dialog')
  d.innerHTML =
    row(
      '<h2 id="modalTitle">' + esc(t(title)) + '</h2>',
      button('Close', 'close', '', 'icononly', 'X'),
    ) +
    html +
    '<p role="alert" class="danger" id="err"></p>'
  if (!d.open) d.showModal()
  d.scrollTop = 0
}
export const close = () => {
  $('dialog').close()
  $('dialog').replaceChildren()
}
let timeout
export function toast(text) {
  clearTimeout(timeout)
  $('#toast').classList.remove('finished')
  $('#toast').textContent = t(text)
  timeout = setTimeout(() => ($('#toast').textContent = ''), 4500)
}
export function download(name, data, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
export async function request(data) {
  const r = await fetch('/api/board', {
    ...(data
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-TEFL': '1' },
          body: JSON.stringify(data),
        }
      : {}),
    cache: 'no-store',
    signal: AbortSignal.timeout(data?.action === 'chatmate' ? 45000 : 15000),
  })
  const body = await r.json().catch(() => null)
  if (!r.ok || !body) {
    const message =
      body?.error ||
      (data?.action === 'chatmate'
        ? 'Unexpected server response. Check Review before retrying.'
        : 'Service unavailable')
    throw Object.assign(Error(message), { status: r.status, row: body?.row, field: body?.field })
  }
  return body
}
export const now = () => clock().slice(0, 16)
