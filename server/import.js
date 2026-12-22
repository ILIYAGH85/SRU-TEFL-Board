import { norm } from '../public/domain.js'
import { change, manager, staff, validate } from './academic.js'
import { ensure, revision } from './store.js'
import { z } from 'zod'
export const envelope = z.object({
  text: z.string().trim().min(1).max(8000),
  chat: z.string().max(80).optional(),
  sender: z.string().max(80).optional(),
  thread: z.string().max(80).optional(),
  message: z.string().max(80).optional(),
  course: z.string().max(80).optional(),
  attachment: z.string().max(180).optional(),
})
const aliases = {
  'Applied Linguistics': 'زبانشناسی کاربردی|زبان شناسی کاربردی',
  Fiction: 'داستان',
  'Specialized Conversation': 'مکالمه تخصصی',
  'Speech and Debate': 'بحث آزاد|سخنرانی',
  'Simple Text Translation': 'ترجمه متون ساده',
  'Psychology II': 'روانشناسی ۲|روان شناسی ۲',
}
export function intake(db, u, raw, verified = false) {
  const m = envelope.parse(raw),
    text = norm(m.text)
  const sources = db.records.filter(
    (x) =>
      x.type === 'Source' &&
      !x.archived &&
      x.enabled &&
      x.chat === m.chat &&
      x.sender === m.sender &&
      (x.thread || '') === (m.thread || ''),
  )
  if (verified) ensure(sources.length, 'Unauthorized source', 403)
  const active = db.records.find((x) => x.type === 'Semester' && x.active)
  const list = db.records.filter((x) => x.type === 'Course' && !x.archived && x.semester === active?.id)
  const detected = list.filter((x) =>
    [x.title, ...(x.aliases || '').split(','), ...(aliases[x.title] || '').split('|')].some(
      (v) => norm(v) && text.includes(norm(v)),
    ),
  )
  const c = list.find((x) => x.id === m.course) || (detected.length === 1 ? detected[0] : null)
  const course = c?.id || ''
  ensure(manager(u) || (staff(u) && u.courses.includes(course)), 'Forbidden', 403)
  const src = sources.find((x) => x.course === course && x.semester === active?.id)
  const same = db.queue.find(
    (q) => q.semester === active?.id && q.course === course && norm(q.text) === text,
  )
  if (same) {
    same.duplicates++
    if (m.message && m.chat && same.message !== m.message) {
      same.references ??= []
      if (!same.references.some((r) => r.chat === m.chat && r.message === m.message))
        same.references.push({ chat: m.chat, message: m.message })
    }
    return same
  }
  const previous = db.queue.find(
    (q) =>
      m.message &&
      ((q.chat === m.chat && q.message === m.message) ||
        q.references?.some((r) => r.chat === m.chat && r.message === m.message)),
  )
  const structured =
    /^TEFL\|([^|\n]+)\|(Task|Assignment)\|([^|\n]{2,130})\|(\d{4}-\d\d-\d\d|unknown)(?:\|([0-9:]+))?$/.exec(
      m.text,
    )
  const date =
    structured?.[4] === 'unknown' ? '' : structured?.[4] || text.match(/\b20\d\d-\d\d-\d\d\b/)?.[0] || ''
  const title = structured?.[3] || m.text.split('\n')[0].slice(0, 140)
  const type = structured || /assignment|task|تکلیف|تمرین/.test(text) ? 'Work' : 'Announcement'
  const related = db.records.filter(
    (x) =>
      x.course === course &&
      x.type === type &&
      x.visibility !== 'Morg' &&
      !x.archived &&
      norm(x.title) === norm(title),
  )
  const conflict =
    related.some((x) => x.date !== date || x.time !== (structured?.[5] || '')) ||
    db.queue.some(
      (q) =>
        q.course === course &&
        q.semester === active?.id &&
        norm(q.proposal.title) === norm(title) &&
        (q.proposal.date !== date || q.proposal.time !== (structured?.[5] || '')),
    )
  const ambiguous =
    /[?؟]|maybe|probably|joke|cancel|extend|tomorrow|tonight|next|اصلاح|احتمال|لغو|فردا|هفته|امشب|شوخی|@|http|\d{8,}/i.test(
      text,
    )
  const proposal = {
    type,
    title,
    course,
    semester: active?.id || '',
    kind: structured?.[2] || 'Assignment',
    category: 'Other',
    date,
    time: structured?.[5] || '',
    certainty: conflict ? 'Conflicting' : date ? 'Tentative' : 'Unknown',
    verification: 'Unverified',
    source: 'Telegram · restricted source',
    publication: 'Draft',
    visibility: 'Public',
  }
  const q = {
    ...m,
    record: undefined,
    sourceId: src?.id,
    outsideScope: verified && !src,
    course,
    semester: proposal.semester,
    id: revision(),
    created: new Date().toISOString(),
    actor: u.name,
    language: /[آ-ی]/.test(text) ? (/[a-z]/.test(text) ? 'mixed' : 'fa') : 'en',
    proposal,
    duplicates: 0,
    authority: verified && src ? src.authority : 'Unverified',
    verified,
    ambiguous,
    conflict,
    previous: previous?.id,
    related: related.map((x) => x.id),
    state: 'Pending',
  }
  db.queue.unshift(q)
  if (
    verified &&
    c &&
    c.publication === 'Published' &&
    src?.automatic &&
    ['Official', 'Representative'].includes(src.authority) &&
    src.allowed === type &&
    structured &&
    structured[1] === c?.code &&
    c.code &&
    list.filter((y) => y.code === c.code).length === 1 &&
    !ambiguous &&
    !m.attachment &&
    !previous &&
    !conflict &&
    !related.length &&
    detected.every((y) => y === c) &&
    m.message
  ) {
    const candidate = {
      ...proposal,
      publication: 'Published',
      verification: 'Verified',
      certainty: date ? 'Confirmed' : 'Unknown',
      wording: structured[4],
    }
    try {
      validate(db, candidate)
    } catch {
      return q
    }
    q.record = change(db, u, { item: candidate }).id
    q.state = 'Published'
  }
  return q
}
