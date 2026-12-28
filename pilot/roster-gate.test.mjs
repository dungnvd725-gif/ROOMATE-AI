import {test} from 'node:test'
import assert from 'node:assert/strict'
import {rosterReader} from './lib/backend.js'

test('Concurrent readers reuse a cold payload but re-check revisions independently',async()=>{
 const read=rosterReader(),known=[]
 let release
 const gate=new Promise(r=>release=r)
 const row={member_id:'mock',total:1,generation:'1',rev:'1',tx:'1',payload:'{"id":"mock"}'}
 const first=read(async(query,versions)=>{known.push(versions);await gate;return [row]})
 const second=read(async(query,versions)=>{known.push(versions);return [{...row,rev:'2',tx:'2',payload:'{"id":"mock","paused":true}'}]})
 assert.deepEqual(known,['[]'])
 release()
 assert.deepEqual(await first,[{id:'mock'}])
 assert.deepEqual(await second,[{id:'mock',paused:true}])
 assert.equal(JSON.parse(known[1])[0].rev,'1')
 await assert.rejects(read(async()=>[{...row,payload:null}]),/mismatch/)
 await assert.rejects(read(async()=>{throw Error('offline')}),/offline/)
})
test('A failed cold read does not poison waiting readers',async()=>{
 const read=rosterReader()
 const first=read(async()=>{throw Error('connection failed')})
 const second=read(async()=>[{member_id:'x',total:1,generation:'1',rev:'2',tx:'3',payload:'{"id":"x"}'}])
 await assert.rejects(first,/connection failed/)
 assert.deepEqual(await second,[{id:'x'}])
})
