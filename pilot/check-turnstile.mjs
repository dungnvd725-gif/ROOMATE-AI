import assert from 'node:assert/strict';
import { verifyChallenge, publicKey } from './lib/turnstile.js';
process.env.TURNSTILE_SECRET_KEY='fake';
assert.equal(publicKey(),'0x4AAAAAAG7kGFDEiRrDzsDd');
const good={success:true,hostname:'roommatematch-hanoi.vercel.app',action:'join'};
let result=good;
global.fetch=async (url,opts)=>{
 assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');
 const data=JSON.parse(opts.body);assert.equal(data.response,'token');
 assert.equal(data.secret,'fake');
 return Response.json(result);
};
await verifyChallenge('login');
await verifyChallenge('join','token');
await assert.rejects(verifyChallenge('recover','token'),{status:403});
for (const value of [undefined, '', 'a'.repeat(2049), {}]) await assert.rejects(verifyChallenge('join',value),{status:403});
for (const patch of [{success:false},{hostname:'example.org'},{action:'login'}]){
 result={...good,...patch};
 await assert.rejects(verifyChallenge('join','token'),{status:403});
}
result={...good,action:'recover'};
await verifyChallenge('recover','token');
let keys=[];
global.fetch=async(_,o)=>{
 const body=o.body.startsWith('{')?JSON.parse(o.body):Object.fromEntries(new URLSearchParams(o.body));
 keys.push(body.idempotency_key);
 if(keys.length===1)throw Error();
 if(keys.length===2)return Response.json({'error-codes':['internal-error']},{status:502});
 return Response.json(good);
};
await verifyChallenge('join','token');
assert.equal(keys.length,3);assert(keys[0]&&new Set(keys).size===1);
global.fetch=async()=>{throw Error()};
await assert.rejects(verifyChallenge('join','token'),{status:503});
console.log('Turnstile checks OK');

import { mountChallenge, challengeToken, clearChallenge } from './public/turnstile.js';
let cfg, key='test';
global.window={turnstile:{render(el,options){cfg=options;return 'id'},remove(){}}};
global.document={createElement:()=>({children:[{},{},{}],remove(){},scrollIntoView(){},isConnected:true})};
global.fetch=async()=>Response.json({turnstile:key});
for (const id of ['join','recover']){
  const form={id,querySelector:()=>({append(){},before(){}})};
  await mountChallenge(form);
  assert.equal(cfg.action,id);
  assert.throws(()=>challengeToken(form));
  cfg.callback('token');
  assert.equal(challengeToken(form),'token');
  cfg['expired-callback']();
  assert.throws(()=>challengeToken(form));
  clearChallenge();
}
key=null;
const disabled={id:'recover',querySelector:()=>({before(){}})};
await mountChallenge(disabled);
assert.equal(challengeToken(disabled),undefined);
console.log('Widget lifecycle OK');
