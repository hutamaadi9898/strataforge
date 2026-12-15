import {expect,test,type Page} from '@playwright/test'
import {routeStep,useRouteClock} from '../route-clock'
import {saveKey} from '../../src/client/persistence'
import {poseCells,rules} from '../../src/core/rules'
import type {RunState,Save} from '../../specs/core-types'

const saved=(page:Page)=>page.evaluate(key=>localStorage.getItem(key),saveKey)
async function start(page:Page,seed:number,touch=false){
  await useRouteClock(page)
  await page.goto('/?renderer=canvas')
  await page.locator('#seed').fill(String(seed))
  if(touch)await page.locator('#start').tap()
  else await page.locator('#start').click()
  await page.clock.runFor(32)
}

function occupancy(state:RunState){
  if(state.phase.kind!=='crucible')throw Error('Inspect must originate in play')
  const p=state.phase.active
  const current=poseCells(p,state.rack)
  const report=rules.forecast(state)!
  const landing=poseCells({...p,anchor:report.landing},state.rack)
  return Array.from({length:126},(_,i)=>{
    const col=1+i%9,row=14-Math.floor(i/9)
    const here=(cell:{col:number;row:number})=>cell.col===col&&cell.row===row
    return {
      cell:col+','+row,active:current.find(here)?.material??null,
      landing:landing.find(here)?.material??null,settled:state.grid[row-1]![col-1]!,
      clear:!!report.steps[0]?.rows.includes(row),
    }
  })
}

async function matchBoard(page:Page){
  const snapshot=JSON.parse((await saved(page))!) as Save
  const expected=occupancy(snapshot.state)
  const actual=await page.locator('#inspect-map [data-cell]').evaluateAll(nodes=>nodes.map(cell=>({
    cell:cell.getAttribute('data-cell'),active:cell.getAttribute('data-active'),
    landing:cell.getAttribute('data-landing'),settled:cell.getAttribute('data-settled'),
    clear:cell.hasAttribute('data-clear'),
  })))
  expect(actual).toEqual(expected)
  return expected
}

test('I → arrow walk visits all 126 squares and four boundaries on a scoring board without a time or input leak',async({page},info)=>{
  await page.setViewportSize({width:1024,height:600})
  await start(page,17190)
  for(const c of 'LLL!!RRR!RR!WWLL')await routeStep(page,c==='L'?'ArrowLeft':c==='R'?'ArrowRight':c==='W'?'x':'Space')
  await page.keyboard.press('i')
  await expect(page.locator('#projection')).toContainText('+1447 Heat')
  const before=await saved(page)
  const cells=await matchBoard(page)
  await page.screenshot({path:info.outputPath('scoring.png')})
  for(let i=0;i<14;i++)await page.keyboard.press('ArrowDown')
  for(let i=0;i<9;i++)await page.keyboard.press('ArrowLeft')
  for(let row=1;row<=14;row++){
    const move=row%2?'ArrowRight':'ArrowLeft'
    for(let step=0;step<9;step++){
      const col=row%2?1+step:9-step
      const cell=cells[(14-row)*9+col-1]!
      const text='Column '+col+', Row '+row+': '+(cell.active?'active '+cell.active:cell.settled??'empty')+(cell.landing?' · landing '+cell.landing:'')
      const selected=await page.evaluate(()=>{
        const only=(name:string)=>[...document.querySelectorAll('#inspect-map [data-selected][data-'+name+']')].map(e=>e.getAttribute('data-'+name))
        return [only('cell'),only('col'),only('row'),document.querySelector('#cursor')?.textContent]
      })
      expect(selected).toEqual([[cell.cell],[String(col)],[String(row)],text])
      await page.keyboard.press(move)
    }
    await page.keyboard.press('ArrowUp')
  }
  await expect(page.locator('#cursor')).toContainText('Column 1, Row 14:')
  for(const k of ['x','c','v','z','d'])await page.keyboard.press(k)
  await page.clock.fastForward(10000)
  await page.keyboard.press('Escape')
  await expect(page.locator('#inspect-toggle')).toBeFocused()
  await page.locator('#resume').click()
  await expect(page.locator('#play')).toBeFocused()
  await page.keyboard.press('i')
  expect(await saved(page)).toBe(before)
  await page.locator('#resume').click()
  await routeStep(page,'Space')
  await expect(page.locator('#payout-heat')).toContainText('1447')
})

test('Read again preserves open details, display and focus; an arrow from below the fold reveals the cursor',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await start(page,42)
  await page.keyboard.press('i')
  const forecast=await page.locator('#projection').innerText()
  const details=page.locator('#inspect-info details').first()
  await details.locator('summary').click()
  await expect(details).toHaveAttribute('open','')
  const read=page.locator('#read-again')
  for(let i=0;i<2;i++){
    await read.focus()
    await page.keyboard.press('Enter')
    expect(await page.locator('#projection').innerText()).toBe(forecast)
    await page.clock.runFor(32)
    await expect(page.locator('#inspect-reading')).toHaveText((i?'Forecast: ':'')+forecast)
    await expect(read).toBeFocused()
    await expect(details).toHaveAttribute('open','')
  }
  await page.keyboard.press('Tab')
  await expect(details.locator('summary')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('#inspect-info details').last().locator('summary')).toBeFocused()
  await expect(page.locator('#inspect-map')).not.toBeInViewport({ratio:.9})
  await page.keyboard.press('ArrowUp')
  await expect(page.locator('#inspect-map')).toBeInViewport({ratio:.99})
  await expect(page.locator('#cursor')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.locator('#inspect-panel')).toBeHidden()
  await expect(page.locator('#inspect-toggle')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#inspect-panel')).toBeVisible()
  await expect(page.locator('#projection')).toHaveText(forecast)
})

for(const [width,height,touch] of [[320,480,true],[320,568,true],[390,844,true],[530,320,true],[568,320,true],[1024,600,false]] as const){
  test.describe('Inspect '+width+'×'+height,()=>{
    test.use({viewport:{width,height},hasTouch:touch,reducedMotion:'reduce'})
    test('the mapped cell, pan controls and re-read are visible and do not commit gameplay',async({page},info)=>{
      const hit=(selector:string)=>touch?page.locator(selector).tap():page.locator(selector).click()
      await start(page,17190,touch)
      await hit('[data-act=inspect]')
      const before=await saved(page)
      await expect(page.locator('#cursor')).toContainText('Column 4, Row 1: empty · landing iron')
      await matchBoard(page)
      for(const selector of ['#inspect-map','#cursor','#read-again','#resume','#inspect-toggle','#position']){
        await expect(page.locator(selector)).toBeInViewport({ratio:.99})
      }
      const rects=await page.locator('#position button').evaluateAll(buttons=>buttons.map(button=>{
        const {width,height}=button.getBoundingClientRect()
        return [width,height]
      }))
      expect(rects).toHaveLength(4)
      expect(rects.flat().every(n=>n>=44)).toBe(true)
      for(const [pan,coord] of [['right','5,1'],['up','5,2'],['left','4,2'],['down','4,1'],['down','4,1']]){
        await hit('[data-pan='+pan+']')
        await expect(page.locator('#inspect-map [data-cell][data-selected]')).toHaveAttribute('data-cell',coord!)
        if(pan==='right'){
          await expect(page.locator('#cursor')).toContainText('Column 5, Row 1: empty · landing coal')
          await page.screenshot({path:info.outputPath('right.png')})
        }
      }
      const box=(await page.locator('#inspect-map').boundingBox())!
      if(touch)await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2)
      else await page.mouse.click(box.x+box.width/2,box.y+box.height/2)
      await expect(page.locator('#cursor')).toContainText('Column 4, Row 1')
      await hit('#read-again')
      await hit('#inspect-toggle')
      await expect(page.locator('#pause-heading')).toHaveText('Paused')
      await hit('#resume')
      await hit('[data-act=inspect]')
      expect(await saved(page)).toBe(before)
      await hit('#resume')
      await hit('[data-act=drop]')
      await page.clock.runFor(32)
      await expect(page.locator('#locks')).toHaveText('17')
      await hit('[data-act=inspect]')
      expect((await matchBoard(page)).filter(c=>c.settled)).toHaveLength(3)
    })
  })
}

for(const seed of [0,4294967295]){
  test('ground contact retains both active and landing cues, seed '+seed,async({page})=>{
    await start(page,seed)
    await page.keyboard.down('ArrowDown')
    await page.clock.runFor(672)
    await page.keyboard.up('ArrowDown')
    await page.keyboard.press('i')
    const before=await saved(page)
    const cells=(await matchBoard(page)).filter(c=>c.active)
    expect(cells.length).toBeGreaterThan(0)
    expect(cells.every(c=>c.active===c.landing)).toBe(true)
    await expect(page.locator('#inspect-map [data-active][data-landing]')).toHaveCount(cells.length)
    const [col,row]=cells[0]!.cell.split(',').map(Number)
    const landing=rules.forecast((JSON.parse(before!) as Save).state)!.landing
    for(let c=landing[0];c<col!;c++)await page.keyboard.press('ArrowRight')
    for(let r=landing[1];r<row!;r++)await page.keyboard.press('ArrowUp')
    const material=cells[0]!.active
    await expect(page.locator('#cursor')).toHaveText('Column '+col+', Row '+row+': active '+material+' · landing '+material)
    await page.clock.fastForward(5000)
    await page.locator('#resume').click()
    await page.keyboard.press('i')
    expect(await saved(page)).toBe(before)
  })
}

test('Inspect retains visible keyboard focus across orientation changes; Escape reveals the full Pause heading',async({page})=>{
  await page.setViewportSize({width:844,height:600})
  await start(page,239103)
  for(const key of [...Array<string>(6).fill('ArrowRight'),'Space','ArrowLeft','i'])await routeStep(page,key)
  const before=await saved(page)
  await expect(page.locator('#locks')).toHaveText('17')
  for(let i=0;i<9;i++)await page.keyboard.press('Tab')
  await expect(page.locator('#mute-play')).toBeFocused()
  for(const [width,height] of [[568,320],[390,844],[530,320],[844,600],[568,320]] as const){
    await page.setViewportSize({width,height})
    await page.clock.runFor(64)
    await expect(page.locator('#mute-play')).toBeFocused()
    const visible=()=>page.locator('#mute-play').evaluate(el=>{
      const rect=el.getBoundingClientRect()
      const dialog=el.closest('dialog')!
      const panel=dialog.getBoundingClientRect()
      const sibling=dialog.querySelector('#motion-play')!.getBoundingClientRect()
      const top=panel.top+dialog.clientTop
      return rect.top>=top+6 && rect.bottom<=top+dialog.clientHeight-6 &&
        rect.left>=panel.left+6 && rect.right<=panel.right-6 &&
        (rect.right<sibling.left||rect.bottom<sibling.top) &&
        document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)===el
    })
    await expect.poll(visible,{message:width+'×'+height+' checkbox, focus outline and hit point',timeout:1500}).toBe(true)
    await expect(page.locator('#mute-play')).toBeFocused()
  }
  await routeStep(page,'Escape')
  await expect(page.locator('#inspect-toggle')).toBeFocused()
  await expect(page.locator('#pause-heading')).toHaveText('Paused')
  expect(await page.locator('#pause-panel').evaluate(dialog=>{
    const top=dialog.getBoundingClientRect().top+dialog.clientTop
    const title=dialog.querySelector('#pause-heading')!.getBoundingClientRect()
    const resume=dialog.querySelector('#resume')!.getBoundingClientRect()
    const inspect=dialog.querySelector('#inspect-toggle')!.getBoundingClientRect()
    return dialog.scrollTop===0 && title.top>=top && title.bottom<=resume.top &&
      resume.right<=inspect.left && inspect.bottom<top+dialog.clientHeight
  })).toBe(true)
  await routeStep(page,'Enter')
  await expect(page.locator('#inspect-map')).toBeInViewport({ratio:.99})
  await expect(page.locator('#inspect-toggle')).toBeFocused()
  expect(await saved(page)).toBe(before)
})
