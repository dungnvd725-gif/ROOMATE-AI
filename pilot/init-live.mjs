import {database} from './lib/database.js';
import {checkSQL} from './smoke.mjs';
if(process.env.VERCEL_ENV==='production'){
 const db=await database();
 try{
  await db.begin(async sql=>{
   await sql`create table if not exists rm_hanoi_v1.live_objects (name text primary key, body text not null, version bigint not null default 1)`;
   await sql`revoke all on rm_hanoi_v1.live_objects from public,anon,authenticated`;
   await sql`alter table rm_hanoi_v1.live_objects enable row level security`;
   await sql`alter table rm_hanoi_v1.recovery add column if not exists merged_at timestamptz,add column if not exists pending_ids text,add column if not exists imported integer`;
   await sql`insert into rm_hanoi_v1.live_objects(name,body) values('pilot-v1.json','[]') on conflict do nothing`;
   const [row]=await sql`select jsonb_typeof(body::jsonb)='array' as valid from rm_hanoi_v1.live_objects where name='pilot-v1.json'`;
   if(!row.valid)throw Error('Invalid member state');
  });
  console.log('LIVE_STORE_READY');
  await checkSQL(db);
 }catch(e){
  console.error('CHECK_ERROR',String(e.code??e.name).slice(0,24),/^Failed [a-z]+ [0-9]+$/.test(e.message)?e.message:'');
  throw Error('Supabase verification failed')
 }finally{await db.end()}
}