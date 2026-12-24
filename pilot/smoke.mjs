import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {run} from './api/pilot.js';
import {get,put,withTestStore,BlobPreconditionFailedError} from './lib/backend.js';
import {combine} from './lib/merge.js';
const upgraded=JSON.parse(readFileSync('sample.json','utf8'));
const profile={...upgraded,photo:'data:image/jpeg;base64,/9j/2Q=='};
const old=[{id:'b',login:'OTHER',session:'discard',adminSession:'discard'},{id:'c',login:'Me'},{id:'d',login:'g',googleSub:'1'},{id:'e',login:'x',device:{id:'d'}}];
const current=[{id:'a',login:'me',googleSub:'1',device:{id:'d'}}];
const result=combine(current,old);
assert.deepEqual(result.pending,['c','d','e']);
assert.deepEqual(result.members,[...current,{id:'b',login:'OTHER'}]);
assert.throws(()=>combine(current,current));
console.log('CONFLICT_ISOLATION_OK');
export async function exercise(){
 const path='checks/'+randomUUID()+'.json';
 const login=profile.login,pass=randomUUID();
 let cookie='';
 async function call(action,params={}){
  let status=200,output;
  await run({method:'POST',headers:{'content-type':'application/json',cookie},body:{action,...params}},
   {status(s){status=s;return this},json(d){output=d},setHeader(k,v){if(k==='Set-Cookie')cookie=v.split(';')[0]}},path);
  if(status!==200)console.warn("VALIDATION",output?.error?.slice(0,95));if(status!==200)throw Error('Failed '+action+' '+status);
  return output;
 }
 await call('join',{...profile,login,pass});
 const initial=await get(path);
 assert.ok(initial);
 assert.equal((await call('read')).me.photo,profile.photo);
 await call('update',{...profile,pass,profileVersion:0,bio:'Updated'});
 await assert.rejects(put(path,'[]',{ifMatch:initial.blob.etag}),BlobPreconditionFailedError);
 await call('logout');
 await call('login',{login,pass});
 assert.equal((await call('read')).me.bio,'Updated');
 return path;
}
export async function checkSQL(db){
 const done=Error('rollback isolated tests');
 let path;
 try{
  await db.begin(async sql=>{
   path=await withTestStore(sql,exercise);
   throw done;
  });
 }catch(e){if(e!==done)throw e}
 assert.ok(path);
 const rows=await db`select version from rm_hanoi_v1.live_objects where name=${path}`;
 assert.equal(rows.length,0);
 console.log('SUPABASE_JOIN_UPDATE_LOGIN_ROLLBACK_OK');
}
if(process.env.VERCEL_ENV!=='production'){await exercise();console.log('PREVIEW_ACCOUNT_OK')}
