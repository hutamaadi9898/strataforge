import { chromium } from '@playwright/test'
import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const root = 'dist/'
const assets = new Map()
const names = ['index.html', ...readdirSync(root + 'assets').map(name => 'assets/' + name)]
const fingerprint = createHash('sha256')
for (const name of names.sort()) {
  const bytes = readFileSync(root + name)
  fingerprint.update(name).update(bytes)
  assets.set('/play/' + (name === 'index.html' ? '' : name), {
    content: gzipSync(bytes, { level: 9 }),
    type: name.endsWith('.js') ? 'text/javascript' : name.endsWith('.css') ? 'text/css' : 'text/html',
  })
}
const server = createServer((req, res) => {
  const asset = assets.get(new URL(req.url, 'http://127.0.0.1').pathname)
  if (!asset) { res.writeHead(404).end(); return }
  res.writeHead(200, {
    'content-type': asset.type, 'content-encoding': 'gzip', 'content-length': asset.content.length,
    'cache-control': 'no-store',
  }).end(asset.content)
})
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
try {
  await new Promise(done => server.listen(0, '127.0.0.1', done))
  const href = 'http://127.0.0.1:' + server.address().port + '/play/'
  console.log(JSON.stringify({
    scope: 'headless Chromium; fresh contexts, nested local gzip service, no CPU throttle, not physical device results',
    browser: browser.version(), build: fingerprint.digest('hex'), downMbps: 10, latencyMs: 50,
  }))
  for (const [width, height] of [[1280, 720], [390, 844]]) {
    const runs = []
    for (let i = 0; i < 5; ++i) {
      const page = await browser.newPage({
        viewport: { width, height }, hasTouch: width === 390, isMobile: width === 390,
        deviceScaleFactor: 1, reducedMotion: 'reduce',
      })
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      page.on('requestfailed', req => errors.push(req.url()))
      page.on('response', response => { if (!response.ok()) errors.push(response.url()) })
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Network.enable')
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false, latency: 50, downloadThroughput: 1_250_000, uploadThroughput: 1_250_000,
      })
      await page.goto(href)
      const sample = await page.evaluate(async () => {
        const frame = () => new Promise(done => requestAnimationFrame(done))
        const start = document.querySelector('#start')
        const ready = () => !!start && !start.disabled && start.getBoundingClientRect().height > 0
        for (let f = 0; f < 300 && !ready(); ++f) await frame()
        await frame()
        if (!ready()) throw Error('Start not visible')
        const homeMs = Math.round(performance.now())
        document.querySelector('#seed').value = '42'
        start.click()
        const board = document.querySelector('#board')
        for (let f = 0; f < 300 && !(board.dataset.renderer && board.querySelector('canvas')?.getBoundingClientRect().width > 0); ++f) await frame()
        if (!board.dataset.renderer) throw Error('Renderer not mounted')
        await frame()
        await frame()
        return { homeMs, boardMs: Math.round(performance.now()), renderer: board.dataset.renderer }
      })
      await page.keyboard.press('Space')
      await page.waitForFunction(() => document.querySelector('#locks')?.textContent === '17', null, { timeout: 5000 })
      assert.deepEqual(errors, [])
      runs.push(sample)
      await page.close()
    }
    const median = key => runs.map(run => run[key]).sort((a, b) => a-b)[2]
    console.log(JSON.stringify({ width, height, runs, medianHomeMs: median('homeMs'), medianBoardMs: median('boardMs') }))
  }
} finally {
  await browser.close()
  server.close()
}
