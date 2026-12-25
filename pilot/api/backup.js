import {capacity} from '../lib/capacity.js'
import {database} from '../lib/database.js'
import {backup} from '../lib/daily.js'
import {get,put} from '@vercel/blob'

export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 const key=process.env.CRON_SECRET
 if(!key||process.env.VERCEL_ENV!=='production'||req.method!=='GET'||req.headers.authorization!=='Bearer '+key)
  return res.status(404).end()
 let db,ok=false
 try{
  db=await database()
  await backup(db,{get,put})
  ok=true
 }catch{
  console.error('RM_DAILY_FAILED')
 }finally{if(db){await capacity(db);await db.end()}}
 res.status(ok?204:503).end()
}
