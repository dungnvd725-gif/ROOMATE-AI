import {database} from '../lib/database.js'
import {backup} from '../lib/daily.js'
import {get,put} from '@vercel/blob'

export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 const key=process.env.CRON_SECRET
 if(!key||process.env.VERCEL_ENV!=='production'||req.method!=='GET'||req.headers.authorization!=='Bearer '+key)
  return res.status(404).end()
 let db
 try{
  db=await database()
  await backup(db,{get,put})
  res.status(204).end()
 }catch{
  console.error('RM_DAILY_FAILED')
  res.status(503).end()
 }finally{await db?.end()}
}
