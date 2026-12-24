// Run once while writes are stopped. Never overwrite a previous import.
import {readState} from './lib/storage.js';
import {database} from './lib/database.js';
import {readFile} from 'node:fs/promises';
if (process.env.PILOT_STORAGE !== 'blob' || process.argv[2] !== '--import-frozen')
  throw Error('See STORAGE.md before importing');
const name = 'pilot-v1.json';
const archive = name+'.reports.json';
const directory = process.argv[3];
async function load(key) {
  const body = directory ? await readFile(directory+'/'+key,'utf8') : (await readState(key))?.body;
  if (!body && key===archive && !directory && body===undefined) return '[]';
  if (!body || !Array.isArray(JSON.parse(body))) throw Error('Invalid source: '+key);
  return body;
}
const members = await load(name);
const reports = await load(archive);
const users = JSON.parse(members);
if (!users.length || users.some(u=>!u?.id || !u.p) || new Set(users.map(u=>u.id)).size!==users.length)
  throw Error('Check member backup before importing');
const db = await database();
try {
  await db.begin(async sql=>{
    await sql`create schema if not exists roommate_private`;
    await sql`revoke all on schema roommate_private from public, anon, authenticated`;
    await sql`create table roommate_private.state (
      name text primary key, version bigint not null default 1, body text not null)`;
    await sql`revoke all on roommate_private.state from public, anon, authenticated`;
    await sql`alter table roommate_private.state enable row level security`;
    for(const [key,body] of [[name,members],[archive,reports]]) {
      const [saved] = await sql`insert into roommate_private.state(name,body) values(${key},${body}) returning body`;
      if(saved.body!==body) throw Error('Verification failed');
    }
  });
  console.log('Imported and verified members:',users.length);
} finally { await db.end(); }
