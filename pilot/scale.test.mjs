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
const raw=JSON.stringify(users)
await put(key,raw,{})
const read=async()=>new Response((await get(key)).stream).text()
async function call(i,data,expected=200){
 let result,status=200
 await run({method:'POST',headers:{cookie:'rm='+cookie(i),'content-type':'application/json'},body:{pagedPhotos:true,...data}}, {json(x){result=x},status(n){status=n;return this},setHeader(){}},key)
 assert.equal(status,expected);return result
}
const metrics={accounts:N,mb:Buffer.byteLength(raw)/1e6}
const measure=async(name,n,c,fn)=>{
 const times=[],begin=performance.now()
 for(let i=0;i<n;i+=c)await Promise.all(Array.from({length:c},async(_,j)=>{const start=performance.now();await fn(i+j);times.push(performance.now()-start)}))
 times.sort((a,b)=>a-b);metrics[name]={n,c,ms:Math.round(performance.now()-begin),median:Math.round(times[Math.floor(n/2)]),p95:Math.round(times[Math.ceil(n*.95)-1])}
 console.log(name,metrics[name])
}
try{
const state=await call(0,{action:'read'})
assert.equal(state.people.length,999)
assert.ok(state.people.every(p=>p.photo===true&&!p.session&&!p.key))
metrics.fullBytes=Buffer.byteLength(JSON.stringify(state))
const pulse=JSON.stringify(state.people.filter(p=>p.sent||p.received).map(p=>[p.id,p.sent,p.received,p.messages.at(-1)?.at||0,0,0,false]))
const old={action:'read',pagedPhotos:true,roster:state.people.map(p=>p.id),hiddenByAdmin:false,limited:false,pulse}
metrics.oldBytes=JSON.stringify(old).length
await call(0,old,400)
assert.equal(state.syncTag?.length,64)
const request={action:'read',pagedPhotos:true,syncTag:state.syncTag}
metrics.requestBytes=JSON.stringify(request).length
await measure('admin',8,1,()=>{const d=overview(users,users[0],{period:30},now,assert.ok);assert.equal(d.usage.outcomes.pairs,500);assert.equal(d.usage.outcomes.chat,500)})
await measure('poll',48,6,async()=>assert.equal((await call(0,request)).unchanged,true))
await measure('read',12,3,async i=>assert.equal((await call(i,{action:'read'})).people.length,999))
assert.equal(await read(),raw)
const join=JSON.parse(fs.readFileSync('sample.json'))
delete join.traffic
await call(N+5,{...join,action:'join'},400)
assert.equal(await read(),raw)
{
 await call(N+5,request,401)
 assert.ok(!(await call(2,request)).unchanged)
 await measure('write',20,10,async i=>{await call(i,{action:'save',to:cookie(42),saved:true})})
 const after=JSON.parse(await read())
 for(const [i,u] of after.entries()){
 if(i<20){assert.deepEqual(u.saved,[cookie(42)]);assert.equal(u.session,users[i].session);assert.deepEqual(u.p,users[i].p);assert.deepEqual(u.messages,users[i].messages)}
 else assert.deepEqual(u,users[i])
 }
 process.env.RM_BACKUP_KEY_V1=randomBytes(32).toString('hex')
 const doc=snapshot([{name:'pilot-v1.json',body:JSON.stringify(after)}])
 const buf=seal(doc),restored=openBackup(buf)
 assert.deepEqual(restored,doc)
 const accounts=JSON.parse(restored.rows[0].body);assert.deepEqual(accounts,after.map(({session,expire,...u})=>u))
 buf[buf.length-1]^=1;assert.throws(()=>openBackup(buf))
 metrics.restore=accounts.length
 await call(1,{action:'message',to:cookie(0),text:'new'})
 assert.equal((await call(0,request)).people[0].messages.at(-1).text,'new')
}
console.log(metrics)
}finally{await del(key)}
