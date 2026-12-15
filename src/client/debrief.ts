import '../debrief.css'
import type { DropReport, Grid, RunState } from '../../specs/core-types'
import { catalog } from '../core/catalog'

const el=(id:string)=>document.getElementById(id)!
const tell=(id:string,value:string)=>{el(id).textContent=value}
const econ=catalog.economy

export function clearDebrief(){
  for(const id of ['payout-title','payout-score','payout-step','payout-formula','reward','breakdown',
    'ending','final-depth','final-total','finish-gap','finish-tip','finish-best','snapshot','final-step','final-formula']){
    el(id).replaceChildren()
  }
  el('snapshot').removeAttribute('aria-label')
  delete el('result').dataset.outcome
  for(const detail of document.querySelectorAll<HTMLDetailsElement>('#payout details,#final-drop'))detail.open=false
}

function depthScore(state:RunState){
  const left=econ.dropsPerCrucible-state.dropsUsed
  return state.depthHeat+' / '+catalog.depths[state.depth].heatTarget+' Heat · '+left+(left===1?' lock left':' locks left')
}

function lastDrop(report:DropReport){
  return 'Last drop: +'+report.heat+' Heat'+(report.goldScrap?' · +'+report.goldScrap+' Scrap':'')
}

export function showPayout(state:RunState,report:DropReport,details:string){
  const {heatTarget,baseReward}=catalog.depths[state.depth]
  tell('payout-title','Depth '+state.depth+' cleared')
  tell('payout-score',depthScore(state))
  tell('payout-step',lastDrop(report))
  tell('payout-formula',details)
  tell('reward','+'+report.payout+' Scrap')
  const balance=state.scrap-report.payout
  const lines={
    'Before payout':balance,
    'Base reward':baseReward,
    'Unused locks':(econ.dropsPerCrucible-state.dropsUsed)*econ.scrapPerUnusedDrop,
    'Overburn':Math.min(econ.overburnScrapCap,Math.floor((state.depthHeat-heatTarget)/(heatTarget*econ.overburnStepRatio))),
    'Unused Vent':state.ventAvailable?econ.unusedVentBonusScrap:0,
    'Interest':Math.min(econ.interestCapScrap,Math.floor(balance/econ.interestThresholdScrap)),
    'New balance':state.scrap,
  }
  const ledger=document.createDocumentFragment()
  for(const [label,value] of Object.entries(lines)){
    const item=document.createElement('dt'),amount=document.createElement('dd')
    item.textContent=label
    amount.textContent=value+' Scrap'
    if(label==='New balance'){
      item.id='balance-label'
      amount.id='payout-wallet'
    }
    ledger.append(item,amount)
  }
  el('breakdown').replaceChildren(ledger)
  el('continue').focus({preventScroll:true})
}

function snapshot(grid: Grid){
  const image=el('snapshot')
  const symbols={iron:'□',coal:'●',glass:'/',gold:'◇',acid:'∴',slag:'ϟ'}
  const cells=document.createDocumentFragment()
  let peak=0
  const columns:number[]=[]
  for(let row=grid.length;row>0;row--){
    for(const [col,mineral] of grid[row-1]!.entries()){
      const cell=document.createElement('span')
      if(mineral){
        peak ||= row
        if(peak===row){
          columns.push(col+1)
          cell.dataset.peak=String(row)
        }
        cell.dataset.material=mineral
        cell.dataset.mark=symbols[mineral]
        cell.style.backgroundColor=catalog.materials[mineral].colorHex
      }
      cells.append(cell)
    }
  }
  image.replaceChildren(cells)
  image.setAttribute('aria-label',peak?'Final board. Highest stack: row '+peak+' of 14. Occupied columns there: '+columns.join(', ')+'.':'Final board empty.')
  return peak
}

function lesson(state:RunState){
  if(state.phase.kind!=='defeat')return 'All three Depths cleared.'
  if(state.phase.reason==='budget')return 'Clear two rows together for ×1.5 Heat.'
  if(state.phase.reason==='overflow')return state.ventAvailable
    ?'Try Vent before lock '+state.dropsUsed+'. The Press needs Row 14 clear.'
    :'Vent spent. Keep the top row clear before the lift.'
  return state.ventAvailable
    ?'Keep the center open. Vent clears the top two occupied rows.'
    :'Vent spent. Leave the center open for the next piece.'
}

export function showResult(state:RunState,seed:number,last:DropReport|null,details:string,title:string){
  const won=state.phase.kind==='victory'
  const height=snapshot(state.grid)
  el('result').dataset.outcome=won?'victory':'defeat'
  tell('ending',title)
  tell('final-depth','Depth '+state.depth+' · '+depthScore(state))
  tell('final-total',(won?'':'Total '+state.runHeat+' Heat · ')+state.scrap+' Scrap · Seed '+seed)
  tell('finish-gap',won?state.runHeat+' Heat total':(catalog.depths[state.depth].heatTarget-state.depthHeat)+' Heat short')
  tell('finish-tip',lesson(state))
  const row=document.createElement('span'),best=document.createElement('span')
  row.textContent=height?'Top row: '+height+'/14':'Board clear'
  best.textContent='Best drop: +'+state.peakDropHeat+' Heat'
  el('finish-best').replaceChildren(row,best)
  el('final-drop').hidden=!last
  if(last){
    tell('final-step',lastDrop(last))
    tell('final-formula',details)
  }
  el('new-run').focus({preventScroll:true})
}
