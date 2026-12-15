import { expect, test, type Page } from '@playwright/test'
import { routeStep, useRouteClock } from '../route-clock'

test.use({hasTouch:true, reducedMotion:'reduce'})

async function observed(page:Page){
  return page.evaluate(()=>{
    const rect=(s:string)=>document.querySelector(s)!.getBoundingClientRect()
    const board=rect('#board')
    const drop=rect('[data-act=drop]')
    const bank=[...document.querySelectorAll('#controls button[data-act]')]
    const minTarget=Math.min(...bank.map(el=>{
      const b=el.getBoundingClientRect()
      return Math.min(b.width,b.height)
    }))
    const outside=[...bank,...document.querySelectorAll('#board,#status,#info,.rail>span')].filter(el=>{
      const b=el.getBoundingClientRect()
      const ring=el.tagName==='BUTTON'?4:0
      return b.left<ring || b.right>innerWidth-ring || b.top<ring || b.bottom>innerHeight-ring
    })
    const misaligned=[...document.querySelectorAll('.rail>span')].some(el=>{
      const b=el.getBoundingClientRect()
      const row=Number(el.getAttribute('aria-label')!.split(':')[0]!.slice(1))
      return Math.abs(b.top+b.height/2-(board.bottom-(row-.5)*board.height/14))>1
    })
    return {
      height:board.height, minTarget, outside:outside.length, misaligned, count:bank.length,
      x:drop.x+drop.width/2,y:drop.y+drop.height/2,
      heat:parseFloat(getComputedStyle(document.querySelector('#heat')!).fontSize),
      horizontal:document.documentElement.scrollWidth-innerWidth,
    }
  })
}

test('tablet stage keeps its scale, socket lanes and dock through a scoring turn and resize',async({page})=>{
  await useRouteClock(page)
  await page.setViewportSize({width:844,height:600})
  await page.goto('/?renderer=canvas')
  await page.fill('#seed','17190')
  await page.locator('#start').tap()
  await page.clock.runFor(64)
  const first=await observed(page)
  expect(first.height).toBeGreaterThan(520)
  expect(first.heat).toBeGreaterThanOrEqual(22)
  await page.mouse.move(first.x,first.y)
  await page.mouse.down()
  await page.setViewportSize({width:768,height:1024})
  await page.clock.runFor(32)
  await page.mouse.move(8,8)
  await page.mouse.up()
  await page.clock.runFor(32)
  await expect(page.locator('#locks')).toHaveText('18')
  for(const [width,height] of [[710,560],[720,612],[768,708],[800,600],[845,845],[899,768],[768,1024],[844,600]] as const){
    await page.setViewportSize({width,height})
    await page.clock.runFor(32)
    const r=await observed(page)
    const note=width+'x'+height+' '+JSON.stringify(r)
    expect(r.outside,note).toBe(0)
    expect(r.count,note).toBe(10)
    expect(r.misaligned,note).toBe(false)
    expect(r.minTarget,note).toBeGreaterThanOrEqual(44)
    expect(r.horizontal,note).toBe(0)
    expect(r.height,note).toBeGreaterThan(390)
  }
  for(const step of 'LLL!!RRR!RR!WWLL'){
    await routeStep(page,step==='L'?'ArrowLeft':step==='R'?'ArrowRight':step==='W'?'x':'Space')
    const r=await observed(page)
    expect(Math.max(Math.abs(r.x-first.x),Math.abs(r.y-first.y))).toBeLessThanOrEqual(1)
  }
  await expect(page.locator('#forecast')).toContainText('1447')
  await page.touchscreen.tap(first.x,first.y)
  await page.clock.runFor(96)
  await expect(page.locator('#payout-heat')).toContainText('1447')
})
