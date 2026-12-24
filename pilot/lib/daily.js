import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto'
import {gzipSync,gunzipSync} from 'node:zlib'
import {isDeepStrictEqual} from 'node:util'

const root='pilot-v1.json'
function requireValid(value){if(!value)throw Error('Invalid backup')}
function secret(){
 const k=process.env.RM_BACKUP_KEY_V1
 requireValid(/^[a-f0-9]{64}$/.test(k))
 return Buffer.from(k,'hex')
}
export function snapshot(rows,now=new Date()){
 const data=rows.filter(r=>r.name!==root+'.operator.json').map(r=>({...r}))
 const main=data.find(r=>r.name===root)
 requireValid(main)
 const users=JSON.parse(main.body)
 requireValid(Array.isArray(users)&&users.length&&new Set(users.map(u=>u.id)).size===users.length)
 const names=new Set(data.map(r=>r.name))
 for(const u of users){
  requireValid(u.id&&u.p&&u.login&&u.key&&u.salt&&(!u.album||names.has(u.album)))
 }
 main.body=JSON.stringify(users.map(({session,adminSession,expire,challenge,...account})=>account))
 for(const r of data)JSON.parse(r.body)
 return {format:1,at:now.toISOString(),rows:data}
}
export function seal(doc){
 const iv=randomBytes(12)
 const cipher=createCipheriv('aes-256-gcm',secret(),iv)
 const body=Buffer.concat([cipher.update(gzipSync(JSON.stringify(doc))),cipher.final()])
 return Buffer.concat([iv,cipher.getAuthTag(),body])
}
export function openBackup(bytes){
 const cipher=createDecipheriv('aes-256-gcm',secret(),bytes.subarray(0,12))
 cipher.setAuthTag(bytes.subarray(12,28))
 const raw=Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()])
 const doc=JSON.parse(gunzipSync(raw))
 requireValid(doc.format===1&&isDeepStrictEqual(doc,snapshot(doc.rows,new Date(doc.at))))
 return doc
}
// Assemble the complete backup in one MVCC snapshot, including albums.
// The compatibility document can lag scoped updates until a roster write.
export async function backupRows(sql){
 const rows=await sql`select l.name,l.version::text as version,
  case when l.name=${root} then
   (select case when count(*)=c.total and c.source_version=l.version
      then '['||coalesce(string_agg(account,',' order by position_no),'')||']' end
    from rm_hanoi_v1.members_v2)
  else l.body end as body
  from rm_hanoi_v1.live_objects l left join rm_hanoi_v1.member_checkpoint_v2 c on c.singleton
  order by l.name`;
 requireValid(rows.find(r=>r.name===root)?.body);
 return Array.from(rows);
}
export async function backup(db,storage){
 const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10)
 const path='daily-v1/'+day+'.enc'
 const bytes=await db.begin(async sql=>{
  await sql`create table if not exists rm_hanoi_v1.daily_v1(day date primary key, payload bytea not null)`
  await sql`revoke all on rm_hanoi_v1.daily_v1 from public,anon,authenticated`
  const [prev]=await sql`select payload from rm_hanoi_v1.daily_v1 where day=${day}`
  if(prev){openBackup(prev.payload);return prev.payload}
  const rows=await backupRows(sql)
  const doc=snapshot(Array.from(rows))
  const payload=seal(doc)
  const [saved]=await sql`insert into rm_hanoi_v1.daily_v1(day,payload) values(${day},${payload}) returning payload`
  requireValid(isDeepStrictEqual(doc,openBackup(saved.payload)))
  await sql`delete from rm_hanoi_v1.daily_v1 where day < ${day}::date-29`
  return saved.payload
 })
 console.log('RM_DAILY_SQL_OK',day)
 const read=async()=>{
  const obj=await storage.get(path,{access:'private',useCache:false})
  if(!obj)return false
  requireValid(bytes.equals(Buffer.from(await new Response(obj.stream).arrayBuffer())))
  return true
 }
 if(!await read()){
  await storage.put(path,bytes,{access:'private',addRandomSuffix:false,allowOverwrite:false,contentType:'application/octet-stream'})
  requireValid(await read())
 }
 console.log('RM_DAILY_PRIVATE_OK',day)
}
