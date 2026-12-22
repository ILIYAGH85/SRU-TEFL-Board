import { chromium } from 'playwright'
import fs from 'node:fs'
import { start } from '../local.js'
import { sample } from './fixture.js'
import assert from 'node:assert/strict'
const srv = await start(4690, '.local/empty', undefined, undefined, '.local/preview/public')
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
const report = { browser: browser.version(), cases: 0, errors: [], geometry: {} }
try {
  const p = await browser.newPage({
    timezoneId: 'Asia/Tehran',
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
  })
  p.on('pageerror', (e) => report.errors.push(e.message))
  p.setDefaultTimeout(6500)
  const db = sample('2026-12-22')
  await p.route('**/api/board', (r) => r.fulfill({ json: db }))
  await p.clock.setFixedTime(new Date('2026-12-22T03:58:00Z'))
  const base = 'http://localhost:4690/'
  await p.goto(base)
  await p.waitForSelector('.slot')
  assert.match(await p.innerText('.urgent'), /08:00.*Uncertain/)
  assert.match(await p.innerText('#next'), /Introduction to Fiction/)
  assert.match(await p.innerText('#next'), /2 hours 32 minutes/)
  await p.click('.urgent a')
  await p.waitForSelector('.recordNav')
  assert.match(await p.innerText('main'), /course office/)
  await p.goBack()
  const pages = [
    'Home',
    'Coursework',
    'Timetable',
    'Calendar',
    'Courses',
    'Materials',
    'Announcements',
    'Presentations',
    'Settings',
    'Workspace',
    'Search',
    'Notifications',
    'More',
    'record/guide',
    'record/review',
    'Saved',
  ]
  for (const lang of ['en', 'fa'])
    for (const theme of ['Light', 'Dark']) {
      await p.evaluate(
        ([lang, theme]) =>
          localStorage.setItem(
            'tefl-v2:guest',
            JSON.stringify({
              prefs: {
                language: lang === 'en' ? 'English' : 'فارسی',
                numbers: lang === 'fa' ? 'Persian' : 'English',
                theme,
              },
            }),
          ),
        [lang, theme],
      )
      await p.reload()
      await p.waitForSelector('main h1')
      for (const key of pages) {
        await p.evaluate(async (k) => {
          if (location.hash !== '#' + k)
            await new Promise((resolve) => {
              addEventListener('hashchange', () => resolve(), { once: true })
              location.hash = k
            })
          await document.fonts.ready
        }, key)
        for (const width of [1363, 390, 768, 1440, 320, 360, 375, 412, 430, 1024, 1280, 1920]) {
          await p.setViewportSize({ width, height: 936 })
          const stats = await p.evaluate(() => ({
            over: document.documentElement.scrollWidth - innerWidth,
            slots: [...document.querySelectorAll('.slot bdi')].map((el) => [
              el.offsetWidth,
              el.offsetHeight,
              el.scrollWidth,
              el.parentElement.lastElementChild.getBoundingClientRect().x,
            ]),
          }))
          const label = [key, width, lang, theme].join('-')
          if (stats.over > 1) report.errors.push([label, 'overflow', stats.over])
          if (key === 'Home') {
            if (
              new Set(stats.slots.map((v) => v[0])).size !== 1 ||
              stats.slots.some(([w, h, sw]) => h > 33 || sw > w + 1) ||
              new Set(stats.slots.map((v) => v[3])).size !== 1
            )
              report.errors.push([label, stats.slots])
            if (width === 1363) report.geometry[label] = stats.slots
          }
          report.cases++
          if (
            ([390, 768, 1440].includes(width) &&
              lang === 'en' &&
              theme === 'Light' &&
              pages.slice(0, 9).includes(key)) ||
            (key === 'Home' && width === 1363) ||
            (lang === 'fa' && theme === 'Dark' && width === 390 && key === 'Home')
          )
            await p.screenshot({ path: 'evidence/' + label + '.png' })
        }
      }
    }
  console.log(report.cases, report.errors.length, report.errors.slice(0, 3))
  assert.equal(report.errors.length, 0)
} finally {
  fs.writeFileSync('evidence/visual.json', JSON.stringify(report, null, 2))
  await browser.close()
  srv.close()
}
