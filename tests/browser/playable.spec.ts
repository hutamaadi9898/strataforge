import { routeStep as input, useRouteClock } from '../route-clock'
import { test as base, expect, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { verifyReplay } from '../../src/client/persistence'
import type { Timed } from '../../specs/core-types'

const saveKey = 'strataforge_save_v2'
const witness = JSON.parse(readFileSync('tests/fixtures/seed-17190.json', 'utf8')) as {
  seed: number; actions: Timed[]
}
const test = base.extend<{ clean: void }>({
  clean: [async ({ page }, use) => {
    const failures: string[] = []
    page.on('pageerror', e => failures.push(e.message))
    page.on('requestfailed', req => failures.push(req.url()))
    page.on('response', resp => { if (resp.status() >= 400) failures.push(String(resp.status()) + ' ' + resp.url()) })
    await use()
    expect(failures, 'page exceptions or failed assets').toEqual([])
  }, { auto: true }]
})
test.use({ reducedMotion: 'reduce', viewport: { width: 1280, height: 720 } })

const action = (name: string) => '[data-act="' + name + '"]'
const btn = (page: Page, name: string) => page.locator(action(name))
const numberIn = (n: number) => new RegExp('(?:^|\\D)' + n.toLocaleString('en-US').replaceAll(',', '[, ]?') + '(?:$|\\D)')

async function open(page: Page, url = '/', seed = 42) {
  await page.goto(url)
  await expect(page.locator('#start')).toBeVisible()
  await page.locator('#seed').fill(String(seed))
}

async function assertFresh(page: Page) {
  await expect(page.locator('#play')).toBeVisible()
  await expect(page.locator('#pause-panel')).toBeHidden()
  await expect(page.locator('#play')).toBeFocused()
  await expect(page.locator('#board')).toHaveAttribute('data-mold', 'wedge_3')
  await expect(page.locator('#heat')).toHaveText(numberIn(0))
  await expect(page.locator('#scrap')).toHaveText(numberIn(0))
  await expect(page.locator('#locks')).toHaveText(numberIn(18))
}

for (const renderer of ['auto', 'canvas']) {
  test(renderer + ': practice projection, first lock, keyboard controls and safe pause', async ({ page }, info) => {
    await useRouteClock(page)
    await open(page, renderer === 'canvas' ? '/?renderer=canvas' : '/')
    await page.locator('#try').click()
    await expect(page.locator('#forecast')).toContainText('570')
    await btn(page, 'drop').click()
    await expect(page.locator('#lesson-start')).toBeVisible()
    await expect(page.locator('#heat')).toHaveText('570')
    await expect(page.locator('#last')).toContainText('150 Spark Plug')
    expect(await page.evaluate(k => localStorage.getItem(k), saveKey)).toBeNull()
    await page.locator('#lesson-start').click()
    await page.clock.runFor(32)
    await assertFresh(page)
    await expect(btn(page, 'drop')).toBeInViewport({ ratio: 0.99, timeout: 1500 })
    const board = page.locator('#board')
    await expect(board.locator('canvas')).toBeVisible()
    await expect(board).toHaveAttribute('data-renderer', /^(webgl|canvas)$/)
    const activeRenderer = (await board.getAttribute('data-renderer'))!
    if (renderer === 'canvas') expect(activeRenderer).toBe('canvas')
    if (renderer === 'auto' && info.project.name === 'chromium' && process.env.STRATA_TEST_SWIFTSHADER === '1') {
      expect(activeRenderer).toBe('webgl')
    }
    info.annotations.push({ type: 'renderer', description: activeRenderer })
    const opening = await board.screenshot({ path: info.outputPath('opening.png') })
    await expect(page.locator('#pause-panel')).toBeHidden()
    await input(page, 'x')
    await input(page, 'z')
    for (let i = 0; i < 3; i++) await input(page, 'ArrowLeft')
    await input(page, 'Space')
    await expect(page.locator('#locks')).toHaveText(numberIn(17))
    const placed = await board.screenshot({ path: info.outputPath('lock.png') })
    const samples = await page.evaluate(async urls => {
      const pixels = []
      for (const url of urls) {
        const image = new Image()
        image.src = url
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.width
        canvas.height = image.height
        const ctx = canvas.getContext('2d')!
        ctx.drawImage(image, 0, 0)
        // Interior of column 1: skip the grid, stroke and center glyph.
        pixels.push([1, 2, 3].map(row => {
          const data = ctx.getImageData(image.width * 0.23 / 9, (14 - row + 0.23) * image.height / 14, 1, 1).data
          return data[0]!
        }))
      }
      return pixels
    }, [opening, placed].map(buffer => 'data:image/png;base64,' + buffer.toString('base64')))
    for (const red of samples[0]!) expect(red).toBeLessThan(30)
    for (const red of samples[1]!.slice(0, 2)) expect(red).toBeGreaterThan(60)
    expect(samples[1]![2]).toBeLessThan(30)
    await input(page, 'i')
    await expect(page.locator('#inspect-panel')).toBeVisible()
    await input(page, 'Escape')
    await expect(page.locator('#pause-panel')).toBeVisible()
    await page.locator('#resume').click()
    await input(page, 'c')
    const held = await board.getAttribute('data-mold')
    expect(held).not.toBe('bar_3')
    await input(page, 'c')
    await expect(board).toHaveAttribute('data-mold', held!)
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    await expect(page.locator('#pause-panel')).toBeVisible()
    await page.locator('#resume').click()
    await expect(page.locator('#locks')).toHaveText(numberIn(17))
  })
}

test('skip starts a clean seed; bad save is untouched before the player opts in', async ({ page }) => {
  const malformed = '{"schemaVersion":2,"snapshot":'
  await page.addInitScript(({ k, v }) => localStorage.setItem(k, v), { k: saveKey, v: malformed })
  await open(page)
  expect(await page.evaluate(k => localStorage.getItem(k), saveKey)).toBe(malformed)
  await page.locator('#try').click()
  await page.locator('#skip').click()
  await assertFresh(page)
})

test('denied storage: in-memory defeat and retry', async ({ page }) => {
  await useRouteClock(page)
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Disabled', 'SecurityError') }
    })
  })
  await open(page)
  await page.locator('#start').click()
  await assertFresh(page)
  await expect(page.locator('#warning')).toContainText(/won.t be saved/i)
  for (let i = 0; i < 18 && !await page.locator('#result').isVisible(); i++) {
    await input(page, 'Space')
  }
  await expect(page.locator('#result')).toBeVisible()
  await page.locator('#new-run').click()
  await assertFresh(page)
})

test('landscape waits for the compact board breakpoint and a deliberate resume', async ({ page }) => {
  for (const width of [520, 529]) {
    await page.setViewportSize({ width, height: 320 })
    await open(page, '/?renderer=canvas')
    await page.locator('#start').click()
    await expect(page.locator('#size-warning')).toBeVisible()
    await expect(page.locator('#resume')).toBeDisabled()
    await expect(page.locator('#locks')).toHaveText('18')
    await page.setViewportSize({ width: 530, height: 320 })
    await expect(page.locator('#resume')).toBeEnabled()
    await expect(page.locator('#pause-panel')).toBeVisible()
    await page.locator('#resume').click()
    await assertFresh(page)
    for (const supported of [530, 568]) {
      await page.setViewportSize({ width: supported, height: 320 })
      const board = page.locator('#board')
      await expect(board).toBeInViewport({ ratio: 0.99 })
      expect((await board.boundingBox())!.height).toBeGreaterThanOrEqual(252)
    }
  }
})

for (const [width, height] of [[320, 568], [390, 844], [568, 320]] as const) {
  test.describe(width + 'x' + height + ' touch', () => {
    test.use({ hasTouch: true, viewport: { width, height } })
    test('fit, cancel, board tap, single lock and resume', async ({ page, browserName }, info) => {
      await useRouteClock(page)
      await open(page, '/?renderer=canvas', 17190)
      await page.locator('#try').tap()
      await btn(page, 'drop').tap()
      await expect(page.locator('#lesson-start')).toBeVisible({ timeout: 1500 })
      await expect(page.locator('#last')).toContainText('150 Spark Plug')
      await expect(page.locator('#heat')).toHaveText('570')
      expect(await page.evaluate(k => localStorage.getItem(k), saveKey)).toBeNull()
      await page.locator('#lesson-start').tap()
      await page.clock.runFor(32)
      await assertFresh(page)
      const drop = btn(page, 'drop')
      for (const element of [page.locator('#board'), page.locator('#forecast'), drop]) {
        await expect(element).toBeInViewport({ ratio: 0.99 })
      }
      const box = await drop.boundingBox()
      expect(box!.width).toBeGreaterThanOrEqual(44)
      expect(box!.height).toBeGreaterThanOrEqual(44)
      await page.screenshot({ path: info.outputPath('touch.png') })
      await expect(page.locator('#pause-panel')).toBeHidden()
      await page.locator('#board').tap()
      const point = { x: box!.x + 12, y: box!.y + 12 }
      if (browserName === 'chromium') {
        const device = await page.context().newCDPSession(page)
        for (const end of ['touchEnd', 'touchCancel'] as const) {
          await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
          if (end === 'touchEnd') {
            await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 4, y: 4 }] })
          }
          await device.send('Input.dispatchTouchEvent', { type: end, touchPoints: [] })
        }
        await device.detach()
      } else {
        await page.mouse.move(point.x, point.y)
        await page.mouse.down()
        await page.mouse.move(4, 4)
        await page.mouse.up()
      }
      await input(page, 'Shift')
      await expect(page.locator('#locks')).toHaveText(numberIn(18))
      await btn(page, 'pause').tap()
      await page.locator('#resume').tap()
      await expect(page.locator('#locks')).toHaveText(numberIn(18))
      await drop.tap()
      await page.clock.runFor(32)
      await expect(page.locator('#locks')).toHaveText(numberIn(17))
    })
  })
}

test('A1–A2: offline before the first Foundry through victory; no analytics requests', async ({ page, context }) => {
  await useRouteClock(page)
  test.setTimeout(90000)
  const traffic: string[] = []
  page.on('request', r => {
    if (!['document', 'script', 'stylesheet', 'image', 'font'].includes(r.resourceType()) ||
        new URL(r.url()).origin !== new URL(page.url() === 'about:blank' ? r.url() : page.url()).origin) {
      traffic.push(r.url())
    }
  })
  await open(page, '/?renderer=canvas', witness.seed)
  await page.locator('#start').click()
  await assertFresh(page)
  let visit = 0
  for (const entry of witness.actions) {
    const a = entry.action
    if (entry.seq === 17) await context.setOffline(true)
    if (a.type === 'move') await input(page, a.dx === 1 ? 'ArrowRight' : 'ArrowLeft')
    else if (a.type === 'rotate') await input(page, a.turn === 1 ? 'x' : 'z')
    else if (a.type === 'hard') await input(page, 'Space')
    else if (a.type === 'buy' || a.type === 'paint' || a.type === 'next_depth') {
      if (visit !== a.visit) {
        visit = a.visit
        await expect(page.locator('#payout')).toBeVisible()
        await expect(page.locator('#payout-heat')).toContainText(numberIn(visit === 1 ? 1447 : 4850))
        if (visit === 1) await expect(page.locator('#payout-heat')).toContainText(/× 1\.5.*1447 Heat/, { timeout: 1500 })
        await page.locator('#continue').click()
        await expect(page.locator('#foundry')).toBeVisible()
        await expect(page.locator('#wallet')).toContainText(numberIn(visit === 1 ? 35 : 52))
        if (visit === 1) {
          await page.locator('[data-buy="gravity_well"]').click()
          await page.locator('[data-to="L2"]').click()
          await expect(page.locator('#confirm')).toBeDisabled()
          await page.locator('#cancel').click()
          await expect(page.locator('#wallet')).toContainText(numberIn(35))
        }
      }
      if (a.type === 'next_depth') {
        await page.locator('#next-depth').click()
        await expect(page.locator('#play')).toBeVisible()
        continue
      }
      if (a.type === 'buy') {
        await page.locator('[data-buy="' + a.item + '"]').click()
        await page.locator('[data-to="' + a.to + '"]').click()
      } else {
        await page.locator('[data-vial="' + a.item + '"]').click()
        await page.locator('#mold').selectOption(a.mold)
        for (const index of a.cells) await page.locator('[data-cell="' + index + '"]').click()
      }
      await page.locator('#confirm').click()
    } else throw Error('Unexpected input at seq ' + entry.seq)
  }
  await expect(page.locator('#result')).toBeVisible()
  await expect(page.locator('#result')).toContainText(/victory|won|cleared/i)
  await expect(page.locator('#result')).toContainText(numberIn(12460))
  await expect(page.locator('#result')).toContainText(numberIn(49))
  const pending = page.waitForEvent('download')
  await page.locator('#result [data-save-replay]').click()
  const replay = await pending
  const verified = verifyReplay(readFileSync(await replay.path(), 'utf8'))
  expect(verified.state).toMatchObject({ runHeat: 12460, scrap: 49, phase: { kind: 'victory' } })
  expect(verified.actions.map(a => a.action)).toEqual(witness.actions.map(a => a.action))
  await page.locator('#new-run').click()
  await assertFresh(page)
  expect(traffic).toEqual([])
})

test('standalone HTML opens over file: without any server', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'file: smoke target is desktop Chromium')
  execFileSync(process.execPath, ['tools/package-offline.mjs'])
  const network: string[] = []
  page.on('request', req => { if (/^https?:/.test(req.url())) network.push(req.url()) })
  await context.setOffline(true)
  await open(page, pathToFileURL(resolve('dist/Strataforge.html')).href)
  await page.locator('#start').click()
  await assertFresh(page)
  await input(page, 'Space')
  await expect(page.locator('#locks')).toHaveText(numberIn(17))
  expect(network).toEqual([])
})

test('the production client accepts the canonical 81-tick replay checkpoint', async ({ page }) => {
  const save = verifyReplay(JSON.stringify(witness))
  expect(save.state).toMatchObject({ tick: 81, runHeat: 12460, scrap: 49, phase: { kind: 'victory' } })
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), { key: saveKey, value: JSON.stringify(save) })
  await page.goto('/')
  await page.locator('#load').click()
  await expect(page.locator('#result')).toContainText(numberIn(12460))
})

test('Hold between pointer press and release invalidates that Drop; pause restores only once', async ({ page }) => {
  await open(page, '/?renderer=canvas')
  await page.locator('#start').click()
  await assertFresh(page)
  const button = await btn(page, 'drop').boundingBox()
  await page.mouse.move(button!.x + 10, button!.y + 10)
  await page.mouse.down()
  await input(page, 'c')
  await page.mouse.up()
  await input(page, 'Shift')
  await expect(page.locator('#board')).toHaveAttribute('data-mold', 'bar_3')
  await expect(page.locator('#locks')).toHaveText('18')
  await input(page, 'Space')
  await expect(page.locator('#locks')).toHaveText('17')
  await input(page, 'Escape')
  await expect(page.locator('#pause-panel')).toBeVisible()
  await page.reload()
  await page.locator('#load').click()
  await expect(page.locator('#pause-panel')).toBeVisible()
  await page.locator('#resume').click()
  await expect(page.locator('#locks')).toHaveText('17')
  await input(page, 'v')
  await expect(btn(page, 'vent')).toBeDisabled()
  await expect(page.locator('#locks')).toHaveText('17')
})

test('A1 payout stays single across redraw, free swap and Foundry reload', async ({ page, browserName }) => {
  await useRouteClock(page)
  await open(page, '/', 17190)
  await page.locator('#start').click()
  for (const key of 'LLL!!RRR!RR!WWLL!') {
    await input(page, key === 'R' ? 'ArrowRight' : key === 'L' ? 'ArrowLeft' : key === '!' ? 'Space' : 'x')
  }
  await expect(page.locator('#payout')).toBeVisible()
  await page.clock.resume()
  const board = page.locator('#board')
  const requireWebGL = browserName === 'chromium' && process.env.STRATA_TEST_SWIFTSHADER === '1'
  if (requireWebGL) await expect(board).toHaveAttribute('data-renderer', 'webgl')
  if (await board.getAttribute('data-renderer') === 'webgl') {
    const lost = await page.locator('#board canvas').evaluate(el => {
      const cv = el as HTMLCanvasElement
      const gl = cv.getContext('webgl2') ?? cv.getContext('webgl')
      const extension = gl?.getExtension('WEBGL_lose_context')
      extension?.loseContext()
      return !!extension
    })
    if (requireWebGL) expect(lost).toBe(true)
    if (lost) await expect(board).toHaveAttribute('data-renderer', 'canvas')
  }
  await page.locator('#continue').click()
  await expect(page.locator('#wallet')).toContainText(numberIn(35))
  await page.locator('[data-buy="bellows_vent"]').click()
  await page.locator('[data-to="R4"]').click()
  await page.locator('#confirm').click()
  await expect(page.locator('#wallet')).toContainText(numberIn(28))
  await page.locator('[data-from="L2"]').click()
  await page.locator('[data-to="R4"]').click()
  await page.locator('#confirm').click()
  await page.reload()
  await page.locator('#load').click()
  await expect(page.locator('#wallet')).toContainText(numberIn(28))
  await expect(page.locator('[data-from="R4"]')).toContainText(/Spark/)
  await page.locator('#next-depth').click()
  await expect(page.locator('#depth')).toHaveText('2')
  await expect(page.locator('#scrap')).toHaveText('28')
})
