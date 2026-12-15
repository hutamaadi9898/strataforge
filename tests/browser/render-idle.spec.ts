import { test, expect } from '@playwright/test'

test('static views stop painting and a new view refreshes the board', async ({ page }) => {
  await page.addInitScript(() => {
    const ctx = CanvasRenderingContext2D.prototype
    const fill = ctx.fillRect
    ctx.fillRect = function (x, y, w, h) {
      if (this.canvas.parentElement?.id === 'board') {
        const count = Number(this.canvas.dataset.fills ?? 0)
        this.canvas.dataset.fills = String(count + 1)
      }
      return fill.call(this, x, y, w, h)
    }
  })
  await page.goto('/?renderer=canvas')
  const canvas = page.locator('#board canvas')
  const frames = () => page.evaluate(async () => {
    for (let i = 0; i < 6; i++) await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
  })
  const count = () => canvas.evaluate(el => Number(el.getAttribute('data-fills') ?? 0))
  await page.locator('#try').click()
  await frames()
  const initial = await count()
  expect(initial).toBeGreaterThan(0)
  await frames()
  expect(await count(), 'a static lesson only paints on a view change').toBe(initial)
  await page.locator('[data-act=drop]').click()
  await expect(page.locator('#heat')).toHaveText('570')
  await frames()
  expect(await count()).toBeGreaterThan(initial)
  await page.locator('#lesson-start').click()
  await page.keyboard.press('Escape')
  await expect(page.locator('#pause-panel')).toBeVisible()
  await frames()
  const paused = await count()
  await frames()
  expect(await count(), 'no painting behind a pause dialog').toBe(paused)
  await page.locator('#inspect-toggle').click()
  await frames()
  expect(await count()).toBeGreaterThan(paused)
  await page.locator('#resume').click()
  await page.keyboard.press('Space')
  await expect(page.locator('#locks')).toHaveText('17')
})

test('a stalled game clock pauses without consuming a Drop; deliberate Resume restores control', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:00:10Z'))
  await page.goto('/?renderer=canvas')
  await page.locator('#seed').fill('17190')
  await page.locator('#start').click()
  await page.clock.runFor(32)
  for (const delay of [275, 500, 1000]) {
    await page.clock.fastForward(delay)
    await expect(page.locator('#pause-panel')).toBeVisible()
    await expect(page.locator('#locks')).toHaveText('18')
    await page.locator('#resume').click()
    await page.clock.runFor(32)
    await expect(page.locator('#pause-panel')).toBeHidden()
  }
  await page.keyboard.press('Space')
  await page.clock.runFor(32)
  await expect(page.locator('#locks')).toHaveText('17')
})
