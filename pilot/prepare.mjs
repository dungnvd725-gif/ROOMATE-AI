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
edit('public/app.js',"async function photo(file) {\n  if (file.size > 10000000) throw Error(\"Chọn ảnh nhỏ hơn 10 MB.\");\n  const img = await createImageBitmap(file),\n    size = Math.min(img.width, img.height),\n    c = document.createElement(\"canvas\");\n  c.width = c.height = 220;\n  c.getContext(\"2d\").drawImage(\n    img,\n    (img.width - size) / 2,\n    (img.height - size) / 2,\n    size,\n    size,\n    0,\n    0,\n    220,\n    220,\n  );\n  img.close();\n  for (let q of [0.82, 0.64, 0.45, 0.28]) {\n    const v = c.toDataURL(\"image/webp\", q);\n    if (v.startsWith(\"data:image/webp\") && v.length < 20000) return v;\n  }\n  throw Error(\"Không thể nén ảnh. Hãy thử ảnh khác hoặc bỏ ảnh.\");\n}","async function photo(file) {\n  if (file.size > 10000000) throw Error(\"Chọn ảnh nhỏ hơn 10 MB.\");\n  let img;\n  try {\n    img = await createImageBitmap(file);\n  } catch {\n    const src = await new Promise((resolve,reject)=>{\n      const reader = new FileReader();\n      reader.onload = () => resolve(reader.result);\n      reader.onerror = () => reject(reader.error);\n      reader.readAsDataURL(file);\n    });\n    img = new Image();\n    img.src = src;\n    await img.decode();\n  }\n  const size = Math.min(img.width,img.height);\n  const canvas = document.createElement(\"canvas\");\n  try {\n    for (const edge of [220,176,128,96]) {\n      canvas.width = canvas.height = edge;\n      const ctx = canvas.getContext(\"2d\");\n      ctx.fillStyle = \"#fff\";\n      ctx.fillRect(0,0,edge,edge);\n      ctx.drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,edge,edge);\n      for (const type of [\"image/webp\",\"image/jpeg\"]) {\n        for (const q of [0.82,0.64,0.45,0.28]) {\n          let value;\n          try { value = canvas.toDataURL(type,q); } catch { break; }\n          if (!value.startsWith(\"data:\"+type+\";base64,\")) break;\n          if (value.length < 20000) return value;\n        }\n      }\n    }\n  } finally {\n    img.close?.();\n    canvas.width = canvas.height = 0;\n  }\n  throw Error(\"Không thể nén ảnh. Hãy thử ảnh khác hoặc bỏ ảnh.\");\n}");

edit('verify.mjs','  await run(',`  if (action==='join'&&expected===200) globalThis.testJoin??=structuredClone(params);
  await run(`);
fs.appendFileSync('verify.mjs',"\nif(globalThis.testJoin){const {writeFileSync}=await import('node:fs');writeFileSync('sample.json',JSON.stringify(globalThis.testJoin));}\n");
