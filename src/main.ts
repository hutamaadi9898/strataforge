import './style.css'
import type {ClearStep,RunState,DropReport,Timed,Transition,Shop,Pos,MoldId} from '../specs/core-types'
import {rules,poseCells,lessonState,peekNext} from './core/rules'
import {catalog} from './core/catalog'
import {mount} from './render'
import {bindInput} from './client/controls'
import {openFoundry,describe} from './client/shop'
import {loadRun,saveRun,clearRun,exportRun} from './client/persistence'

const el=(id:string)=>document.getElementById(id)!
const field=(id:string)=>el(id) as HTMLInputElement
const tell=(id:string,value:unknown)=>{el(id).textContent=String(value)}
const play=el('play')
const board=el('board')
const dialog=el('pause-panel') as HTMLDialogElement
const econ=catalog.economy
const legend='□ Iron: 25 · ● Coal: 35, ignites neighbors · / Glass: 40, breaks above · ◇ Gold: 20 and Scrap · ∴ Acid: 30, eats below except Iron · ϟ Slag: 0, blocks ignition.'
tell('legend',legend)
let mode:'home'|'practice'|'taught'|'run'|'paused'|'inspect'|'payout'|'foundry'|'result'='home'
let state:RunState, seed=0, actions:Timed[]=[], last:DropReport|null=null
let prev=0, carry=0, softRelease=false, dirty=false
let cursor:Pos=[5,1]
let activeSave=loadRun()
const live=()=>mode==='run'
const draw=mount(board,()=>pause(false))
const input=bindInput(play,live,advance,pause,practiceDrop)
const left=()=>econ.dropsPerCrucible-state.dropsUsed
const target=()=>catalog.depths[state.depth].heatTarget
const stamp=(tr:Transition)=>{
  state=tr.state
  for(const action of tr.accepted)actions.push({action,tick:state.tick,seq:(actions.at(-1)?.seq??0)+1})
}
function screen(id:string){
  input.clear()
  if(dialog.open)dialog.close()
  for(const section of document.querySelectorAll<HTMLElement>('#app>section'))section.hidden=section.id!==id
  window.scrollTo(0,0)
}
function warn(text:string){
  el('warning').hidden=!text
  tell('warning',text)
}
function save(){
  if(!saveRun(seed,state,actions))warn('This run won’t be saved.')
}
function summary(r:DropReport){
  const rows=r.steps.map(s=>(s.index?'follow-up ':'')+'R'+s.rows.join(',')+(s.sockets.length?' ⚡'+s.sockets.join(','):''))
  if(r.pressGaps)rows.push('Press '+r.pressGaps.join(','))
  if(r.outcome.loss)rows.push('Loss: '+r.outcome.loss)
  if(r.outcome.after==='foundry'||r.outcome.after==='victory')rows.push('Depth cleared')
  return rows.join(' · ')||'No clear'
}
function factor(s:ClearStep){
  const raw=s.base+s.reactions+s.flat
  return raw?s.numerator/(raw*s.denominator):1
}
function breakdown(r:DropReport){
  return r.steps.map(s=>(s.index?'Follow-up':'Clear')+' R'+s.rows.join(',')+': ('+s.base+' base + '+s.reactions+' reactions + '+s.flat+' flat) × '+factor(s)+' = '+s.heat+' Heat'+(s.sockets.length?' · '+s.sockets.join(', '):'')+(s.shattered.length?' · shattered '+s.shattered.join('; '):'')+(s.dissolved.length?' · dissolved '+s.dissolved.join('; '):'')).join('. ')||'No clear.'
}
function mini(id:string,mold:MoldId|null){
  const host=el(id+'-shape')
  host.hidden=!mold
  if(!mold){host.replaceChildren();return}
  const glyph={iron:'□',coal:'●',glass:'/',gold:'◇',acid:'∴',slag:'ϟ'}
  const cells=catalog.molds[mold].cells
  const height=Math.max(...cells.map(([,y])=>y))+1
  host.setAttribute('aria-label',state.rack[mold].join(', '))
  host.innerHTML=state.rack[mold].map((material,i)=>{
    const [x,y]=cells[i]!
    return '<span data-material="'+material+'" style="grid-column:'+(x+1)+';grid-row:'+(height-y)+'">'+glyph[material]+'</span>'
  }).join('')
}
function render(){
  dirty=false
  const lesson=mode==='practice'||mode==='taught'
  const done=mode==='taught'
  const active=state.phase.kind==='crucible'?state.phase.active:null
  const projection=done?null:rules.forecast(state)
  draw(done?{...state,phase:{kind:'victory'}}:state,projection,null)
  board.dataset.pose=active&&!done?[...active.anchor,active.rotation].join(','):''
  board.dataset.mold=active&&!done?active.mold:''
  board.dataset.landing=projection?.landing.join(',')??''
  board.setAttribute('aria-label','9 by 14 playfield. '+(active&&!done?catalog.molds[active.mold].name+' at '+active.anchor.join(', '):'Clear complete.'))
  if(active&&projection){
    const positions=(anchor:Pos)=>poseCells({...active,anchor},state.rack)
      .map(c=>c.material+' C'+c.col+' R'+c.row).join(', ')
    board.setAttribute('aria-label',board.getAttribute('aria-label')+' Active: '+positions(active.anchor)+'. Landing: '+positions(projection.landing)+'.')
  }
  tell('depth',lesson?'Try':state.depth)
  tell('locks',lesson?'∞':left())
  tell('heat',state.depthHeat)
  tell('target',lesson?570:target())
  const meter=el('quota') as HTMLProgressElement
  meter.max=lesson?570:target()
  meter.value=state.depthHeat
  meter.setAttribute('aria-valuetext',state.depthHeat+' of '+meter.max+' Heat')
  Object.assign(play.dataset,{
    lesson:String(lesson),urgency:String(!lesson&&left()<=3),
    press:String(state.depth===2&&catalog.press.inserts.some(p=>p.afterDrop===state.dropsUsed+1)),
    scoring:String(!!projection?.heat),reduced:String(field('motion').checked),
  })
  mini('held',state.held)
  mini('next',lesson?null:peekNext(state))
  tell('scrap',state.scrap)
  tell('next',lesson?'—':catalog.molds[peekNext(state)].name)
  tell('held',state.held?catalog.molds[state.held].name:'—')
  const press=catalog.press.inserts.find(p=>p.afterDrop>state.dropsUsed)
  tell('threat',lesson?done?'Practice complete':'Drop to fire the Row 2 plug.':state.depth===2?press?'After lock '+press.afterDrop+': lift one row · gaps '+press.gapColumns.join(', '):'Press spent':active?catalog.molds[active.mold].name+' · Outline shows landing':'')
  for(const side of ['left','right']){
    el(side+'-rail').innerHTML=catalog.socketIds.filter(id=>catalog.sockets[id].wall===side).map(id=>{
      const fired=projection?.steps.some(s=>s.sockets.includes(id))
      return '<span class="'+(fired?'firing':state.sockets[id]?'installed':'')+'" style="top:'+((14.5-catalog.sockets[id].row)*100/14)+'%" aria-label="'+id+': '+describe(state.sockets[id])+'">'+id+(state.sockets[id]?' ⚡':'')+'</span>'
    }).join('')
  }
  tell('forecast',projection?'Drop: +'+projection.heat+' Heat · +'+projection.goldScrap+' Scrap':'570 Heat · 0 Scrap')
  tell('forecast-detail',projection?summary(projection):'')
  tell('last',done?'260 base + 160 ignition + 150 Spark Plug':lesson?'Practice only · no clock or lock cost':last?'Last +'+last.heat+' · '+(last.steps.map(s=>'('+(s.base+s.reactions)+' minerals + '+s.flat+' flat)'+(factor(s)!==1?' ×'+factor(s):'')).join(' → ')||'No clear'):'Fill a row of nine cells to clear it.')
  for(const button of play.querySelectorAll<HTMLButtonElement>('button[data-act]')){
    const act=button.dataset.act
    button.hidden=lesson&&(done||act!=='drop')
    if(act==='hold'||act==='vent'){
      const reason=act==='hold'?active?.holdUsed?'Used this lock':'':!state.ventAvailable?'Used this Depth':!state.grid.some(row=>row.some(Boolean))?'Board empty':''
      button.disabled=!!reason
      const label=act==='hold'?'Hold':'Vent'
      button.setAttribute('aria-label',reason?label+': '+reason:label)
      button.title=reason||(act==='hold'?'Swap once per lock (C)':'Remove the top two occupied rows (V)')
    }
  }
  el('practice-back').hidden=!lesson
  el('skip').hidden=mode!=='practice'
  el('lesson-start').hidden=!done
  el('controls').classList.toggle('lesson',lesson)
  el('help').hidden=lesson
}
let audio:AudioContext|undefined
const voices=new Set<OscillatorNode>()
function silence(){
  for(const tone of voices){
    try{tone.disconnect();tone.stop()}catch{}
  }
  voices.clear()
  const active=audio
  if(active)try{void active.suspend().catch(()=>{})}catch{}
}
function unlock(){
  if(field('mute').checked)return
  try{
    audio??=new AudioContext()
    const active=audio
    void active.resume().catch(()=>{if(audio===active)audioUnavailable()})
    tell('sound-status','')
    tell('sound-status-play','')
  }catch{audioUnavailable()}
}
new MutationObserver(()=>{
  if(dialog.open)silence();else if(live())unlock()
}).observe(dialog,{attributes:true,attributeFilter:['open']})
window.addEventListener('blur',silence)
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()})
function audioUnavailable(){
  silence()
  audio=undefined
  field('mute').checked=field('mute-play').checked=true
  tell('sound-status','Audio unavailable. Playing muted.')
  tell('sound-status-play','Audio unavailable. Playing muted.')
}
field('motion').checked=matchMedia('(prefers-reduced-motion: reduce)').matches
for(const id of ['mute','motion']){
  const sync=(from:string)=>{
    const value=field(from).checked
    field(id).checked=field(id+'-play').checked=value
    if(id==='mute'){
      if(value||dialog.open)silence();else unlock()
    }
  }
  for(const source of [id,id+'-play'])field(source).onchange=()=>sync(source)
  sync(id)
}
function signal(r:DropReport){
  for(const s of r.steps){
    const ms=s.sockets.length?85:s.rows.length>1?45:0
    if(ms&&!field('motion').checked){
      try{el('last').animate([{color:'#ffca59'},{color:'#e0ebfa'}],{duration:ms,delay:s.index*100})}
      catch{field('motion').checked=field('motion-play').checked=true}
    }
    const ctx=audio
    if(ctx&&!field('mute').checked){
      try{
        const t=ctx.currentTime+s.index*.12
        const tone=ctx.createOscillator(),gain=ctx.createGain()
        tone.frequency.value=s.index?660:440
        tone.connect(gain).connect(ctx.destination)
        gain.gain.setValueAtTime(.06,t)
        gain.gain.exponentialRampToValueAtTime(.001,t+.09)
        voices.add(tone)
        tone.onended=()=>voices.delete(tone)
        tone.start(t);tone.stop(t+.1)
      }catch{audioUnavailable()}
    }
  }
}
function practiceDrop(){
  if(mode!=='practice')return false
  const tr=rules.tick(state,[{type:'hard'}])
  state=tr.state;mode='taught';input.clear()
  if(tr.report)signal(tr.report)
  render()
  el('lesson-start').focus()
  return true
}
function run(){
  mode='run'
  screen('play')
  softRelease=state.phase.kind==='crucible'&&state.phase.active.soft
  play.focus({preventScroll:true})
  render()
  carry=0;prev=performance.now()
  fitsScreen()
}
function start(){
  state=rules.start(seed);actions=[];last=null
  save();run()
}
function advance(){
  if(!live())return
  const now=performance.now(),gap=now-prev
  prev=now
  if(gap>250){pause(false);return}
  carry+=gap
  while(carry>=1&&live()&&state.phase.kind==='crucible'){
    carry--
    const commands=input.take()
    if(softRelease){commands.unshift({type:'soft',on:false});softRelease=false}
    const before=state.phase.active.anchor
    const tr=rules.tick(state,commands)
    stamp(tr)
    if(tr.report||tr.accepted.some(c=>c.type==='hold')){
      input.clear();save()
      if(tr.report){last=tr.report;signal(last)}
    }
    if(tr.report&&tr.state.phase.kind==='foundry'){payout(tr.report);return}
    if(tr.state.phase.kind!=='crucible'){result();return}
    if(tr.accepted.length||tr.report||tr.state.phase.active.anchor!==before)dirty=true
    if(!tr.report&&commands.some(c=>c.type==='rotate'&&!tr.accepted.includes(c))){
      const p=tr.state.phase.active
      const high=p.rotation%2===0&&((p.mold==='beam_4'&&p.anchor[1]>11)||(p.mold==='bar_3'&&p.anchor[1]>13))
      if(dirty)render()
      tell('last',high?'Lower to turn · hold Down first':'Turn blocked · try moving sideways')
    }
  }
  if(live()&&dirty)render()
}
function frame(){advance();requestAnimationFrame(frame)}
function payout(report:DropReport){
  mode='payout';screen('payout')
  tell('payout-title','Depth '+state.depth+' cleared')
  tell('payout-heat',state.depthHeat+' / '+target()+' Heat · '+left()+' locks left. Last drop: +'+report.heat+' Heat, +'+report.goldScrap+' Scrap. '+breakdown(report))
  const balance=state.scrap-report.payout
  const lines={
    'Before payout':balance,
    'Base reward':catalog.depths[state.depth].baseReward,
    'Unused locks':left()*econ.scrapPerUnusedDrop,
    'Overburn':Math.min(econ.overburnScrapCap,Math.floor((state.depthHeat-target())/(target()*econ.overburnStepRatio))),
    'Unused Vent':state.ventAvailable?econ.unusedVentBonusScrap:0,
    'Interest':Math.min(econ.interestCapScrap,Math.floor(balance/econ.interestThresholdScrap)),
    'New balance':state.scrap,
  }
  el('breakdown').innerHTML=Object.entries(lines).map(([label,n])=>'<dt>'+label+'</dt><dd>'+n+' Scrap</dd>').join('')
  el('continue').focus()
}
function shop(notice=''){
  mode='foundry';screen('foundry')
  openFoundry(el('foundry'),state,(cmd:Shop)=>{
    const tr=rules.transact(state,cmd)
    if(!tr.accepted.length){shop('Invalid choice. No changes made.');return}
    stamp(tr);save()
    if(state.phase.kind==='crucible'){last=null;run()}
    else shop('Confirmed. '+state.scrap+' Scrap left.')
  },notice)
}
function result(){
  mode='result';screen('result')
  const cause={spawn:'No room to spawn',overflow:'Slag Press overflow',budget:'Out of locks'}
  tell('ending',state.phase.kind==='defeat'?cause[state.phase.reason]:'Victory')
  tell('final-score','Depth '+state.depth+' · '+state.depthHeat+' / '+target()+' Heat · '+left()+' locks left. Total '+state.runHeat+' Heat · '+state.scrap+' Scrap. Seed '+seed+'.')
  tell('final-drop',last?'Last drop: +'+last.heat+' Heat, +'+last.goldScrap+' Scrap. '+breakdown(last):'')
  const context=document.createElement('p')
  context.id='debrief'
  const tip=state.phase.kind!=='defeat'?'All three Depths cleared.':state.phase.reason==='budget'
    ?'Try clearing two rows together for ×1.5 Heat.'
    :state.ventAvailable?'Use Vent before the stack reaches the ceiling to remove the two highest occupied rows.'
    :'Vent was spent. Keep the center clear for the next piece.'
  context.textContent=(state.phase.kind==='defeat'?(target()-state.depthHeat)+' Heat short. ':'')+tip+' Best drop: +'+state.peakDropHeat+' Heat.'
  el('debrief')?.remove()
  el('final-drop').after(context)
  el('new-run').focus()
}
function inspect(){
  if(state.phase.kind!=='crucible')return
  const p=state.phase.active,r=rules.forecast(state)!
  const [col,row]=cursor
  const at=(cell:{col:number;row:number})=>cell.col===col&&cell.row===row
  const piece=poseCells(p,state.rack).find(at)
  const ghost=poseCells({...p,anchor:r.landing},state.rack).find(at)
  const settled=state.grid[row-1]?.[col-1]
  draw(state,r,cursor)
  tell('cursor','Column '+col+', Row '+row+': '+(piece?'active '+piece.material:settled??'empty')+(ghost?' · landing '+ghost.material:''))
  tell('projection','Drop at '+r.landing.join(', ')+': +'+r.heat+' Heat · +'+r.goldScrap+' Scrap · '+summary(r)+'. '+breakdown(r))
  const active=poseCells(p,state.rack)
  const projected=poseCells({...p,anchor:r.landing},state.rack)
  const grid=[...state.grid].reverse().map((cells,i)=>'<div>R'+(14-i)+': '+cells.map((material,x)=>{
    const here=(c:{row:number;col:number})=>c.row===14-i&&c.col===x+1
    const moving=active.find(here),landing=projected.find(here)
    return (moving?'active '+moving.material:material??(landing?'':'·'))+(landing?' landing '+landing.material:'')
  }).join(' | ')+'</div>').join('')
  const effects={spark_plug:'+150 Heat',slag_crusher:'+90 per Slag',glassblower:'2+ Glass: ×1.6 this step',bellows_vent:'double Coal ignition',gravity_well:'×2 on any follow-up'}
  const sockets=catalog.socketIds.map(id=>{
    const installed=state.sockets[id]
    return id+' '+describe(installed)+(installed?' ('+effects[installed]+')':'')
  })
  const rack=catalog.moldIds.map(id=>catalog.molds[id].name+': '+state.rack[id].join(', '))
  el('inspect-info').innerHTML='<p>'+el('threat').textContent+'</p><p>'+sockets.join(' · ')+'</p><p>'+legend+'</p><details><summary>Settled board</summary>'+grid+'</details><details><summary>Rack materials</summary>'+rack.join('<br>')+'</details>'
}
function pan(direction:string){
  const [x,y]=cursor
  cursor=[Math.min(9,Math.max(1,x+Number(direction==='right')-Number(direction==='left'))),Math.min(14,Math.max(1,y+Number(direction==='up')-Number(direction==='down')))]
  if(state.phase.kind!=='crucible')return
  const r=rules.forecast(state)!
  const p=state.phase.active
  const at=(cell:{col:number;row:number})=>cell.col===cursor[0]&&cell.row===cursor[1]
  const piece=poseCells(p,state.rack).find(at)
  const ghost=poseCells({...p,anchor:r.landing},state.rack).find(at)
  draw(state,r,cursor)
  tell('cursor','Column '+cursor[0]+', Row '+cursor[1]+': '+(piece?'active '+piece.material:state.grid[cursor[1]-1]?.[cursor[0]-1]??'empty')+(ghost?' · landing '+ghost.material:''))
}
function panel(inspecting:boolean){
  mode=inspecting?'inspect':'paused'
  tell('pause-heading',inspecting?'Inspect':'Paused')
  tell('inspect-toggle',inspecting?'Back to pause':'Inspect')
  el('inspect-panel').hidden=!inspecting
  if(inspecting)inspect();else render()
}
function pause(inspecting:boolean){
  if(!live())return
  input.clear()
  save()
  cursor=rules.forecast(state)?.landing??[5,1]
  panel(inspecting)
  tell('run-info','Seed '+seed+' · Depth '+state.depth+' · '+state.depthHeat+' / '+target()+' Heat · '+left()+' locks left · '+state.scrap+' Scrap. Move ← → · Rotate Z / X · Drop Space · Hold C · Vent V.')
  dialog.showModal()
}
dialog.addEventListener('cancel',e=>{
  e.preventDefault()
  if(mode==='inspect'){
    panel(false)
    el('inspect-toggle').focus()
  }
})
dialog.addEventListener('keydown',e=>{
  if(mode==='inspect'&&e.key.startsWith('Arrow')){e.preventDefault();pan(e.key.slice(5).toLowerCase())}
})
for(const b of dialog.querySelectorAll<HTMLButtonElement>('[data-pan]'))b.onclick=()=>pan(b.dataset.pan!)
el('read-again').onclick=()=>{
  tell('projection','')
  requestAnimationFrame(()=>{if(mode==='inspect')inspect()})
}
el('inspect-toggle').onclick=()=>panel(mode!=='inspect')
const sizing=document.createElement('p')
sizing.id='size-warning'
sizing.setAttribute('role','status')
el('pause-heading').after(sizing)
function fitsScreen(){
  const width=window.innerWidth,height=window.innerHeight
  const fits=(width>=320&&height>=480)||(width>=530&&height>=320)
  sizing.textContent=fits?'':'Rotate or enlarge the window to fit the board and controls.'
  sizing.hidden=fits
  ;(el('resume') as HTMLButtonElement).disabled=!fits
  if(!fits)pause(false)
  return fits
}
window.addEventListener('resize',fitsScreen)
el('resume').onclick=()=>{if(fitsScreen()&&!document.hidden&&document.hasFocus())run()}
el('restart').onclick=start
window.addEventListener('blur',()=>pause(false))
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(false)})
window.addEventListener('pagehide',()=>pause(false))
el('continue').onclick=()=>shop()
tell('new-run','Retry this seed')
el('new-run').onclick=start
const fresh=document.createElement('button')
fresh.id='random-run'
fresh.textContent='New random run'
fresh.onclick=()=>{
  const rolled=crypto.getRandomValues(new Uint32Array(1))[0]!
  seed=rolled===seed?(rolled+1)>>>0:rolled
  start()
}
el('new-run').after(fresh)
for(const b of document.querySelectorAll<HTMLButtonElement>('[data-save-replay]')){
  b.onclick=()=>{
    try{
      const json=exportRun(seed,state,actions)
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}))
      a.download='strataforge-'+seed+'.json';a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),2000)
    }catch{warn('This replay exceeds the export limit.')}
  }
}
function menu(){
  mode='home';screen('home');warn('')
  activeSave=loadRun()
  el('load').hidden=activeSave.kind!=='ready'
  tell('save-status',activeSave.kind==='invalid'?'Saved run invalid or incompatible. This run won’t be saved.':activeSave.kind==='unavailable'?'This run won’t be saved.':activeSave.kind==='ready'?'Seed '+activeSave.save.seed+' · Depth '+activeSave.save.state.depth+' · '+activeSave.save.state.depthHeat+' Heat · '+(activeSave.save.state.phase.kind==='crucible'?(econ.dropsPerCrucible-activeSave.save.state.dropsUsed)+' locks left':activeSave.save.state.phase.kind)+'. Starting a new run replaces this save.':'')
  if(activeSave.kind==='invalid'){
    const clear=document.createElement('button')
    clear.id='clear-save';clear.type='button';clear.textContent='Clear invalid save'
    clear.onclick=()=>{if(clearRun())menu();else warn('Cannot clear storage.')}
    el('save-status').append(' ',clear)
  }
  tell('try',activeSave.kind==='ready'?'Practice':'Try a clear')
}
el('load').onclick=()=>{
  if(activeSave.kind!=='ready')return
  const saved=activeSave.save
  seed=saved.seed;state=saved.state;actions=saved.actions.slice();last=null
  if(state.phase.kind==='foundry')shop()
  else if(state.phase.kind==='crucible'){run();pause(false)}
  else result()
}
function chooseSeed(){
  const raw=field('seed').value.trim()
  if(raw&&(!/^\d{1,10}$/.test(raw)||Number(raw)>0xffffffff)){
    field('seed').setCustomValidity('Enter a whole number from 0 to 4294967295.')
    field('seed').reportValidity()
    return false
  }
  seed=raw?Number(raw):crypto.getRandomValues(new Uint32Array(1))[0]!
  return true
}
field('seed').oninput=()=>field('seed').setCustomValidity('')
el('try').onclick=()=>{
  if(!chooseSeed())return
  mode='practice';state=lessonState();last=null
  screen('play');render();play.focus({preventScroll:true})
}
el('new-game').onsubmit=e=>{e.preventDefault();if(chooseSeed())start()}
el('practice-back').onclick=menu
function leaveLesson(){
  if(activeSave.kind==='ready'&&activeSave.save.state.phase.kind==='crucible'){
    if(!confirm('Replace saved seed '+activeSave.save.seed+' with a new run? Cancel to stay in practice.'))return
  }
  start()
}
el('skip').onclick=leaveLesson
el('lesson-start').onclick=leaveLesson
el('menu').onclick=menu
el('back').onclick=menu
menu()
requestAnimationFrame(frame)
