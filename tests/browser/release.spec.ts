import { expect, test } from '@playwright/test'

test('writes denied after a successful read leave a playable session', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Blocked', 'QuotaExceededError') }
  })
  await page.goto('/?renderer=canvas')
  await page.locator('#seed').fill('42')
  await page.locator('#start').click()
  await expect(page.locator('#warning')).toBeVisible()
  await expect(page.locator('#locks')).toHaveText('18')
  await page.keyboard.press('Space')
  await expect(page.locator('#locks')).toHaveText('17')
  expect(errors).toEqual([])
})

test('bad preview URLs cannot masquerade as a successful startup', async ({ request }) => {
  const r = await request.get('/unknown-playtest-route', { headers: { Accept: 'text/html' } })
  expect(r.status()).toBe(404)
  const root = await request.get('/')
  expect(root.status()).toBe(200)
  expect(await root.text()).toContain('id="start"')
})
