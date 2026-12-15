import { expect, test, type Page } from '@playwright/test'
import { routeStep,useRouteClock } from '../route-clock'
import { createHash } from 'node:crypto'
import { saveKey } from '../../src/client/persistence'
import { rules } from '../../src/core/rules'
import { encodeRun } from '../../src/core/replay'
import type { Timed } from '../../specs/core-types'

const action = (id: string) => '[data-act="' + id + '"]'
const saved = (page: Page) => page.evaluate(key => localStorage.getItem(key), saveKey)

async function open(page: Page, seed: number) {
  await page.goto('/?renderer=canvas')
  await page.locator('#seed').fill(String(seed))
}

async function step(page: Page, key: string) {
  await page.keyboard.press(key)
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
}

test('practice exits guard both live and Foundry checkpoints byte-for-byte', async ({page}) => {
  const dialogs: string[] = []
  let consent = false
  page.on('dialog', async d => {
    dialogs.push(d.message())
    if (consent) await d.accept()
    else await d.dismiss()
  })
  for (const phase of ['crucible', 'foundry']) {
    const entries: Timed[] = []
    let state = rules.start(17190)
    if (phase === 'foundry') {
      for (const c of 'LLL!!RRR!RR!WWLL!') {
        const turn = rules.tick(state, [
          c === 'L' ? { type:'move', dx:-1 } : c === 'R' ? { type:'move', dx:1 }
            : c === 'W' ? { type:'rotate', turn:1 } : { type:'hard' },
        ])
        state = turn.state
        for (const action of turn.accepted) entries.push({action,seq:entries.length+1,tick:state.tick})
      }
    }
    expect(state.phase.kind).toBe(phase)
    const before = encodeRun(17190,state,entries,text=>createHash('sha256').update(text).digest('hex'),true)
    await page.goto('/?renderer=canvas')
    await page.evaluate(({key,value})=>localStorage.setItem(key,value),{key:saveKey,value:before})
    for (const [exit, seed, align] of [['skip',42,false], ['skip',0,true], ['lesson-start',4294967295,false]] as const) {
      await open(page, seed)
      await expect(page.locator('#load')).toBeVisible()
      await page.locator('#try').click()
      if (exit === 'lesson-start' || align) await page.locator(action('drop')).click()
      if (align) await page.locator('#align').click()
      const count = dialogs.length
      await page.locator('#'+exit).click()
      expect(dialogs.length, phase+' '+exit).toBe(count+1)
      expect(dialogs.at(-1)).toContain('17190')
      expect(await saved(page)).toBe(before)
      await expect(page.locator('#'+exit)).toBeVisible()
    }
  }
  consent = true
  await page.locator('#lesson-start').click()
  expect(JSON.parse((await saved(page))!).seed).toBe(4294967295)
  await expect(page.locator('#locks')).toHaveText('18')
})

test('an unscored landing never repeats a no-clear announcement in Inspect', async ({page}) => {
  for (const seed of [42, 17190, 0, 4294967295]) {
    await open(page,seed)
    await page.locator('#start').click()
    await step(page,'i')
    const projection = page.locator('#projection')
    await expect(projection).toContainText('+0 Heat')
    await expect(projection).not.toContainText('No clear. No clear.', {timeout: 300})
    await page.locator('#read-again').click()
    await expect(projection).toContainText('+0 Heat')
    await expect(projection).not.toContainText('No clear. No clear.', {timeout: 300})
  }
})

for (const [device, width, height, seed, turn] of [
  ['keyboard',1280,720,42,'z'],
  ['pointer',320,568,0,'x'],
  ['touch',390,844,17190,'x'],
  ['touch',568,320,4294967295,'x'],
] as const) {
  test.describe(device+' '+width+'×'+height, () => {
    test.use({hasTouch: device==='touch',viewport:{width,height},reducedMotion:'reduce'})
    test('the optional turn drill is reversible and leaves the opening seed unchanged', async ({page},info) => {
      await open(page,seed)
      const activate = async (sel:string, key?:string) => {
        const button = page.locator(sel)
        if(device==='touch')await button.tap()
        else if(device==='pointer')await button.click()
        else if(key)await page.keyboard.press(key)
        else await button.press('Enter')
      }
      await activate('#try')
      await activate(action('drop'),'Space')
      await expect(page.locator('#last')).toContainText('150 Spark Plug')
      await expect(page.locator('#align')).toBeInViewport({ratio:.99})
      await activate('#align')
      const play = page.locator('#play')
      const board = page.locator('#board')
      await expect(board).toHaveAttribute('data-pose','2,10,1')
      await expect(page.locator('#threat')).toContainText('Rotate')
      for(const id of ['left','right','cw','drop']){
        const btn=page.locator(action(id))
        await expect(btn).toBeInViewport({ratio:.99})
        const box=await btn.boundingBox()
        expect(Math.min(box!.width,box!.height)).toBeGreaterThanOrEqual(44)
      }
      await page.screenshot({path:info.outputPath('practice-turn.png')})
      for(let i=0;i<3;i++)await activate(action('right'),'ArrowRight')
      await expect(page.locator('#forecast')).toContainText('225 Heat')
      await activate(action('drop'),'Space')
      await expect(board).toHaveAttribute('data-pose','2,10,1')
      await expect(page.locator('#last')).toContainText('225 Heat')
      await expect(page.locator('#heat')).toHaveText('0')
      await activate(action('cw'),turn)
      await expect(page.locator('#threat')).toContainText('right 2')
      for(let i=0;i<2;i++)await activate(action('right'),'ArrowRight')
      await expect(page.locator('#threat')).toContainText('Aligned')
      await expect(page.locator('#forecast')).toContainText('570 Heat')
      await expect(page.locator('#forecast-detail')).toContainText('Row 2 · Spark Plug')
      await expect(page.locator('#forecast-scrap')).toContainText('+0 Scrap')
      await page.screenshot({path:info.outputPath('practice-aligned.png')})
      await expect(page.locator('#left-rail .firing')).toHaveAccessibleName(/L2: Spark Plug/)
      await activate(action('drop'),'Space')
      await expect(page.locator('#heat')).toHaveText('570')
      await expect(page.locator('#last')).toContainText('150 Spark Plug')
      expect(await saved(page)).toBeNull()
      await page.evaluate(key=>{
        const write=Storage.prototype.setItem
        Storage.prototype.setItem=function(k,v){
          write.call(this,k,v)
          if(k===key){
            document.documentElement.dataset.opening=v
            Storage.prototype.setItem=write
          }
        }
      },saveKey)
      await activate('#lesson-start')
      await expect(play).toHaveAttribute('data-lesson','false')
      await expect(page.locator('#controls')).not.toHaveClass(/align|lesson/)
      await expect(page.locator('#locks')).toHaveText('18')
      await page.screenshot({path:info.outputPath('live-run.png')})
      const fresh=await page.locator('html').getAttribute('data-opening')
      const direct=encodeRun(seed,rules.start(seed),[],text=>createHash('sha256').update(text).digest('hex'),true)
      expect(fresh).toBe(direct)
    })
  })
}

test('quiet setup, scored projection and rounded receipt share one live route', async ({page}) => {
  await useRouteClock(page)
  await open(page,17190)
  await page.locator('#start').click()
  const visibleForecast = () => page.locator('#forecast').evaluate(el => el.firstChild?.textContent)
  const route = 'LLL!!RRR!RR!WWLL!'
  for (const [index,c] of [...route].entries()) {
    if (index===0 || index===4) {
      expect.soft(await visibleForecast()).toBe('Next drop · Setup')
      if (index===4) await expect.soft(page.locator('#last')).toContainText('Board now', {timeout: 200})
    }
    if (index===route.length-1) expect.soft(await visibleForecast()).toBe('Next drop +1447 Heat')
    await routeStep(page, c==='L'?'ArrowLeft':c==='R'?'ArrowRight':c==='W'?'x':'Space')
  }
  await expect(page.locator('#payout-heat')).toContainText(/× 1\.5 → 1447 Heat \(rounded down\)/,{timeout:1000})
})
