import { applyTimetable } from './timetable4051.js'
import { applyIndex } from './index4051.js'
import { Fault, ensure, revision, stale } from './store.js'
import { change, manager, migrate, project, staff } from './academic.js'
import { identity, login, register, throttle, matches } from './auth.js'
import { chatmate, intake } from './import.js'
import { publicCalendar } from './calendar.js'
import { roles } from '../public/model.js'
const path = 'coursework-v2.json'
export function handler(store, env) {
  const config = {
    admin: env.TEFL_ADMIN_PASSWORD,
    key: new TextEncoder().encode(env.SESSION_SECRET || env.TEFL_ADMIN_PASSWORD),
    origin: env.APP_ORIGIN || 'https://sru-tefl-board.vercel.app',
  }
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private,no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    let importStage = ''
    try {
      ensure(config.admin && config.key.length >= 32, 'Configuration unavailable', 503)
      const post = req.method === 'POST'
      ensure(post || req.method === 'GET', 'Unsupported method', 405)
      const hook = post && req.headers['x-telegram-bot-api-secret-token'] !== undefined
      if (hook)
        ensure(
          matches(req.headers['x-telegram-bot-api-secret-token'], env.TELEGRAM_WEBHOOK_SECRET),
          'Forbidden',
          403,
        )
      const nexus = post && !hook && req.headers['x-nexus-token'] !== undefined
      if (nexus) {
        ensure(typeof env.NEXUS_REVIEW_TOKEN === 'string' && env.NEXUS_REVIEW_TOKEN.length >= 32 && matches(req.headers['x-nexus-token'], env.NEXUS_REVIEW_TOKEN), 'Forbidden', 403)
        ensure(req.headers['content-type']?.split(';')[0] === 'application/json', 'JSON required', 415)
      }
      if (post && !hook && !nexus)
        ensure(
          req.headers.origin === config.origin &&
            req.headers['x-tefl'] === '1' &&
            req.headers['content-type']?.split(';')[0] === 'application/json',
          'Forbidden',
          403,
        )
      const b = post ? req.body || {} : {}
      ensure(JSON.stringify(b).length < 400000, 'Request too large', 413)
      const { action, id, version } = b
      if (nexus) ensure(['nexusQueue', 'nexusFile', 'nexusPdf', 'review', 'reviewBatch'].includes(action), 'Forbidden', 403)
      const cookie = (token) =>
        res.setHeader(
          'Set-Cookie',
          '__Host-tefl=' +
            token +
            '; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=' +
            (token ? 28800 : 0),
        )
      if (!hook && action === 'logout') {
        cookie('')
        return res.json({ ok: true })
      }
      if (['register', 'login'].includes(action))
        throttle(req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress || 'local')
      if (!hook && action === 'chatmate') importStage = 'read'
      const { data, etag } = await store.read(path)
      const db = applyTimetable(applyIndex(migrate(data ?? (await store.read('coursework.json')).data)))
      if (!post && new URL(req.url, config.origin).searchParams.get('calendar') === '1') {
        if (env.PUBLIC_CALENDAR !== 'true')
          return res.status(404).json({ error: 'Subscription disabled' })
        res.setHeader('Content-Type', 'text/calendar; charset=utf-8')
        res.setHeader('Content-Disposition', 'inline; filename="tefl.ics"')
        res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=1800')
        return res.end(publicCalendar(db))
      }
      const u = nexus ? { role: 'Administrator', name: 'Felix', morg: false, courses: [] } : await identity(db, req.headers.cookie, config)
      const nexusScope = (q) => q.chat === '-1003081974531' && ['101','102','103','105','106','492'].includes(q.thread) && !q.outsideScope && q.proposal?.visibility !== 'Morg'
      if (nexus && ['nexusFile', 'nexusPdf'].includes(action)) {
        const q = db.queue.find((x) => x.id === id && nexusScope(x))
        ensure(q?.fileId && q.verified, 'Attachment unavailable', 404)
        ensure(typeof env.TELEGRAM_BOT_TOKEN === 'string' && /^\d+:[A-Za-z0-9_-]+$/.test(env.TELEGRAM_BOT_TOKEN), 'File retrieval not configured', 503)
        const limit = 4 * 1024 * 1024
        ensure(!q.fileSize || q.fileSize <= limit, 'Attachment exceeds retrieval limit', 413)
        const base = 'https://api.telegram.org/'
        const info = await fetch(base + 'bot' + env.TELEGRAM_BOT_TOKEN + '/getFile', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ file_id: q.fileId }), signal: AbortSignal.timeout(10000), redirect: 'error',
        }).catch(() => null)
        ensure(info?.ok, 'Telegram file lookup failed', 502)
        const meta = await info.json()
        const filePath = meta.result?.file_path
        ensure(meta.ok && typeof filePath === 'string' && /^[A-Za-z0-9_./-]+$/.test(filePath) && !filePath.split('/').includes('..'), 'Invalid file response', 502)
        ensure(!meta.result.file_size || meta.result.file_size <= limit, 'Attachment exceeds retrieval limit', 413)
        const file = await fetch(base + 'file/bot' + env.TELEGRAM_BOT_TOKEN + '/' + filePath, { signal: AbortSignal.timeout(15000), redirect: 'error' }).catch(() => null)
        ensure(file?.ok && file.body, 'Telegram download failed', 502)
        const reader = file.body.getReader()
        const chunks = []
        let size = 0
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          size += value.byteLength
          if (size > limit) { await reader.cancel(); throw new Fault('Attachment exceeds retrieval limit', 413) }
          chunks.push(Buffer.from(value))
        }
        if (action === 'nexusPdf') {
          const bytes = Buffer.concat(chunks)
          ensure(bytes.subarray(0, 5).toString() === '%PDF-', 'Not a PDF', 415)
          const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
          // Named import so Vercel's file tracing bundles the worker.
          await import('pdfjs-dist/legacy/build/pdf.worker.mjs')
          const task = getDocument({ data: new Uint8Array(bytes), useSystemFonts: false, disableFontFace: true })
          try {
            const pdf = await task.promise
            const start = Number.isSafeInteger(b.start) && b.start > 0 ? b.start : 1
            const pages = []
            for (let n = start; n <= Math.min(pdf.numPages, start + 9); n++) {
              const page = await pdf.getPage(n)
              const content = await page.getTextContent()
              const text = content.items.map((item) => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('').trim()
              pages.push({ page: n, text: text.slice(0, 30000), truncated: text.length > 30000, needsVisualReview: !text })
              page.cleanup()
            }
            return res.json({ id, totalPages: pdf.numPages, pages, nextPage: start + pages.length <= pdf.numPages ? start + pages.length : null })
          } finally { await task.destroy() }
        }
        res.setHeader('Content-Type', 'application/octet-stream')
        res.setHeader('Content-Disposition', 'attachment; filename="telegram-attachment"')
        return res.end(Buffer.concat(chunks))
      }
      if (nexus && action === 'nexusQueue') {
        const offset = Number.isSafeInteger(b.offset) && b.offset >= 0 ? b.offset : 0
        const queue = db.queue.filter(nexusScope)
        return res.json({ version: db.version, total: queue.length, queue: queue.slice(offset, offset + 40), courses: db.records.filter((x) => x.type === 'Course' && !x.archived && x.visibility !== 'Morg').map(({id,title,semester}) => ({id,title,semester})) })
      }
      const persist = async () => {
        db.version = revision()
        await store.write(path, db, etag)
      }
      if (hook) {
        const m = b.message || b.edited_message || b.channel_post || b.edited_channel_post
        if (!m || !m.chat || m.from?.is_bot || m.sender_chat || !(m.text || m.caption || m.document || m.photo)) return res.json({ ok: true, ignored: true })
        const text = m.text || m.caption || m.document?.file_name || 'Photo attachment'
        if (/^\s*\//.test(text) || !text.trim()) return res.json({ ok: true, ignored: true })
        const chat = String(m.chat.id), thread = String(m.message_thread_id || ''), sender = String(m.from?.id || '')
        const registered = db.records.some((x) => x.type === 'Source' && !x.archived && x.enabled && x.chat === chat && (x.thread || '') === thread && (x.sender === sender || (x.sender === '*' && !x.automatic && x.authority === 'Unverified')))
        if (!registered) return res.json({ ok: true, ignored: true })
        if (chat === '-1003081974531' && thread === '106' && !/^application\/(pdf|msword|vnd\.(ms-|openxmlformats-))/.test(m.document?.mime_type || '') && !/assignment|deadline|class|exam|chapter|homework|professor|cancel|submit|تمرین|تکلیف|کلاس|استاد|امتحان|آزمون|تعطیل|ارسال|فصل|مهلت|تحویل/i.test(text)) return res.json({ ok: true, ignored: true })
        const code = text.split('|')[1]
        const semester = db.records.find((x) => x.type === 'Semester' && x.active)?.id
        const course = db.records.find(
          (x) => x.type === 'Course' && x.code && x.code === code && x.semester === semester,
        )?.id
        const file = m.document || m.photo?.at(-1)
        const q = intake(
          db,
          { role: 'Administrator', name: 'telegram' },
          {
            text,
            chat: String(m.chat.id),
            sender: String(m.sender_chat?.id ?? m.from?.id),
            message: String(m.message_id),
            thread: String(m.message_thread_id || ''),
            course,
            attachment: m.document?.file_name?.slice(0, 180) || (m.photo ? 'Photo attachment' : m.forward_origin ? 'Manual review' : ''),
            fileId: file?.file_id,
            fileUniqueId: file?.file_unique_id,
            fileSize: file?.file_size,
            mimeType: m.document?.mime_type || (m.photo ? 'image/jpeg' : undefined),
          },
          true,
        )
        db.telegram = { received: new Date().toISOString(), status: q.state }
        await persist()
        return res.json({ ok: true, status: q.state })
      }
      if (action === 'register' || action === 'login') {
        if (action === 'register') {
          ensure(env.ALLOW_REGISTRATION === 'true', 'Registration disabled', 403)
          await register(db, b.username, b.password)
          await persist()
        }
        cookie(await login(db, b.username, b.password, config))
        return res.json({ ok: true })
      }
      if (action === 'configureNexus') {
        ensure(u.role === 'Superadmin', 'Forbidden', 403)
        if (db.version !== version) throw stale()
        const semester = db.records.find((x) => x.type === 'Semester' && x.active)
        ensure(semester, 'No active semester')
        const mapping = { '101': 'Fiction', '102': 'Applied Linguistics', '103': 'Psychology II', '492': 'French', '105': 'Announcements', '106': 'Chit chat' }
        const sources = []
        for (const [thread, title] of Object.entries(mapping)) {
          const course = db.records.find((x) => x.type === 'Course' && x.semester === semester.id && !x.archived && x.title === title)
          ensure(course || ['105', '106'].includes(thread), 'Missing course: ' + title)
          const courseId = ['105', '106'].includes(thread) ? '' : course.id
          const existing = db.records.find((x) => x.type === 'Source' && !x.archived && x.chat === '-1003081974531' && x.thread === thread && x.sender === '*' && x.semester === semester.id && x.course === courseId)
          sources.push(change(db, u, { id: existing?.id, item: { type: 'Source', title: 'Nexus · ' + title, semester: semester.id, course: courseId, chat: '-1003081974531', thread, sender: '*', authority: 'Unverified', allowed: 'Announcement', enabled: true, automatic: false } }))
        }
        await persist()
        return res.json({ ok: true, version: db.version, sources })
      }
      if (action === 'probe') {
        ensure(u.role === 'Superadmin', 'Forbidden', 403)
        return res.json({ received: db.telegram?.received, configured: !!env.TELEGRAM_WEBHOOK_SECRET })
      }
      if (action === 'personal') {
        ensure(u.name, 'Sign in', 401)
        const key = 'personal/' + u.name + '.json'
        const current = await store.read(key)
        if (b.profile) {
          ensure(b.profile.p && b.profile.prefs && b.profile.filters, 'Invalid backup')
          ensure((current.data?.version || 'empty') === version, 'Sync conflict', 409)
          ensure(typeof b.profile === 'object' && !Array.isArray(b.profile))
          const next = { profile: b.profile, version: revision(), at: new Date().toISOString() }
          await store.write(key, next, current.etag)
          return res.json(next)
        }
        return res.json(current.data || { version: 'empty' })
      }
      if (post) {
        ensure(staff(u), 'Sign in as an administrator', u.name ? 403 : 401)
        if (db.version !== version) throw stale()
        if (action === 'batch') {
          ensure(
            Array.isArray(b.ids) &&
              b.ids.length > 0 &&
              b.ids.length <= 40 &&
              ['archive', 'restore'].includes(b.operation),
          )
          for (const id of new Set(b.ids)) change(db, u, { id, action: b.operation, item: undefined })
        } else if (action === 'drafts') {
          ensure(Array.isArray(b.rows) && b.rows.length > 0 && b.rows.length <= 40)
          for (const item of b.rows) {
            ensure(
              ['Course', 'Announcement', 'Session', 'Work', 'Material', 'Presentation'].includes(
                item?.type,
              ),
            )
            change(db, u, { item: { ...item, publication: 'Draft' } })
          }
        } else if (['save', 'archive', 'restore', 'revert', 'delete'].includes(action))
          change(db, u, { ...b, action: action === 'delete' ? 'archive' : action })
        else if (action === 'permissions') {
          ensure(u.role === 'Superadmin', 'Forbidden', 403)
          const user = db.users.find((y) => y.name === b.name)
          ensure(
            user &&
              roles.includes(b.role) &&
              Array.isArray(b.courses) &&
              b.courses.every((c) => db.records.some((x) => x.type === 'Course' && x.id === c)),
          )
          const fields = {
            role: b.role,
            courses: b.courses,
            morg: b.morg === true,
            disabled: b.disabled === true,
          }
          db.audit ??= []
          db.audit.unshift({
            name: user.name,
            actor: u.name,
            at: new Date().toISOString(),
            before: { role: user.role, courses: user.courses, morg: user.morg, disabled: user.disabled },
            after: fields,
          })
          Object.assign(user, fields, { epoch: revision() })
        } else if (action === 'chatmate') {
          importStage = 'validate'
          chatmate(db, u, b.batch)
          importStage = 'save'
        } else if (action === 'import') {
          ensure(Array.isArray(b.messages) && b.messages.length > 0 && b.messages.length <= 40)
          for (const m of b.messages) intake(db, u, m)
        } else if (action === 'reviewBatch') {
          ensure(Array.isArray(b.ids) && b.ids.length > 0 && b.ids.length <= 40 && ['Rejected','Duplicate','Clarify','Conflict','Pending'].includes(b.state), 'Invalid review batch')
          for (const key of new Set(b.ids)) {
            const q = db.queue.find((x) => x.id === key)
            ensure(q && !['Approved','Published'].includes(q.state) && (nexus ? nexusScope(q) : manager(u) || (!q.outsideScope && u.courses.includes(q.course))), 'Forbidden', 403)
            q.reviewHistory ??= []
            q.reviewHistory.push({ from: q.state, to: b.state, actor: u.name, at: new Date().toISOString() })
            q.state = b.state
            if (b.state === 'Pending') q.conflict = false
            q.reviewer = u.name
            q.reviewed = new Date().toISOString()
          }
        } else if (action === 'reviewUndo') {
          ensure(manager(u) && !nexus, 'Forbidden', 403)
          const q = db.queue.find((x) => x.id === id)
          ensure(q?.state === 'Approved' && q.record && q.reviewed, 'No reversible approval')
          const record = db.records.find((x) => x.id === q.record)
          const latest = db.history.find((x) => x.id === q.record)
          ensure(record && latest && latest.actor === q.reviewer && latest.at <= q.reviewed && record.updated === latest.at && latest.at >= (q.approvalAt || q.reviewed) && !latest.before, 'Record changed or merged; manual correction required', 409)
          change(db, u, { id: q.record, action: 'archive', item: undefined })
          q.reviewHistory ??= []
          q.reviewHistory.push({ from: q.state, to: 'Pending', actor: u.name, at: new Date().toISOString() })
          q.state = 'Pending'
          q.record = undefined
          q.reviewer = u.name
          q.reviewed = new Date().toISOString()
        } else if (action === 'review') {
          const q = db.queue.find((q) => q.id === id)
          ensure(
            q && (manager(u) || (!q.outsideScope && u.courses.includes(q.course))),
            'Forbidden',
            403,
          )
          ensure(
            ['Pending', 'Rejected', 'Duplicate', 'Clarify', 'Conflict', 'Approved'].includes(b.state) &&
              !['Approved', 'Published'].includes(q.state),
          )
          if (nexus) {
            ensure(nexusScope(q) && !b.merge, 'Forbidden', 403)
            if (b.state === 'Approved') ensure(b.item?.visibility === 'Public' && b.item?.semester === q.semester && (b.item?.course === q.course || (['105','106'].includes(q.thread) && db.records.some((x) => x.type === 'Course' && x.id === b.item?.course && x.semester === q.semester && !x.archived && x.visibility !== 'Morg'))), 'Outside review scope', 403)
          }
          if (b.state === 'Approved') {
            ensure(
              ['Work', 'Announcement', 'Material', 'Presentation', 'Session'].includes(b.item?.type),
            )
            const approved = change(db, u, { id: b.merge, item: b.item })
            q.record = approved.id
            q.approvalAt = approved.updated
          }
          q.reviewHistory ??= []
          q.reviewHistory.push({ from: q.state, to: b.state, actor: u.name, at: new Date().toISOString() })
          q.state = b.state
          if (b.state === 'Pending') q.conflict = false
          q.reviewer = u.name
          q.reviewed = new Date().toISOString()
        } else throw new Fault('Unsupported operation')
        await persist()
      }
      if (importStage) importStage = 'respond'
      if (nexus) return res.json({ ok: true, version: db.version, item: db.queue.find((q) => q.id === id && nexusScope(q)) })
      const view = project(db, u)
      return res.json({
        ...view,
        lastDelivery: u.role === 'Superadmin' ? db.telegram : undefined,
        calendar: env.PUBLIC_CALENDAR === 'true',
        registration: env.ALLOW_REGISTRATION === 'true',
        webhook: u.role === 'Superadmin' && !!env.TELEGRAM_WEBHOOK_SECRET,
        audit: u.role === 'Superadmin' ? db.audit || [] : [],
      })
    } catch (err) {
      if (importStage === 'validate' && err.name === 'ZodError') {
        const issue = err.issues[0]
        const [, index, field] = issue.path
        const reason =
          {
            unrecognized_keys: 'Remove unsupported fields.',
            too_big: 'Shorten this field or reduce the batch size.',
            custom: 'Remove URLs, contact details or private identifiers.',
            invalid_format: 'Check the date or time format.',
          }[issue.code] || 'Check required fields and allowed values.'
        return res
          .status(400)
          .json({
            error: reason,
            row: typeof index === 'number' ? index + 1 : undefined,
            field: typeof field === 'string' ? field : undefined,
          })
      }
      if (importStage && !(err instanceof Fault)) {
        console.error('ChatMate import failed at ' + importStage)
        return res.status(503).json({
          error: {
            read: 'Could not load the board. Retry in a moment.',
            validate: 'Could not prepare the review. No changes were saved.',
            save: 'Could not confirm storage. Check Review before retrying.',
            respond: 'Import saved. Reload Review to see it.',
          }[importStage],
        })
      }
      const failure =
        err instanceof Fault
          ? err
          : err.name === 'ZodError'
            ? new Fault('Invalid import')
            : new Fault('Service unavailable. Retry.', 503)
      return res.status(failure.status).json({ error: failure.message })
    }
  }
}
