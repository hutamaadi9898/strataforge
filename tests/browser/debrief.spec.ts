import { expect, test, type Page } from '@playwright/test'
import type { Save } from '../../specs/core-types'
import { saveKey } from '../../src/client/persistence'
import { routeStep, useRouteClock } from '../route-clock'

const clear = 'LLL!!RRR!RR!WWLL!'
const keys:Record<string,string>={L:'ArrowLeft',R:'ArrowRight',W:'x',Z:'z',V:'v',C:'c','!':'Space'}
const read=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!) as Save,saveKey)
const route=async(page:Page,sequence:string)=>{
  for(const k of sequence)await routeStep(page,keys[k]!)
}

async function start(page:Page,seed:number){
  await useRouteClock(page)
  await page.goto('/?renderer=canvas')
  await page.locator('#seed').fill(String(seed))
  await page.locator('#start').click()
  await expect(page.locator('#play')).toBeFocused()
}

async function frame(page:Page,scene:'payout'|'result'){
  const id=scene==='payout'?'#continue':'#new-run'
  await expect(page.locator(id)).toBeFocused()
  const violations=await page.locator('#'+scene).evaluate(panel=>{
    const bad:string[]=[]
    if(scrollX||scrollY)bad.push('Unexpected scroll: '+scrollX+','+scrollY)
    for(const el of panel.querySelectorAll('h1,summary,button,#payout-score,#reward,#breakdown,#snapshot,#final-score,#debrief')){
      if(!el.getClientRects().length)continue
      const {top,bottom,left,right,width,height}=el.getBoundingClientRect()
      const button=el.matches('button,summary')
      const pad=button?6:0
      if((button&&(width<44||height<44))||top<pad||left<pad||right>innerWidth-pad||bottom>innerHeight-pad)
        bad.push((el.id||el.textContent)+' outside safe frame at '+innerWidth+'×'+innerHeight+': '+[left,top,right,bottom])
    }
    return bad
  })
  expect(violations).toEqual([])
}

async function frames(page:Page,scene:'payout'|'result'){
  await frame(page,scene)
  for(const [width,height] of [[530,320],[568,320],[640,360],[320,480],[320,568],[390,844],[1280,720]] as const){
    await page.setViewportSize({width,height})
    await frame(page,scene)
  }
}

test.use({viewport:{width:1024,height:600},reducedMotion:'reduce'})

test('final quota, reward, ledger and Continue fit before scrolling; one payout even if inspected',async({page})=>{
  await start(page,17190)
  await route(page,clear)
  await frames(page,'payout')
  await expect(page.locator('#payout-score')).toHaveText('1447 / 1200 Heat · 13 locks left')
  await expect(page.locator('#reward')).toHaveText('+35 Scrap')
  await expect(page.locator('#breakdown dd')).toHaveText([0,6,26,0,3,0,35].map(n=>n+' Scrap'))
  expect(await page.locator('#payout').evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0)
  await page.setViewportSize({width:568,height:320})
  await page.keyboard.press('Shift+Tab')
  await expect(page.locator('#payout-step')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#payout-formula')).toBeVisible()
  await expect(page.locator('#payout-formula')).toContainText('× 1.5 → 1447 Heat (rounded down)')
  await page.keyboard.press('Tab')
  await expect(page.locator('#continue')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#wallet')).toContainText('35 Scrap')
  await expect(page.locator('#payout-heat')).toHaveText('')
  await page.locator('#next-depth').click()
  await route(page,'LL!LLL!RRRV!RR!RR!ZLL!WR!RRR!WL!LLL!')
  await expect(page.locator('#payout-title')).toHaveText('Depth 2 cleared')
  await expect(page.locator('#continue')).toHaveAccessibleDescription(/31 Scrap.*New balance 67 Scrap/)
  await expect(page.locator('#payout-formula')).toBeHidden()
  await expect(page.locator('#payout-step')).toContainText('+1 Scrap')
  await expect(page.locator('#reward')).toHaveText('+31 Scrap')
  await expect(page.locator('#breakdown dd')).toHaveText([36,10,16,0,0,5,67].map(n=>n+' Scrap'))
  await frame(page,'payout')
})

async function snapshot(page:Page){
  const {state}=await read(page)
  const expected=[...state.grid].reverse().flat()
  const peak=state.grid.reduce((top,cells,index)=>cells.some(Boolean)?index+1:top,0)
  const visible=await page.locator('#snapshot span').evaluateAll(cells=>cells.map(cell=>
    [cell.getAttribute('data-material'),cell.getAttribute('data-peak')]))
  expect(visible).toEqual(expected.map((cell,i)=>[cell,cell&&14-Math.floor(i/9)===peak?String(peak):null]))
  await expect(page.locator('#snapshot')).toHaveAccessibleName(new RegExp('row '+peak+' of 14'))
}

for(const [seed,sequence,title,advice] of [
  [17190,'!!!!!!!!','No room to spawn','Vent clears'],
  [4294967295,'L!ZLLL!RR!!!L!L!V!ZRRRC!Z!C','No room to spawn','Vent spent'],
  [0,'RR!R!L!C!L!R!RRR!!LL!R!R!LLL!!ZRRR!WLL!LLL!L!R!','Out of locks','×1.5'],
  [17190,'!!!R!LLL!WLL!RR!RC!L!!R!!','Slag Press overflow','Vent before lock 12'],
] as const){
  test(title+' · '+seed+' · final cells match the checkpoint, retry clears all outcome state',async({page})=>{
    await start(page,seed)
    if(title==='Slag Press overflow'){
      await route(page,clear)
      await page.locator('#continue').click()
      await page.locator('#next-depth').click()
    }
    await route(page,sequence)
    await expect(page.locator('#ending')).toHaveText(title)
    await frames(page,'result')
    await snapshot(page)
    await expect(page.locator('#finish-tip')).toContainText(advice)
    await page.keyboard.press('Enter')
    await expect(page.locator('#play')).toBeFocused()
    await expect(page.locator('#ending')).toHaveText('')
    await expect(page.locator('#debrief')).toHaveText('')
    await expect(page.locator('#snapshot span')).toHaveCount(0)
    expect(await read(page)).toMatchObject({seed,state:{depth:1,depthHeat:0,dropsUsed:0,scrap:0}})
  })
}

test('a restored defeat leaves no stale headline or old board on retry',async({page})=>{
  await start(page,42)
  for(let n=0;n<18&&!await page.locator('#result').isVisible();n++)await routeStep(page,'Space')
  await expect(page.locator('#result')).toBeVisible()
  await page.reload()
  await page.locator('#load').click()
  await expect(page.locator('#ending')).toHaveText('No room to spawn')
  await page.locator('#new-run').click()
  await expect(page.locator('#play')).toBeFocused()
  expect(await page.locator('#ending').textContent()).toBe('')
  await expect(page.locator('#snapshot span')).toHaveCount(0)
  await expect(page.locator('#locks')).toHaveText('18')
})

test.describe('one thumb',()=>{
  test.use({viewport:{width:390,height:844},hasTouch:true})
  test('tap to lose, inspect, retry, earn and continue on the same seed',async({page})=>{
    await useRouteClock(page)
    await page.goto('/?renderer=canvas')
    await page.locator('#seed').fill('17190')
    const tap=async(selector:string)=>{
      await page.locator(selector).tap()
      await page.clock.runFor(32)
    }
    await tap('#start')
    for(let i=0;i<8;i++)await tap('[data-act=drop]')
    await frame(page,'result')
    await tap('#final-step')
    await expect(page.locator('#final-formula')).toHaveText('No clear.')
    await tap('#new-run')
    await expect(page.locator('#ending')).toHaveText('')
    await expect(page.locator('#locks')).toHaveText('18')
    const actions:Record<string,string>={L:'left',R:'right',W:'cw','!':'drop'}
    for(const key of clear)await tap('[data-act='+actions[key]+']')
    await frame(page,'payout')
    await tap('#continue')
    await expect(page.locator('#wallet')).toContainText('35 Scrap')
  })
})
