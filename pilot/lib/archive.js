import {get,put} from '@vercel/blob';
import {report} from './stats.js';
export const interval=6*3600000;
const access='private';
export async function readArchive(path){
  const saved=await get(path,{access,useCache:false,headers:{'Accept-Encoding':'identity'}});
  if(!saved)return {items:[]};
  if(!saved.blob.etag)throw Error('Missing archive version');
  return {items:await new Response(saved.stream).json(),etag:saved.blob.etag};
}
export async function snapshot(users,now,path){
  const {items,etag}=await readArchive(path);
  if(items.length && items[0].at>now-interval)return items[0].at;
  const {all,current,today,daily}=report(users,30,now);
  const next=[{at:now,today,all,current,daily},...items.slice(0,27)];
  await put(path,JSON.stringify(next),{access,contentType:'application/json',addRandomSuffix:false,
    ...(etag?{allowOverwrite:true,ifMatch:etag}:{})});
  return now;
}
