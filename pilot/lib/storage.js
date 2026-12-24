// Only server-selected paths are accepted. Build checks never touch real stores.
const checks = new Map();
let pool;
export class Conflict extends Error {}
async function sqlClient() {
  if (process.env.PILOT_STORAGE !== 'postgres') throw Error('Invalid PILOT_STORAGE');
  pool ??= import('./database.js').then(m => m.database()).catch(error => {
    pool = undefined;
    throw error;
  });
  return pool;
}
const legacy = () => (process.env.PILOT_STORAGE ?? 'blob') === 'blob';
export function clearCheck(path) {
  if (!path.startsWith('checks/')) throw Error('Invalid check path');
  checks.delete(path);
}
export async function readState(path) {
  if (path.startsWith('checks/')) return checks.get(path);
  if (legacy()) {
    const {get} = await import('@vercel/blob');
    const old = await get(path, {access:'private',useCache:false,headers:{'Accept-Encoding':'identity'}});
    if (!old) return;
    if (!old.blob.etag) throw Error('Missing ETag');
    return {version:old.blob.etag, body:await new Response(old.stream).text()};
  }
  const sql = await sqlClient();
  const [row] = await sql`select version, body from roommate_private.state where name=${path}`;
  if (!row) throw Error('Storage migration incomplete');
  return row;
}
export async function writeState(path, body, version) {
  if (path.startsWith('checks/')) {
    if (checks.get(path)?.version !== version) throw new Conflict();
    checks.set(path, {version:(version ?? 0)+1, body});
    return;
  }
  if (legacy()) {
    const {put,BlobPreconditionFailedError} = await import('@vercel/blob');
    try {
      await put(path, body, {access:'private',contentType:'application/json',addRandomSuffix:false,
        ...(version ? {allowOverwrite:true,ifMatch:version} : {})});
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError) throw new Conflict();
      if (e instanceof TypeError && (await readState(path))?.body === body) return;
      throw e;
    }
    return;
  }
  const sql = await sqlClient();
  const rows = await sql`update roommate_private.state set body=${body},version=version+1
    where name=${path} and version=${version} returning version`;
  if (!rows.length) throw new Conflict();
}
