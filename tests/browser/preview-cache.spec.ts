import { test, expect } from '@playwright/test'

test('preview serves immutable integrity-checked release assets on repeated navigations', async ({ page }) => {
  const errors: string[] = []
  page.on('requestfailed', r => errors.push(r.url() + ': ' + r.failure()?.errorText))
  const assets: string[] = []
  page.on('response', response => {
    if (new URL(response.url()).pathname.startsWith('/assets/')) {
      assets.push(response.headers()['cache-control'] ?? '')
    }
  })
  for (const entry of ['/?renderer=canvas', '/', '/?renderer=canvas']) {
    await page.goto(entry)
    await page.locator('#try').click()
    await expect(page.locator('#board')).toHaveAttribute('data-renderer', /^(canvas|webgl)$/)
    await expect(page.locator('script[src][integrity^="sha384-"]')).toHaveCount(1)
    await expect(page.locator('link[rel=stylesheet][integrity^="sha384-"]')).toHaveCount(1)
  }
  expect(errors).toEqual([])
  expect(assets.length).toBeGreaterThanOrEqual(2)
  for (const policy of assets) expect(policy).toContain('immutable')
})
