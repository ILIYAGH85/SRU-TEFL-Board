import { chromium } from 'playwright'
import { start } from '../local.js'
import { sample } from './fixture.js'
import fs from 'node:fs'
const server = await start(4687, '.local/empty', undefined, undefined, '.local/baseline/public')
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
try {
  const p = await b.newPage({
    viewport: { width: 1363, height: 936 },
    timezoneId: 'Asia/Tehran',
    serviceWorkers: 'block',
  })
  await p.route('**/api/board', (r) => r.fulfill({ json: sample('2026-12-22') }))
  await p.clock.setFixedTime(new Date('2026-12-22T03:58:00Z'))
  await p.goto('http://localhost:4687/')
  await p.waitForSelector('.slot')
  await p.evaluate(() => document.fonts.ready)
  await p.screenshot({ path: 'evidence/baseline-1363.png' })
  console.log(
    await p.locator('#next').innerText(),
    await p
      .locator('.slot bdi')
      .evaluateAll((els) =>
        els.map((x) => [
          x.textContent,
          x.getBoundingClientRect().width,
          x.getBoundingClientRect().height,
        ]),
      ),
  )
} finally {
  await b.close()
  server.close()
}
