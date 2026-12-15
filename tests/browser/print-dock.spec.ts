import { expect, test } from '@playwright/test'
import { routeStep, useRouteClock } from '../route-clock'

test.use({ reducedMotion:'reduce',hasTouch:true })

test('socket notches reserve the actual landing across the entire opening sweep',async({page},info)=>{
  await useRouteClock(page)
  await page.goto('/?renderer=canvas')
  await page.fill('#seed','17190')
  await page.locator('#start').tap()
  await page.clock.runFor(96)
  const board=page.locator('#board')
  await expect(board).toHaveAttribute('data-mold','wedge_3')
  const left=page.locator('[data-act=left]')
  const right=page.locator('[data-act=right]')
  const positions=[4,3,2,1,1,2,3,4,5,6,7,8,8]
  for(const [i,column] of positions.entries()){
    if(i)await routeStep(page,i<5?'ArrowLeft':'ArrowRight')
    const sample=await page.locator('#board canvas').evaluate(node=>{
      const canvas=node as HTMLCanvasElement
      const ctx=canvas.getContext('2d')!
      const unit=canvas.width/9
      const red=(col:number,row:number,offset:number)=>
        ctx.getImageData((col-.5)*unit,(14-row+offset)*unit,1,1).data[0]!
      return {
        notches:Array.from({length:9},(_,j)=>red(j+1,2,48/56)>110),
        shaft:Array.from({length:9},(_,j)=>red(j+1,9,.5)>24),
      }
    })
    expect(sample.notches,'column '+column).toEqual(Array.from({length:9},(_,j)=>j+1!==column))
    expect(sample.shaft).toEqual(Array.from({length:9},(_,j)=>j+1===column||j===column))
    await expect(board).toHaveAttribute('data-landing',column+',1')
    await expect(left.locator('.barrier')).toHaveCSS('display',column===1?'block':'none')
    await expect(right.locator('.barrier')).toHaveCSS('display',column===8?'block':'none')
    if(i===4)await page.screenshot({path:info.outputPath('blocked-wall.png')})
  }
  await expect(page.locator('#locks')).toHaveText('18')
  await page.locator('[data-act=drop]').tap()
  await page.clock.runFor(48)
  await expect(page.locator('#locks')).toHaveText('17')
  await expect(right.locator('.barrier')).toHaveCSS('display','none')
})

test('compact and desktop contact banks have no overlap or target drift at the boundaries',async({page},info)=>{
  await useRouteClock(page)
  await page.goto('/?renderer=canvas')
  await page.fill('#seed','17190')
  await page.locator('#start').click()
  await page.clock.runFor(64)
  const sizes=[
    [530,320],[531,320],[568,320],[530,540],
    [320,480],[320,568],[365,710],[366,710],[390,844],
    [900,560],[1024,600],[1280,720],
  ] as const
  const positions=new Map<string,number>()
  for(const action of ['opening','first','second']){
    if(action!=='opening')await routeStep(page,'Space')
    for(const [width,height] of sizes){
      const key=width+'x'+height
      await page.setViewportSize({width,height})
      await page.clock.runFor(16)
      const rects=await page.evaluate(()=>{
        const box=(s:string)=>document.querySelector(s)!.getBoundingClientRect()
        const bank=[...document.querySelectorAll<HTMLButtonElement>('#controls button[data-act]')]
        const bounds=bank.map(b=>b.getBoundingClientRect())
        return {
          count:bounds.length,
          clipped:bank.some(b=>b.scrollWidth>b.clientWidth+2),
          outside:[...bounds,box('#status'),box('#info'),box('#board')].some(b=>
            b.x<-.5||b.y<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5),
          collision:bounds.some((a,i)=>bounds.slice(i+1).some(b=>
            a.x<b.right&&a.right>b.x&&a.y<b.bottom&&a.bottom>b.y)),
          smallest:Math.min(...bounds.map(b=>Math.min(b.width,b.height))),
          stage:box('#board').height,
          y:box('[data-act=drop]').y,
          heightRatio:box('[data-act=drop]').height/box('[data-act=left]').height,
        }
      })
      const label=[key,action,JSON.stringify(rects)].join(' ')
      expect(rects.count,label).toBe(10)
      expect(rects.outside||rects.collision||rects.clipped,label).toBe(false)
      expect(rects.smallest,label).toBeGreaterThanOrEqual(44.5)
      if(height===320)expect(rects.stage,label).toBeGreaterThanOrEqual(252)
      if(width<900)expect(rects.heightRatio,label).toBeGreaterThanOrEqual(2)
      if(action==='opening')positions.set(key,rects.y)
      else expect(Math.abs(rects.y-positions.get(key)!),label).toBeLessThanOrEqual(1)
      if(action==='second'&&(width===390||width===530&&height===320))await page.screenshot({path:info.outputPath(key+'.png')})
    }
  }
  await expect(page.locator('#locks')).toHaveText('16')
})

test('active board and both control rows stay inside the emulated safe area',async({page,browserName},info)=>{
  test.skip(browserName!=='chromium','Insets are injected by the Chromium test driver')
  await useRouteClock(page)
  await page.goto('/?renderer=canvas')
  await page.fill('#seed','17190')
  await page.locator('#start').tap()
  await page.clock.runFor(48)
  const cdp=await page.context().newCDPSession(page)
  for(const [width,height,top,right,bottom,left] of [
    [390,844,47,0,34,0],[393,852,59,0,34,0],[844,390,0,47,21,47],
  ] as const){
    await page.setViewportSize({width,height})
    await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,right,bottom,left}})
    await page.clock.runFor(48)
    for(const key of ['ArrowLeft','ArrowRight']){
      await routeStep(page,key)
      const edges=await page.evaluate(()=>{
        const rects=[...document.querySelectorAll('#status,#board,#info,#controls button[data-act],.rail>span')]
          .map(el=>el.getBoundingClientRect())
        return [
          Math.min(...rects.map(r=>r.top)),innerWidth-Math.max(...rects.map(r=>r.right)),
          innerHeight-Math.max(...rects.map(r=>r.bottom)),Math.min(...rects.map(r=>r.left)),
        ]
      })
      const gutter=edges.map((v,i)=>Math.round(v-[top,right,bottom,left][i]!))
      const label=width+'x'+height+' '+JSON.stringify({edges,gutter})
      info.annotations.push({type:'safe-area',description:label})
      expect(Math.min(...gutter),label).toBeGreaterThanOrEqual(4)
    }
  }
  await cdp.detach()
})
