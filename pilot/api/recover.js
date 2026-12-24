import {mergeOnce} from '../lib/merge.js';
import {database} from '../lib/database.js';
import {ensureReady} from '../lib/recover.js';
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 if(process.env.VERCEL_ENV!=='production'||req.method!=='GET'||req.headers['user-agent']!=='vercel-cron/1.0')return res.status(404).end();
 const db=await database();
 try {if(await ensureReady(db)){await mergeOnce(db);res.status(204).end()}else res.status(202).end()}catch{console.warn("RECOVERY_RETRY");res.status(503).end()}finally{await db.end()}
}