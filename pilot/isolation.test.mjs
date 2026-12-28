import {run} from './api/pilot.js'
import {get,put,del} from './lib/backend.js'
import {randomUUID,createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const path='checks/'+randomUUID()+'.json',hash=x=>createHash('sha256').update(x).digest('hex')
const key=i=>String(i+1).padStart(48,'0')
const rows=Array.from({length:50},(_,i)=>({id:key(i),p:{name:'Example '+i,photo:'test'+i},blocked:[],messages:[],sent:[],session:hash(key(i)),expire:Date.now()+60000}))
rows[0].blocked=[key(1)]
rows[2].paused=true
rows[3].locked=true
rows[4].adminHidden=true
rows[5].expire=0
rows[6].p.extra={hidden:true}
rows[7].sent=[key(8)];rows[8].sent=[key(7)];rows[7].messages=[{to:key(8),text:'mock',at:33}]
const call=async(i,tag)=>{
 let status=200,data
 await run({method:'POST',headers:{cookie:'rm='+key(i),'content-type':'application/json'},body:{action:'read',syncTag:tag,pagedPhotos:true}},
 {setHeader(){},status(n){status=n;return this},json(d){data=d}},path)
 return {status,data}
}
try{
 await put(path,JSON.stringify(rows),{})
 const a=await Promise.all(rows.map((u,i)=>call(i)))
 assert.equal(a[5].status,401);assert.equal(a[3].status,403)
 assert.ok(a[0].data.people.every(p=>![0,1,2,3,4,6].map(key).includes(p.id)))
 assert.ok(a[1].data.people.every(p=>p.id!==key(0)))
 assert.equal(a[7].data.people.find(p=>p.id===key(8)).messages.length,1)
 assert.ok(a[0].data.people.every(p=>p.messages.length===0))
 assert.notEqual(a[0].data.people.find(p=>p.id===key(9)).avatarTag,a[1].data.people.find(p=>p.id===key(9)).avatarTag)
 const tag=a[0].data.syncTag
 assert.equal((await call(0,tag)).data.unchanged,true)
 assert.ok(!(await call(1,tag)).data.unchanged)
 rows[9].blocked=[key(0)]
 await put(path,JSON.stringify(rows),{ifMatch:(await get(path)).blob.etag})
 assert.ok((await call(0,tag)).data.people.every(p=>p.id!==key(9)))
 rows[0].expire=0
 await put(path,JSON.stringify(rows),{ifMatch:(await get(path)).blob.etag})
 assert.equal((await call(0,tag)).status,401)
 console.log('ISOLATION_OK')
}finally{await del(path)}
