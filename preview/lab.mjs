import { chromium } from 'playwright'
import { start } from '../local.js'
import { sample } from './fixture.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const server = await start(4694, '.local/empty', undefined, undefined, '.local/preview/public')
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
const report = {
  browser: b.version(),
  network: 'loopback, unthrottled CPU, emulated viewport, synthetic guest',
  runs: [],
}
try {
  for (const width of [390, 1440]) {
    for (let i = 0; i < 3; i++) {
      const p = await b.newPage({ timezoneId: 'Asia/Tehran', viewport: { width, height: 900 } })
      await p.route('**/api/board', (r) => r.fulfill({ json: sample('2026-12-22') }))
      await p.clock.setFixedTime(new Date('2026-12-22T03:58:00Z'))
      await p.addInitScript(() => {
        window.metrics = { cls: 0, lcp: 0, longTasks: 0 }
        for (const type of ['largest-contentful-paint', 'layout-shift', 'longtask'])
          new PerformanceObserver((l) => {
            for (const e of l.getEntries()) {
              if (type === 'largest-contentful-paint') window.metrics.lcp = e.startTime
              if (type === 'layout-shift' && !e.hadRecentInput) window.metrics.cls += e.value
              if (type === 'longtask') window.metrics.longTasks++
            }
          }).observe({ type, buffered: true })
      })
      for (const cache of ['cold', 'warm']) {
        if (cache === 'cold') await p.goto('http://localhost:4694/#Home')
        else {
          await p.goto('http://localhost:4694/#Home')
          await p.reload()
        }
        await p.waitForSelector('.dashboard')
        await p.evaluate(() => navigator.serviceWorker.ready.then(() => true))
        await p.waitForTimeout(500)
        const data = await p.evaluate(async () => {
          const start = performance.now()
          document.querySelector('.picker [aria-current=date]').click()
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
          return { ...window.metrics, interaction: performance.now() - start }
        })
        report.runs.push({ width, cache, ...data })
      }
      if (i === 2 && width === 390) {
        for (const opaque of [false, true]) {
          const profile = await p.evaluate(async (opaque) => {
            const before = performance.memory?.usedJSHeapSize
            const tasks = window.metrics.longTasks
            document.querySelector('.tabs [data-id=Day]').click()
            if (opaque) {
              document.documentElement.classList.add('opaque', 'still')
            }
            const frames = []
            const start = performance.now()
            let last = start
            while (last - start < 10000) {
              const t = await new Promise((r) => requestAnimationFrame(r))
              frames.push(t - last)
              window.scrollTo(
                0,
                (document.body.scrollHeight - innerHeight) * (0.5 - 0.5 * Math.cos((t - start) / 500)),
              )
              last = t
            }
            for (let j = 0; j < 16; j++) {
              document.querySelector('.tabs [data-id=' + (j % 2 ? 'Day' : 'Week') + ']').click()
              if (opaque) document.documentElement.classList.add('opaque', 'still')
              await new Promise((r) => setTimeout(r, 55))
            }
            return {
              opaque,
              frames: frames.length,
              over25: frames.filter((x) => x > 25).length,
              longTasks: window.metrics.longTasks - tasks,
              before,
              after: performance.memory?.usedJSHeapSize,
              selected: document.querySelector('.tabs [aria-pressed=true]').dataset.id,
            }
          }, opaque)
          assert.equal(profile.selected, 'Day')
          report[opaque ? 'solid' : 'enhanced'] = profile
        }
      }
      await p.close()
    }
  }
} finally {
  fs.writeFileSync('evidence/lab.json', JSON.stringify(report, null, 2))
  await b.close()
  server.close()
}
