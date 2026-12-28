import {run} from './api/pilot.js'
import {get,put,del} from './lib/backend.js'
import {overview} from './lib/admin.js'
import {snapshot,seal,openBackup} from './lib/daily.js'
import {createHash,randomBytes,randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import fs from 'node:fs'
// Run locally after prepare.mjs and verify.mjs. Never use a deployed host or real accounts.
assert.ok(!process.env.VERCEL_ENV && !process.env.SUPABASE_DB_PASSWORD,'Use an isolated environment')
process.env.RM_MEMBER_LIMIT='1000'
const key='checks/'+randomUUID()+'.json',now=Date.now(),cookie=i=>(i+1).toString(16).padStart(48,'0'),hash=x=>createHash('sha256').update(x).digest('hex')
const {extra}=JSON.parse(fs.readFileSync('sample.json'))
const N=1000
const users=Array.from({length:N},(_,i)=>({id:cookie(i),session:hash(cookie(i)),expire:now+3600000,login:'fixture'+i,key:'test',salt:'mock',joinedAt:now-3600000,sent:[cookie(i^1)],blocked:[],messages:[{to:cookie(i^1),at:now-600,text:'hello'}],activity:{[cookie(i^1)]:{sent:1,since:now-1000}},p:{name:'Sample '+i,age:22,extra,gender:1,area:i%10,budget:4,sleep:1,photo:'data:image/webp;base64,'+randomBytes(6000).toString('base64')}}))
for(const [i,u] of users.entries()){u.p.budget=i%6;u.joinedAt-=i%7;u.p.extra={...u.p.extra,move:i%2?'2027-01-01':'2027-02-01'}}
const raw=JSON.stringify(users)
await put(key,raw,{})
const read=async()=>new Response((await get(key)).stream).text()
async function call(i,data,expected=200){
 let result,status=200
 await run({method:'POST',headers:{cookie:'rm='+cookie(i),'content-type':'application/json'},body:{pagedPhotos:true,...data}}, {json(x){result=x},status(n){status=n;return this},setHeader(){}},key)
 assert.equal(status,expected);return result
}
import {rosterReader} from './lib/backend.js'
import {fullScore} from './public/model.js'
import {compareFit} from './public/fit.js'
const query={index:0,sort:'match',size:12,filter:{}}
const page=(opts={},tag)=>call(0,{action:'read',discovery:{...query,...opts},syncTag:tag})
const legacy=await call(0,{action:'read'})
const bytes=x=>Buffer.byteLength(JSON.stringify(x))
const first=await page(),mobile=await page({size:4})
console.log('JSON bytes',bytes(legacy),bytes(first),bytes(mobile))
assert.equal(first.discovery.total,999)
assert.equal(first.discovery.ids.length,12)
assert.equal(mobile.discovery.ids.length,4)
assert.ok(bytes(first)<bytes(legacy)*.1)
assert.ok((await page({},first.syncTag)).unchanged)
const next=await page({index:1},first.syncTag)
assert.equal(new Set([...first.discovery.ids,...next.discovery.ids]).size,24)
assert.ok(next.people.some(p=>p.id===cookie(1)&&p.messages.length===2))

const reference=legacy.people.map(p=>({...p,m:fullScore(legacy.me,p)}))
const byDate=(a,b)=>b.postedAt-a.postedAt
for(const [sort,compare] of Object.entries({match:()=>0,points:(a,b)=>b.m.score-a.m.score,budget:(a,b)=>a.budget-b.budget,recent:byDate,move:(a,b)=>a.extra.move.localeCompare(b.extra.move)})){
 const ranked=[...reference].sort((a,b)=>compare(a,b)||compareFit(a.m,b.m,null)||byDate(a,b))
 assert.deepEqual((await page({sort})).discovery.ids,ranked.slice(0,12).map(p=>p.id))
 if(sort==='match'){
  const seen=[]
  for(let index=0;index<Math.ceil(ranked.length/12);index++)seen.push(...(await page({index})).discovery.ids)
  assert.deepEqual(seen,ranked.map(p=>p.id))
  console.log('All pages match reference',seen.length)
 }
}
for(const p of next.people)assert.deepEqual(p,legacy.people.find(x=>x.id===p.id))
assert.equal((await page({index:999})).discovery.index,83)
assert.equal((await page({filter:{area:'1'}})).discovery.total,100)
assert.equal((await page({filter:{word:'xyzabc'}})).discovery.total,0)
await call(0,{action:'read',discovery:{...query,size:999}},400)
assert.equal(await read(),raw)
users[1].blocked=[cookie(0)];users[2].adminHidden=true;users[3].paused=true
await put(key,JSON.stringify(users),{ifMatch:(await get(key)).blob.etag})
const hidden=await page({},first.syncTag)
assert.equal(hidden.discovery.total,996)
assert.ok(!hidden.people.some(p=>[1,2,3].map(cookie).includes(p.id)))
await call(0,{action:'read',discovery:{...query,filter:{session:'1'}}},400)
await del(key)
const reader=rosterReader()
const row={member_id:'a',generation:'1',rev:'1',tx:'1',total:1,payload:'{"id":"a"}'}
const runSQL=r=>reader(async()=>[r])
const original=await runSQL(row)
original[0].id='x'
assert.equal((await runSQL({...row,payload:null}))[0].id,'a')
for(const change of [{total:2},{rev:'2'},{tx:'3'},{generation:'2'}])await assert.rejects(runSQL({...row,payload:null,...change}))
assert.equal((await runSQL({...row,rev:'2',payload:'{"id":"a","test":true}'}))[0].test,true)
await assert.rejects(reader(async()=>{throw Error('offline')}))
console.log('Pagination and revision tests passed')
