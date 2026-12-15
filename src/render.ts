import {AUTO,CANVAS,Game,Scene} from 'phaser'
import type { GameObjects } from 'phaser'
import type { DropReport, MaterialId, Pos, RunState } from '../specs/core-types'
import { catalog } from './core/catalog'
import { poseCells } from './core/rules'

const box=56
const width=9*box, height=14*box
const color=(id:MaterialId)=>Number.parseInt(catalog.materials[id].colorHex.slice(1),16)
type View={state:RunState; forecast:DropReport|null; cursor:Pos|null}

function tile(g:GameObjects.Graphics, col:number,row:number,id:MaterialId,active=false){
  const x=(col-1)*box,y=(14-row)*box
  const ink=['coal','iron','slag'].includes(id)?0xffffff:0x101923
  g.fillStyle(color(id)).fillRect(x+2,y+2,box-4,box-4)
  g.lineStyle(active?4:2,active?0xffde74:0xa6b7cb).strokeRect(x+2,y+2,box-4,box-4)
  g.lineStyle(4,ink).fillStyle(ink)
  switch(id){
    case 'iron':g.strokeRect(x+20,y+20,16,16);break
    case 'coal':g.fillStyle(0xff9741).fillCircle(x+28,y+28,10);g.fillStyle(0xffefd5).fillCircle(x+28,y+28,4);break
    case 'glass':g.lineBetween(x+18,y+39,x+38,y+17);break
    case 'gold':g.beginPath().moveTo(x+28,y+15).lineTo(x+40,y+28).lineTo(x+28,y+41).lineTo(x+16,y+28).closePath().strokePath();break
    case 'acid':g.fillCircle(x+28,y+19,4).fillCircle(x+20,y+33,4).fillCircle(x+36,y+33,4);break
    case 'slag':g.beginPath().moveTo(x+34,y+14).lineTo(x+21,y+29).lineTo(x+34,y+29).lineTo(x+23,y+43).strokePath();break
  }
}

function draw(g:GameObjects.Graphics,{state,forecast,cursor}:View){
  g.clear().fillStyle(0x0b121c).fillRect(0,0,width,height)
  g.lineStyle(1,0x344353)
  for(let i=0;i<=9;i++)g.lineBetween(i*box,0,i*box,height)
  for(let i=0;i<=14;i++)g.lineBetween(0,i*box,width,i*box)
  state.grid.forEach((row,y)=>row.forEach((id,x)=>{if(id)tile(g,x+1,y+1,id)}))
  if(state.phase.kind==='crucible'){
    const p=state.phase.active
    if(forecast){
      for(const {col,row} of poseCells({...p,anchor:forecast.landing},state.rack)){
        const x=(col-1)*box,y=(14-row)*box
        g.fillStyle(0xffd266,.15).fillRect(x+4,y+4,box-8,box-8)
        g.lineStyle(3,0xffd266).strokeRect(x+5,y+5,box-10,box-10)
      }
    }
    for(const {col,row,material} of poseCells(p,state.rack))tile(g,col,row,material,true)
  }
  for(const r of forecast?.steps[0]?.rows??[]){
    g.lineStyle(3,0xffd266).strokeRect(1,(14-r)*box+1,width-2,box-2)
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
    if(graphics)draw(graphics,current)
  }
}
