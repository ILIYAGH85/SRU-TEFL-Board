import { state as s, toast, request, modal, button, download, esc, t, field, grid, form } from './ui.js'
import { statuses } from './model.js'
import { done } from './domain.js'
const old = 'tefl-personal-completion'
const prefix = 'tefl-v2:'
export function load(key, defaultValue) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? defaultValue
  } catch {
    return defaultValue
  }
}
export function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    toast('Storage unavailable. Export a backup.')
    return false
  }
}
export const accountKey = () => prefix + (s.db.account.name || 'guest')
export function readLocal() {
  const local = load(accountKey(), {})
  s.p = local.p || {}
  s.prefs = local.prefs || {}
  s.filters = local.filters || {}
  s.version = local.version || 'empty'
  s.changed = !!local.changed
  s.lastSync = local.lastSync || ''
  if (!s.db.account.name && !local.p) {
    const ids = load(old, [])
    if (Array.isArray(ids))
      for (const id of ids)
        if (typeof id === 'string' && /^[a-z0-9-]+$/i.test(id)) s.p[id] = { status: 'Completed' }
    if (ids.length) saveLocal(false)
  }
}
export function snapshot() {
  return { p: s.p, prefs: s.prefs, filters: s.filters }
}
export function saveLocal(dirty = true) {
  s.changed ||= dirty
  const ok = write(accountKey(), {
    ...snapshot(),
    changed: s.changed,
    version: s.version,
    lastSync: s.lastSync,
  })
  if (!s.db.account.name && ok) {
    const ids = Object.keys(s.p).filter((id) => done(s.p[id]))
    write(old, ids)
  }
  return ok
}
export function personal(id) {
  return Object.hasOwn(s.p, id) ? s.p[id] : {}
}
export function update(id, data) {
  const before = personal(id)
  if (data.status && before.status !== data.status && !('completed' in data))
    data.completed = done(data) ? new Date().toISOString() : ''
  s.p[id] = { ...before, ...data, updated: new Date().toISOString() }
  saveLocal()
}
export function progress(x) {
  const p = personal(x.id)
  return form(
    'progress',
    grid(field('status', p.status, statuses) + field('bookmark', p.bookmark)) +
      field('notes', p.notes) +
      '<details class="tools" ' +
      (p.checklist || p.submission ? 'open' : '') +
      '><summary>' +
      t('More options') +
      '</summary>' +
      grid(
        field('priority', p.priority) +
          field('target', p.target) +
          field('remind', p.remind) +
          (x.type === 'Material' ? field('page', p.page) : ''),
      ) +
      field('checklist', p.checklist) +
      field('submission', p.submission) +
      '</details>' +
      (p.completed ? '<small>' + esc(p.completed) + '</small>' : ''),
    'Save personal progress',
  )
}
export function loadProfile(data) {
  if (
    !data ||
    typeof data !== 'object' ||
    !data.p ||
    Array.isArray(data.p) ||
    !data.prefs ||
    !data.filters ||
    Object.values(data.p).some((x) => !x || typeof x !== 'object' || Array.isArray(x))
  )
    throw Error('Invalid backup')
  if (
    typeof data.p !== 'object' ||
    typeof data.prefs !== 'object' ||
    typeof data.filters !== 'object' ||
    Array.isArray(data.prefs) ||
    Array.isArray(data.filters)
  )
    throw Error('Invalid backup')
  for (const [id, item] of Object.entries(data.p)) {
    if (
      !/^[a-zA-Z0-9_-]+$/.test(id) ||
      ['constructor', '__proto__', 'prototype'].includes(id) ||
      Object.values(item).some(
        (v) =>
          typeof v === 'object' && (!Array.isArray(v) || !v.every((line) => typeof line === 'string')),
      )
    )
      throw Error('Invalid backup')
    for (const k of ['checklist', 'status', 'notes', 'title', 'remind', 'target'])
      if (item[k] && typeof item[k] !== 'string') throw Error('Invalid backup')
  }
  if (
    (data.prefs.hours != null && typeof data.prefs.hours !== 'string') ||
    (data.prefs.hidden && !Array.isArray(data.prefs.hidden))
  )
    throw Error('Invalid backup')
  s.p = data.p
  s.prefs = data.prefs
  s.filters = data.filters
}
let pending
export function clearConflict() {
  pending = undefined
}
export function resolveConflict(mode) {
  if (mode === 'remote') {
    download('device.json', JSON.stringify(snapshot()))
    loadProfile(pending.profile)
  } else download('remote.json', JSON.stringify(pending.profile))
  s.version = pending.version
  s.changed = mode !== 'remote'
  saveLocal(false)
  pending = null
}
export async function sync() {
  if (!s.db.account.name) return
  const key = accountKey()
  const remote = await request({ action: 'personal' })
  if (accountKey() !== key) return
  if (remote.version !== s.version && remote.profile) {
    if (s.changed) {
      pending = remote
      modal(
        'Sync conflict',
        '<p>' +
          esc(t('Save a copy of the other version before continuing.')) +
          '</p>' +
          button('Keep this device', 'resolve', 'device') +
          button('Use account copy', 'resolve', 'remote'),
      )
      return
    }
    loadProfile(remote.profile)
    s.version = remote.version
  }
  if (s.changed) {
    const profile = snapshot(),
      sent = JSON.stringify(profile)
    const next = await request({ action: 'personal', version: s.version, profile })
    if (accountKey() !== key) return
    s.version = next.version
    s.changed = sent !== JSON.stringify(snapshot())
  }
  s.lastSync = new Date().toISOString()
  saveLocal(false)
}
export function migrateGuest() {
  const guest = load(prefix + 'guest', {})
  const merged = { ...s.p }
  for (const [id, p] of Object.entries(guest.p || {})) {
    if (!Object.hasOwn(s.p, id)) merged[id] = p
    else if (JSON.stringify(s.p[id]) !== JSON.stringify(p)) throw Error('Sync conflict')
  }
  s.p = merged
  s.prefs = { ...guest.prefs, ...s.prefs }
  saveLocal()
}
