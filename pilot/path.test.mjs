import {run} from './api/pilot.js'
import {get,put} from './lib/backend.js'
import {initialRoles,authorize} from './lib/access.js'
import {invite} from './lib/stats.js'
import {overview} from './lib/admin.js'
import {createHash,randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import fs from 'node:fs'
assert.ok(!process.env.VERCEL_ENV&&!process.env.SUPABASE_DB_PASSWORD)
const key='checks/'+randomUUID()+'.json',now=Date.now(),cookie=i=>(i+1).toString(16).padStart(48,'0'),hash=x=>createHash('sha256').update(x).digest('hex')
const users=Array.from({length:30},(_,i)=>({id:cookie(i),session:hash(cookie(i)),expire:now+3600000,login:'mock'+i,key:'mock',salt:'mock',joinedAt:now-3600000,sent:[],blocked:[],messages:[],p:{name:i===0?'Ngọc Anh':i===1?'Bạn <b>Huy</b>':'Mẫu '+i,age:22,gender:1,area:i%10,budget:4,sleep:1}}))
const owner=users[0]
const email='tester@example.org',roles=initialRoles(email)
owner.googleSub='sample'
authorize(owner,{sub:'sample',email},roles)
for(let i=0;i<30;i+=2){
 const a=users[i],b=users[i+1]
 invite(a,b,now-15000);invite(b,a,now-10000)
 if(i%6!==2)a.messages.push({to:b.id,at:now-7000,text:'DO_NOT_REPORT'})
 if(i%6===0)b.messages.push({to:a.id,at:now-5000,text:'DO_NOT_REPORT'})
 if(i>0)a.notes={[b.id]:{planned:[a.id,b.id],visited:i%4?[a.id]:[],residents:i===2?[a.id]:i===4?[a.id,b.id]:[],text:'DO_NOT_REPORT',approved:[]}}
}
users[2].messages.push({to:users[3].id,at:now-20000,text:'old'})
users[28].blocked.push(users[29].id)
assert.ok(!overview(users,owner,{period:7},now,assert.ok).links[0].path)
await put(key,JSON.stringify(users),{})
async function rights(permissions){
 roles.members[0].permissions=permissions
 const file=key+'.roles.json'
 await put(file,JSON.stringify(roles),{ifMatch:(await get(file))?.blob.etag})
}
async function call(i,body,expected=200){
 let result,status=200
 await run({method:'POST',headers:{cookie:'rm='+cookie(i),'content-type':'application/json'},body},{json(x){result=x},status(n){status=n;return this},setHeader(){}},key)
 assert.equal(status,expected,result?.error);return result
}
const report=()=>call(0,{action:'overview',period:7})
const all=['summary','behavior','members','pairs','history','csv']
for(const missing of ['pairs','history','behavior']){
 await rights(all.filter(k=>k!==missing))
 const d=await report()
 assert.equal(d.links.length,missing==='pairs'?0:14)
 assert.ok(!d.links.some(l=>l.path))
}
await rights(all)
let rev=0
const mark=(i,stage,value)=>call(i,{action:'house',op:stage==='live'?'moveIn':'viewing',stage,value,rev:rev++,to:cookie(1-i)})
for(const stage of ['planned','visited','live']){
 const k={planned:'plan',visited:'visit',live:'live'}[stage]
 await mark(0,stage,true)
 const status=async()=>(await report()).links[0].path[k]
 assert.deepEqual(await status(),{count:1,at:null})
 await mark(1,stage,true)
 const both=await status()
 assert.equal(both.count,2);assert.ok(both.at>=now)
 await mark(1,stage,true)
 assert.deepEqual(await status(),both)
 await mark(0,stage,false)
 assert.deepEqual(await status(),{count:1,at:null})
 await mark(0,stage,true)
}
const d=await report()
assert.equal(d.links.length,14)
assert.equal(d.links[0].path.sides,2)
assert.equal(d.links[1].path.sides,0)
assert.equal(d.links[2].path.live.at,null)
assert.ok(!JSON.stringify(d).includes('DO_NOT_REPORT'))
assert.equal(d.growth.registered,30)
assert.equal(d.usage.outcomes.moved,2)
if(process.env.RM_MOCK_UI==='1')fs.writeFileSync('pairs-mock.json',JSON.stringify(d))
console.log('PAIR_PATH_OK')
