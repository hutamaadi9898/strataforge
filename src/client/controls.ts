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
type Contact = { id:number; target:HTMLButtonElement; act:string }

export function bindInput(
  zone: HTMLElement, live:()=>boolean, advance:()=>void,
  showPause:(inspect:boolean)=>void, practiceDrop:()=>boolean
){
  document.addEventListener('keydown',e=>{
    if(e.repeat && (e.key==='Enter'||e.key===' ') && e.target instanceof HTMLButtonElement) e.preventDefault()
  },true)
  let pointer: Contact | null = null
  // Touch can retarget the compatibility click to a freshly revealed button.
  let suppressClick=false
  document.addEventListener('pointerdown',()=>{suppressClick=false},true)
  document.addEventListener('click',e=>{
    if(suppressClick && e.detail>0){e.preventDefault();e.stopImmediatePropagation();suppressClick=false}
  },true)
  let keys = new Map<string,string>()
  let order: Direction[] = []
  let delay = 0
  let pending: Play[] = []
  let pausedKey: string | null = null
  const clear = () => {
    pointer=null; keys.clear(); order=[]; delay=0; pending=[]; pausedKey=null
  }
  function press(act:string){
    if(act==='drop' && practiceDrop()) return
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
    if(!live() || pointer?.act===act || [...keys.values()].includes(act)) return
    if(act==='down') pending.push({type:'soft',on:false})
    if(act==='left'||act==='right'){
      const dx=act==='left'?-1:1
      if(order.at(-1)===dx) delay=131
      order=order.filter(d=>d!==dx)
    }
  }
  function take(){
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
      if(repeatable(button.dataset.act)){ keys.set(key,button.dataset.act); press(button.dataset.act) }
      else pausedKey=key+':'+button.dataset.act
      return
    }
    if(!act) return
    e.preventDefault()
    if(e.repeat) return
    advance()
    keys.set(key,act)
    press(act)
  })
  document.addEventListener('keyup',e=>{
    const key=e.key.toLowerCase()
    if(!keys.has(key) && !pausedKey) return
    advance()
    if(key===' '||key==='enter'){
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
    if(pointer || !e.isPrimary || e.button!==0 || target.disabled || !target.dataset.act) return
    suppressClick=true
    advance()
    const act=target.dataset.act
    target.setPointerCapture(e.pointerId)
    pointer={id:e.pointerId,target,act}
    if(repeatable(act)) press(act)
  })
  function finish(e:PointerEvent){
    if(!pointer || e.pointerId!==pointer.id) return
    advance()
    if(!pointer) return
    const {target,act}=pointer
    pointer=null
    if(repeatable(act)) release(act)
    else if(e.type==='pointerup' && target.contains(document.elementFromPoint(e.clientX,e.clientY)) && !target.disabled) press(act)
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
