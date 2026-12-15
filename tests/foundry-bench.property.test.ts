import { expect, test } from 'vitest'
import { benchExample } from '../src/client/shop'
import { catalog } from '../src/core/catalog'
import { rules } from '../src/core/rules'
import { purchase } from '../src/core/shop'
import { conduitPrice } from '../src/core/economy'
import type { RunState, Shop } from '../specs/core-types'

test('bench examples: every socket, offer, visit, rules version and exact-budget boundary',()=>{
  const expected={
    bellows_vent:'315 → 395 Heat',glassblower:'255 → 408 Heat',
    slag_crusher:'50 → 680 Heat',gravity_well:'618 → 1012 Heat',
  }
  let cases=0
  for(const version of ['slice-1','slice-2'] as const)for(const visit of [1,2] as const){
    const start=rules.start(17190,version)
    for(const to of catalog.socketIds)for(const item of catalog.economy.conduitOrder){
      const raw:RunState={...start,depth:visit,phase:{kind:'foundry',spentVials:[]},
        sockets:to==='L2'?{...start.sockets,L2:null,R4:'spark_plug'}:start.sockets}
      const cmd:Shop={type:'buy',visit,item,to}
      const price=conduitPrice(raw,item)
      expect(purchase({...raw,scrap:price-1},cmd)).toBeNull()
      const before={...raw,scrap:price}
      const snapshot=JSON.stringify(before)
      const after=purchase(before,cmd)!
      expect(after.scrap).toBe(0)
      const example=benchExample(before,after,to)
      expect(example).toContain(item==='slag_crusher'&&visit===2?'No Slag enters':
        item==='slag_crusher'&&to!=='L2'?'Too high for Slag':expected[item])
      expect(JSON.stringify(before)).toBe(snapshot)
      expect(after).toEqual(rules.transact(before,cmd).state)
      cases++
    }
  }
  expect(cases).toBe(96)
})
