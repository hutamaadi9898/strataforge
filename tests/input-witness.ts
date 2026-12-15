import { routeStep as press, useRouteClock } from './route-clock'
import { expect, type Page } from '@playwright/test'

const saveKey='strataforge_save_v2'
const opening='LLL!!RRR!RR!WWLL!'
const selectors=(page: Page) => (s: string) => page.locator(s)
async function win(p: Page){
  for(const c of opening)await press(p,c==='L'?'ArrowLeft':c==='R'?'ArrowRight':c==='W'?'x':'Space')
  await expect(p.locator('#payout')).toBeVisible()
}
async function lose(p: Page){
  for(let n=0;n<18&&!(await p.locator('#result').isVisible());n++)await press(p,'Space')
  await expect(p.locator('#result')).toBeVisible()
}
type Case = (p:Page, open:(seed?:number,action?:string)=>Promise<void>, q:ReturnType<typeof selectors>)=>Promise<void>
export const cases:Record<string,Case>={
  I01: async(p,open,q)=>{
    await useRouteClock(p)
    await open(17190)
    await win(p)
    await p.keyboard.down('Enter')
    await p.clock.runFor(250)
    await p.keyboard.down('Enter')
    await p.keyboard.up('Enter')
    expect(await q('#foundry').isVisible()).toBe(true)
    expect(await q('#wallet').innerText()).toContain('35')
    await press(p,'Enter')
    expect(await q('#depth').innerText()).toBe('2')
  },
  I02: async(p,open,q)=>{
    await open()
    await p.keyboard.press('Tab')
    expect(await q('#pause-panel').isVisible()).toBe(false)
    await q('#play').focus()
    await q('#play').evaluate(el=>el.blur())
    expect(await q('#pause-panel').isVisible()).toBe(true)
    await press(p,'a')
    expect(await q('#locks').innerText()).toBe('18')
  },
  I03: async(p,open,q)=>{
    await open()
    for(const [a,b] of [['s','ArrowDown'],['ArrowDown','s']] as const){
      await p.keyboard.down(a);await p.keyboard.down(b);await p.keyboard.up(a);await press(p,'Shift')
      await press(p,'Escape')
      const soft=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)!).state.phase.active.soft,saveKey)
      expect(await soft()).toBe(true)
      await p.keyboard.up(b)
      await q('#resume').click();await press(p,'Shift')
      await press(p,'Escape')
      expect(await soft()).toBe(false)
      await q('#resume').click()
    }
  },
  I04: async(p,open,q)=>{
    await open()
    await q('[data-act=drop]').focus()
    await p.keyboard.down('Space')
    await p.keyboard.up('Enter')
    await press(p,'Shift')
    expect(await q('#locks').innerText()).toBe('18')
    await p.keyboard.up('Space')
    await press(p,'Shift')
    expect(await q('#locks').innerText()).toBe('17')
  },
  I05: async(p,open,q)=>{
    const errors:string[]=[]
    p.on('pageerror',e=>errors.push(e.message))
    for(const fail of ['construct','reject']){
      await p.addInitScript(kind=>{Object.defineProperty(window,'AudioContext',{configurable:true,value:class {
        constructor(){ if(kind==='construct')throw new Error('blocked constructor') }
        resume(){return Promise.reject(new Error('blocked resume'))}
      }})},fail)
      await open(42,'')
      await q('#mute').click()
      await press(p,'Shift')
      expect(errors).toEqual([])
      expect(await q('#mute').isChecked()).toBe(true)
      await q('#start').click()
      await press(p,'Space')
      expect(await q('#locks').innerText()).toBe('17')
    }
  },
  I06: async(p,open,q)=>{
    await useRouteClock(p)
    const errors:string[]=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.addInitScript(()=>{window.AudioContext.prototype.createOscillator=()=>{throw new Error('oscillator denied')}})
    await open(17190,'')
    await q('#mute').uncheck()
    await q('#start').click()
    await win(p)
    expect(errors).toEqual([])
    expect(await q('#breakdown').innerText()).toContain('35 Scrap')
    await q('#continue').click()
    expect(await q('#wallet').innerText()).toContain('35 Scrap')
  },
  I07: async(p,open,q)=>{
    await p.addInitScript(()=>{
      Object.defineProperty(window,'AudioContext',{value:class{
        async resume(){document.body.dataset.audio='on'}
        async suspend(){document.body.dataset.audio='off'}
      }})
    })
    await open(42,'')
    await q('#mute').click()
    await q('#start').click()
    const audio=()=>q('body').getAttribute('data-audio')
    expect(await audio()).toBe('on')
    await press(p,'Escape')
    expect(await audio()).toBe('off')
    await q('#resume').click()
    expect(await audio()).toBe('on')
    await press(p,'Escape')
    await q('#mute-play').click()
    await q('#resume').click()
    expect(await audio()).toBe('off')
  },
  I08: async(p,open,q)=>{
    await useRouteClock(p)
    await open()
    await press(p,'c')
    await press(p,'x')
    expect(await q('#last').innerText()).toContain('Lower to turn')
    expect(await q('#board').getAttribute('data-pose')).toBe('4,14,0')
    await p.keyboard.down('ArrowDown')
    await p.clock.runFor(100)
    await p.keyboard.up('ArrowDown')
    expect(await q('#board').getAttribute('data-pose')).toMatch(/,0$/)
    await press(p,'x')
    expect(await q('#board').getAttribute('data-pose')).toMatch(/,1$/)
    expect(await q('#locks').innerText()).toBe('18')
  },
  I09: async(p,open,q)=>{
    await open()
    await press(p,'i')
    const rows=await q('#inspect-info details:first-of-type div').allTextContents()
    expect(rows).toHaveLength(14)
    expect(rows[0]).toContain('active iron')
    expect(rows[13]).toContain('landing coal')
    expect(rows.every(r=>r.split('|').length===9)).toBe(true)
  },
  I10: async(p,open,q)=>{
    await open()
    await press(p,'i')
    await q('#inspect-info details:last-of-type summary').click()
    await press(p,'ArrowRight'); await press(p,'ArrowUp')
    expect(await q('#inspect-info details:last-of-type').evaluate(el=>el.hasAttribute('open'))).toBe(true)
    expect(await q('#cursor').innerText()).toContain('Column 5, Row 2')
    expect(await q('#locks').innerText()).toBe('18')
  },
  I11: async(p,open,q)=>{
    await useRouteClock(p)
    await open()
    await press(p,'i')
    const text=await q('#inspect-info').innerText()
    expect(text).toMatch(/L2 Spark Plug .\+150 Heat.*R4.*L6.*R8.*L10.*R12/)
  },
  I12: async(p,open,q)=>{
    await open()
    await press(p,'Space')
    await press(p,'Escape')
    await q('#back').click()
    expect(await q('#save-status').innerText()).toMatch(/Seed 42.*Depth 1.*17 locks left/)
    await q('#load').click()
    expect(await q('#pause-panel').isVisible()).toBe(true)
    expect(await q('#locks').innerText()).toBe('17')
  },
  I13: async(p,open,q)=>{
    await useRouteClock(p)
    await open(17190)
    await win(p)
    await q('#continue').click()
    await q('[data-buy=gravity_well]').click()
    expect(await q('#next-depth').isDisabled()).toBe(true)
    await q('#cancel').click()
    expect(await q('#next-depth').isEnabled()).toBe(true)
    expect(await q('#wallet').innerText()).toContain('35')
  },
  I14: async(p,open,q)=>{
    await useRouteClock(p)
    await open(17190)
    await win(p)
    await q('#continue').click()
    await q('[data-vial=coal_vial]').focus()
    await press(p,'Enter')
    await press(p,'Escape')
    expect(await q('#edit').isHidden()).toBe(true)
    expect(await q('#wallet').innerText()).toContain('35')
    expect(await q('[data-vial=coal_vial]').evaluate(el=>el===document.activeElement)).toBe(true)
  },
  I15: async(p,open,q)=>{
    await useRouteClock(p)
    await open(17190)
    await win(p)
    await q('#continue').click()
    await q('[data-vial=coal_vial]').click()
    const cell=q('[data-cell="0"]')
    await cell.click()
    expect(await cell.getAttribute('aria-label')).toBe('Cell 1: iron to coal')
    await cell.click()
    expect(await cell.getAttribute('aria-label')).toBe('Cell 1: iron')
    expect(await q('#confirm').isDisabled()).toBe(true)
  },
  I16: async(p,open,q)=>{
    await useRouteClock(p)
    await open(17190)
    await win(p)
    await q('#continue').click()
    await q('[data-vial=coal_vial]').click()
    expect(await q('[data-cell="1"]').isDisabled()).toBe(true)
    await q('[data-cell="0"]').click();await q('[data-cell="2"]').click()
    expect(await q('#confirm').isEnabled()).toBe(true)
    await q('#mold').selectOption('beam_4')
    expect(await q('#confirm').isDisabled()).toBe(true)
    expect(await q('#shop-message').innerText()).toBe('')
  },
  I17: async(p,open,q)=>{
    await useRouteClock(p)
    await open(17190)
    await win(p)
    await q('#continue').click()
    await q('[data-buy=gravity_well]').click()
    expect(await q('#options').innerText()).toContain('any height')
    await q('#cancel').click()
    await q('[data-buy=slag_crusher]').click()
    expect(await q('#options').innerText()).toContain('per Slag')
    await q('[data-to=L2]').click()
    expect(await q('#confirm').isDisabled()).toBe(true)
    expect(await q('#wallet').innerText()).toContain('35')
  },
  I18: async(p,open,q)=>{
    await useRouteClock(p)
    await open(17190)
    await win(p)
    await q('#continue').click()
    expect(await q('#foundry').innerText()).toMatch(/lock 6: gaps 2 and 8.*lock 12: gaps 3 and 7/)
    await q('#next-depth').click()
    expect(await q('#threat').innerText()).toContain('2, 8')
  },
  I19: async(p,open,q)=>{
    await useRouteClock(p)
    await open()
    await lose(p)
    expect(await q('#random-run').isVisible()).toBe(true)
    await q('#new-run').click()
    const seed=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)!).seed,saveKey)
    expect(await seed()).toBe(42)
    expect(await q('#board').getAttribute('data-mold')).toBe('wedge_3')
    await lose(p)
    await q('#random-run').click()
    expect(await seed()).not.toBe(42)
    expect(await q('#locks').innerText()).toBe('18')
    expect(await q('#scrap').innerText()).toBe('0')
  },
  I20: async(p,open,q)=>{
    await useRouteClock(p)
    await open()
    await lose(p)
    expect(await q('#result').innerText()).toContain('1200 Heat short')
    expect(await q('#debrief').innerText()).toContain('Vent')
    await p.reload()
    await q('#load').click()
    expect(await q('#debrief').count()).toBe(1)
    expect(await q('#debrief').innerText()).toContain('Best drop: +0')
  },
  I21: async(p,open,q)=>{
    await open()
    await press(p,'Space')
    await press(p,'Escape')
    await q('#back').click()
    const read=()=>p.evaluate(k=>localStorage.getItem(k),saveKey)
    const before=await read()
    await q('#try').click()
    p.once('dialog',d=>d.dismiss())
    await q('#skip').click()
    expect(await read()).toBe(before)
    await q('#practice-back').click()
    await q('#load').click()
    expect(await q('#locks').innerText()).toBe('17')
  },
  I22: async(p,open,q)=>{
    await p.emulateMedia({reducedMotion:'no-preference'})
    const errors:string[]=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.addInitScript(()=>{Element.prototype.animate=()=>{throw Error('animation unavailable')}})
    await open(42,'#try')
    await q('[data-act=drop]').click()
    expect(await q('#lesson-start').isVisible()).toBe(true)
    expect(await q('#heat').innerText()).toBe('570')
    expect(errors).toEqual([])
    expect(await q('#motion').isChecked()).toBe(true)
  },
  I23: async(p,open,q)=>{
    await open()
    await p.setViewportSize({width:285,height:400})
    await press(p,'Shift')
    expect(await q('#pause-panel').isVisible()).toBe(true)
    expect(await q('#resume').isDisabled()).toBe(true)
    await p.setViewportSize({width:320,height:568})
    await press(p,'Shift')
    expect(await q('#resume').isEnabled()).toBe(true)
    expect(await q('#pause-panel').isVisible()).toBe(true)
    await q('#resume').click()
    expect(await q('#locks').innerText()).toBe('18')
  },
  I24: async(p,open,q)=>{
    await p.setViewportSize({width:280,height:400})
    await open()
    await press(p,'a')
    expect(await q('#pause-panel').isVisible()).toBe(true)
    expect(await q('#resume').isDisabled()).toBe(true)
    await p.setViewportSize({width:568,height:320})
    await q('#resume').click()
    expect(await q('#board').getAttribute('data-pose')).toBe('4,13,0')
  },
  I25: async(p,open,q)=>{
    await open()
    await press(p,'i')
    await q('[data-pan=left]').focus()
    await press(p,'Escape')
    expect(await q('#inspect-toggle').evaluate(el=>el===document.activeElement)).toBe(true)
    await press(p,'Enter')
    expect(await q('#inspect-panel').isVisible()).toBe(true)
  },
  I26: async(p,open,q)=>{
    await useRouteClock(p)
    await open()
    const label=()=>q('#board').getAttribute('aria-label')
    expect(await label()).toContain('Landing: iron C4 R1, coal C5 R1, iron C4 R2')
    await press(p,'a')
    expect(await label()).toContain('Active: iron C3 R13, coal C4 R13, iron C3 R14')
    expect(await q('#locks').innerText()).toBe('18')
  },
}
export async function check(id:string,page:Page,url:string){
  const run=cases[id]
  if(!run)throw Error('Unknown witness '+id)
  const q=selectors(page)
  const open=async(seed=42,action='#start')=>{
    const location=new URL(url)
    location.searchParams.set('renderer','canvas')
    await page.goto(location.toString())
    await q('#seed').fill(String(seed))
    if(action)await q(action).click()
  }
  await run(page,open,q)
}
