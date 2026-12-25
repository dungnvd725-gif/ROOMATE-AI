import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {run} from './api/pilot.js';
import {get,put,del} from './lib/backend.js';

// Run after verify.mjs. Only ever use synthetic fixtures and a unique checks path.
const sample=JSON.parse(readFileSync('sample.json'));
const path='checks/'+randomUUID()+'.json';
const cookie=i=>(i+1).toString(16).padStart(48,'0');
const users=Array.from({length:3},(_,i)=>({
  id:'id'+i,login:'test'+i,session:createHash('sha256').update(cookie(i)).digest('hex'),
  expire:Date.now()+300000,sent:[],blocked:[],messages:[],
  p:{sleep:1,clean:1,guest:1,noise:1,smoke:0,name:'Sample '+i,age:22,gender:1,extra:sample.extra,area:0,budget:4}
}));
async function call(i,action,params={}){
  let status=200,output;
  await run({method:'POST',headers:{cookie:'rm='+cookie(i),'content-type':'application/json'},body:{action,...params}},
    {status(n){status=n;return this},json(d){output=d},setHeader(){}},path);
  assert.ok(output);
  return {status,output};
}
async function state(){return new Response((await get(path)).stream).json()}

users[0].sent=['id1'];users[1].sent=['id0']
users[0].notes={id1:{version:1,text:'Bản cũ',approved:['id0'],tasks:[],ledger:[]}}
await put(path,JSON.stringify(users),{})

const act=(i,op,session,choices)=>call(i,'duo',{op,session,choices,to:i===0?'id1':'id0'})
const view=async i=>(await call(i,'read')).output.people.find(p=>p.id===(i?'id0':'id1'))?.duo
try{
 assert.equal((await act(2,'start')).status,403)
 const race=await Promise.all([act(0,'start'),act(1,'start')])
 assert.deepEqual(race.map(x=>x.status).sort(),[200,409])
 const sid=(await view(0)).id
 assert.equal((await act(1,'vote','stale','1111')).status,409)
 assert.equal((await act(1,'vote',sid,'1234')).status,400)
 assert.equal((await act(1,'vote',sid,'0120')).status,200)
 const waiting=await view(0)
 assert.equal(waiting.ready,true)
 assert.equal(waiting.theirs,undefined)
 assert.equal(waiting.mine,undefined)
 assert.equal((await view(2)),undefined)
 assert.equal((await act(1,'vote',sid,'1111')).status,409)
 const votes=await Promise.all([act(0,'vote',sid,'1120'),act(1,'vote',sid,'0120')])
 assert(votes.every(x=>x.status===200))
 assert.equal((await view(0)).theirs,'0120')
 assert.equal((await view(1)).theirs,'1120')
 assert.deepEqual((await state())[0].notes,users[0].notes)
 assert.equal((await act(1,'end',sid)).status,200)
 assert.equal(await view(0),undefined)
 assert.equal((await act(1,'vote',sid,'0120')).status,409)
 users[0].duos={id1:{id:'expired',until:Date.now()-1,v:['2222','1111'],host:0}}
 await put(path,JSON.stringify(users),{allowOverwrite:true,ifMatch:(await get(path)).blob.etag})
 assert.equal(await view(0),undefined)
 assert.equal((await act(0,'start')).status,200)
 assert.equal((await call(1,'withdraw',{to:'id0'})).status,200)
 assert.equal((await state())[0].duos?.id1,undefined)
 console.log('DUO_OK')
}finally{await del(path)}
