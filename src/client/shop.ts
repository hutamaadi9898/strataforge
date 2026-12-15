import type { ConduitId, MoldId, Purchasable, RunState, Shop, SocketId, VialId } from '../../specs/core-types'
import { conduitPrice, finalRhythm, fittingCharge, fittingStep } from '../core/economy'
import { catalog } from '../core/catalog'

const effects:Record<ConduitId,string>={
  spark_plug:'Clear its row: +150 Heat', bellows_vent:'Double Coal ignition in this row',
  slag_crusher:'+90 per Slag in this row', glassblower:'2+ Glass on this row: ×1.6 this step',
  gravity_well:'Any follow-up: ×2 Heat',
}
export const describe=(id:ConduitId|null)=>id?catalog.conduits[id].name:'Empty'
export function openFoundry(host:HTMLElement,state:RunState,submit:(action:Shop)=>void,notice=''){
  if(state.phase.kind!=='foundry'||state.depth===3)return
  const visit=state.depth
  const {sockets,scrap}=state
  const mounts=catalog.socketIds
  const placed=Object.values(sockets)
  const bolt=catalog.economy.conduitOrder.filter(id=>!placed.includes(id))
  const vials=Object.values(catalog.vials)
  const spent=state.phase.spentVials
  const name=(s:SocketId)=>s+' · '+describe(sockets[s])
  const paintName=(v:VialId)=>catalog.materials[catalog.vials[v].material].name+' vial'
  const next=visit===1?'Slag Press lifts the board one row. '+catalog.press.inserts.map(p=>'After lock '+p.afterDrop+': gaps '+p.gapColumns.join(' and ')+'.').join(' '):'One last target. No Slag Press.'
  const rate=fittingStep(state)
  const charge=fittingCharge(state)
  const cost=(id:Purchasable)=>conduitPrice(state,id)
  const terms=rate&&bolt.length?'<p id="terms">'+(charge?'Prices include +'+charge+' Scrap. ':'')+'Each conduit you own adds '+rate+' Scrap to the next. Spark and paint are exempt.</p>':''
  const rhythm=state.rulesVersion==='slice-2'&&visit===2&&finalRhythm?' Rhythm: each scoring drop after the first earns an extra '+finalRhythm.toLocaleString('en-US')+' Heat.':''
  host.innerHTML=`<h1>Foundry</h1><p>Next: Depth ${visit+1} · ${catalog.depths[visit===1?2:3].heatTarget.toLocaleString('en-US')} Heat. ${next}${rhythm}</p>
  <div class="shop-top"><strong id="wallet">${scrap} Scrap</strong><button id="next-depth" class="primary">Next Depth</button></div>
  <p id="shop-message" role="status"></p>
  <div id="stock">
  <h2>Buy and bolt</h2>${terms}
  ${bolt.length?bolt.map(id=>`<button class="offer" data-buy="${id}" ${cost(id)>scrap?'disabled':''}><span>${describe(id)}<small>${effects[id]}</small></span><strong>${cost(id)} Scrap</strong></button>`).join(''):'<p>All Conduits installed.</p>'}
  <h2>Move or swap for free</h2><div class="actions">
  ${mounts.filter(s=>sockets[s]).map(s=>`<button data-from="${s}">${name(s)}</button>`).join('')}</div>
  <h2>Paint a Mold</h2><div class="actions">
  ${vials.map(v=>`<button data-vial="${v.id}" ${spent.includes(v.id)||scrap<v.cost?'disabled':''}>${paintName(v.id)} · ${spent.includes(v.id)?'Spent':v.cost+' Scrap'}</button>`).join('')}</div></div>
  <div id="edit" hidden><h2 id="edit-title"></h2><div id="options"></div><p id="comparison" role="status"></p>
  <div class="actions"><button id="confirm" class="primary" disabled>Confirm</button><button id="cancel">Cancel</button></div></div>`
  const get=(id:string)=>document.getElementById(id)!
  get('shop-message').textContent=notice
  const options=get('options')
  const confirm=get('confirm') as HTMLButtonElement
  let command:Shop|null=null
  function preview(message:string,cmd:Shop|null=null){
    get('comparison').textContent=message
    confirm.disabled=!cmd
    command=cmd
  }
  function edit(title:string){
    get('edit-title').textContent=title
    get('shop-message').textContent=''
    ;(get('next-depth') as HTMLButtonElement).disabled=true
    get('stock').hidden=true
    get('edit').hidden=false
    preview('Choose a destination.')
  }
  function choose(selection:{from:SocketId}|{item:Purchasable}){
    const price='item' in selection?cost(selection.item):0
    edit('item' in selection?'Bolt '+describe(selection.item)+' in a vacant socket':'Move '+name(selection.from))
    const conduit='item' in selection?selection.item:sockets[selection.from]
    const hint=conduit?effects[conduit]:''
    options.innerHTML='<p>'+hint+(conduit==='gravity_well'?'. Works at any height.':'. Match the number to a row, counting from the floor.')+'</p><div class="actions">'+mounts.map(s=>`<button data-to="${s}" aria-pressed="false">${name(s)}</button>`).join('')+'</div>'
    options.querySelectorAll<HTMLButtonElement>('[data-to]').forEach(button=>{
      const to=button.dataset.to as SocketId
      button.onclick=()=>{
        for(const el of options.querySelectorAll('button'))el.setAttribute('aria-pressed',String(el===button))
        if('item' in selection){
          if(sockets[to]){preview('Occupied. Choose an empty socket.');return}
          preview(`${to}: Empty → ${describe(selection.item)}. Balance: ${scrap} → ${scrap-price} Scrap.${rate&&bolt.length>1?' Other conduits: +'+rate+' Scrap.':''}`,{type:'buy',visit,item:selection.item,to})
        }else{
          if(selection.from===to){preview('Choose a different socket.');return}
          const from=selection.from
          preview(`${name(from)} → ${describe(sockets[to])}. ${name(to)} → ${describe(sockets[from])}. Free. Balance: ${scrap} Scrap.`,{type:'move_socket',visit,from,to})
        }
      }
    })
    options.querySelector('button')?.focus()
  }
  function paint(item:VialId){
    const v=catalog.vials[item]
    edit(paintName(item)+' · choose one or two cells')
    options.innerHTML=`<label>Mold <select id="mold">${catalog.moldIds.map(id=>`<option value="${id}">${catalog.molds[id].name}</option>`).join('')}</select></label><div id="paint-cells"></div>`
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
          preview(`${changes}. Balance: ${scrap} → ${scrap-v.cost} Scrap.`,{type:'paint',visit,item,mold,cells:b===undefined?[a]:[a,b]})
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
  get('next-depth').focus()
}
