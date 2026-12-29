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
import {prompts} from './public/model.js'
for(let i=0;i<30;i++){
 const u=users[i]
 u.inviteVia=['campus','campus','friends','housing','housing','friends','bad'][i%7]
 u.inviteChannel=['facebook','zalo','messenger'][i%3]
 if(i%4!==3){
  u.p.bio='SAMPLE_BIO'
  u.p.extra={housing:'ready',answers:Object.fromEntries(prompts.slice(0,3).map(q=>[q.id,1]))}
 }
 if(i%2===0){
  const v=users[i+1]
  if(i%6===0||i===2||i===4||i===28)u.notes={[v.id]:{planned:[u.id,v.id],visited:[u.id],residents:[u.id,v.id],text:'',approved:[]}}
 }
}
users[5].joinedAt=now-18*86400000
users[0].notes[users[1].id].visited.push(users[1].id)
users[10].paused=true
users[0].sent.push(users[2].id)
users[2].sent.push(users[0].id)
users[0].notes[users[2].id]={residents:[users[0].id,users[2].id],approved:[]}
await put(key,JSON.stringify(users),{})
await rights(all)
const limited=await report()
for(const k of ['sourceTotal','sources','platforms'])assert.equal(limited.usage[k],undefined)
await rights([...all,'traffic'])
const d=await report()
const {sources,platforms,sourceTotal:t}=d.usage
for(const group of [sources,platforms]){
 for(const k of ['joined','complete','connected','chat','plan','visit','live']){
  assert.equal(Object.values(group).reduce((n,x)=>n+x[k],0),t[k],k)
 }
}
assert.equal(t.joined,29)
assert.equal(t.connected,25)
assert.equal(t.chat,10)
assert.equal(t.visit,2)
assert.equal(t.live,13)
assert.equal(t.pairs,8)
assert.equal(sources.campus.joined,10)
assert.equal(sources.campus.visit,2)
assert.equal(sources.campus.pairs,3)
assert.equal(sources.other.joined,4)
assert.equal(platforms.unknown.joined,4)
assert.ok(!JSON.stringify(d.usage.sources).includes('SAMPLE_BIO'))
const empty=overview([],owner,{period:7},now,assert.ok)
assert.equal(empty.usage.sourceTotal.live,0)
if(process.env.RM_MOCK_UI==='1'){
 fs.writeFileSync('channels/full.json',JSON.stringify(d))
 fs.writeFileSync('channels/limited.json',JSON.stringify(limited))
}
console.log('SOURCES_OK',t)

