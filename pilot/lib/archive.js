import {readState,writeState} from './storage.js';
import {report} from './stats.js';
export const interval=6*3600000;
export async function readArchive(path){
  const saved=await readState(path);
  return saved ? {items:JSON.parse(saved.body),etag:saved.version} : {items:[]};
}
export async function snapshot(users,now,path){
  const {items,etag}=await readArchive(path);
  if(items.length && items[0].at>now-interval)return items[0].at;
  const {all,current,today,daily}=report(users,30,now);
  const next=[{at:now,today,all,current,daily},...items.slice(0,27)];
  await writeState(path,JSON.stringify(next),etag);
  return now;
}
