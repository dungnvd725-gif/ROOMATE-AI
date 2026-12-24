import {createRemoteJWKSet,jwtVerify} from 'jose'
import {createHash} from 'node:crypto'
import {database} from '../lib/database.js'
import {openBackup} from '../lib/daily.js'

const issuer='https://token.actions.githubusercontent.com'
const keys=createRemoteJWKSet(new URL(issuer+'/.well-known/jwks'))
const repository='dungnvd725-gif/roommatematch-backups'
const ref='refs/heads/main'
const workflow=repository+'/.github/workflows/mirror.yml@'+ref
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const chunk=1024*1024

export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 const token=req.headers.authorization?.match(/^Bearer ([\w.-]{1,12000})$/)?.[1]
 if(process.env.VERCEL_ENV!=='production'||req.method!=='GET'||!token)return res.status(404).end()
 try{
  const {payload:p}=await jwtVerify(token,keys,{issuer,algorithms:['RS256'],
   audience:'urn:roommatematch:daily:v1',maxTokenAge:'6m',requiredClaims:['exp','iat']})
  if(p.repository!==repository||p.repository_id!=='1510146777'||p.repository_owner_id!=='371879765'||
    p.repository_visibility!=='private'||p.ref!==ref||p.workflow_ref!==workflow||
    (p.job_workflow_ref&&p.job_workflow_ref!==workflow)||!['push','schedule','workflow_dispatch'].includes(p.event_name))
    return res.status(404).end()
 }catch{return res.status(404).end()}
 let db
 try{
  db=await database()
  const {day,part}=req.query
  if(day===undefined){
   const rows=await db`select to_char(day,'YYYY-MM-DD') as day,octet_length(payload) as size,encode(sha256(payload),'hex') as hash from rm_hanoi_v1.daily_v1 order by day`
   return res.json({rows,chunk})
  }
  if(typeof day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(day)||typeof part!=='string'||!/^\d{1,4}$/.test(part))
   return res.status(400).end()
  const [row]=await db`select payload from rm_hanoi_v1.daily_v1 where day=${day}::date`
  if(!row||Number(part)*chunk>=row.payload.length)return res.status(404).end()
  // Validate the original GCM authentication tag before releasing ciphertext.
  openBackup(row.payload)
  res.setHeader('Content-Type','application/octet-stream')
  res.setHeader('X-Archive-SHA256',digest(row.payload))
  return res.end(row.payload.subarray(Number(part)*chunk,(Number(part)+1)*chunk))
 }catch{return res.status(503).end()}finally{await db?.end()}
}
