import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {run} from './api/pilot.js';
import {put,get,del} from './lib/backend.js';

test('avatar pages enforce current visibility without modifying any profiles',async()=>{
 const path='checks/'+randomUUID()+'.json';
 const token='1'.repeat(48);
 const rows=Array.from({length:18},(_,i)=>({
  id:'id'+i,login:'fixture'+i,sent:[],blocked:[],messages:[],
  p:{name:'Sample '+i,age:22,gender:1,extra:{},area:0,budget:4,
   photo:'data:image/webp;base64,UklGR'+String(i).padStart(3,'0')}
 }));
 const me=rows[0];
 me.session=createHash('sha256').update(token).digest('hex');
 me.expire=Date.now()+60000;
 rows[1].blocked.push(me.id);
 rows[2].paused=true;
 rows[3].adminHidden=true;
 rows[4].locked=true;
 rows[5].p.extra.hidden=true;
 rows[6].p.photo='';
 me.blocked.push(rows[7].id);
 const ids=rows.map(u=>u.id);
 async function call(body,expected=200,session=token){
  let status=200,data;
  await run({method:'POST',headers:{cookie:'rm='+session,'content-type':'application/json'},body},
   {status(n){status=n;return this},json(d){data=d},setHeader(){}},path);
  assert.equal(status,expected);
  return data;
 }
 await put(path,JSON.stringify(rows),{});
 try{
  const before=await get(path);
  const compact=await call({action:'read',pagedPhotos:true});
  assert.equal(compact.me.photo,me.p.photo);
  assert.equal(compact.people.find(p=>p.id==='id6').photo,'');
  const peer=compact.people.find(p=>p.id==='id8');
  assert.equal(peer.photo,true);
  assert.ok(peer.avatarTag);
  assert.ok(!JSON.stringify(compact.people).includes('data:image/'));
  assert.equal(compact.avatarViewer,me.id);
  const page={action:'avatarPage',viewer:compact.avatarViewer,ids:[...ids.slice(0,10),'id8','missing']};
  const {photos}=await call(page);
  assert.deepEqual(photos.map(x=>x.id),['id8','id9']);
  assert.equal(photos[0].tag,peer.avatarTag);
  assert.equal(photos[0].photo,rows[8].p.photo);
  await call({...page,viewer:'id1'},401);
  await call(page,401,'2'.repeat(48));
  await call({...page,ids:ids.slice(0,13)},400);
  await call({...page,ids:[]},400);
  assert.equal((await call({action:'read'})).people.find(p=>p.id==='id8').photo,rows[8].p.photo);
  assert.equal((await get(path)).blob.etag,before.blob.etag);
  rows[8].adminHidden=true;
  await put(path,JSON.stringify(rows),{ifMatch:before.blob.etag});
  assert.deepEqual((await call(page)).photos.map(p=>p.id),['id9']);
 }finally{await del(path)}
});
