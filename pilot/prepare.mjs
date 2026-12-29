import fs from 'node:fs';
for(const file of ['api/pilot.js','public/app.js','lib/archive.js','lib/room.js','verify.mjs']){
 fs.mkdirSync('.original/'+file.split('/').slice(0,-1).join('/'),{recursive:true});
 fs.copyFileSync(file,'.original/'+file);
}
function edit(path,before,after){
 const src=fs.readFileSync(path,'utf8');
 if(src.split(before).length!==2)throw Error('Unexpected source '+path+' '+before.slice(0,18));
 fs.writeFileSync(path,src.replace(before,()=>after));
}
for(const path of ['api/pilot.js','lib/archive.js','lib/room.js','verify.mjs']){
 edit(path,'@vercel/blob',path==='verify.mjs'?'./lib/backend.js':path.startsWith('api/')?'../lib/backend.js':'./backend.js');
}
edit('api/pilot.js','webp;base64,UklGR',"(?:webp;base64,UklGR|jpeg;base64,\\/9j\\/)");
// Avatar encoding lives in public/app.js. Keep the client identical to the reviewed source.

edit('verify.mjs','  await run(',`  if (action==='join'&&expected===200) globalThis.testJoin??=structuredClone(params);
  await run(`);
fs.appendFileSync('verify.mjs',"\nif(globalThis.testJoin){const {writeFileSync}=await import('node:fs');writeFileSync('sample.json',JSON.stringify(globalThis.testJoin));}\n");
