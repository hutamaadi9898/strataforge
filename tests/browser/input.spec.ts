import { test } from '@playwright/test'
import { cases, check } from '../input-witness'

test.use({ reducedMotion: 'reduce' })
for(const id of Object.keys(cases)){
  test(id+' · input regression',async({page,baseURL})=>{
    await check(id,page,baseURL!)
  })
}
