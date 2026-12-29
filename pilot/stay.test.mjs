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
import {stayView,saveStay} from './lib/admin.js'
const day=86400000
const fixture={residents:['a','b'],togetherAt:now}
const view=t=>stayView(fixture,'a','b',now+t)
const response={day:7,score:4,still:true,reason:null}
assert.equal(view(7*day-1),null)
assert.equal(view(7*day).day,7)
assert.equal(view(30*day).day,30)
assert.equal(stayView({residents:['a','b']},'a','b',now),null)
assert.throws(()=>saveStay(fixture,'a','b',response,now+30*day,assert.ok))
saveStay(fixture,'a','b',{...response,day:30},now+30*day,assert.ok)
assert.equal(view(31*day).mine[0].score,4)
assert.equal(stayView(fixture,'b','a',now+31*day).mine.length,0)
for(let i=0;i<12;i+=2){
 const a=users[i],b=users[i+1]
 a.notes={[b.id]:{residents:[a.id,b.id],approved:[],togetherAt:now-8*day,text:'',version:0,rev:0}}
}
await put(key,JSON.stringify(users),{})
await rights(all)
const send=(i,x={},expected=200)=>call(i,{action:'house',op:'stay',rev:0,to:cookie(i^1),...response,...x},expected)
await send(0,{day:30},400)
await send(0,{score:6},400)
await send(0,{still:false,reason:'private'},400)
await send(0)
await send(1,{},409)
const peer=await call(1,{action:'read'})
assert.deepEqual(peer.people.find(p=>p.id===cookie(0)).note.stay.mine,[])
assert.deepEqual((await report()).follow[0],{day:7,eligible:6,answers:1})
await send(1,{rev:1})
for(let i=2;i<12;i+=2)await send(i,{still:false,reason:1})
const full=await report()
assert.deepEqual(full.follow[0],{day:7,eligible:6,answers:7,both:1,still:2,average:4,reasons:[0,5,0,0,0]})
assert.ok(full.links[1].path.live.count===1)
assert.ok(!JSON.stringify(full.links).includes('"stay"'))
if(process.env.RM_MOCK_UI==='1')fs.writeFileSync('follow-data.json',JSON.stringify(full))
await send(2,{rev:1,erase:true})
assert.equal((await report()).follow[0].reasons,null)
await send(0,{rev:2,score:5})
assert.equal((await report()).follow[0].average,4.2)
await rights(all.filter(k=>k!=='behavior'))
assert.equal((await report()).follow,undefined)
console.log('STAY_OK')
