import { chromium } from 'playwright'
import fs from 'node:fs'
import { sample } from './fixture.js'
import { start } from '../local.js'
const dir = '.local/upgrade-shell'
const use = (version) => fs.cpSync('.local/' + version + '/public', dir, { recursive: true })
use('baseline')
const server = await start(4692, '.local/upgrade-data', undefined, undefined, dir)
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
try {
  const p = await browser.newPage()
  await p.route('**/api/board', (r) => r.fulfill({ json: sample() }))
  await p.goto('http://localhost:4692/')
  for (const version of ['baseline', 'preview', 'baseline']) {
    use(version)
    const key = fs.readFileSync(dir + '/sw.js', 'utf8').match(/tefl-shell-\w+/)[0]
    await p.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready
      await reg.update()
    })
    await p.waitForFunction(
      async (key) => {
        const keys = (await caches.keys()).filter((v) => v.startsWith('tefl-shell-'))
        return keys.length === 1 && keys[0] === key
      },
      key,
      { timeout: 12000 },
    )
    await p.reload()
    await p.waitForSelector('main')
    console.log(version, key, await p.title())
  }
} finally {
  await browser.close()
  server.close()
}
