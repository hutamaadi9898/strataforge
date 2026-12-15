// Reproduce the frozen E6 batch. This module is never imported into the game.
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const diagnostic=process.argv[2]==='--well-off'
assert(process.argv.length===2||(diagnostic&&process.argv.length===3))
const prefix = new URL('../src/core/',import.meta.url).href
registerHooks({
  resolve(spec,context,next) {
    if(context.parentURL?.startsWith(prefix) && /^\.\/[a-z]+$/.test(spec)) spec+='.ts'
    return next(spec,context)
  },
  load(url,context,next) {
    if(!diagnostic||url!==prefix+'resolve.ts')return next(url,context)
    const source=readFileSync(new URL(url),'utf8')
    const multiplier='const [wellNum, wellDen] = conduits.gravity_well.effect.ratio'
    assert(source.includes(multiplier))
    return {shortCircuit:true,format:'module-typescript',source:source.replace(multiplier,'const wellNum = 1, wellDen = 1')}
  }
})
const {finalRhythm,conduitPrice} = await import('../src/core/economy.ts')
const {rules,peekNext}=await import('../src/core/rules.ts')
const {catalog:C,contentHash}=await import('../src/core/catalog.ts')
const {landing,poseCells,place,fits,spawn}=await import('../src/core/piece.ts')
const {resolveGrid,slagPress}=await import('../src/core/resolve.ts')
const {canonicalState,decodeRun}=await import('../src/core/replay.ts')
const digest=s=>createHash('sha256').update(s).digest('hex')
const inputs={W:{type:'rotate',turn:1},L:{type:'move',dx:-1},R:{type:'move',dx:1},'!':{type:'hard'}}
const paths=Array.from({length:68},(_,i)=>{
  const dx=i%17-8
  return 'W'.repeat(Math.floor(i/17))+(dx<0?'L':'R').repeat(Math.abs(dx))+'!'
})
function geometry(g) {
  let holes=0,top=0
  for(let x=0;x<9;x++){
    let found=false
    for(let y=13;y>=0;y--){
      if(g[y][x]){found=true;top=Math.max(top,y+1)}
      else if(found)holes++
    }
  }
  return [holes,top]
}
// Prefix sharing still pays one simulation tick per legal command, including kicks.
function enumerate(s,preview,log,visit){
  const memo=new Map([['',s]])
  function prefixMove(path){
    if(memo.has(path))return memo.get(path)
    const prev=prefixMove(path.slice(0,-1))
    let result=prev
    if(typeof prev!=='string'){
      const move=path.at(-1), t=rules.tick(prev,[inputs[move]])
      assert(t.report===null)
      result=t.accepted.length?t.state:move
    }
    memo.set(path,result)
    return result
  }
  const k=s.dropsUsed+1, press=s.depth===2&&C.press.inserts.find(i=>i.afterDrop===k)
  const upcoming=preview?spawn(preview):null
  for(const path of paths){
    const state=prefixMove(path.slice(0,-1))
    if(typeof state==='string'){log[state]++;continue}
    log.legal++
    const piece=landing(s.grid,state.phase.active)
    const scored=resolveGrid(place(s.grid,poseCells(piece,s.rack)),s.sockets)
    const actual=press?slagPress(scored.grid,press.gapColumns):scored.grid
    const g=actual||scored.grid
    const survives=k<C.economy.dropsPerCrucible&&!!actual&&(!upcoming||fits(g,upcoming))
    const pre=geometry(scored.grid), post=g===scored.grid?pre:geometry(g)
    visit(path,scored.heat,pre,post,survives,g,upcoming)
  }
}
function better(a,b){
  if(!b)return true
  for(let i=0;i<5;i++)if(a[i]!==b[i])return a[i]>b[i]
  return false
}
const logs=()=>({legal:0,W:0,L:0,R:0})
const cache=new Map()
function frontier(s,planner){
  const preview=peekNext(s)
  const key=JSON.stringify([planner,s.depth,s.dropsUsed,s.grid,s.phase.active.mold,preview,s.rack,s.sockets,
    Object.values(s.sockets).includes('gravity_well')?C.conduits.gravity_well.effect.ratio[0]:0])
  const previous=cache.get(key)
  if(previous)return previous
  const first=logs(), records=[]
  enumerate(s,preview,first,(path,gain,pre,post,alive,g,upcoming)=>{
    const win=[2,gain,-pre[0],-pre[1],-path.length]
    let ordinary=[Number(alive),gain,-post[0],-post[1],-path.length], bestWin=null, second=null
    if(planner&&alive){
      const next={...s,grid:g,dropsUsed:s.dropsUsed+1,phase:{kind:'crucible',active:upcoming}}
      second=logs();ordinary=null
      // No draw after the preview: second-ply survival stops at the Press.
      enumerate(next,null,second,(q,h,a,b,safe)=>{
        const commands=-path.length-q.length
        const top=[2,gain+h,-a[0],-a[1],commands]
        const tail=[Number(safe),gain+h,-b[0],-b[1],commands]
        if(better(top,bestWin))bestWin=top
        if(better(tail,ordinary))ordinary=tail
      })
    }
    records.push({path,win,ordinary,bestWin,second})
  })
  const result={first,records}
  cache.set(key,result)
  return result
}
function choose(s,planner,counts){
  const goal=C.depths[s.depth].heatTarget-s.depthHeat
  const {first,records}=frontier(s,planner)
  for(const k of Object.keys(first))counts.first[k]+=first[k]
  let best,chosen
  for(const rec of records){
    const rate=s.depth===3?finalRhythm:0
    const a=rec.win[1]>0 && s.depthHeat>0 ? rate : 0
    const grant=rank=>{if(!rank)return null; const b=(rank[1]>rec.win[1] && s.depthHeat+rec.win[1]>0)?rate:0;return [rank[0],rank[1]+a+b,...rank.slice(2)]}
    const one=grant(rec.win),two=grant(rec.bestWin)
    const winsNow=one[1]>=goal
    if(!winsNow&&rec.second) for(const k of Object.keys(rec.second)) counts.second[k]+=rec.second[k]
    const rank=winsNow?one:two&&two[1]>=goal?two:grant(rec.ordinary)
    if(better(rank,best)){best=rank;chosen=rec.path}
  }
  assert(chosen)
  return chosen
}
const storeOrder=[['gravity_well','R12'],['bellows_vent','R4'],['slag_crusher','L6'],['glassblower','R8']]
function shop(s,issue){
  const visit=s.depth
  for(const [item,to] of storeOrder){
    if(!Object.values(s.sockets).includes(item)&&conduitPrice(s,item)<=s.scrap)
      s=issue({visit,type:'buy',item,to})
  }
  if(s.scrap>=C.vials.coal_vial.cost)for(const mold of C.moldIds){
    const cells=s.rack[mold].flatMap((m,i)=>m==='coal'?[]:[i]).slice(0,2)
    if(cells.length===2){issue({visit,type:'paint',item:'coal_vial',mold,cells});break}
  }
  issue({visit,type:'next_depth'})
}
function play(seed,planner){
  let s=rules.start(seed)
  const actions=[], depths=[], counts={first:logs(),second:logs()}
  function issue(action){
    const t='visit' in action?rules.transact(s,action):rules.tick(s,[action])
    assert.equal(t.accepted.length,1)
    actions.push({tick:t.state.tick,seq:actions.length+1,action})
    s=t.state
    return s
  }
  while(s.phase.kind==='crucible'){
    let peak=0,presses=0
    const entry=s.scrap
    const quota=C.depths[s.depth].heatTarget
    while(s.phase.kind==='crucible'){
      const path=choose(s,planner,counts)
      const before=s.depthHeat,k=s.dropsUsed
      for(const c of path)issue(inputs[c])
      assert.equal(s.dropsUsed,k+1)
      peak=Math.max(peak,s.depthHeat-before)
      if(s.depth===2&&[6,12].includes(s.dropsUsed)&&s.depthHeat<quota&&s.phase.reason!=='overflow')presses++
    }
    depths.push({depth:s.depth,quota,cleared:s.phase.kind!=='defeat',locks:s.dropsUsed,heat:s.depthHeat,peak,
      burst:peak>=quota,entry,exit:s.scrap,sockets:s.sockets,rack:s.rack,loss:s.phase.reason??null,presses})
    if(s.phase.kind==='foundry')shop(s,issue)
  }
  const stateHash=digest(canonicalState(s))
  return {seed,policy:planner?'Planner':'Greedy',won:s.phase.kind==='victory',depths,counts,actions,endTick:s.tick,stateHash}
}

const frozen=JSON.parse(readFileSync(new URL('../docs/balance-C050.json',import.meta.url),'utf8'))
const runs=[]
for(let seed=1_000_100;seed<1_000_200;seed++)for(const planner of [false,true]){
  const result=play(seed,planner)
  const {actions,endTick,stateHash}=result
  const replay={schemaVersion:2,rulesVersion:'slice-2',contentHash,seed,endTick,actions,stateHash}
  const {state}=decodeRun(JSON.stringify(replay),digest,false)
  assert.equal(state.phase.kind,result.won?'victory':'defeat')
  runs.push(result)
}
const expected=diagnostic?frozen.diagnostic:frozen.normal
const fingerprint=digest(JSON.stringify(runs.map(r=>[r.seed,r.policy,r.stateHash])))
assert.equal(fingerprint,expected.fingerprint)
const depths=[0,1,2].map(i=>{
 const entries=runs.flatMap(r=>r.depths.slice(i,i+1))
 const wins=entries.filter(t=>t.cleared)
 return [entries.length,wins.length,wins.filter(t=>t.burst).length]
})
assert.deepEqual(depths,expected.depths)
console.log({diagnostic,attempts:runs.length,depths,fingerprint})
