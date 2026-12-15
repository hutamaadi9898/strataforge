import {AUTO,CANVAS,Game,Scene} from 'phaser'
import type { GameObjects } from 'phaser'
import type { DropReport, MaterialId, Pos, RunState } from '../specs/core-types'
import { catalog } from './core/catalog'
import { poseCells } from './core/rules'

const box=56
const width=9*box, height=14*box
const color=(id:MaterialId)=>Number.parseInt(catalog.materials[id].colorHex.slice(1),16)
type View={state:RunState; forecast:DropReport|null; cursor:Pos|null}

function glyph(g:GameObjects.Graphics,x:number,y:number,id:MaterialId,ghost:boolean){
  const ink=ghost?0xffce6d:['coal','iron','slag'].includes(id)?0xffffff:0x101923
  g.lineStyle(ghost?4:6,ink).fillStyle(ink)
  switch(id){
    case 'iron':g.strokeRect(x+20,y+20,16,16);break
    case 'coal':
      if(ghost)g.strokeCircle(x+28,y+28,9)
      else g.fillStyle(0xff9741).fillCircle(x+28,y+28,11).fillStyle(0xffefd5).fillCircle(x+28,y+28,5)
      break
    case 'glass':g.lineBetween(x+18,y+39,x+38,y+17);break
    case 'gold':g.beginPath().moveTo(x+28,y+15).lineTo(x+40,y+28).lineTo(x+28,y+41).lineTo(x+16,y+28).closePath().strokePath();break
    case 'acid':g.fillCircle(x+28,y+19,4).fillCircle(x+20,y+33,4).fillCircle(x+36,y+33,4);break
    case 'slag':g.beginPath().moveTo(x+34,y+14).lineTo(x+21,y+29).lineTo(x+34,y+29).lineTo(x+23,y+43).strokePath();break
  }
}

function tile(g:GameObjects.Graphics,col:number,row:number,id:MaterialId,active=false){
  const x=(col-1)*box,y=(14-row)*box
  g.fillStyle(color(id)).fillRect(x+2,y+2,box-4,box-4)
  g.fillStyle(0xffefcb,.3).fillRect(x+3,y+3,box-6,6).fillRect(x+3,y+9,5,36)
  g.fillStyle(0x140b1a,.54).fillRect(x+3,y+46,box-6,7).fillRect(x+47,y+9,6,37)
  g.fillStyle(0xffefcb,.47).fillTriangle(x+3,y+3,x+20,y+3,x+3,y+20)
  g.fillStyle(0x140b1a,.38).fillTriangle(x+53,y+53,x+38,y+53,x+53,y+38)
  if(!active)g.lineStyle(2,id==='coal'||id==='slag'?0xc9abb0:0x8f808c).strokeRect(x+2,y+2,box-4,box-4)
  glyph(g,x,y,id,false)
}

function outline(g:GameObjects.Graphics,cells:ReturnType<typeof poseCells>,ghost=false){
  g.lineStyle(4,ghost?0xffbe4c:0xfff1cf)
  for(const {col,row} of cells){
    const x=(col-1)*box,y=(14-row)*box
    const open=(dx:number,dy:number)=>!cells.some(c=>c.col===col+dx&&c.row===row+dy)
    if(open(-1,0))g.lineBetween(x+2,y+1,x+2,y+55)
    if(open(1,0))g.lineBetween(x+54,y+1,x+54,y+55)
    if(open(0,1))g.lineBetween(x+1,y+2,x+55,y+2)
    if(open(0,-1))g.lineBetween(x+1,y+54,x+55,y+54)
  }
}

function descent(g:GameObjects.Graphics,cells:ReturnType<typeof poseCells>,fall:number){
  for(const {col,row} of cells){
    if(cells.some(c=>c.col===col&&c.row<row))continue
    const crown=Math.max(...cells.filter(c=>c.col===col).map(c=>c.row))-fall
    if(row<=crown+1)continue
    const x=(col-1)*box,y=(15-row)*box
    g.fillStyle(0xffbe4c,.06).fillRect(x,y,box,(row-crown-1)*box)
    const end=(14-crown)*box
    g.lineStyle(4,0xffbd61,.5).beginPath().moveTo(x+16,end-25).lineTo(x+28,end-15).lineTo(x+40,end-25).strokePath()
  }
}

function draw(g:GameObjects.Graphics,{state,forecast,cursor}:View){
  const landing=state.phase.kind==='crucible'&&forecast?poseCells({...state.phase.active,anchor:forecast.landing},state.rack):[]
  g.clear().fillStyle(0x100d19).fillRect(0,0,width,height)
  for(const id of catalog.socketIds){
    if(!state.sockets[id]||state.sockets[id]==='gravity_well')continue
    const y=(14-catalog.sockets[id].row)*box
    g.fillStyle(0xffc461,.046).fillRect(0,y,width,box)
    const left=catalog.sockets[id].wall==='left'
    g.fillStyle(0xffda76).fillRect(left?0:width-6,y+6,6,box-12)
    for(let col=0;col<9;col++){
      if(landing.some(cell=>cell.col===col+1&&cell.row===catalog.sockets[id].row))continue
      const x=col*box
      g.fillStyle(0xffbf52,.45).fillRect(x+14,y+46,28,4)
    }
  }
  g.lineStyle(3,0x362937)
  for(let i=0;i<=9;i++)g.lineBetween(i*box,0,i*box,height)
  for(let i=0;i<=14;i++)g.lineBetween(0,i*box,width,i*box)
  g.lineStyle(3,0x57424f)
  for(const boundary of [3,6])g.lineBetween(boundary*box,0,boundary*box,height)
  g.fillStyle(0xa46973,.56)
  for(let i=1;i<9;i++)for(let j=1;j<14;j++)g.fillRect(i*box-1.5,j*box-1.5,3,3)
  state.grid.forEach((row,y)=>row.forEach((id,x)=>{if(id)tile(g,x+1,y+1,id)}))
  if(state.depth===2&&forecast){
    const event=catalog.press.inserts.find(i=>i.afterDrop===state.dropsUsed+1)
    if(event && (forecast.pressGaps||forecast.outcome.loss==='overflow')){
      for(const col of event.gapColumns){
        const x=(col-1)*box
        g.lineStyle(6,0xa8eaff).beginPath().moveTo(x+14,height-6).lineTo(x+28,height-16).lineTo(x+42,height-6).strokePath()
      }
    }
  }
  if(state.phase.kind==='crucible'){
    const p=state.phase.active
    const cells=poseCells(p,state.rack)
    if(forecast){
      descent(g,cells,p.anchor[1]-forecast.landing[1])
      for(const {col,row,material} of landing){
        const x=(col-1)*box,y=(14-row)*box
        g.fillStyle(0xffc461,.15).fillRect(x+2,y+2,box-4,box-4)
        glyph(g,x,y,material,true)
      }
      outline(g,landing,true)
    }
    for(const {col,row,material} of cells)tile(g,col,row,material,true)
    outline(g,cells)
    if(forecast && p.anchor[1]===forecast.landing[1]){
      for(const {col,row} of cells){
        if(!cells.some(c=>c.col===col&&c.row===row-1)){
          g.fillStyle(0xfffae0).fillRect((col-1)*box+9,(15-row)*box-8,38,6)
        }
      }
    }
  }
  for(const r of forecast?.steps[0]?.rows??[]){
    const y=(14-r)*box
    g.fillStyle(0xffd266).fillRect(0,y,width,3).fillRect(0,y+box-3,width,3)
    g.fillTriangle(0,y+14,10,y+28,0,y+42).fillTriangle(width,y+14,width-10,y+28,width,y+42)
  }
  if(cursor)g.lineStyle(5,0xff6f9c).strokeRect((cursor[0]-1)*box+3,(14-cursor[1])*box+3,box-6,box-6)
}

export function mount(host:HTMLElement,onLost:()=>void){
  let graphics:GameObjects.Graphics|undefined
  let current:View|undefined
  let game:Game
  class BoardScene extends Scene {
    create(){
      graphics=this.add.graphics()
      this.game.events.on('postrender',()=>this.game.pause())
      host.dataset.renderer=this.game.renderer.type===CANVAS?'canvas':'webgl'
      this.game.canvas.setAttribute('aria-hidden','true')
      this.game.canvas.addEventListener('webglcontextlost',e=>{
        e.preventDefault()
        onLost()
        graphics=undefined
        game.destroy(true)
        window.setTimeout(()=>{ host.replaceChildren(); game=boot(CANVAS) },100)
      },{once:true})
      if(current)draw(graphics,current)
    }
  }
  function boot(type:number){
    return new Game({
      type,width,height,parent:host,banner:false,backgroundColor:'#0b121c',
      audio:{noAudio:true},input:{mouse:false,touch:false,keyboard:false,gamepad:false},
      scene:BoardScene,render:{antialias:true},scale:{autoRound:true},
    })
  }
  try {game=boot(new URLSearchParams(location.search).get('renderer')==='canvas'?CANVAS:AUTO)}
  catch {host.replaceChildren();game=boot(CANVAS)}
  return (state:RunState,forecast:DropReport|null,cursor:Pos|null)=>{
    current={state,forecast,cursor}
    if(graphics){
      draw(graphics,current)
      game.resume()
    }
  }
}
