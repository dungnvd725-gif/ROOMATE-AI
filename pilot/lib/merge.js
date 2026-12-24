const key='pilot-v1.json';
export function combine(current,old){
 const ids=new Set(current.map(u=>u.id));
 const names=new Set(), google=new Set(), devices=new Set();
 const note=u=>{
  names.add(u.login.trim().toLowerCase());
  if(u.googleSub)google.add(u.googleSub);
  if(u.device?.id)devices.add(u.device.id);
 };
 current.forEach(note);
 const members=[...current],pending=[];
 for(const u of old){
  if(!u.id||ids.has(u.id))throw Error('Member ID conflict');
  ids.add(u.id);
  if(!u.login||names.has(u.login.trim().toLowerCase())||
    (u.googleSub&&google.has(u.googleSub))||(u.device?.id&&devices.has(u.device.id))){
   pending.push(u.id);
   continue;
  }
  note(u);
  const {session,adminSession,expire,challenge,...safe}=u;
  members.push(safe);
 }
 return {members,pending};
}
export async function mergeOnce(db){
 return db.begin(async sql=>{
  const [job]=await sql`select ready,merged_at from rm_hanoi_v1.recovery where id=1 for update`;
  if(!job?.ready||job.merged_at)return;
  const [snapshot]=await sql`select body from rm_hanoi_v1.original where name=${key}`;
  const [live]=await sql`select body from rm_hanoi_v1.live_objects where name=${key} for update`;
  const current=JSON.parse(live.body), old=JSON.parse(snapshot.body);
  if(!Array.isArray(old)||!old.length||!Array.isArray(current))throw Error('Invalid snapshot');
  const {members,pending}=combine(current,old);
  for(const member of members.slice(current.length)){
   if(!member.album)continue;
   if(!member.album.startsWith(key+'.rooms/'))throw Error('Bad album path');
   const copied=await sql`insert into rm_hanoi_v1.live_objects(name,body) select name,body from rm_hanoi_v1.original where name=${member.album} returning version`;
   if(!copied.length)throw Error('Album missing');
  }
  const body=JSON.stringify(members);
  const [verified]=await sql`update rm_hanoi_v1.live_objects set body=${body},version=version+1 where name=${key} returning body`;
  if(verified.body!==body)throw Error('Import mismatch');
  await sql`update rm_hanoi_v1.recovery set merged_at=now(),pending_ids=${JSON.stringify(pending)},imported=${members.length-current.length} where id=1`;
  console.log('RECOVERY_FINISHED',members.length-current.length,'PENDING_REVIEW',pending.length);
 });
}