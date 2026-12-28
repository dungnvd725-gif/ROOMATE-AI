import {root,readMembers,writeMembers,lockAccounts,writeAccounts} from './members.js';
import {database} from './database.js';
import {AsyncLocalStorage} from 'node:async_hooks';
export class BlobPreconditionFailedError extends Error {}
const memory=new Map();
const tests=new AsyncLocalStorage();
export function withTestStore(sql,fn){return tests.run(sql,fn)}
// Bind all member and album operations to the same transaction.
const writes=new AsyncLocalStorage();
const queues=new Map();
const single=new Set(['update','save','saveSearch','removeSearch','privacy','room','signal']);
const pair=new Set(['message','invite','withdraw','decline','block','agreement','agree','house','flag','duo']);
const exclusive=Symbol('exclusive');
export async function withMemberWrite(path,fn,scope){
 const sql=await client(path);
 if(sql?.begin){
  if(path===root&&scope&&(single.has(scope.action)||pair.has(scope.action))){
   const peer=pair.has(scope.action)&&typeof scope.to==='string'?scope.to:null;
   const result=await sql.begin(async tx=>{
    const locks=await lockAccounts(tx,scope.token,peer);
    const previous=await readMembers(tx);
    // No side effects before falling back. Release SHARE before requesting UPDATE.
    if(!previous.current_rows||scope.archiveDue(JSON.parse(previous.body)))return exclusive;
    return writes.run({path,tx,locks,previous},fn);
   });
   if(result!==exclusive)return result;
  }
  return sql.begin(tx=>writes.run({path,tx},fn));
 }
 // In-memory checks and smoke tests inside an existing rollback transaction.
 if(!path.startsWith('checks/'))throw Error('Transaction required');
 const prev=queues.get(path)??Promise.resolve();
 const next=prev.catch(()=>{}).then(()=>writes.run({path,tx:sql},fn));
 queues.set(path,next);
 try{return await next}finally{if(queues.get(path)===next)queues.delete(path)}
}
let pool;
async function client(path){
 const write=writes.getStore();
 if(write){
  if(path!==write.path&&!path.startsWith(write.path+'.'))throw Error('Unexpected transaction path');
  return write.tx;
 }
 if(path.startsWith('checks/'))return tests.getStore();
 if(tests.getStore() || process.env.VERCEL_ENV!=='production')throw Error('Isolated test');
 pool??=database(4).catch(e=>{pool=undefined;throw e});
 return pool;
}
// Read one page plus its viewer in one snapshot. The API checks the session
// and visibility against these rows before returning any image.
export async function avatarMembers(path,viewer,ids){
 if(path!==root){
  const obj=await get(path);
  return obj?new Response(obj.stream).json():[];
 }
 const sql=await client(path);
 const rows=await sql`select m.account from rm_hanoi_v1.members_v2 m
   join rm_hanoi_v1.member_checkpoint_v2 c on c.singleton
   join rm_hanoi_v1.live_objects l on l.name=${root} and l.version=c.source_version
   where m.member_id=any(${[viewer,...ids]}::text[]) order by position_no`;
 return rows.map(r=>JSON.parse(r.account));
}
// Only parse the existing snapshot directly for read-only requests.
// Combine only reads already waiting BEFORE a database snapshot starts.
// Never share transaction-scoped stores or responses.
// Yield between groups so completed responses can leave the socket buffers.
const readyGroups=[];
function flushGroup(){
 const send=readyGroups.shift();
 if(send)send();
 if(readyGroups.length)setImmediate(flushGroup);
}
function enqueueGroup(send){
 readyGroups.push(send);
 if(readyGroups.length===1)setImmediate(flushGroup);
}
const pendingReads=new Map();
export function readRoster(path){
 if(writes.getStore()||tests.getStore())return readSnapshot(path);
 if(path!==root&&!path.startsWith('checks/'))throw Error('Invalid roster path');
 let group=pendingReads.get(path);
 if(!group){
  let resolve;
  const promise=new Promise(ok=>{resolve=ok});
  group={promise,count:0};
  pendingReads.set(path,group);
  setTimeout(()=>{
   if(pendingReads.get(path)===group)pendingReads.delete(path);
   enqueueGroup(()=>resolve(readSnapshot(path)));
  },3);
 }
 if(++group.count>=64)pendingReads.delete(path);
 return group.promise;
}
// Only immutable strings are reused, never objects touched by request handlers.
// Each read checks the complete membership, order and revisions in one MVCC snapshot.
export function rosterReader(){
 let memo,timer,warming
 // Let only the first cold read populate the revision list. Waiters still
 // perform their own SQL visibility check after the first read finishes.
 return async function(sql){
  if(warming)await warming
  if(memo&&memo.until>Date.now())return load(sql)
  if(warming)return load(sql)
  const first=load(sql)
  warming=first.then(()=>{},()=>{})
  try{return await first}finally{warming=undefined}
 }
 async function load(sql){
  const prev=memo&&memo.until>Date.now()?memo:null
  const known=prev?JSON.stringify(prev.versions):'[]'
  const rows=await sql`with known as (
   select * from jsonb_to_recordset(${known}::text::jsonb) as k(id text, rev text, tx text)
  )
  select l.version::text as generation,c.total,m.member_id,m.revision::text as rev,m.xmin::text as tx,
   case when l.version::text=${prev?.generation??''}
    and k.rev=m.revision::text and k.tx=m.xmin::text then null else m.account end as payload
  from rm_hanoi_v1.live_objects l
  join rm_hanoi_v1.member_checkpoint_v2 c on c.singleton and c.source_version=l.version
  cross join rm_hanoi_v1.members_v2 m
  left join known k on k.id=m.member_id
  where l.name=${root} order by m.position_no,m.member_id`
  if(!rows.length)return JSON.parse((await readMembers(sql)).body)
  const {generation,total}=rows[0]
  if(rows.length!==total)throw Error('Member store incomplete')
  const data=new Map(),versions=[]
  let bytes=0
  const users=rows.map(({member_id:id,rev,tx,payload})=>{
   const old=prev?.data.get(id)
   if(payload==null&&(!old||prev.generation!==generation||old.rev!==rev||old.tx!==tx))
    throw Error('Member revision mismatch')
   const raw=payload??old.raw
   const u=JSON.parse(raw)
   if(u.id!==id||data.has(id))throw Error('Invalid member')
   data.set(id,{rev,tx,raw});versions.push({id,rev,tx});bytes+=Buffer.byteLength(raw)
   return u
  })
  clearTimeout(timer)
  const until=prev?.until??Date.now()+10000
  memo=bytes<=32*1024*1024&&until>Date.now()?{generation,data,versions,until}:undefined
  if(memo)timer=setTimeout(()=>{memo=undefined},Math.max(0,until-Date.now())).unref()
  return users
 }
}
const readCurrent=rosterReader()

async function readSnapshot(path){
 if(path===root){
  const sql=await client(path);
  const delta=process.env.RM_ROSTER_DELTA==='1'&&!writes.getStore();
  const users=delta?await readCurrent(sql):JSON.parse((await readMembers(sql)).body);
  if(!Array.isArray(users))throw Error("Invalid roster");
  return users;
 }
 if(!path.startsWith('checks/'))throw Error('Invalid roster path');
 if(!tests.getStore())return JSON.parse(memory.get(path)?.body??'[]');
 const saved=await get(path);
 return saved?new Response(saved.stream).json():[];
}
export async function get(path){
 const sql=await client(path);
 if(path===root){
  const ctx=writes.getStore();
  const row=ctx?.locks?ctx.previous:await readMembers(sql,!!ctx);
  if(ctx)ctx.previous=row;
  return {scoped:!!ctx?.locks,stream:new Response(row.body).body,blob:{etag:String(row.version)}};
 }
 // Lock before reading the shared member document. Readers still use MVCC.
 const row=sql&&writes.getStore()?.path===path
  ?(await sql`select body,version from rm_hanoi_v1.live_objects where name=${path} for update`)[0]
  :sql?(await sql`select body,version from rm_hanoi_v1.live_objects where name=${path}`)[0]:memory.get(path);
 return row?{stream:new Response(row.body).body,blob:{etag:String(row.version)}}:null;
}
export async function put(path,body,options){
 const sql=await client(path);
 const version=options.ifMatch;
 if(!sql){
  const old=memory.get(path);
  if(old?String(old.version)!==version:version!=null)throw new BlobPreconditionFailedError();
  memory.set(path,{body,version:(old?.version??0)+1});
  return;
 }
 if(typeof body!=='string')throw Error('Expected JSON text');
 if(path===root){
  const previous=writes.getStore()?.previous;
  if(!previous||String(previous.version)!==version)throw new BlobPreconditionFailedError();
  const locks=writes.getStore().locks;
  if(locks)return writeAccounts(sql,previous,body,locks);
  return writeMembers(sql,previous,body);
 }
 const changed=version!=null
  ?await sql`update rm_hanoi_v1.live_objects set body=${body},version=version+1 where name=${path} and version=${version} returning version`
  :await sql`insert into rm_hanoi_v1.live_objects(name,body) values(${path},${body}) on conflict do nothing returning version`;
 if(!changed.length)throw new BlobPreconditionFailedError();
}
export async function del(paths){
 for(const path of [paths].flat()){
  if(!path.startsWith('checks/')&&!path.startsWith('pilot-v1.json.rooms/'))throw Error('Unexpected deletion');
  const sql=await client(path);
  if(sql)await sql`delete from rm_hanoi_v1.live_objects where name=${path}`;
  else memory.delete(path);
 }
}
