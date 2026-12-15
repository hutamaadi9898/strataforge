import { routeStep, useRouteClock } from '../route-clock'
import { test, expect } from '@playwright/test'

const screens = [
  [320, 568], [390, 844], [568, 320], [640, 360],
  [900, 560], [1024, 768], [1280, 720], [1440, 900],
] as const

test('the stage, rail centers and all live controls fit the opening viewport', async ({ page }) => {
  await page.goto('/?renderer=canvas')
  await page.fill('#seed', '17190')
  await page.click('#start')
  await expect(page.locator('#board')).toHaveAttribute('data-renderer', 'canvas')
  for (const [width, height] of screens) {
    await page.setViewportSize({ width, height })
    const observation = await page.evaluate(() => {
      const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
      const board = rect('#board')
      const buttons = [...document.querySelectorAll('#controls button[data-act]')].map(b => b.getBoundingClientRect())
      const outside = [board, rect('#status'), rect('#info'), ...buttons].filter(box =>
        box.left < -0.5 || box.top < -0.5 || box.right > innerWidth + .5 || box.bottom > innerHeight + .5)
      const rails = [...document.querySelectorAll('.rail span')].map(r => {
        const label = r.getAttribute('aria-label')!.split(':')[0]!
        const row = Number(label.slice(1))
        const rail = r.getBoundingClientRect()
        return Math.abs(rail.top + rail.height / 2 - (board.bottom - (row - .5) * board.height / 14))
      })
      return {
        outside: outside.length, controls: buttons.length,
        smallest: Math.min(...buttons.map(box => Math.min(box.width, box.height))),
        width: board.width, height: board.height, rails,
      }
    })
    const context = width + '×' + height + ': ' + JSON.stringify(observation)
    expect(observation.outside, context).toBe(0)
    expect(observation.controls, context).toBe(10)
    expect(observation.smallest, context).toBeGreaterThanOrEqual(44)
    expect(Math.abs(observation.width * 14 / 9 - observation.height), context).toBeLessThan(1)
    if (width === 1280) expect(observation.width, context).toBeGreaterThan(390)
    expect(observation.rails, context).toHaveLength(6)
    expect(Math.max(...observation.rails), context).toBeLessThan(1)
  }
})

for (const renderer of ['canvas', 'auto']) {
  test('practice ghost shows Iron, Glass, Iron; no motion required: ' + renderer, async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/?renderer=' + renderer)
    await page.click('#try')
    const board = page.locator('#board')
    await expect(board).toHaveAttribute('data-renderer', /^(webgl|canvas)$/)
    await expect(board).toHaveAttribute('data-landing', '4,2')
    const actual = (await board.getAttribute('data-renderer'))!
    info.annotations.push({ type: 'renderer', description: actual })
    if (renderer === 'canvas') expect(actual).toBe('canvas')
    if (renderer === 'auto' && info.project.name === 'chromium' && process.env.STRATA_TEST_SWIFTSHADER === '1') {
      expect(actual).toBe('webgl')
    }

    // Sample only a central 44% square inside each projected cell: no outer edge or row bracket.
    await expect.poll(async () => {
      const frame = await board.screenshot({ path: info.outputPath('ghost.png') })
      return page.evaluate(async source => {
        const image = new Image()
        image.src = source
        await image.decode()
        const c = document.createElement('canvas')
        const ctx = c.getContext('2d')!
        c.width = image.width
        c.height = image.height
        ctx.drawImage(image, 0, 0)
        return [4, 5, 6].map(col => {
          const size = Math.floor(.44 * c.width / 9)
          const x = Math.round((col - .5) * c.width / 9 - size / 2)
          const y = Math.round(12.5 * c.height / 14 - size / 2)
          const px = ctx.getImageData(x, y, size, size).data
          let marked = false, center = false
          for (let i = 0; i < size * size; i++) {
            if (px[4 * i]! < 130 || px[4 * i + 1]! < 100) continue
            marked = true
            if (Math.abs(i % size - size / 2) < 2 && Math.abs(Math.floor(i / size) - size / 2) < 2) center = true
          }
          return center ? 'slash' : marked ? 'hollow' : 'blank'
        })
      }, 'data:image/png;base64,' + frame.toString('base64'))
    }).toEqual(['hollow', 'slash', 'hollow'])
    await page.keyboard.press('Space')
    await expect(page.locator('#heat')).toHaveText('570')
    expect(await page.locator('#play').evaluate(e => e.getAnimations({ subtree: true }).length)).toBe(0)
  })
}

test('rack cells display their mineral instead of inheriting the first mineral style', async ({ page }) => {
  const { catalog } = await import('../../src/core/catalog')
  await useRouteClock(page)
  await page.goto('/?renderer=canvas')
  await page.fill('#seed', '17190')
  await page.click('#start')
  const next = page.locator('#next-shape [data-material]')
  await expect(next).toHaveCount(3)
  expect(await next.evaluateAll(cells => cells.map(c => c.getAttribute('data-material')))).toEqual(['iron', 'glass', 'iron'])
  for (const held of [false, true]) {
    if (held) {
      await expect(page.locator('#pause-panel')).toBeHidden()
      await routeStep(page, 'c')
      await expect(page.locator('#held-shape [data-material]')).toHaveCount(3)
    }
    for (const [width, height] of screens) {
      await page.setViewportSize({ width, height })
      await page.clock.runFor(32)
      const samples = await page.locator('.rack [data-material]').evaluateAll(cells =>
        cells.map(c => ({ id: c.getAttribute('data-material')!, rgb: getComputedStyle(c).backgroundColor })))
      expect(samples.length).toBeGreaterThanOrEqual(held ? 6 : 3)
      for (const { id, rgb } of samples) {
        const { colorHex } = catalog.materials[id as keyof typeof catalog.materials]
        const channels = [1, 3, 5].map(i => parseInt(colorHex.slice(i, i + 2), 16))
        expect(rgb, width + 'px ' + id).toBe('rgb(' + channels.join(', ') + ')')
      }
    }
  }
})
