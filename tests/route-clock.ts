import type { Page } from '@playwright/test'

const controlled = new WeakSet<Page>()

export async function useRouteClock(page: Page) {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:00:10Z'))
  controlled.add(page)
}

export async function routeStep(page: Page, key: string) {
  await page.keyboard.press(key)
  if (controlled.has(page)) {
    await page.clock.runFor(32)
  } else {
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
  }
}
