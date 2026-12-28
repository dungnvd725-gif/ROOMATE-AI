// Local only, after prepare.mjs and verify.mjs. Uses checks/ in-memory storage only.
import http from 'node:http'
import {run} from './api/pilot.js'
import {get,put,del} from './lib/backend.js'
import {randomUUID,randomBytes,createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import fs from 'node:fs'
assert.ok(!process.env.VERCEL_ENV&&!process.env.SUPABASE_DB_PASSWORD)
globalThis.fetch=async()=>{throw Error('Network blocked')}
const N=1000,host='127.0.0.1',start=Date.now(),path='checks/'+randomUUID()+'.json'
const cookie=i=>(i+1).toString(16).padStart(48,'0'),hash=x=>createHash('sha256').update(x).digest('hex')
const {extra}=JSON.parse(fs.readFileSync('sample.json'))
const users=Array.from({length:N},(_,i)=>({id:cookie(i),session:hash(cookie(i)),expire:start+3600000,login:'mock'+i,key:'mock',salt:'mock',joinedAt:start-3600000,sent:[cookie(i^1)],blocked:[],messages:[{to:cookie(i^1),at:start-600,text:'hello'}],activity:{[cookie(i^1)]:{sent:1,since:start-1000}},p:{name:'Sample '+i,age:22,extra,gender:1,area:i%10,budget:4,sleep:1,photo:'data:image/webp;base64,'+randomBytes(6000).toString('base64')}}))
const raw=JSON.stringify(users)
await put(path,raw,{})
const agent=new http.Agent({keepAlive:true,maxSockets:N,maxFreeSockets:N})
const tags=[],results=[]
let gate=0,active=0,peak=0,queue=[],mb=0,deadline
const server=http.createServer(async(req,res)=>{
 if(req.method!=='POST'||req.url!=='/api/pilot'||req.headers['x-run']!==path){res.writeHead(404);res.end();return}
 let body=''
 for await(const buf of req)body+=buf
 req.body=JSON.parse(body)
 res.status=n=>{res.statusCode=n;return res};res.json=x=>res.end(JSON.stringify(x))
 active++;peak=Math.max(active,peak)
 res.on('finish',()=>active--)
 queue.push(()=>run(req,res,path).catch(()=>{res.statusCode=500;res.end()}))
 // Wait for all sockets, then dispatch in the same event-loop turn.
 if(queue.length===N){
  gate=performance.now();const jobs=queue;queue=[]
  for(const fn of jobs)setImmediate(fn)
 }
})
server.keepAliveTimeout=180000
await new Promise((ok,fail)=>server.once('error',fail).listen(0,host,2048,ok))
const port=server.address().port
async function round(kind){
 const times=[];peak=0;let bytes=0,unchanged=0
 const begin=performance.now();globalThis.snapshotReads=0
 deadline=setTimeout(()=>{console.error('Timeout',kind,queue.length);process.exit(2)},160000)
 await Promise.all(users.map((u,i)=>new Promise((resolve,reject)=>{
  const save=kind==='mixed'&&i%100===0
  const body=save?{action:'save',to:cookie(i+3),saved:true}:{action:'read',syncTag:kind==='cold'||(kind==='mixed'&&i%10===0)?undefined:tags[i]}
  setTimeout(()=>{const req=http.request({host,port,path:'/api/pilot',agent,method:'POST',headers:{'content-type':'application/json',cookie:'rm='+cookie(i),'x-run':path}},res=>{
   let out='';res.setEncoding('utf8')
   res.on('data',s=>out+=s)
   res.on('end',()=>{
    try{
     assert.equal(res.statusCode,200)
     const d=JSON.parse(out)
     assert.equal(d.draftKey,hash('draft:'+u.id))
     if(d.unchanged){assert.ok(body.syncTag);unchanged++}
     else{
      assert.equal(d.people.length,N-1);assert.equal(d.me.name,u.p.name)
      assert.equal(d.avatarViewer,u.id);assert.equal(d.syncTag.length,64)
      assert.ok(d.people.every(p=>p.id!==u.id&&!p.session&&!p.key&&p.photo===true&&p.avatarTag?.length===24))
      tags[i]=d.syncTag
     }
     bytes+=Buffer.byteLength(out);mb=Math.max(mb,process.memoryUsage.rss()/1e6)
     times.push(performance.now()-gate);resolve()
    }catch(e){reject(e)}
   })
  })
  req.on('error',reject);req.end(JSON.stringify({...body,pagedPhotos:true}))},Math.floor(i/10)*15)
 })))
 clearTimeout(deadline)
 times.sort((a,b)=>a-b)
 assert.equal(peak,N);assert.equal(times.length,N)
 const result={kind,snapshotReads:globalThis.snapshotReads||null,gateDelay:Math.round(gate-begin),peak,ok:times.length,unchanged,p50:Math.round(times[499]),p95:Math.round(times[949]),max:Math.round(times[999]),under12s:times.filter(t=>t<=12000).length,MB:+(bytes/1e6).toFixed(2),rss:Math.round(mb)}
 results.push(result);console.log(JSON.stringify(result))
}
try{
 await round('cold');await round('quiet')
 assert.equal(await new Response((await get(path)).stream).text(),raw)
 await round('mixed')
 const data=await new Response((await get(path)).stream).json()
 assert.equal(data.length,N)
 data.forEach((u,i)=>{if(i%100===0){assert.deepEqual(u.saved,[cookie(i+3)]);assert.deepEqual(u.p,users[i].p);assert.deepEqual(u.messages,users[i].messages);assert.equal(u.session,users[i].session)}else assert.deepEqual(u,users[i])})
 console.log('INTEGRITY_OK')
}finally{clearTimeout(deadline);agent.destroy();server.close();server.closeAllConnections();await del(path)}


