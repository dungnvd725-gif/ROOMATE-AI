import {capacity} from './lib/capacity.js'
import {backupRows,snapshot,seal,openBackup} from './lib/daily.js';
import {isDeepStrictEqual} from 'node:util';
import {installMembers,migrateMembers,readMembers,writeMembers} from './lib/members.js';
import {database} from './lib/database.js';
import {checkSQL} from './smoke.mjs';
if(process.env.VERCEL_ENV==='production'){
 const db=await database();
 try{
  await db.begin(async sql=>{
   // An established installation must never recreate a missing member store.
   const [state]=await sql`select ready,merged_at is not null as merged,
      exists(select 1 from rm_hanoi_v1.original where name='pilot-v1.json') as saved
      from rm_hanoi_v1.recovery where id=1`;
   if(!state?.ready||!state.merged||!state.saved)throw Error('Missing recovery state');
   console.log('RECOVERY_STATUS',state.saved?'BACKED_UP':'WAITING',state.merged?'MERGED':'PENDING');
   const [row]=await sql`select jsonb_typeof(body::jsonb)='array' as valid from rm_hanoi_v1.live_objects where name='pilot-v1.json'`;
   if(!row?.valid)throw Error('Invalid member state');
  });
  console.log('LIVE_STORE_READY');
  await checkSQL(db);
  await db.begin(installMembers);
  const count=await db.begin(async sql=>{
   await sql`select version from rm_hanoi_v1.live_objects where name='pilot-v1.json' for update`;
   const [checkpoint]=await sql`select source_version from rm_hanoi_v1.member_checkpoint_v2 where singleton`;
   if(checkpoint){
    const current=await readMembers(sql);
    if(!current.current_rows)throw Error('Review legacy changes before publishing');
    const rows=await backupRows(sql);
    const doc=snapshot(rows);
    if(JSON.stringify(JSON.parse(rows.find(r=>r.name==='pilot-v1.json').body))!==current.body)
     throw Error('Inconsistent backup source');
    const name='before-release-'+Date.now()+'.enc';
    await sql`insert into rm_hanoi_v1.preflight_v1(name,payload) values(${name},${seal(doc)})`;
    const [copy]=await sql`select payload from rm_hanoi_v1.preflight_v1 where name=${name}`;
    if(!isDeepStrictEqual(doc,openBackup(copy.payload)))throw Error('Release backup mismatch');
    console.log('RELEASE_BACKUP_VERIFIED',name);
    const [legacy]=await sql`select body from rm_hanoi_v1.live_objects where name='pilot-v1.json'`;
    if(legacy.body!==current.body)await writeMembers(sql,current,current.body);
   }else{
    // Take another encrypted snapshot inside the cutover lock, including late writes.
    const rows=await sql`select name,body,version::text as version from rm_hanoi_v1.live_objects order by name`;
    const doc=snapshot(Array.from(rows));
    const name='member-cutover-'+Date.now()+'.enc';
    await sql`insert into rm_hanoi_v1.preflight_v1(name,payload) values(${name},${seal(doc)})`;
    const [copy]=await sql`select payload from rm_hanoi_v1.preflight_v1 where name=${name}`;
    if(!isDeepStrictEqual(doc,openBackup(copy.payload)))throw Error('Snapshot mismatch');
    console.log('CUTOVER_BACKUP_VERIFIED',name);
   }
   return migrateMembers(sql);
  });
  console.log('MEMBERS_V2_VERIFIED',count);
 }catch(e){
  console.error('CHECK_ERROR',String(e.code??e.name).slice(0,24),/^Failed [a-z]+ [0-9]+$/.test(e.message)?e.message:'');
  throw Error('Supabase verification failed')
 }finally{if(db){await capacity(db);await db.end()}}
}