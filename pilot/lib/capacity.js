// Operational thresholds in decimal MB. Never remove snapshots on a size warning.
export async function capacity(db){
 try{
  const [row]=await db.begin('read only',async sql=>{
   await sql`set local statement_timeout = '1500ms'`
   return sql`select pg_database_size(current_database())::text as used,
    (coalesce(pg_total_relation_size(to_regclass('rm_hanoi_v1.daily_v1')),0)+
     coalesce(pg_total_relation_size(to_regclass('rm_hanoi_v1.preflight_v1')),0))::text as copies`
  })
  const mb=Math.ceil(Number(row.used)/1e6),backup=Math.ceil(Number(row.copies)/1e6)
  if(!Number.isFinite(mb+backup))throw Error()
  const level=mb>=450?'CRITICAL':mb>=400?'WARN':'OK'
  const log=level==='OK'?console.log:console.warn
  log('RM_DB_CAPACITY_'+level,mb+'MB','backup_tables='+backup+'MB')
 }catch{console.warn('RM_DB_CAPACITY_UNAVAILABLE')}
}
