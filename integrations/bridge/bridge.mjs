// Carries the Nexus queue to a private repository and Felix's decisions back.
import { mkdir, readdir, readFile, rm, writeFile, access } from 'node:fs/promises'
import { join } from 'node:path'

const states = { reject: 'Rejected', clarify: 'Clarify', duplicate: 'Duplicate', conflict: 'Conflict' }
const open = ['Pending', 'Conflict']
const keep = ['id', 'thread', 'state', 'created', 'text', 'course', 'semester', 'proposal', 'conflict', 'ambiguous', 'related', 'previous', 'attachment', 'mimeType', 'fileSize']
const json = (value) => JSON.stringify(value, null, 2) + '\n'
const exists = (path) => access(path).then(() => true, () => false)

export async function run({ dir, env, fetch = globalThis.fetch }) {
  const { NEXUS_URL, NEXUS_REVIEW_TOKEN, VERCEL_BYPASS } = env
  if (!NEXUS_URL?.startsWith('https://') || !NEXUS_REVIEW_TOKEN) throw Error('Set NEXUS_URL and NEXUS_REVIEW_TOKEN')
  const call = (body) =>
    fetch(new URL('/api/board', NEXUS_URL), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Nexus-Token': NEXUS_REVIEW_TOKEN,
        ...(VERCEL_BYPASS ? { 'x-vercel-protection-bypass': VERCEL_BYPASS } : {}),
      },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
    })
  const read = async (body) => {
    const res = await call(body)
    if (!res.ok) throw Error(body.action + ' failed with HTTP ' + res.status)
    return res.json()
  }
  const load = async () => {
    const all = []
    for (;;) {
      const page = await read({ action: 'nexusQueue', offset: all.length })
      all.push(...page.queue)
      if (!page.queue.length || all.length >= page.total) return { ...page, queue: all }
    }
  }

  // Apply decisions
  let board = await load()
  await mkdir(join(dir, 'decisions'), { recursive: true })
  await mkdir(join(dir, 'results'), { recursive: true })
  for (const name of (await readdir(join(dir, 'decisions'))).filter((n) => n.endsWith('.json')).sort()) {
    const results = []
    let list = []
    try {
      list = JSON.parse(await readFile(join(dir, 'decisions', name), 'utf8')).decisions
      if (!Array.isArray(list)) throw Error()
    } catch {
      list = []
      results.push({ ok: false, error: 'Expected {"decisions": [...]}' })
    }
    for (const d of list) {
      const q = board.queue.find((x) => x.id === d?.id)
      let body, error
      if (!q) error = 'Unknown item'
      else if (!open.includes(q.state)) error = 'Already ' + q.state
      else if (states[d.action]) body = { action: 'review', id: q.id, state: states[d.action] }
      else if (d.action !== 'approve') error = 'Unknown action'
      else if (q.conflict) error = 'Conflicting item: use clarify'
      else if (!['Announcement', 'Work', 'Material'].includes(d.type)) error = 'Type must be Announcement, Work or Material'
      else {
        // Only these fields are passed on, so a decision cannot close classes or change visibility.
        const item = { type: d.type, title: d.title, body: d.body, course: q.course || d.course, semester: q.semester, visibility: 'Public', publication: 'Published', source: 'Telegram · restricted source' }
        if (d.type === 'Work') Object.assign(item, { kind: d.kind || 'Assignment', date: d.date, time: d.time, certainty: d.date ? 'Tentative' : 'Unknown' })
        if (d.type === 'Material') Object.assign(item, { access: 'Metadata only', resource: 'Other' })
        body = { action: 'review', id: q.id, state: 'Approved', item }
      }
      if (body) {
        const res = await call({ ...body, version: board.version })
        const out = await res.json().catch(() => ({}))
        // A busy or broken server leaves the file in place for the next run.
        if (res.status === 409 || res.status >= 500) throw Error('Review failed with HTTP ' + res.status)
        if (!res.ok) error = out.error || 'HTTP ' + res.status
        board = await load()
      }
      results.push(error ? { id: d?.id, ok: false, error } : { id: q.id, ok: true, state: body.state })
    }
    await writeFile(join(dir, 'results', name), json({ results }))
    await rm(join(dir, 'decisions', name))
  }

  // Export what still needs a decision
  const queue = board.queue.filter((q) => open.includes(q.state))
  await writeFile(join(dir, 'queue.json'), json({ courses: board.courses, queue: queue.map((q) => Object.fromEntries(keep.filter((k) => k in q).map((k) => [k, q[k]]))) }))
  await mkdir(join(dir, 'attachments'), { recursive: true })
  for (const q of queue) {
    const target = join(dir, 'attachments', q.id + '.json')
    if (!q.mimeType || !/^[\w-]+$/.test(q.id) || (await exists(target))) continue
    try {
      if (q.mimeType === 'application/pdf') {
        const pages = []
        let start = 1
        // Up to 50 pages; the rest is reported through nextPage.
        for (let n = 0; n < 5 && start; n++) {
          const out = await read({ action: 'nexusPdf', id: q.id, start })
          pages.push(...out.pages)
          start = out.nextPage
        }
        await writeFile(target, json({ pages, nextPage: start }))
      } else {
        const res = await call({ action: 'nexusFile', id: q.id })
        if (!res.ok) throw Error('HTTP ' + res.status)
        const ext = q.mimeType === 'image/jpeg' ? 'jpg' : /\.(\w{1,5})$/.exec(q.attachment || '')?.[1] || 'bin'
        await writeFile(join(dir, 'attachments', q.id + '.' + ext), Buffer.from(await res.arrayBuffer()))
        await writeFile(target, json({ file: q.id + '.' + ext }))
      }
    } catch (e) {
      console.warn('Attachment skipped for ' + q.id + ': ' + e.message)
    }
  }
}

if (import.meta.main) await run({ dir: process.cwd(), env: process.env })
