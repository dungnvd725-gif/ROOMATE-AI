import {database} from './database.js';
import {AsyncLocalStorage} from 'node:async_hooks';
export class BlobPreconditionFailedError extends Error {}
const memory=new Map();
const tests=new AsyncLocalStorage();
export function withTestStore(sql,fn){return tests.run(sql,fn)}
let pool;
async function client(path){
 if(path.startsWith('checks/'))return tests.getStore();
 if(tests.getStore() || process.env.VERCEL_ENV!=='production')throw Error('Isolated test');
 pool??=database().catch(e=>{pool=undefined;throw e});
 return pool;
}
export async function get(path){
 const sql=await client(path);
 const row=sql?(await sql`select body,version from rm_hanoi_v1.live_objects where name=${path}`)[0]:memory.get(path);
 if(!row && path==='pilot-v1.json')throw Error('Missing live database');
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