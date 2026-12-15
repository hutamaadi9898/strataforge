import '../foundry-ux.css'
import type { ConduitId, MaterialId, MoldId, Purchasable, RunState, Shop, SocketId, VialId } from '../../specs/core-types'
import { conduitPrice, finalRhythm, fittingCharge, fittingStep } from '../core/economy'
import { purchase } from '../core/shop'
import { emptyGrid, place } from '../core/piece'
import { resolveGrid } from '../core/resolve'
import { catalog } from '../core/catalog'

const effects:Record<ConduitId,string>={
  spark_plug:'Clear its row: +150 Heat', bellows_vent:'Double Coal ignition in this row',
  slag_crusher:'+90 per Slag in this row', glassblower:'2+ Glass on this row: ×1.6 this step',
  gravity_well:'Any follow-up: ×2 Heat',
}
export const describe=(id:ConduitId|null)=>id?catalog.conduits[id].name:'Empty'
const position=(id:SocketId)=>id+' · '+catalog.sockets[id].wall+' row '+catalog.sockets[id].row

export function benchExample(before:RunState,after:RunState,to:SocketId){
  const item=after.sockets[to]
  if(item==='slag_crusher'&&before.depth===2)return 'No Slag enters Depth 3. This fit cannot fire.'
  if(item==='slag_crusher'&&catalog.sockets[to].row>catalog.press.inserts.length)
    return 'Dormant here. Too high for Slag. '+(after.sockets.L2?'Swap':'Move')+' to L2 for free now, before leaving the Foundry.'
  const follow=item==='gravity_well'
  const row=follow?1:catalog.sockets[to].row
  const sample:MaterialId[]=Array<MaterialId>(9).fill('iron')
  let label='9 Iron'
  if(item==='bellows_vent'){sample[4]='coal';label='1 Coal + 8 Iron'}
  if(item==='glassblower'){sample[3]=sample[4]='glass';label='2 Glass + 7 Iron'}
  if(item==='slag_crusher'){
    sample.fill('slag')
    for(const gap of catalog.press.inserts[0]!.gapColumns)sample[gap-1]='iron'
    label='7 Slag + 2 Iron'
  }
  const cells=sample.map((material,i)=>({material,col:i+1,row}))
  if(follow){
    label='Iron clear + follow-up'
    cells.push(...sample.map((material,i)=>({material,col:i+1,row:2+i%2})))
  }
  const grid=place(emptyGrid(),cells)
  const score=(run:RunState)=>resolveGrid(grid,run.sockets).heat
  return 'Example · '+label+': '+score(before)+' → '+score(after)+' Heat.'
}

export function openFoundry(host:HTMLElement,state:RunState,submit:(action:Shop)=>void,notice=''){
  if(state.phase.kind!=='foundry'||state.depth===3)return
  const visit=state.depth
  const {sockets,scrap}=state
  const mounts=catalog.socketIds
  const placed=Object.values(sockets)
  const dormant=visit===1?mounts.find(id=>id!=='L2'&&sockets[id]==='slag_crusher'):undefined
  const bolt=catalog.economy.conduitOrder.filter(id=>!placed.includes(id))
  const fit=(id:ConduitId)=>id==='slag_crusher'
    ?visit===1?'L2 only · +90 per Slag cleared':'Dormant · no Slag in Depth 3'
    :effects[id]
  const vials=Object.values(catalog.vials)
  const spent=state.phase.spentVials
  const name=(s:SocketId)=>s+' · '+describe(sockets[s])
  const paintName=(v:VialId)=>catalog.materials[catalog.vials[v].material].name+' vial'
  const next=visit===1?'Slag Press lifts the board. '+catalog.press.inserts.map(p=>'<span>After lock '+p.afterDrop+': gaps '+p.gapColumns.join(' and ')+'.</span>').join(' '):'No Slag Press.'
  const rate=fittingStep(state)
  const charge=fittingCharge(state)
  const cost=(id:Purchasable)=>conduitPrice(state,id)
  const terms=rate&&bolt.length?'<p id="terms">'+(charge?'Prices include +'+charge+' Scrap. ':'')+'Next conduit +'+rate+' Scrap per bolt. Paint stays flat.</p>':''
  const rhythm=state.rulesVersion==='slice-2'&&visit===2&&finalRhythm?' Rhythm: each scoring drop after the first earns an extra '+finalRhythm.toLocaleString('en-US')+' Heat.':''
  host.innerHTML=`<h1>Foundry</h1><p class="press-line"><b>Depth ${visit+1} · ${catalog.depths[visit===1?2:3].heatTarget.toLocaleString('en-US')} Heat</b> · ${next}${rhythm}</p>
  <div class="shop-top"><strong id="wallet">${scrap} Scrap</strong><button id="next-depth" class="${dormant?'':'primary'}">Next Depth</button></div>
  <p id="shop-message" role="status"></p>
  <div id="stock">
  <h2>Buy and bolt</h2>${terms}
  ${bolt.length?bolt.map(id=>`<button class="offer" data-buy="${id}" ${cost(id)>scrap?'disabled':''}><span>${describe(id)}<small>${fit(id)}</small></span><strong>${cost(id)} Scrap<small>${scrap>=cost(id)?scrap-cost(id)+' left':cost(id)-scrap+' short'}</small></strong></button>`).join(''):'<p>All Conduits installed.</p>'}
  <h2>Move or swap for free</h2><div class="actions">
  ${mounts.filter(s=>sockets[s]).map(s=>`<button data-from="${s}">${name(s)}<small>${s===dormant?'Dormant here · needs L2':fit(sockets[s]!)}</small></button>`).join('')}</div>
  <h2>Paint a Mold</h2><div class="actions">
  ${vials.map(v=>`<button data-vial="${v.id}" ${spent.includes(v.id)||scrap<v.cost?'disabled':''}>${paintName(v.id)}<small>${spent.includes(v.id)?'Spent':v.cost+' Scrap'}</small></button>`).join('')}</div></div>
  <div id="edit" hidden><h2 id="edit-title"></h2><div id="options"></div><div id="comparison" role="status"></div>
  <div class="actions"><button id="confirm" class="primary" disabled>Confirm</button><button id="cancel">Cancel</button></div></div>`
  const get=(id:string)=>document.getElementById(id)!
  get('shop-message').textContent=notice
  const options=get('options')
  const confirm=get('confirm') as HTMLButtonElement
  let command:Shop|null=null
  function preview(message:string,cmd:Shop|null=null){
    const result=get('comparison')
    result.replaceChildren(message)
    const after=cmd&&purchase(state,cmd)
    if(cmd&&!after){result.replaceChildren('Invalid choice. Nothing spent.');cmd=null}
    let inactive=false
    if(after&&cmd){
      const cost=document.createElement('strong')
      cost.textContent=after.scrap===scrap?'Free · '+scrap+' Scrap':scrap+' → '+after.scrap+' Scrap'
      result.append(cost)
      if(cmd.type==='buy'||cmd.type==='move_socket'){
        const example=document.createElement('span')
        const crusher=after.sockets[cmd.to]==='slag_crusher'?cmd.to:
          cmd.type==='move_socket'&&after.sockets[cmd.from]==='slag_crusher'?cmd.from:null
        inactive=!!crusher&&(visit===2||crusher!=='L2')
        example.textContent=benchExample(state,after,inactive&&crusher?crusher:cmd.to)
        if(inactive)example.style.color='var(--amber)'
        result.append(example)
      }
      if(cmd.type==='buy'){
        const other=bolt.filter(id=>id!==cmd.item).sort((a,b)=>conduitPrice(after,a)-conduitPrice(after,b))[0]
        if(other){
          const next=conduitPrice(after,other)
          const trade=document.createElement('small')
          trade.textContent='Next conduit: '+describe(other)+' · '+next+' Scrap'+(next>after.scrap?' ('+(next-after.scrap)+' short)':'')
          result.append(trade)
        }
      }
    }
    confirm.textContent=!cmd?'Confirm':cmd.type==='buy'?'Bolt · '+cost(cmd.item)+' Scrap':cmd.type==='paint'?'Paint · '+catalog.vials[cmd.item].cost+' Scrap':cmd.type==='move_socket'&&sockets[cmd.to]?'Swap for free':'Move for free'
    confirm.classList.toggle('primary',!inactive)
    if(inactive&&cmd?.type==='buy')confirm.textContent='Buy dormant · '+cost(cmd.item)+' Scrap'
    confirm.disabled=!cmd
    if(cmd&&get('edit').offsetHeight<=window.innerHeight)get('edit').scrollIntoView({block:'nearest'})
    command=cmd
  }
  function edit(title:string){
    delete get('edit-title').dataset.conduit
    get('edit-title').textContent=title
    get('shop-message').textContent=''
    ;(get('next-depth') as HTMLButtonElement).disabled=true
    get('stock').hidden=true
    get('edit').hidden=false
    preview('Choose a destination.')
  }
  function choose(selection:{from:SocketId}|{item:Purchasable}){
    edit('item' in selection?describe(selection.item)+' · '+cost(selection.item)+' Scrap':'Move '+name(selection.from))
    const conduit='item' in selection?selection.item:sockets[selection.from]
    get('edit-title').dataset.conduit=conduit??''
    const hint=conduit?fit(conduit):''
    options.innerHTML='<p>'+hint+(conduit==='gravity_well'?'. Works at any height.':'. Rows count from the floor.')+'</p><div class="actions">'+mounts.map(s=>`<button data-to="${s}" aria-label="${position(s)} · ${describe(sockets[s])}" data-blocked="${'item' in selection?!!sockets[s]:selection.from===s}" aria-pressed="false"><b>${s}</b> <small>${describe(sockets[s])}</small></button>`).join('')+'</div>'
    options.querySelectorAll<HTMLButtonElement>('[data-to]').forEach(button=>{
      const to=button.dataset.to as SocketId
      button.onclick=()=>{
        for(const el of options.querySelectorAll('button'))el.setAttribute('aria-pressed',String(el===button))
        if('item' in selection){
          if(sockets[to]){preview(position(to)+': occupied by '+describe(sockets[to])+'. Choose an empty socket.');return}
          preview(position(to)+' · Empty → '+describe(selection.item),{type:'buy',visit,item:selection.item,to})
        }else{
          if(selection.from===to){preview('Choose a different socket.');return}
          const from=selection.from
          preview(`${name(from)} → ${describe(sockets[to])}. ${position(to)}: ${describe(sockets[to])} → ${describe(sockets[from])}.`,{type:'move_socket',visit,from,to})
        }
      }
    })
    const targets=Array.from(options.querySelectorAll<HTMLButtonElement>('[data-to]'))
    options.onkeydown=e=>{
      const delta=({ArrowLeft:-1,ArrowRight:1,ArrowDown:3,ArrowUp:-3} as Record<string,number>)[e.key]
      if(!delta||!(e.target instanceof HTMLButtonElement))return
      e.preventDefault()
      targets[(targets.indexOf(e.target)+targets.length+delta)%targets.length]?.focus()
    }
    preview('item' in selection?'Choose an empty socket.':'Choose an occupied socket to swap.')
    options.querySelector<HTMLButtonElement>('[data-blocked=false]')?.focus()
  }
  function paint(item:VialId){
    const v=catalog.vials[item]
    options.onkeydown=null
    edit(paintName(item)+' · '+v.cost+' Scrap')
    options.innerHTML=`<p>${v.material==='coal'?'Coal ignites adjacent cells except Slag.':'Glass breaks the cell above on clear.'} Paint applies to future draws.</p><label>Mold <select id="mold">${catalog.moldIds.map(id=>`<option value="${id}">${catalog.molds[id].name}</option>`).join('')}</select></label><div id="paint-cells"></div>`
    const select=get('mold') as HTMLSelectElement
    function draw(){
      const mold=select.value as MoldId
      const shape=catalog.molds[mold]
      const height=Math.max(...shape.cells.map(([,y])=>y))+1
      const cells=get('paint-cells')
      const chosen=new Set<number>()
      get('shop-message').textContent=''
      const available=state.rack[mold].filter(material=>material!==v.material).length
      preview(available?'Choose up to '+Math.min(2,available)+' cells. Already '+v.material+' cells are unavailable.':'All cells are '+v.material+'. Choose another Mold.')
      cells.innerHTML=state.rack[mold].map((mat,i)=>{
        const [x,y]=shape.cells[i]!
        return `<button data-cell="${i}" ${mat===v.material?'disabled':''} aria-label="Cell ${i+1}: ${mat}" aria-pressed="false" style="grid-column:${x+1};grid-row:${height-y}">${mat}</button>`
      }).join('')
      for(const button of cells.querySelectorAll<HTMLButtonElement>('button')){
        const index=Number(button.dataset.cell)
        button.onclick=()=>{
          const mat=state.rack[mold][index]
          if(mat===v.material || (!chosen.has(index) && chosen.size>=2)){
            get('shop-message').textContent=mat===v.material?'That cell already has this material.':'Select at most two cells.'
            return
          }
          get('shop-message').textContent=''
          if(chosen.has(index)) chosen.delete(index); else chosen.add(index)
          button.setAttribute('aria-pressed',String(chosen.has(index)))
          button.textContent=chosen.has(index)?v.material:mat??''
          button.setAttribute('aria-label','Cell '+(index+1)+': '+mat+(chosen.has(index)?' to '+v.material:''))
          const [a,b]=chosen
          if(a===undefined){preview('Select one or two cells.');return}
          const changes=[...chosen].map(i=>`Cell ${i+1}: ${state.rack[mold][i]} → ${v.material}`).join('; ')
          preview(changes,{type:'paint',visit,item,mold,cells:b===undefined?[a]:[a,b]})
        }
      }
    }
    select.onchange=draw
    draw()
    select.focus()
  }
  let returnTo=''
  for(const b of host.querySelectorAll<HTMLButtonElement>('#stock button'))b.onclick=()=>{
    if(b.dataset.buy)choose({item:b.dataset.buy as Purchasable})
    else if(b.dataset.from)choose({from:b.dataset.from as SocketId})
    else if(b.dataset.vial)paint(b.dataset.vial as VialId)
    const key=b.dataset.buy?'buy':b.dataset.from?'from':'vial'
    returnTo='[data-'+key+'="'+b.dataset[key]+'"]'
  }
  get('next-depth').onclick=()=>submit({type:'next_depth',visit})
  function cancel(){
    openFoundry(host,state,submit,'Canceled. No Scrap spent.')
    if(returnTo)host.querySelector<HTMLButtonElement>(returnTo)?.focus()
  }
  host.onkeydown=e=>{
    if(e.key==='Escape'&&!get('edit').hidden){e.preventDefault();cancel()}
  }
  get('cancel').onclick=cancel
  confirm.onclick=()=>{if(command){const requested=command;command=null;submit(requested)}}
  if(dormant){
    const jump=document.createElement('button')
    jump.id='fix-crusher'
    jump.className='primary'
    jump.textContent='Slag Crusher dormant at '+dormant+' · '+(sockets.L2?'Swap':'Move')+' to L2 for free now'
    jump.onclick=()=>{
      returnTo='#fix-crusher'
      choose({from:dormant})
      options.querySelector<HTMLButtonElement>('[data-to=L2]')?.click()
    }
    get('shop-message').append(' ',jump)
    jump.focus()
  }else get('next-depth').focus()
}
