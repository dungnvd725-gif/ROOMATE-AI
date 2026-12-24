// The compatibility document is also the lock shared with older deployments.
// Never take the projection snapshot until a separate FOR UPDATE has returned.
export const root='pilot-v1.json';
export async function installMembers(sql){
 await sql`create table if not exists rm_hanoi_v1.members_v2(
   member_id text primary key, position_no integer not null,
   account text not null check ((account::json->>'id' = member_id) is true),
   revision bigint not null default 1)`;
 await sql`create table if not exists rm_hanoi_v1.member_checkpoint_v2(
   singleton boolean primary key check(singleton), source_version bigint not null, total integer not null)`;
 await sql`revoke all on rm_hanoi_v1.members_v2,rm_hanoi_v1.member_checkpoint_v2 from public,anon,authenticated`;
 await sql`alter table rm_hanoi_v1.members_v2 enable row level security`;
 await sql`alter table rm_hanoi_v1.member_checkpoint_v2 enable row level security`;
}
function index(body){
 const accounts=JSON.parse(body);
 if(!Array.isArray(accounts))throw Error('Invalid roster');
 const map=new Map();
 accounts.forEach((u,pos)=>{
  if(typeof u.id!=='string'||!u.id||map.has(u.id)||!u.login||!u.key||!u.salt||!u.p)
   throw Error('Invalid member');
  map.set(u.id,{id:u.id,pos,data:JSON.stringify(u)});
 });
 return map;
}
export async function readMembers(sql,lock=false){
 if(lock)await sql`select version from rm_hanoi_v1.live_objects where name=${root} for update`;
 // A legacy deployment may have written since migration. Its version wins.
 const [row]=await sql`select l.version, coalesce(c.source_version=l.version,false) as current_rows,
   case when c.source_version=l.version then
     (select case when count(*)=c.total then '['||coalesce(string_agg(account,',' order by position_no),'')||']' end
      from rm_hanoi_v1.members_v2)
     else l.body end as body
   from rm_hanoi_v1.live_objects l left join rm_hanoi_v1.member_checkpoint_v2 c on c.singleton
   where l.name=${root}`;
 if(!row?.body)throw Error('Member store incomplete');
 return row;
}
// Caller owns the transaction and compatibility lock. Send only changed accounts.
export async function writeMembers(sql,previous,body,migrate=false){
 const next=index(body);
 const before=previous.current_rows?index(previous.body):null;
 const changes=[...next.values()].filter(x=>{
  const old=before?.get(x.id);
  return !old||old.pos!==x.pos||old.data!==x.data;
 });
 const removed=before?[...before.keys()].filter(id=>!next.has(id)):null;
 if(removed===null){
  await sql`delete from rm_hanoi_v1.members_v2 where not (member_id=any(${[...next.keys()]}::text[]))`;
 }else if(removed.length){
  await sql`delete from rm_hanoi_v1.members_v2 where member_id=any(${removed}::text[])`;
 }
 if(changes.length)await sql`insert into rm_hanoi_v1.members_v2 as m(member_id,position_no,account)
   select id,pos,data from json_to_recordset(${JSON.stringify(changes)}::text::json) as d(id text,pos integer,data text)
   on conflict(member_id) do update set account=excluded.account,position_no=excluded.position_no,revision=m.revision+1
   where (m.account,m.position_no) is distinct from (excluded.account,excluded.position_no)`;
 // Rebuild the legacy backup format from stored rows. Any mismatch rolls back everything.
 const [result]=await sql`with roster as (
   select '['||coalesce(string_agg(account,',' order by position_no),'')||']' as data from rm_hanoi_v1.members_v2
 ), mirrored as (
   update rm_hanoi_v1.live_objects set body=roster.data,version=version+1 from roster
   where name=${root} and version=${previous.version} and not ${migrate}::boolean returning version
 ), marked as (
   insert into rm_hanoi_v1.member_checkpoint_v2(singleton,source_version,total)
   values(true,case when ${migrate}::boolean then ${previous.version}::bigint else (select version from mirrored) end,${next.size})
   on conflict(singleton) do update set source_version=excluded.source_version,total=excluded.total returning source_version
 ) select data from roster,marked`;
 if(result?.data!==body)throw Error('Member projection mismatch');
}
export async function migrateMembers(sql){
 const previous=await readMembers(sql,true);
 const [source]=await sql`select body from rm_hanoi_v1.live_objects where name=${root}`;
 const body=JSON.stringify(JSON.parse(source.body));
 if(previous.current_rows&&previous.body!==body)throw Error('Member mismatch');
 if(!previous.current_rows)await writeMembers(sql,previous,body,true);
 const after=await readMembers(sql);
 if(!after.current_rows||after.body!==body)throw Error('Migration verification failed');
 return index(body).size;
}

// SHARE conflicts with legacy FOR UPDATE but not with unrelated scoped writers.
// Use a fresh statement after each wait (PostgreSQL READ COMMITTED).
export async function lockAccounts(sql,token,peer){
 await sql`select version from rm_hanoi_v1.live_objects where name=${root} for share`;
 const rows=await sql`select member_id,revision from rm_hanoi_v1.members_v2
    where account::json->>'session'=${token} or member_id=${peer}
    order by member_id for update`;
 return new Map(rows.map(row=>[row.member_id,row.revision]));
}
export async function writeAccounts(sql,previous,body,locks){
 const before=index(previous.body),after=index(body);
 if(!previous.current_rows||before.size!==after.size)throw Error('Unexpected membership change');
 const changes=[];
 for(const next of after.values()){
  const old=before.get(next.id);
  if(!old||old.pos!==next.pos)throw Error('Unexpected roster change');
  if(old.data===next.data)continue;
  if(!locks.has(next.id))throw Error('Unexpected account change');
  changes.push({...next,rev:locks.get(next.id)});
 }
 if(!changes.length)return;
 const changed=await sql`update rm_hanoi_v1.members_v2 m set account=d.data,revision=m.revision+1
    from json_to_recordset(${JSON.stringify(changes)}::text::json) as d(id text,data text,rev bigint)
    where m.member_id=d.id and m.revision=d.rev returning m.member_id`;
 if(changed.length!==changes.length)throw Error('Stale account revision');
}
