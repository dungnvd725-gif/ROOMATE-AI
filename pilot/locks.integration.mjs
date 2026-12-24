// Run on a disposable, EMPTY local database with Supabase roles; no live credentials.
import postgres from 'postgres';
import assert from 'node:assert/strict';
import {root,installMembers,migrateMembers,readMembers,lockAccounts,writeAccounts} from './lib/members.js';
import {backupRows} from './lib/daily.js';
const db=postgres({host:'/tmp',username:process.env.USER,database:'rm_locks_test',max:4,prepare:false});
const held=Promise.withResolvers(),release=Promise.withResolvers();
const users=['a','b'].map(id=>({id,session:id,login:id,key:'fake',salt:'test',p:{name:id}}));
async function change(id,hold=false){
 return db.begin(async sql=>{
  await sql`set local lock_timeout='2s'`;
  const locks=await lockAccounts(sql,id,null);
  const row=await readMembers(sql);
  const next=JSON.parse(row.body);
  next.find(u=>u.id===id).p.name+='1';
  await writeAccounts(sql,row,JSON.stringify(next),locks);
  if(hold){held.resolve();await release.promise}
 });
}
try{
 await db.begin(async sql=>{
  await sql`create schema rm_hanoi_v1`;
  await sql`create table rm_hanoi_v1.live_objects(name text primary key,body text not null,version bigint default 1)`;
  await sql`insert into rm_hanoi_v1.live_objects(name,body) values(${root},${JSON.stringify(users)})`;
  await installMembers(sql);
  await migrateMembers(sql);
 });
 const first=change('a',true);
 try{
  await Promise.race([held.promise,first]);
  await change('b');
  const [saved]=await backupRows(db);
  assert.deepEqual(JSON.parse(saved.body).map(u=>u.p.name),['a','b1']);
 }finally{release.resolve();await first}
 await Promise.all([change('a'),change('a')]);
 assert.deepEqual(JSON.parse((await readMembers(db)).body).map(u=>u.p.name),['a111','b1']);
 console.log('INDEPENDENT_ACCOUNT_COMMITS_OK');
}finally{release.resolve();await db.end()}
