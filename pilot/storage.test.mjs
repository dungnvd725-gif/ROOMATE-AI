import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {readState,writeState,Conflict,clearCheck} from './lib/storage.js';

test('reject stale writes, isolate checks',async()=>{
  const key='checks/test';
  await writeState(key,'[]');
  const {version}=await readState(key);
  await writeState(key,'[1]',version);
  await assert.rejects(writeState(key,'[2]',version),Conflict);
  assert.equal((await readState(key)).body,'[1]');
  clearCheck(key);
  assert.throws(()=>clearCheck('pilot-v1.json'));
});

test('unsupported WebP, oversized JPEG, and cleanup',async()=>{
  const code=await readFile(new URL('./public/app.js',import.meta.url),'utf8');
  let closed=false;
  const canvas={
    getContext:()=>({drawImage(){},fillRect(){}}),
    toDataURL(type){
      if(type==='image/webp')return 'data:image/png;base64,AAAA';
      return 'data:image/jpeg;base64,/9j/'+(this.width>176?'a'.repeat(20000):'2Q==');
    }
  };
  const encode=runInNewContext('('+code.slice(code.indexOf('async function photo(file)'),code.indexOf('document.addEventListener("submit"',code.indexOf('async function photo(file)')))+')',{
    document:{createElement:()=>canvas},
    createImageBitmap:async()=>({width:2000,height:3000,close(){closed=true}})
  });
  assert.equal(await encode({size:5000000}),'data:image/jpeg;base64,/9j/2Q==');
  assert.ok(closed);
  await assert.rejects(encode({size:10000001}),/10 MB/);
});
