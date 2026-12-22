import { chromium } from 'playwright'
import { start } from '../local.js'
import { sample } from '../preview/fixture.js'
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises'
import { AxeBuilder } from '@axe-core/playwright'
const dir = await mkdtemp('/tmp/sru-day-'),
  port = Number(process.env.PORT || 4788)
const server = await start(port, dir, undefined, undefined, '.build/public')
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
const mode = process.argv[2] || 'review',
  name = '.local/almanac/' + mode,
  output = { count: 0, errors: [], axe: {}, sizes: [] }
if (!/^(full|axe|review)$/.test(mode)) throw Error('Use full, axe or review')
await mkdir(name, { recursive: true })
const pages = [
  'Home',
  'Timetable',
  'Calendar',
  'Coursework',
  'Courses',
  'Materials',
  'Announcements',
  'Presentations',
  'Workspace',
  'Settings',
  'More',
  'Notifications',
  'Search',
  'Saved',
  'record/guide',
  'record/review',
  'record/c1',
  'Login',
  'Administration',
  'Review',
  'Users',
  'History',
  'Import',
  'Morg',
  'Editor',
]
const full = mode.startsWith('full'),
  axe = mode.startsWith('axe')
async function run(lang, theme, kind) {
  const c = await b.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: 'block',
    timezoneId: 'Asia/Tehran',
  })
  const p = await c.newPage()
  p.setDefaultTimeout(6500)
  p.on('pageerror', (e) => output.errors.push(e.message))
  const board = sample('2026-12-22')
  board.preview = false
  board.records = board.records.filter((x) => x.id !== 'advisory')
  board.records.find((x) => x.id === 'session-3').end = '09:30'
  board.records.find((x) => x.id === 'session-4').room = '204'
  Object.assign(
    board.records.find((x) => x.id === 'review'),
    { date: '2026-12-22', time: '16:00' },
  )
  board.records.push({
    ...board.records.find((x) => x.id === 'review'),
    type: 'Announcement',
    title: 'New reading guide',
    id: 'notice',
    subject: 'General',
  })
  if (kind === 'empty') board.records = []
  if (kind === 'heavy')
    board.records.push(
      ...Array.from({ length: 18 }, (_, i) => ({
        ...board.records[i % board.records.length],
        id: 'heavy' + i,
        title:
          'روش تدریس و یادگیری · Interdisciplinary phonological awareness and discourse analysis '.repeat(
            3,
          ),
      })),
    )
  let staff = false
  await p.route('**/*', (r) =>
    r
      .request()
      .url()
      .startsWith('http://localhost:' + port + '/')
      ? r.request().url().endsWith('api/board')
        ? r.fulfill({
            json: staff
              ? {
                  ...board,
                  admin: true,
                  account: { name: 'admin', role: 'Superadmin', courses: [], morg: true },
                  users: [{ name: 'sample', role: 'Student', courses: [] }],
                }
              : board,
          })
        : r.continue()
      : r.abort(),
  )
  await p.addInitScript(
    ({ lang, theme }) =>
      localStorage.setItem(
        'tefl-v2:guest',
        JSON.stringify({
          prefs: { theme, language: lang === 'fa' ? 'فارسی' : 'English', calendar: 'Dual' },
        }),
      ),
    { lang, theme },
  )
  await p.clock.setFixedTime(new Date('2026-12-22T06:05:00Z'))
  const base = 'http://localhost:' + port + '/'
  await p.goto(base)
  await p.waitForSelector('main h1')
  for (const key of pages) {
    await p.setViewportSize({ width: axe && lang === 'en' ? 1366 : 390, height: 844 })

    if (key === 'Administration') {
      staff = true
      await p.reload()
      await p.waitForSelector('[data-act=logout]')
      if (lang === 'fa' || theme === 'Dark') {
        await p.evaluate(() => {
          let prefs = localStorage.getItem('tefl-v2:guest')
          localStorage.setItem('tefl-v2:admin', prefs)
        })
        await p.reload()
      }
    }
    if (key === 'Login') await p.click('[data-act=login]')
    else if (key === 'Editor') {
      await p.evaluate(() => (location.hash = 'Administration'))
      await p.click('[data-act=new][data-id=Work]')
    } else if (key !== 'Home')
      await p.evaluate(
        (k) =>
          new Promise((r) => {
            addEventListener('hashchange', () => r(), { once: true })
            location.hash = k
          }),
        key,
      )
    await p.evaluate(() => document.fonts.ready)
    await p.waitForTimeout(full ? 15 : 220)
    const label = key.replace('/', '-') + '-' + kind + '-' + lang + '-' + theme
    for (const width of full
      ? [360, 390, 768, 1366, 1920]
      : axe
        ? [lang === 'en' ? 1366 : 390]
        : [390, 1366]) {
      await p.setViewportSize({ width, height: width < 768 ? 844 : 900 })
      if (
        key === 'Timetable' &&
        width >= 768 &&
        (await p.locator('.tabs [data-id=Week]').getAttribute('aria-pressed')) === 'false'
      )
        await p.locator('.tabs [data-id=Week]').click()
      const stats = await p.evaluate(() => [
        document.documentElement.scrollWidth - innerWidth,
        document.documentElement.lang,
        document.documentElement.classList.contains('dark'),
      ])
      output.count++
      if (stats[0] > 0 || stats[1] !== lang || stats[2] !== (theme === 'Dark'))
        output.errors.push([label, width, ...stats])
      if (
        (!full && !axe) ||
        (full &&
          kind === 'normal' &&
          [390, 1366].includes(width) &&
          ['Home', 'Timetable', 'Calendar', 'Coursework', 'Courses'].includes(key))
      )
        await p.screenshot({ path: name + '/' + label + '-' + width + '.png' })
      if (axe) {
        const audit = await new AxeBuilder({ page: p }).analyze()
        output.axe[label] = audit.violations.map((v) => [
          v.id,
          v.nodes[0].target,
          v.nodes[0].failureSummary.slice(0, 220),
        ])
        if (audit.violations.length) console.log(label, JSON.stringify(output.axe[label]))
      }
    }
    if (key === 'Login' || key === 'Editor') await p.keyboard.press('Escape')
  }
  await c.close()
}
try {
  for (const kind of full ? ['normal', 'empty', 'heavy'] : ['normal'])
    for (const [lang, theme] of full
      ? [
          ['en', 'Light'],
          ['fa', 'Dark'],
          ['en', 'Dark'],
          ['fa', 'Light'],
        ]
      : [
          ['en', 'Light'],
          ['fa', 'Dark'],
        ])
      await run(lang, theme, kind)
} finally {
  console.log(output.count, output.errors.length, output.errors.slice(0, 4))
  await writeFile(name + '/audit.json', JSON.stringify(output, null, 2))
  await b.close()
  server.close()
  await rm(dir, { recursive: true })
}

if (output.errors.length || Object.values(output.axe).some((v) => v.length)) process.exitCode = 1
