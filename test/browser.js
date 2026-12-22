import { documentFixture } from './pdf.js'
import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { start, disk } from '../local.js'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { migrate, change } from '../server/academic.js'
import { today, shift } from '../public/domain.js'
import assert from 'node:assert/strict'
const dir = await mkdtemp(tmpdir() + '/tefl-'),
  db = migrate(),
  password = randomUUID(),
  url = 'http://localhost:4351'
const actor = { role: 'Superadmin', name: 'admin', morg: true }
const base = {
  course: 'course-0',
  semester: 'legacy',
  publication: 'Published',
  title: 'Reading practice · درس زبان',
  body: 'Read pages 2 through 5',
  source: 'Restricted class message',
}
const x = change(db, actor, {
  item: { ...base, type: 'Work', kind: 'Assignment', date: today(), certainty: 'Confirmed' },
})
change(db, actor, {
  item: {
    ...base,
    type: 'Session',
    title: 'Workshop',
    date: today(),
    time: '13:00',
    end: '14:30',
    room: '12',
    repeat: 'Weekly',
    until: shift(today(), 30),
  },
})
change(db, actor, { item: { ...base, type: 'Material', title: 'Study guide', access: 'Metadata only' } })
change(db, actor, { item: { ...base, type: 'Announcement', title: 'New announcement' } })
change(db, actor, {
  item: { ...base, type: 'Work', kind: 'Task', title: 'Restricted item', visibility: 'Morg' },
})
await disk(dir).write('coursework.json', db)
const server = await start(4351, dir, password, undefined, process.env.WEBROOT || 'public')
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
const errors = [],
  overflows = [],
  audits = []
try {
  const ctx = await browser.newContext({
    timezoneId: 'America/New_York',
    viewport: { width: 360, height: 790 },
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.stack)
  })
  page.setDefaultTimeout(4000)
  const go = async (key) => {
    await page.evaluate((k) => {
      location.hash = k
    }, key)
    await page.waitForTimeout(60)
  }
  const click = async (sel) => page.locator(sel).first().click()
  const fill = async (name, v) => page.locator('dialog [name="' + name + '"]').fill(v)
  const pick = async (name, v) => page.locator('dialog [name="' + name + '"]').selectOption(v)
  const enter = async (name, register = false) => {
    await click('[data-act=login]')
    if (register) await click('[data-act=register]')
    await fill('username', name)
    await fill('password', password)
    await click('dialog form button.primary')
    await page.waitForSelector('[data-act=logout]')
  }
  async function check(label) {
    const over = await page.evaluate(
      () =>
        document.documentElement.scrollWidth > innerWidth + 1 ||
        [...document.querySelectorAll('dialog[open],main,.panel')].some(
          (el) => el.scrollWidth > el.clientWidth + 2,
        ),
    )
    if (over) overflows.push(label)
  }
  async function axe(label) {
    const r = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    audits.push([label, r.violations.map((v) => [v.id, v.nodes[0].target])])
  }
  await page.addInitScript(() => {
    new PerformanceObserver((l) => {
      window.paint = l.getEntries().at(-1)?.startTime
    }).observe({ type: 'largest-contentful-paint', buffered: true })
    window.cls = 0
    new PerformanceObserver((l) => {
      window.cls += l
        .getEntries()
        .filter((e) => !e.hadRecentInput)
        .reduce((n, e) => n + e.value, 0)
    }).observe({ type: 'layout-shift', buffered: true })
  })
  await page.goto(url)
  await page.waitForSelector('#next')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await page.waitForTimeout(500)
  console.log(
    'Local mobile metrics',
    await page.evaluate(() => ({ LCP: window.paint, CLS: window.cls })),
  )
  await axe('Home')
  await click('.bottom a[href="#Timetable"]')
  await page.waitForSelector('.bottom a[href="#Timetable"][aria-current=page]')
  await click('.bottom a[href="#More"]')
  await click('.moreLink[href="#Materials"]')
  await page.waitForSelector('[name=libraryQuery]')
  await click('.bottom a[href="#Home"]')
  await page.waitForSelector('.dashboard')
  await click('[data-act=complete]')
  await click('#toast button')
  assert.equal(await page.locator('[data-act=complete]').first().getAttribute('aria-label'), 'Complete')
  await click('.picker [aria-current=date]')
  await page.waitForSelector('[data-act=mode][data-id=Day].selected')
  assert(!(await page.innerText('main')).includes('=>'))
  await go('Timetable')
  assert((await page.innerText('main')).includes('Workshop'))
  await go('Materials')
  assert((await page.innerText('main')).includes('Study guide'))
  await page.getByRole('link', { name: 'Study guide' }).first().click()
  await click('[data-act=reader]')
  await page.setInputFiles('#localPDF', {
    name: 'test.pdf',
    mimeType: 'application/pdf',
    buffer: documentFixture(),
  })
  await page.waitForFunction(() => document.querySelector('#pdfStatus')?.textContent === '1 / 2')
  await page.fill('[name=findPDF]', 'Beta')
  await click('[data-act=findPdf]')
  await page.waitForFunction(() => document.querySelector('#pdfStatus')?.textContent === '2 / 2')
  await click('[data-act=keepPdf]')
  await page.waitForFunction(() => document.querySelector('#pdfStatus')?.textContent === 'Saved')
  await click('dialog [data-act=close]')
  await go('Coursework')
  await click('[data-act=complete]')
  assert.equal(await page.locator('[data-act=complete]').first().getAttribute('aria-label'), 'Reopen')
  await go('record/' + x.id)
  assert((await page.innerText('main')).includes('Time unspecified'))
  await page.fill('[name=notes]', 'Private student note')
  await click('[data-form=progress] button.primary')
  await page.reload()
  await page.waitForSelector('[name=notes]')
  assert.equal(await page.inputValue('[name=notes]'), 'Private student note')
  const other = await browser.newPage()
  await other.goto(url + '/#record/' + x.id)
  await other.waitForSelector('[name=notes]')
  assert.equal(await other.inputValue('[name=notes]'), '')
  assert.equal(await other.inputValue('[name=status]'), 'Not started')
  await other.close()
  await ctx.setOffline(true)
  await page.reload()
  await page.waitForSelector('[name=notes]')
  await page.fill('[name=notes]', 'Saved offline')
  await click('[data-form=progress] button.primary')
  await ctx.setOffline(false)
  await page.reload()
  await page.waitForSelector('[name=notes]')
  assert.equal(await page.inputValue('[name=notes]'), 'Saved offline')
  await enter('newstudent', true)
  await go('Workspace')
  await click('[data-act=migrate]')
  await click('[data-act=sync]')
  await page.waitForTimeout(400)
  await go('record/' + x.id)
  assert.equal(await page.inputValue('[name=notes]'), 'Saved offline')
  await click('[data-act=logout]')
  await page.waitForSelector('[data-act=login]')
  await enter('admin')
  await go('Coursework')
  await click('[data-act=new]')
  await fill('title', 'Admin test')
  await pick('course', 'course-0')
  await pick('publication', 'Published')
  page.on('dialog', (d) => d.accept())
  await check('Admin dialog')
  await click('dialog form button.primary')
  await page.waitForSelector('dialog', { state: 'hidden' })
  await page.getByText('Admin test', { exact: true }).first().click()
  await click('[data-act=edit]')
  await fill('title', 'Admin revised')
  await click('dialog form button.primary')
  await page.getByText('Admin revised', { exact: true }).first().waitFor()
  await go('Administration')
  await page.selectOption('[name=manageType]', 'Work')
  await page.fill('[name=find]', 'Admin revised')
  assert.equal(await page.locator('#manage .item').count(), 1)
  await click('#manage .bulk')
  assert(await page.locator('#selection').isVisible())
  await click('#manage .bulk')
  assert(await page.locator('#selection').isHidden())
  const item = page.locator('#manage .item').filter({ hasText: 'Admin revised' })
  await item.locator('[data-act=archive]').click()
  await item.locator('[data-act=restore]').click()
  await item.locator('[data-act=archive]').waitFor()
  await page.reload()
  await page.waitForSelector('#manage')
  await axe('Admin')
  await go('Import')
  await page.waitForSelector('#chatmatePrompt', { state: 'attached' })
  assert.match(await page.inputValue('#chatmatePrompt'), /course-1/)
  const packet = JSON.stringify({
    semester: 'legacy',
    items: [
      {
        course: 'course-1',
        kind: 'Task',
        title: 'ChatMate reading',
        evidence: 'Class notice',
        wording: 'Next week',
      },
    ],
  })
  await page.fill('[name=batch]', '{')
  await click('[data-form=chatmate] button.primary')
  const feedback = page.locator('[data-form=chatmate] .importFeedback')
  await feedback.waitFor()
  assert.match(await feedback.innerText(), /Invalid JSON/)
  await page.fill('[name=batch]', packet.replace('ChatMate reading', '@contact'))
  await click('[data-form=chatmate] button.primary')
  await page.getByText(/Item 1 · title.*HTTP 400/).waitFor()
  await page.fill('[name=batch]', packet)
  await click('[data-form=chatmate] button.primary')
  await page.waitForURL('**/#Review')
  await click('[data-act=approve]')
  assert.equal(await page.inputValue('dialog [name=title]'), 'ChatMate reading')
  assert.equal(await page.inputValue('dialog [name=publication]'), 'Draft')
  assert.equal(await page.inputValue('dialog [name=certainty]'), 'Awaiting clarification')
  await page.keyboard.press('Escape')
  await go('Import')
  await page.setInputFiles('#chatmateFile', {
    name: 'board.json',
    mimeType: 'application/json',
    buffer: Buffer.from(packet),
  })
  await click('[data-form=chatmate] button.primary')
  await page.waitForURL('**/#Review')
  await page.getByText('Duplicates · 1', { exact: true }).waitFor()
  await go('Import')
  const items = Array.from({ length: 40 }, (_, i) => ({
    ...JSON.parse(packet).items[0],
    title: 'Entry ' + i,
    body: 'a'.repeat(360),
  }))
  const exportFile = {
    name: 'full.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ semester: 'legacy', items })),
  }
  await page.setInputFiles('#file', exportFile)
  await click('[data-form=import] button.primary')
  await page.waitForURL('**/#Review')
  await page.getByText('Pending · 41', { exact: true }).waitFor()
  await go('Import')
  await page.setInputFiles('#chatmateFile', exportFile)
  await click('[data-form=chatmate] button.primary')
  await page.waitForURL('**/#Review')
  await page.getByText('Duplicates · 41', { exact: true }).waitFor()

  for (const width of [320, 360, 375, 390, 412, 430, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 850 })
    for (const key of [
      'Home',
      'Coursework',
      'Calendar',
      'Timetable',
      'Materials',
      'Settings',
      'Administration',
      'Courses',
      'record/' + x.id,
    ]) {
      await go(key)
      await check(width + ':' + key)
    }
  }
  await page.setViewportSize({ width: 360, height: 790 })
  await go('Settings')
  await page.selectOption('[name=language]', 'فارسی')
  await page.selectOption('[name=theme]', 'Dark')
  await page.selectOption('[name=calendar]', 'Persian')
  await click('[data-form=settings] button.primary')
  assert.equal(await page.getAttribute('html', 'dir'), 'rtl')
  await go('Home')
  await axe('Dark RTL Home')
  for (const k of [
    'Calendar',
    'Timetable',
    'Coursework',
    'Settings',
    'Administration',
    'Materials',
    'Announcements',
    'Workspace',
    'Review',
    'History',
    'Search',
    'Import',
    'Users',
    'Notifications',
    'Morg',
    'Presentations',
  ]) {
    await go(k)
    await check('RTL:' + k)
  }
  await go('Coursework')
  await axe('Dark RTL coursework')
  console.log('Axe', JSON.stringify(audits), 'Overflow', overflows, 'Errors', errors)
  assert.deepEqual(overflows, [])
  assert.deepEqual(errors, [])
  assert(audits.every((a) => a[1].length === 0))
} finally {
  await browser.close()
  server.close()
  await rm(dir, { recursive: true, force: true })
}
