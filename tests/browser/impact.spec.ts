import { expect, test } from '@playwright/test'
import { routeStep, useRouteClock } from '../route-clock'

for(const preference of ['normal','manual','system'] as const){
  test('a committed lock leaves a nonblocking print: '+preference,async({page})=>{
    await page.emulateMedia({reducedMotion:preference==='system'?'reduce':'no-preference'})
    await useRouteClock(page)
    await page.goto('/?renderer=canvas')
    await page.fill('#seed','17190')
    if(preference==='manual')await page.check('#motion')
    await page.click('#start')
    const seen=page.evaluate(()=>{
      const stamps:string[][]=[]
      const observer=new MutationObserver(records=>{
        for(const record of records)for(const node of record.addedNodes){
          if(node instanceof HTMLElement&&node.classList.contains('impact')){
            stamps.push(Array.from(node.children,el=>(el as HTMLElement).style.gridColumn+','+(el as HTMLElement).style.gridRow))
          }
        }
      })
      observer.observe(document.querySelector('#board')!,{childList:true})
      return new Promise<string[][]>(resolve=>{
        const locks=document.querySelector('#locks')!
        const done=new MutationObserver(()=>{
          if(locks.textContent==='16'){observer.disconnect();done.disconnect();resolve(stamps)}
        })
        done.observe(locks,{childList:true})
      })
    })
    for(const c of 'LLL!!')await routeStep(page,c==='L'?'ArrowLeft':'Space')
    await expect(page.locator('#locks')).toHaveText('16')
    expect(await seen).toEqual(preference==='normal'?[
      ['1,14','2,14','1,13'],['4,14','5,14','6,14'],
    ]:[])
    for(const c of 'RRR!RR!WWLL!')await routeStep(page,c==='R'?'ArrowRight':c==='L'?'ArrowLeft':c==='W'?'x':'Space')
    await expect(page.locator('#payout-title .row-echo i')).toHaveCount(18)
    await expect(page.locator('#continue')).toBeFocused()
    if(preference!=='normal')expect(await page.locator('#payout').evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0)
  })
}
