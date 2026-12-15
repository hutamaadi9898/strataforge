import { expect, test } from '@playwright/test'
import { saveKey, verifyReplay, exportRun } from '../../src/client/persistence'
import { rules } from '../../src/core/rules'
import { readFileSync } from 'node:fs'
import { routeStep, useRouteClock } from '../route-clock'

const legacy = readFileSync('tests/fixtures/seed-17190.json', 'utf8')
const example = readFileSync('tests/fixtures/seed-1000100-win.json', 'utf8')

test('legacy retry keeps original prices; new runs apply visible incremental costs', async ({ page }) => {
  await useRouteClock(page)
  const original = verifyReplay(legacy)
  await page.addInitScript(({ key, raw }) => localStorage.setItem(key, raw),
    { key: saveKey, raw: JSON.stringify(original) })
  await page.goto('/?renderer=canvas')
  await expect(page.locator('#save-status')).toContainText('classic rules')
  await page.locator('#load').click()
  await page.locator('#new-run').click()
  const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)!), saveKey)
  expect((await read()).rulesVersion).toBe('slice-1')
  await page.locator('button[data-act=pause]').click()
  await page.locator('#restart').click()
  expect((await read()).rulesVersion).toBe('slice-1')
  await page.locator('button[data-act=pause]').click()
  await page.locator('#back').click()
  await page.locator('#seed').fill('17190')
  await page.locator('#start').click()
  expect((await read()).rulesVersion).toBe('slice-2')
  for (const key of 'LLL!!RRR!RR!WWLL!') {
    await routeStep(page, key === 'L' ? 'ArrowLeft' : key === 'R' ? 'ArrowRight' : key === 'W' ? 'x' : 'Space')
  }
  await page.locator('#continue').click()
  await page.locator('[data-buy=gravity_well]').click()
  await page.locator('[data-to=R4]').click()
  await expect(page.locator('#comparison')).toContainText('35 → 25 Scrap')
  await page.locator('#confirm').click()
  await expect(page.locator('[data-buy=bellows_vent]')).toContainText('13 Scrap')
  await page.locator('[data-buy=bellows_vent]').click()
  await page.locator('[data-to=L6]').click()
  await expect(page.locator('#comparison')).toContainText('25 → 12 Scrap')
  await page.locator('#confirm').click()
  await expect(page.locator('[data-buy=slag_crusher]')).toBeDisabled()
  await expect(page.locator('[data-buy=slag_crusher]')).toContainText('19 Scrap')
  await expect(page.locator('[data-vial=coal_vial]')).toBeEnabled()
  expect((await read()).state.scrap).toBe(12)
})

test('a real D3 checkpoint shows the same Rhythm award before and after Drop', async ({ page }) => {
  const replay = verifyReplay(example)
  let state = rules.start(replay.seed)
  for (const [i, event] of replay.actions.entries()) {
    const action = event.action
    const tx = 'visit' in action ? rules.transact(state, action) : rules.tick(state, [action])
    if (tx.report?.rhythm && tx.state.phase.kind === 'crucible') {
      const prefix = verifyReplay(exportRun(replay.seed, state, replay.actions.slice(0, i)))
      await page.addInitScript(({ key, raw }) => localStorage.setItem(key, raw),
        { key: saveKey, raw: JSON.stringify(prefix) })
      await page.goto('/?renderer=canvas')
      await page.locator('#load').click()
      await page.locator('#resume').click()
      await expect(page.locator('#threat')).toContainText(/Rhythm.*1,?100/)
      await expect(page.locator('#forecast-detail')).toContainText(/Rhythm.*1,?100/)
      await page.locator('[data-act=drop]').click()
      await expect(page.locator('#heat')).toHaveText(String(tx.state.depthHeat))
      await expect(page.locator('#last')).toContainText(/Rhythm.*1,?100/)
      return
    }
    state = tx.state
  }
  throw new Error('Witness needs a nonterminal paid drop')
})
