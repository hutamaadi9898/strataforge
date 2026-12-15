import { expect, test } from '@playwright/test'

const viewports = [
  [568, 320], [530, 320], [640, 360], [320, 480], [320, 568], [360, 740],
  [390, 844], [430, 932], [768, 1024], [900, 560], [1280, 720], [1440, 900],
] as const

test('a new player can launch or try a clear without scrolling', async ({page}) => {
  await page.goto('/?renderer=canvas')
  for (const [width, height] of viewports) {
    await page.setViewportSize({width, height})
    const obs = await page.evaluate(() => ['#start', '#try'].map(id => {
      const b = document.querySelector(id)!.getBoundingClientRect()
      return {
        inside: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth,
        smallest: Math.min(b.width, b.height),
      }
    }))
    for (const button of obs) {
      expect(button.inside, width+'×'+height).toBe(true)
      expect(button.smallest, width+'×'+height).toBeGreaterThanOrEqual(44.5)
    }
  }
})

test('the whole touch bank has clearance and hard drop outweighs a movement key', async ({page}) => {
  await page.goto('/?renderer=canvas')
  await page.fill('#seed','17190')
  await page.click('#start')
  for (const [width, height] of viewports) {
    await page.setViewportSize({width, height})
    const obs = await page.evaluate(() => {
      const bounds = (s: string) => document.querySelector(s)!.getBoundingClientRect()
      const buttons = [...document.querySelectorAll('#controls [data-act]')].map(el => el.getBoundingClientRect())
      const area = (act: string) => {
        const b = bounds('[data-act='+act+']')
        return b.width * b.height
      }
      const preview = bounds('#next-shape [data-material]')
      return {
        targets: buttons.length,
        smallest: Math.min(...buttons.map(b => Math.min(b.width, b.height))),
        outside: buttons.some(b => b.left<-.5 || b.top<-.5 || b.right>innerWidth+.5 || b.bottom>innerHeight+.5),
        collisions: buttons.some((a,i) => buttons.slice(i+1).some(b => a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y)),
        ratio: area('drop') / area('left'),
        preview: Math.min(preview.width, preview.height),
      }
    })
    const label = width+'×'+height+' '+JSON.stringify(obs)
    expect(obs.targets, label).toBe(10)
    expect(obs.smallest, label).toBeGreaterThanOrEqual(44.5)
    expect(obs.outside || obs.collisions, label).toBe(false)
    if (width===390 || width===1280) {
      expect(obs.ratio, label).toBeGreaterThanOrEqual(1.25)
      expect(obs.preview, label).toBeGreaterThanOrEqual(width === 390 ? 12 : 16)
    }
  }
})
