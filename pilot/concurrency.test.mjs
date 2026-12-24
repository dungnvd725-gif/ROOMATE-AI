import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {run} from './api/pilot.js';
import {get,put,del} from './lib/backend.js';

// Run after verify.mjs. Only ever use synthetic fixtures and a unique checks path.
const sample=JSON.parse(readFileSync('sample.json'));
const path='checks/'+randomUUID()+'.json';
const cookie=i=>(i+1).toString(16).padStart(48,'0');
const users=Array.from({length:29},(_,i)=>({
  id:'id'+i,login:'test'+i,session:createHash('sha256').update(cookie(i)).digest('hex'),
  expire:Date.now()+300000,sent:[],blocked:[],messages:[],
  p:{name:'Sample '+i,age:22,gender:1,extra:sample.extra,area:0,budget:4}
}));
async function call(i,action,params={}){
  let status=200,output;
  await run({method:'POST',headers:{cookie:'rm='+cookie(i),'content-type':'application/json'},body:{action,...params}},
    {status(n){status=n;return this},json(d){output=d},setHeader(){}},path);
  assert.ok(output);
  return status;
}
async function state(){return new Response((await get(path)).stream).json()}
await put(path,JSON.stringify(users),{});
try{
  for(const saved of [true,false,true,false,true]){
    const results=await Promise.all(Array.from({length:25},(_,i)=>call(i+1,'save',{to:'id0',saved})));
    assert.ok(results.every(s=>s===200));
    const rows=await state();
    assert.equal(rows.length,users.length);
    for(let i=1;i<=25;i++)assert.deepEqual(rows[i].saved,saved?['id0']:[]);
    assert.deepEqual(rows.map(u=>u.session),users.map(u=>u.session));
  }
  assert.deepEqual(await Promise.all([1,2].map(()=>call(1,'save',{to:'id0',saved:true}))),[200,200]);
  assert.deepEqual((await state())[1].saved,['id0']);
  assert.equal(await call(1,'save',{to:'id0'}),200);
  assert.deepEqual((await state())[1].saved,[]);
  const bios=['First tab','Second tab'];
  const results=await Promise.all(bios.map(bio=>call(2,'update',{...sample,profileVersion:0,bio})));
  assert.deepEqual([...results].sort(),[200,409]);
  const row=(await state())[2];
  assert.equal(row.profileVersion,1);
  assert.equal(row.p.bio,bios[results.indexOf(200)]);
  assert.deepEqual(row.saved,['id0']);
  console.log('CONCURRENT_WRITES_OK 125/125, explicit replay, legacy toggle, stale profile');
}finally{await del(path)}
