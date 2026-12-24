// Run only against an empty disposable local PostgreSQL database with Supabase roles.
import postgres from 'postgres';
import assert from 'node:assert/strict';
import {root,installMembers,migrateMembers,readMembers,writeMembers} from './lib/members.js';
const db=postgres({host:'/tmp',database:'rm_members_test',username:process.env.USER,prepare:false});
const rollback=Error('end test');
try{
 await db.begin(async sql=>{
  await sql`create schema rm_hanoi_v1`;
  await sql`create table rm_hanoi_v1.live_objects(name text primary key,body text not null,version bigint default 1)`;
  const users=['a','b','c'].map(id=>({id,login:id,key:'fixture',salt:'fixture',p:{name:'Thử '+id},session:id}));
  await sql`insert into rm_hanoi_v1.live_objects(name,body) values(${root},${JSON.stringify(users)})`;
  await installMembers(sql);
  assert.equal(await migrateMembers(sql),3);
  assert.equal(await migrateMembers(sql),3);
  const original=await readMembers(sql,true);
  assert.deepEqual(JSON.parse(original.body),users);
  users[1].p.name='Updated';
  await writeMembers(sql,original,JSON.stringify(users));
  const rows=await sql`select revision::integer as n from rm_hanoi_v1.members_v2 order by position_no`;
  assert.deepEqual(rows.map(x=>x.n),[1,2,1]);
  await assert.rejects(writeMembers(sql,original,JSON.stringify([users[0],users[0]])),/Invalid member/);
  users.pop();
  await sql`update rm_hanoi_v1.live_objects set body=${JSON.stringify(users)},version=version+1 where name=${root}`;
  const legacy=await readMembers(sql,true);
  assert.equal(legacy.current_rows,false);
  assert.deepEqual(JSON.parse(legacy.body),users);
  await writeMembers(sql,legacy,JSON.stringify(users));
  assert.equal((await readMembers(sql)).current_rows,true);
  assert.equal(await migrateMembers(sql),2);
  throw rollback;
 });
}catch(e){if(e!==rollback)throw e}finally{await db.end()}
console.log('MEMBER_MIGRATION_ROLLBACK_OK');
