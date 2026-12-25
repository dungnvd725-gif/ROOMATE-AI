import {test} from 'node:test'
import assert from 'node:assert/strict'
import {trial,sequence} from './public/living-lab.js'
import {capacity} from './lib/capacity.js'
test('priority is optional, normalized, and leaves decisions intact',()=>{
 const m={max:90,score:50,parts:{acceptance:100,habits:0,budget:50,move:null,lifestyle:0},canInvite:false}
 const original=structuredClone(m)
 assert.equal(trial(m,''),50)
 assert.equal(trial(m,'move'),50)
 assert.equal(trial(m,'acceptance'),Math.round(76/122*100))
 assert.equal(trial(m,'habits'),40)
 assert.deepEqual(m,original)
})
test('adaptive order is private to the pair',()=>{
 assert.equal(sequence(['guest_notice'])[0][0],'boundaries')
 assert.equal(sequence([])[0][0],'rhythm')
 assert.equal(new Set(sequence().map(x=>x[0])).size,4)
})
test('capacity checks run read-only and fail independently',async()=>{
 const seen=[],old=console.warn
 try{
  console.warn=(s)=>seen.push(s)
  const db=used=>({begin:async(mode,fn)=>{assert.equal(mode,'read only');return fn(async()=>[{used,copies:0}])}})
  await capacity(db(405e6))
  await capacity(db(470e6))
  await capacity({})
  assert.deepEqual(seen,['RM_DB_CAPACITY_WARN','RM_DB_CAPACITY_CRITICAL','RM_DB_CAPACITY_UNAVAILABLE'])
 }finally{console.warn=old}
})