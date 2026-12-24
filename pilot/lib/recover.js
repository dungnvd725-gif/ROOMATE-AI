import {get} from '@vercel/blob';
const key='pilot-v1.json';
async function read(path,optional=false){
 const obj=await get(path,{access:'private',useCache:false,headers:{'Accept-Encoding':'identity'}});
 if(!obj&&optional)return null;
 if(!obj?.blob?.etag)throw Error('Missing content');
 const body=await new Response(obj.stream).text();
 return {body,version:obj.blob.etag,value:JSON.parse(body)};
}
export async function ensureReady(db){
 const [status]=await db`select ready from rm_hanoi_v1.recovery where id=1`;
 if(status?.ready)return true;
 const claim=await db`update rm_hanoi_v1.recovery set tried=now() where id=1 and not ready and (tried is null or tried < now()-interval '15 minutes') returning tried`;
 if(!claim.length)return false;
 try{
  const source=await read(key);
  const users=source.value;
  if(!Array.isArray(users)||!users.length||users.some(u=>!u?.id||!u.p)||new Set(users.map(u=>u.id)).size!==users.length)throw Error('Invalid data');
  const rows=new Map([[key,source.body]]);
  for(const suffix of ['.reports.json','.traffic.json']){
   const obj=await read(key+suffix,true);
   if(obj)rows.set(key+suffix,obj.body);
  }
  const albums=[...new Set(users.map(u=>u.album).filter(Boolean))];
  for(let i=0;i<albums.length;i+=4)await Promise.all(albums.slice(i,i+4).map(async name=>{
   if(!/^pilot-v1\.json\.rooms\/[a-zA-Z0-9_-]+\.json$/.test(name))throw Error('Invalid album path');
   const album=await read(name);
   if(!Array.isArray(album.value))throw Error('Invalid album');
   rows.set(name,album.body);
  }));
  if((await read(key)).version!==source.version)throw Error('Source changed');
  await db.begin(async sql=>{
   const [guard]=await sql`select ready from rm_hanoi_v1.recovery where id=1 for update`;
   if(guard.ready)return;
   for(const [name,body] of rows){
    const [backup]=await sql`insert into rm_hanoi_v1.original(name,body) values(${name},${body}) returning body`;
     if(backup.body!==body)throw Error('Verification failed');
   }
   await sql`update rm_hanoi_v1.recovery set ready=true where id=1`;
  });
  console.log('MEMBER_BACKUP_VERIFIED');
  return true;
 }catch(e){ console.warn('BACKUP_WAITING',/403/.test(e.message)?'BLOB_403':e.constructor.name); return false }
}
