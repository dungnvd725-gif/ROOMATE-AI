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
   if(!state)throw Error('Missing recovery state');
   console.log('RECOVERY_STATUS',state.saved?'BACKED_UP':'WAITING',state.merged?'MERGED':'PENDING');
   const [row]=await sql`select jsonb_typeof(body::jsonb)='array' as valid from rm_hanoi_v1.live_objects where name='pilot-v1.json'`;
   if(!row?.valid)throw Error('Invalid member state');
  });
  console.log('LIVE_STORE_READY');
  await checkSQL(db);
 }catch(e){
  console.error('CHECK_ERROR',String(e.code??e.name).slice(0,24),/^Failed [a-z]+ [0-9]+$/.test(e.message)?e.message:'');
  throw Error('Supabase verification failed')
 }finally{await db.end()}
}