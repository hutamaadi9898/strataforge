import '../inspector.css'
import type {DropReport,Pos,RunState} from '../../specs/core-types'
import {catalog} from '../core/catalog'
import {poseCells} from '../core/rules'

const glyph={iron:'□',coal:'●',glass:'/',gold:'◇',acid:'∴',slag:'ϟ'}
const element=(id:string)=>document.getElementById(id)!

function mountMap(){
  const map=document.createElement('div')
  map.id='inspect-map'
  map.setAttribute('aria-hidden','true')
  const key=document.createElement('div')
  key.id='inspect-key'
  key.innerHTML='<span>Active</span><span>Landing</span><span>Settled</span>'
  const reading=document.createElement('span')
  reading.id='inspect-reading'
  reading.className='visually-hidden'
  reading.setAttribute('role','status')
  reading.setAttribute('aria-atomic','true')
  const replay=element('read-again')
  replay.setAttribute('aria-label',replay.textContent)
  replay.innerHTML='Read <span>forecast </span>again'
  replay.after(reading)
  const cursor=element('cursor')
  cursor.setAttribute('aria-atomic','true')
  cursor.tabIndex=-1
  cursor.before(map,key)
  const controls=element('position')
  controls.setAttribute('role','group')
  controls.setAttribute('aria-label','Move inspection cursor')
  for(const button of controls.querySelectorAll<HTMLButtonElement>('button[data-pan]')){
    button.querySelector('svg')?.remove()
    const direction=button.textContent.trim()
    button.setAttribute('aria-label',direction)
    button.setAttribute('aria-keyshortcuts','Arrow'+direction)
  }
  return map
}

function paintMap(map:HTMLElement,state:RunState,report:DropReport){
  if(state.phase.kind!=='crucible')return
  const p=state.phase.active
  const active=poseCells(p,state.rack)
  const landing=poseCells({...p,anchor:report.landing},state.rack)
  const grid=document.createDocumentFragment()
  for(let row=14;row>=1;row--){
    const label=document.createElement('span')
    label.dataset.row=String(row)
    label.textContent=String(row)
    label.toggleAttribute('data-clear',!!report.steps[0]?.rows.includes(row))
    grid.append(label)
    for(let col=1;col<=9;col++){
      const here=(c:{col:number;row:number})=>c.col===col&&c.row===row
      const piece=active.find(here)?.material
      const ghost=landing.find(here)?.material
      const settled=state.grid[row-1]![col-1]
      const cell=document.createElement('span')
      cell.dataset.cell=col+','+row
      cell.toggleAttribute('data-clear',label.hasAttribute('data-clear'))
      if(piece)cell.dataset.active=piece
      if(ghost)cell.dataset.landing=ghost
      if(settled)cell.dataset.settled=settled
      const material=piece??settled??ghost
      if(material){
        cell.textContent=glyph[material]
        cell.style.setProperty('--mineral',catalog.materials[material].colorHex)
        cell.dataset.material=material
      }
      grid.append(cell)
    }
  }
  grid.append(document.createElement('span'))
  for(let col=1;col<=9;col++){
    const label=document.createElement('span')
    label.dataset.col=String(col)
    label.textContent=String(col)
    grid.append(label)
  }
  map.replaceChildren(grid)
}

let painted:RunState|undefined
export function updateInspector(state:RunState,report:DropReport,[col,row]:Pos){
  const map=document.getElementById('inspect-map')??mountMap()
  if(painted!==state){
    element('inspect-reading').textContent=''
    paintMap(map,state,report)
    painted=state
  }
  const dialog=element('pause-panel')
  if(dialog.scrollTop>0){
    if(!element('position').contains(document.activeElement))element('cursor').focus({preventScroll:true})
    dialog.scrollTop=0
  }
  for(const el of map.querySelectorAll('[data-selected]'))el.removeAttribute('data-selected')
  for(const el of map.querySelectorAll('[data-cell="'+col+','+row+'"],[data-col="'+col+'"],[data-row="'+row+'"]')){
    el.setAttribute('data-selected','')
  }
}

export function replayProjection(){
  if(!element('pause-panel').hasAttribute('open')||element('inspect-panel').hidden)return
  const target=element('inspect-reading')
  const forecast=element('projection').textContent
  target.textContent=target.textContent===forecast?'Forecast: '+forecast:forecast
}
