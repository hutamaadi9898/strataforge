import type { DropReport, Grid } from '../../specs/core-types'
import { catalog } from '../core/catalog'

export function showImpact(previous:Grid,next:Grid,report:DropReport,reduced:boolean){
  const rows=report.steps[0]?.rows??[]
  const board=document.getElementById('board')!
  board.querySelector('.impact')?.remove()
  if(report.outcome.after==='foundry'&&rows.length){
    const echo=document.createElement('span')
    echo.className='row-echo'
    echo.setAttribute('aria-hidden','true')
    for(const row of [...rows].sort((a,b)=>b-a)){
      for(const id of previous[row-1]!){
        const chip=document.createElement('i')
        if(id)chip.style.backgroundColor=catalog.materials[id].colorHex
        echo.append(chip)
      }
    }
    document.getElementById('payout-title')!.append(echo)
    return
  }
  if(report.outcome.after!=='crucible'||report.pressGaps||reduced||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const print=document.createElement('div')
  print.className='impact'
  print.setAttribute('aria-hidden','true')
  function mark(row:number,column?:number){
    const ink=document.createElement('i')
    ink.style.gridRow=String(14-row)
    ink.style.gridColumn=column===undefined?'1 / -1':String(column+1)
    print.append(ink)
  }
  if(rows.length)for(const row of rows)mark(row-1)
  else next.forEach((line,row)=>line.forEach((id,col)=>{
    if(id&&!previous[row]![col])mark(row,col)
  }))
  const remove=()=>print.remove()
  print.onanimationend=print.onanimationcancel=remove
  board.append(print)
}
