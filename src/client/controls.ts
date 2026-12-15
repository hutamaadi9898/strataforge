import type { Play, Direction } from '../../specs/core-types'

const bindings: Record<string, string> = {
  arrowleft:'left', a:'left', arrowright:'right', d:'right', arrowdown:'down', s:'down',
  arrowup:'cw', x:'cw', z:'ccw', ' ':'drop', c:'hold', v:'vent', i:'inspect', escape:'pause',
}
const presses: Record<string,Play> = {
  cw:{type:'rotate',turn:1}, ccw:{type:'rotate',turn:-1}, drop:{type:'hard'},
  hold:{type:'hold'}, vent:{type:'vent'},
}
const repeatable = (act: string) => act === 'left' || act === 'right' || act === 'down'
type Contact = { touch:boolean; target:HTMLButtonElement; act:string }

export function bindInput(
  zone: HTMLElement, live:()=>boolean, advance:()=>void,
  showPause:(inspect:boolean)=>void, practice:(act:string)=>boolean
){
  document.addEventListener('keydown',e=>{
    if(e.repeat && (e.key==='Enter'||e.key===' ') && e.target instanceof HTMLButtonElement) e.preventDefault()
  },true)
  const contacts = new Map<number,Contact>()
  // Touch can retarget the compatibility click to a freshly revealed button.
  const guardedClicks = new Set<number>()
  let legacyClick=false
  document.addEventListener('pointerdown',e=>{
    guardedClicks.delete(e.pointerId)
    legacyClick=false
  },true)
  document.addEventListener('click',e=>{
    if(e.detail===0)return
    const guarded=e instanceof PointerEvent && guardedClicks.delete(e.pointerId)
    if(!guarded && !legacyClick)return
    e.preventDefault()
    e.stopImmediatePropagation()
    legacyClick=false
  },true)
  const keys = new Map<string,string>()
  let pausedKey: string | null = null
  const held = (act:string) => pausedKey?.endsWith(':'+act) ||
    [...keys.values()].includes(act) || [...contacts.values()].some(c=>c.act===act)
  function holdKey(key:string,act:string){
    const duplicate=held(act)
    if(duplicate && !repeatable(act))return
    keys.set(key,act)
    if(!duplicate)press(act)
  }
  let order: Direction[] = []
  let delay = 0
  let pending: Play[] = []
  const clear = () => {
    contacts.clear(); keys.clear(); order=[]; delay=0; pending=[]; pausedKey=null
  }
  function press(act:string){
    if(practice(act)) return
    if(!live()) return
    if(act==='pause'||act==='inspect'){showPause(act==='inspect');return}
    if(act==='left'||act==='right'){
      const dx=act==='left'?-1:1
      order=order.filter(d=>d!==dx)
      order.push(dx)
      delay=131
      pending.push({type:'move',dx})
    } else if(act==='down') pending.push({type:'soft',on:true})
    else {
      const command=presses[act]
      if(command) pending.push(command)
    }
  }
  function release(act:string){
    if(!live() || held(act)) return
    if(act==='down') pending.push({type:'soft',on:false})
    if(act==='left'||act==='right'){
      const dx=act==='left'?-1:1
      if(order.at(-1)===dx) delay=131
      order=order.filter(d=>d!==dx)
    }
  }
  function take(){
    if(contacts.size){
      for(const [id,contact] of contacts){
        if(contact.target.hasPointerCapture(id))continue
        contacts.delete(id)
        if(repeatable(contact.act))release(contact.act)
      }
    }
    const dx=order.at(-1)
    const commands=pending
    pending=[]
    if(dx!==undefined && --delay<=0){
      commands.push({type:'move',dx})
      delay=25
    }
    return commands
  }
  zone.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey) return
    const key=e.key.toLowerCase()
    const act=bindings[key]
    const button=e.target instanceof HTMLButtonElement ? e.target:null
    if(button && (key===' '||key==='enter')){
      if(e.repeat){e.preventDefault(); return}
      if(!button.dataset.act) return
      e.preventDefault()
      advance()
      if(button.disabled) return
      if(repeatable(button.dataset.act)) holdKey(key,button.dataset.act)
      else if(!held(button.dataset.act)) pausedKey=key+':'+button.dataset.act
      return
    }
    if(!act) return
    e.preventDefault()
    if(e.repeat) return
    advance()
    holdKey(key,act)
  })
  document.addEventListener('keyup',e=>{
    const key=e.key.toLowerCase()
    if(!keys.has(key) && !pausedKey) return
    advance()
    if(key===' '||key==='enter'){
      if(e.target instanceof HTMLButtonElement && e.target.dataset.act)e.preventDefault()
      const act=pausedKey?.startsWith(key+':')?pausedKey.slice(key.length+1):null
      if(act)pausedKey=null
      if(act && e.target instanceof HTMLButtonElement && e.target.dataset.act===act) press(act)
    }
    const act=keys.get(key)
    keys.delete(key)
    if(act) release(act)
  })
  zone.addEventListener('pointerdown',e=>{
    const target=e.target instanceof Element ? e.target.closest<HTMLButtonElement>('button[data-act]'):null
    if(!target){
      if(!(e.target instanceof Element && e.target.closest('button'))) e.preventDefault()
      return
    }
    e.preventDefault()
    if(e.button!==0 || target.disabled || !target.dataset.act) return
    legacyClick=true
    guardedClicks.add(e.pointerId)
    if(guardedClicks.size>8)guardedClicks.delete(guardedClicks.values().next().value!)
    advance()
    const act=target.dataset.act
    const touch=e.pointerType==='touch'
    if(contacts.size>=2 || contacts.has(e.pointerId))return
    if(contacts.size && (!touch || [...contacts.values()].some(c=>!c.touch)))return
    if(!touch && !e.isPrimary)return
    const duplicate=held(act)
    if(duplicate && !repeatable(act))return
    target.setPointerCapture(e.pointerId)
    contacts.set(e.pointerId,{touch,target,act})
    if(repeatable(act) && !duplicate) press(act)
  })
  function finish(e:PointerEvent){
    const contact=contacts.get(e.pointerId)
    if(!contact)return
    advance()
    if(!contacts.delete(e.pointerId))return
    const {target,act}=contact
    if(repeatable(act)) release(act)
    else if(e.type==='pointerup' && target.hasPointerCapture(e.pointerId) && target.contains(document.elementFromPoint(e.clientX,e.clientY)) && !target.disabled) press(act)
  }
  zone.addEventListener('pointerup',finish)
  zone.addEventListener('pointercancel',finish)
  zone.addEventListener('lostpointercapture',finish)
  zone.addEventListener('click',e=>{
    const button=e.target instanceof Element ? e.target.closest<HTMLButtonElement>('button[data-act]'):null
    if(button?.dataset.act && e.detail===0 && !button.disabled && !('pointerType' in e && e.pointerType)){
      advance()
      press(button.dataset.act)
      release(button.dataset.act)
    }
  })
  zone.addEventListener('focusout',e=>{
    if(!live() || (e.relatedTarget instanceof Node && zone.contains(e.relatedTarget))) return
    if(e.target instanceof HTMLButtonElement && e.target.disabled){
      zone.focus({preventScroll:true})
      return
    }
    showPause(false)
  })
  return {clear,take}
}
