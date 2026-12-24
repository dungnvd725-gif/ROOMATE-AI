import { defaults, fullScore, prompts } from "./public/model.js";
// Integration test in a new, isolated private object. Never read or write the member database.
import { run } from "./api/pilot.js";
import { get, del } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import {parseSearch, fits, suggestions} from './public/search.js'
for(const amount of ['2.500.000đ','2tr5','2,5 triệu','dưới 3tr','2500000']){
  assert.equal(parseSearch(amount).result.budget,'4')
}
assert.equal(parseSearch('Nam Từ Liêm').result.area,'5')
assert.equal(parseSearch('PTIT 21 tuổi 2tr5').result.age,'21')
assert.equal(parseSearch('PTIT 21 tuổi 2tr5').result.school,'0')
assert.equal(suggestions('cau gi',false)[0].label,'Cầu Giấy')
assert.ok(parseSearch('HUST',false).error)
assert.ok(parseSearch('17 tuổi').error)
assert.ok(parseSearch('Hà Đông Tây Hồ').error)
const combined=parseSearch('Nữ Cầu Giấy dưới 3 triệu không hút thuốc').result
assert.deepEqual(combined,{gender:'0',area:'0',budget:'4',smoke:'0'})
assert.ok(fits({gender:0,area:0,budget:4,smoke:0},combined))
assert.ok(!fits({gender:0,area:0,budget:5,smoke:0},combined))
console.log('QUICK_SEARCH_OK')
const file = "checks/" + randomUUID() + ".json";
const a = {},
  b = {};
async function call(client, action, params = {}, expected = 200) {
  let status = 200,
    result;
  const res = {
    status(s) {
      status = s;
      return this;
    },
    setHeader(k, v) {
      if (k === "Set-Cookie") client.cookie = v.split(";")[0];
    },
    json(d) {
      result = d;
    },
  };
  await run(
    {
      method: "POST",
      headers: { "content-type": "application/json", ...client },
      body: { action, ...params },
    },
    res,
    file,
  );
  assert.equal(status, expected, action + " status " + status);
  return result;
}
const pass = randomUUID();
const data = {
  name: "Test",
  consent: true,
  terms: true,
  matchConsent: true,
  revision:"2026-12-22",
  age: 24,
  gender: 1,
  area: 0,
  budget: 4,
  noise: 0,
  smoke: 0,
  sleep: 1,
  guest: 0,
  clean: 1,
  bio: "",
  pass,
};
const upgraded = {
  ...data,
  extra: {
    ...defaults(data),
    min: 2,
    move: "2027-03-01",
    answers: { quiet: 1, expenses: 2 },
  },
};
import {points,distance} from './public/campus.js';
import {guidesByArea} from './public/places.js';
import {areas} from './public/model.js';
for(const [i,[label]] of points.entries()){
  assert(/^(Trường Đại học|Đại học|Học viện) /.test(label))
  for(let j=0;j<points.length;j++){
    assert.equal(distance(i,j),distance(j,i))
    assert(i===j?distance(i,j)===0:distance(i,j)>0)
  }
}
assert(distance(2,3)>0.26&&distance(2,3)<0.28)
assert(distance(4,15)>5&&distance(4,15)<5.6)
assert.equal(distance(0,0),0);assert(distance(0,1)>0.3&&distance(0,1)<1.2);
assert.equal(guidesByArea.length,areas.length);
assert(fullScore(upgraded,{...upgraded,area:1}).canInvite);
assert(!fullScore({...upgraded,smoke:1},{...upgraded,extra:{...upgraded.extra,noSmoking:true}}).canInvite);
assert(!fullScore(upgraded,{...upgraded,extra:{...upgraded.extra,preferred:1}}).canInvite);
assert(!fullScore({...upgraded,extra:{...upgraded.extra,noPets:true}},{...upgraded,extra:{...upgraded.extra,habits:{...upgraded.extra.habits,pets:5}}}).canInvite);
console.log("DISCOVERY_OK");
assert.equal(prompts.length, 36);
assert(fullScore(upgraded, upgraded).eligible);
assert.equal(fullScore(upgraded, upgraded).lifestyle.aligned, 2);
for (const bad of [
  { area: 1 },
  { budget: 1 },
  { extra: { ...upgraded.extra, move: "2027-05-01" } },
  { extra: { ...upgraded.extra, preferred: 1 } },
  {
    extra: {
      ...upgraded.extra,
      tolerances: {
        sleep: [5, 5],
        guests: [5, 5],
        pets: [5, 5],
        clean: [5, 5],
      },
    },
  },
]) {
  const other = { ...upgraded, ...bad };
  const m = fullScore(upgraded, other);
  assert(!m.eligible);
  assert.equal(m.score, fullScore(other, upgraded).score);
}
assert(
  !fullScore(
    { ...upgraded, smoke: 1 },
    { ...upgraded, extra: { ...upgraded.extra, noSmoking: true } },
  ).eligible,
);
assert(
  !fullScore(
    {
      ...upgraded,
      extra: {
        ...upgraded.extra,
        habits: { ...upgraded.extra.habits, pets: 5 },
      },
    },
    { ...upgraded, extra: { ...upgraded.extra, noPets: true } },
  ).eligible,
);
console.log("SCORING_OK");
try {
  await call(a,"join",{...upgraded,profileForm:2,extra:{...upgraded.extra,housing:'ready'},login:"test01@example.com"},400);
  for(const housing of ['', 'invalid'])await call({"x-real-ip":"192.0.2.12"},"join",{...upgraded,profileForm:2,extra:{...upgraded.extra,housing,answers:{quiet:1,expenses:2,chores:1}},login:"test01@example.com"},400);
  await call(a,"join",{ ...upgraded, login:"test01@example.com",matchConsent:false },400);
  const visit='abc1'.repeat(8)
  const browser={origin:'https://test.invalid',host:'test.invalid'}
  assert((await call(browser,'traffic',{visit,guest:true,clicks:3,joined:true})).ok)
  const initial = await call(a, "join", {
    traffic:{visit,guest:true,clicks:4},
    ...upgraded,profileForm:2, extra:{...upgraded.extra,housing:'seeking',answers:{...upgraded.extra.answers,chores:1},zone:"Mai Dịch"},
    login: "test01@example.com",
  });
  assert.equal(initial.me.extra.housing,'seeking')
  const tracked=await get(file+'.traffic.json',{access:'private',useCache:false,headers:{'Accept-Encoding':'identity'}})
  const totals=Object.values((await new Response(tracked.stream).json()).days)[0]
  assert.equal(totals.opens,1)
  assert.equal(totals.joined,1)
  assert.equal(totals.clicks,4)
  const first = (await call(b, "join", { ...data, extra:{...defaults(data),housing:"ready"},login: "test02" })).people[0];
  await call(b,"stats",{admin:true},403);
  await call(b,"overview",{admin:true},403);
  await call(b,"archives",{},403);
  assert.equal((await call(a,"update",{...upgraded,profileVersion:0})).profileVersion,1);
  assert.equal((await call(a,"read")).me.extra.zone,"Mai Dịch")
  await call(a,"update",{...upgraded,extra:{...upgraded.extra,zone:"Văn Quán"},profileVersion:1},400)
  await call(a,"update",{...upgraded,profileVersion:0},409);
  for(const op of ['hide','restore','limit','allow'])await call(b,"moderate",{op,to:first.id,reason:"Spam"},403);
  await call(b,"moderate",{op:"lock",to:first.id,reason:"Spam"},403);
  await call(b,"flag",{to:first.id,reason:"Spam"});
  await call(b,"flag",{to:first.id,reason:"Spam"},400);
  await call(b,"signal",{kind:"search",filters:["area"],area:0});
  assert(!first.key && !first.login && !first.session);
  assert(!first.recovery && !first.device && !first.challenge);
  assert((await call(b, "save", { to: first.id })).people[0].saved);
  await call(b, "invite", { to: first.id });
  const second = (await call(a, "read")).people[0];
  assert(second.received && second.postedAt>0);
  await call(a, "message", { to: second.id, text: "Hello" }, 400);
  await call(a,"house",{to:second.id,op:"add",title:"Test",who:"self",rev:0},400);
  await call(a, "invite", { to: second.id });
  await call(b, "message", { to: first.id, text: "Hello" });
  await call(a, "agreement", { version: 0, text: "Chia đôi", to: second.id });
  assert(
    (await call(b, "agree", { version: 1, to: first.id })).people[0].note.both,
  );
  const pulse=JSON.stringify([[second.id,true,true,(await call(a,"read")).people[0].messages.at(-1).at,0,1,true]]);
  assert.equal((await call(a,"read",{pulse})).unchanged,true);
  assert.equal((await call(a,"read",{pulse:"[]"})).people[0].messages.at(-1).text,"Hello");
  const task={to:first.id,op:"add",title:"Dọn bếp",who:"self",rev:0};
  assert((await call(b,"house",task)).people[0].note.both);
  await call(b,"house",task,409);
  const updated=(await call(a,"house",{to:second.id,op:"toggle",index:0,rev:1})).people[0].note;
  assert(updated.tasks[0].done && updated.both);
  assert(!(await call(b,"agreement",{to:first.id,version:1,text:"Bản mới"})).people[0].note.both);
  await call(a,"agree",{to:second.id,version:1},409);
  assert.equal((await call(a,"house",{to:second.id,op:"remove",index:0,rev:2})).people[0].note.tasks.length,0);
  const cost={to:second.id,rev:3,op:"expense",title:"Điện",day:"2025-01-01",amount:350000,kind:"split"};
  await call(a,"house",{...cost,day:"2025-02-29"},400);
  await call(a,"house",{...cost,amount:0},400);
  assert.equal((await call(a,"house",cost)).people[0].note.ledger[0].confirmed,false);
  const approval={op:"confirmCost",index:0,rev:4};
  await call(a,"house",{...approval,to:second.id},400);
  assert.equal((await call(b,"house",{...approval,to:first.id})).people[0].note.ledger[0].confirmed,true);
  await call(a,"house",{...approval,op:"cancelCost",rev:5,to:second.id},400);
  assert.equal((await call(a,"read")).people[0].note.ledger[0].amount,350000);
  const moved={op:"moveIn",value:true};
  assert.equal((await call(a,"house",{...moved,to:second.id,rev:5})).people[0].note.livingTogether,false);
  assert.equal((await call(b,"house",{...moved,to:first.id,rev:6})).people[0].note.livingTogether,true);
  assert.equal((await call(b,"house",{...moved,to:first.id,value:false,rev:7})).people[0].note.livingTogether,false);
  console.log("SHARED_LEDGER_OK")
  const saved=await call(b,"saveSearch",{criteria:{area:"0",zone:"Mai Dịch",smoke:"1",photo:"on",school:"0",home:"1",score:"2",age:"21",pets:"1"}})
  assert.equal(saved.searches.length,1)
  assert.equal(saved.searches[0].criteria.zone,"Mai Dịch")
  assert.equal(saved.searches[0].criteria.age,"21")
  await call(b,"saveSearch",{criteria:{score:"5"}},400)
  assert(!saved.people[0].permissions && !saved.people[0].searches)
  assert.equal((await call(a,"read")).searches.length,0)
  assert.equal((await call(b,"removeSearch",{searchId:saved.searches[0].id})).searches.length,0)
  const samplePhoto='data:image/jpeg;base64,/9j/4AAQSkZJRgABAgAAAQABAAD//gAQTGF2YzYxLjE5LjEwMQD/2wBDAAgEBAQEBAUFBQUFBQYGBgYGBgYGBgYGBgYHBwcICAgHBwcGBgcHCAgICAkJCQgICAgJCQoKCgwMCwsODg4RERT/xABMAAEBAAAAAAAAAAAAAAAAAAAABwEBAQAAAAAAAAAAAAAAAAAABQcQAQAAAAAAAAAAAAAAAAAAAAARAQAAAAAAAAAAAAAAAAAAAAD/wAARCAAQABADASIAAhEAAxEA/9oADAMBAAIRAxEAPwCOAL+Lf//Z';
  const sampleVideo='data:video/mp4;base64,AAAAHGZ0eXBpc29tAAACAGlzb21pc28ybXA0MQAAAAhmcmVlAAAAHG1kYXQAAAGzABAHAAABthBgUYKhtgeAWgAAA0Btb292AAAAbG12aGQAAAAAAAAAAAAAAAAAAAPoAAAAKAABAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAACa3RyYWsAAABcdGtoZAAAAAMAAAAAAAAAAAAAAAEAAAAAAAAAKAAAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAEAAAAAAEAAAABAAAAAAACRlZHRzAAAAHGVsc3QAAAAAAAAAAQAAACgAAAAAAAEAAAAAAeNtZGlhAAAAIG1kaGQAAAAAAAAAAAAAAAAAADIAAAACAFXEAAAAAAAtaGRscgAAAAAAAAAAdmlkZQAAAAAAAAAAAAAAAFZpZGVvSGFuZGxlcgAAAAGObWluZgAAABR2bWhkAAAAAQAAAAAAAAAAAAAAJGRpbmYAAAAcZHJlZgAAAAAAAAABAAAADHVybCAAAAABAAABTnN0YmwAAADqc3RzZAAAAAAAAAABAAAA2m1wNHYAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAEAAQAEgAAABIAAAAAAAAAAETTGF2YzYxLjE5LjEwMSBtcGVnNAAAAAAAAAAAAAAAAAAY//8AAABgZXNkcwAAAAADgICATwABAASAgIBBIBEAAAAAAw1AAAAPoAWAgIAvAAABsAEAAAG1iRMAAAEAAAABIADEjYgAzQCEAhRjAAABskxhdmM2MS4xOS4xMDEGgICAAQIAAAAQcGFzcAAAAAEAAAABAAAAFGJ0cnQAAAAAAAMNQAAAD6AAAAAYc3R0cwAAAAAAAAABAAAAAQAAAgAAAAAcc3RzYwAAAAAAAAABAAAAAQAAAAEAAAABAAAAFHN0c3oAAAAAAAAAFAAAAAEAAAAUc3RjbwAAAAAAAAABAAAALAAAAGF1ZHRhAAAAWW1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBsAAAAAAAAAAAAAAAALGlsc3QAAAAkqXRvbwAAABxkYXRhAAAAAQAAAABMYXZmNjEuNy4xMDM=';
  const post={version:null,description:'Gần trường',price:2300000,size:24,slots:1,area:0,amenities:[1,2],files:[...Array(10).fill(samplePhoto),sampleVideo]};
  await call(a,'room',{...post,files:['data:text/html;base64,YQ==']},400);
  const published=(await call(a,'room',post)).me.room;
  assert.equal(published.count,10);assert.deepEqual(published.amenities,[1,2]);
  assert(published.video);
  const album={to:first.id,version:published.version};
  const otherView=(await call(b,'read')).people[0];
  assert(fits(otherView,{room:'on'}));assert.equal(otherView.extra.housing,undefined);
  assert(!otherView.album&&!otherView.room.files);
  assert.deepEqual((await call(b,'album',album)).files,post.files);
  await call(a,'room',post,409);
  await call({},'album',album,401);
  await call(b,'flash',{to:first.id,consent:false},400);
  assert.equal((await call(b,'flash',{to:first.id,consent:true})).source,"local");
  const revision=data.revision
  assert.equal((await call(a,"privacy",{paused:true,revision})).people.length,0)
  assert.equal((await call(b,"read")).people.length,0)
  await call(b,'album',album,404);
  await call(b,'flash',{to:first.id,consent:true},400);
  await call(b,"message",{to:first.id,text:"Hello"},400)
  assert.equal((await call(a,"privacy",{paused:false,revision})).people.length,1)
  await call(a, "logout");
  await call(a, "login", { login: "test01@example.com", pass });
  assert.equal((await call(a, "read")).people[0].messages[0].text, "Hello");
  await call(b, "block", { to: first.id });
  assert.equal((await call(a, "read")).people.length, 0);
  await call(b,'album',album,404);
  await call(b,'flash',{to:first.id,consent:true},400);
  assert.equal((await call(a,'room',{remove:true,version:published.version})).me.room,undefined);
  await call(a,'album',{to:'self',version:published.version},404);
  console.log('ROOM_PRIVACY_OK');
  const change = {
    login: "test01@example.com",
    pass: randomUUID(),
    code: initial.recovery,
  };
  assert((await call(a, "recover", change)).recovery !== initial.recovery);
  await call(a, "recover", change, 400);
  await call(a, "delete", { pass: change.pass });
  await call(b, "delete", { pass });
  console.log("PILOT_STORAGE_OK");
} finally {
  await del([file,file+".traffic.json"]);
}

// Verify the Singapore transaction pooler without reading member data.
if (process.env.SUPABASE_DB_PASSWORD) {
  const { database } = await import("./lib/database.js");
  const sql = await database();
  try {
    const [row] = await sql.begin("read only", tx =>
      tx`select current_database() = 'postgres' and current_setting('transaction_read_only') = 'on' as ok`
    );
    assert.equal(row.ok, true);
    console.log("SUPABASE_READ_ONLY_OK");
  } catch (err) {
    const code = String(err.code || "UNKNOWN");
    throw Error("SUPABASE_CHECK_FAILED " + (/^[A-Z0-9_]+$/.test(code) ? code : "UNKNOWN"));
  } finally {
    await sql.end({ timeout: 2 });
  }
} else if (process.env.VERCEL_ENV === "production") {
  throw Error("Missing database password");
}

{
  const {stats,invite,allowed,grant}=await import("./lib/stats.js");
  const members=["a","b","c"].map(id=>({id,p:{},sent:[],blocked:[],messages:[]}));
  const [x,y,z]=members;
  invite(x,y);invite(x,y);invite(x,z);
  assert.equal(stats(members).senders,1);
  assert.equal(stats(members).pending,2);
  invite(y,x);
  assert.equal(stats(members).invitations,2);
  assert.equal(stats(members).accepted,1);
  assert.equal(stats(members).active,1);
  x.sent=["c"];y.sent=[];
  invite(y,x);invite(x,y);
  assert.equal(stats(members).pairs,1);
  assert.equal(stats(members).accepted,2);
  x.blocked.push("b");
  assert.equal(stats(members).active,0);
  x.googleSub="unit";x.session="test";
  grant(x,{sub:"unit",email:"other@example.com"});
  assert(!allowed(x));
  x.adminSession=x.session;
  assert(allowed(x));
  grant(x,null);
  assert(!allowed(x));
  console.log("STATS_OK");
}

{
 const {report,invite,track,prune}=await import('./lib/stats.js');
 const [x,y,z]=['a','b','c'].map(id=>({id,p:{area:0,budget:3,sleep:1},sent:[],messages:[],blocked:[]}));
 const t=Date.parse('2026-12-23T16:59:00Z'),next=t+120000;
 x.joinedAt=t;
 invite(x,y,t);invite(x,z,t);invite(y,x,next);
 track(x,y,"messages",next);
 const r=report([x,y,z],7,next);
 assert.equal(r.daily.length,3);
 assert.equal(r.current.senders,1);
 assert.equal(r.current.sent,2);
 assert.equal(r.current.accepted,1);
 assert.equal(r.daily[1].accepted,1);
 assert.equal(r.daily[2].pairs,1);
 assert.equal(r.current.messages,1);
 assert.equal(r.current.joined,1);
 assert.equal(r.areas[0],3);
 assert.equal(report([x,y,z],1,next).current.sent,0);
 prune([x,y,z],next+86400000*61);
 assert.deepEqual(x.activity.b.days,{});
 assert.equal(report([x,y,z],30,next+86400000*61).all.invitations,2);
 console.log("REPORT_OK");
}

{
 const {overview,moderate,record,flag}=await import('./lib/admin.js');
 const now=Date.parse("2026-12-24T03:00:00Z");
 const check=(ok,msg)=>assert(ok,msg);
 const users=['aa','bb'].map(id=>({id,p:{name:id,area:0,budget:3,sleep:1},sent:[],messages:[],blocked:[],session:'private',login:'hidden@example.com'}));
 const [owner,target]=users;
 record(target,'signal',{kind:'search',filters:['area','age'],area:0},now);
 record(target,'signal',{kind:'map'},now-86400000);
 record(target,'signal',{kind:'map'},now);
 record(owner,'signal',{kind:'map'},now);
 record(owner,'message',{text:'private'},now);
 flag(owner,target,{reason:'Spam'},now,check);
 const first=overview(users,owner,{from:'2026-12-23',until:'2026-12-24'},now,check);
 assert.equal(first.s.daily.length,2);
 assert.equal(first.areas[0],1);
 assert.deepEqual(first.usage.features.map,{people:2,events:3});
 assert.equal(first.usage.features.message.people,1);
 assert.deepEqual(first.usage.frequency,[1,1,0,0]);
 assert.deepEqual(first.usage.windows,[2,null,null]);
 assert.equal(first.usage.days[1].events,4);
 assert.equal(first.flags.length,1);
 assert(!JSON.stringify(first).includes('private')&&!JSON.stringify(first).includes('hidden@example.com'));
 assert.throws(()=>moderate(users,owner,{op:'lock',reason:'Spam',to:'aa'},now,check));
 for(const op of ['lock','unlock','resolve']){
   moderate(users,owner,{op,reason:'Spam',to:'bb',by:'aa',at:now},now,check);
   assert.equal(target.session,null);
   assert.equal(target.locked,op==='lock');
 }
 assert(target.flags[0].closed);
 assert.equal(target.audit.length,3);
 const {visible}=await import('./lib/room.js')
 owner.sent=['bb'];target.sent=['aa']
 for(const op of ['hide','limit','allow','restore']){
   moderate(users,owner,{op,reason:'Spam',to:'bb'},now,check)
   assert.equal(visible(target,owner),op==='restore')
   assert.equal(!!target.inviteLimited,op==='limit')
   assert.throws(()=>moderate(users,owner,{op,reason:'Spam',to:'bb'},now,check))
 }
 assert.equal(target.audit.length,7)
 assert.throws(()=>moderate(users,owner,{op:'hide',reason:'Spam',to:'aa'},now,check))
 console.log("ADMIN_OK");
}

{
 const {snapshot,readArchive,interval}=await import('./lib/archive.js');
 const key='checks/'+randomUUID()+'.json';
 const users=[{id:'test',login:'private',p:{area:0,budget:2,sleep:1,name:'test person'},sent:[],blocked:[],messages:[{text:'private'}]}];
 const now=Date.now();
 try{
  await snapshot(users,now,key);
  assert.equal(await snapshot(users,now+100,key),now);
  await snapshot(users,now+interval+1,key);
  const {items}=await readArchive(key);
  assert.equal(items.length,2);
  assert.equal(items[0].all.members,1);
  assert(!JSON.stringify(items).includes('private'));
  console.log('ARCHIVE_OK');
 }finally{await del(key)}
}

import {train,compareFit} from './public/fit.js'
{
 const samples=[1,1,0,0].map(y=>({y,x:[0,y?1:-1,0,0]}))
 assert.equal(train(samples.slice(1)),null)
 assert.equal(train(samples.map(s=>({...s,y:1}))),null)
 const model=train(samples)
 const good={score:80,eligible:true,canInvite:true,parts:{habits:100}}
 const poor={...good,parts:{habits:0}}
 assert(compareFit(good,poor,model)<0)
 assert(compareFit({...good,eligible:false},poor,model)>0)
 assert(model.adjust(good)<=6)
 assert(Math.abs(model.adjust(good))<=2.4)
 console.log('FIT_RANKING_OK')
}

import {analyze} from './public/pair.js'
{
 const common={budget:4,sleep:1}
 const left={...common,extra:defaults(common)}
 const right={budget:6,extra:defaults({...common,sleep:2})}
 right.extra.min=5
 const pair=analyze(left,right)
 assert(pair.clustered&&pair.lo>pair.hi)
 assert.equal(pair.different[0].topic,'Giờ ngủ')
 assert(!analyze(common,common).clustered)
 assert.deepEqual(analyze(right,left).shared.map(i=>i.topic),pair.shared.map(i=>i.topic))
 console.log('PAIR_ANALYSIS_OK')
}
import {duration,waits} from './public/duration.js'
import {flash,reserve,topics,freeKey,localAdvice} from './lib/flash.js'
{
 assert.equal(duration(32317*60000),'22 ngày 10 giờ 37 phút')
 assert.equal(duration(0),'Dưới 1 phút')
 assert.equal(waits([{delay:null}]).average,null)
 assert.deepEqual(waits([1,3,5,11].map(delay=>({delay}))),{n:4,average:5,median:4,within:4})
 assert.equal(waits([{delay:86400001}]).within,0)
 const facts=topics({...upgraded,name:'DO_NOT_SEND',bio:'DO_NOT_SEND'},data)
 assert(!JSON.stringify(facts).includes('DO_NOT_SEND'))
 const member={}
 const today=Date.now()
 for(let i=0;i<3;i++)reserve([member],member,today,assert)
 assert.throws(()=>reserve([member],member,today,assert))
 assert.equal(await flash(null,facts),null)
 assert.equal(await flash('fake',facts,async()=>({ok:false})),null)
 assert.equal(freeKey({GEMINI_API_KEY:'fake'}),null)
 assert.equal(freeKey({GEMINI_API_KEY:'fake',GEMINI_FREE_TIER:'1'}),'fake')
 assert(localAdvice(facts).length>20)
 assert.equal(await flash('fake',facts,async(url,opts)=>{
  assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/interactions')
  assert.equal(opts.headers['x-goog-api-key'],'fake')
  assert.equal(JSON.parse(opts.body).store,false)
  assert(!opts.body.includes('DO_NOT_SEND'))
  return {ok:true,json:async()=>({status:'completed',steps:[{type:'model_output',content:[{type:'text',text:'Gợi ý thử'}]}]})}
 }),'Gợi ý thử')
 console.log('WAIT_AND_FLASH_LOGIC_OK')
}
import {areaCounts} from './public/area-map.js'
assert.deepEqual(areaCounts([{area:1},{area:0},{area:1},{area:19},{area:22}]),[[1,2],[0,1],[19,1]])
console.log('MAP_COUNTS_OK')
import {zones,zoneOf} from './public/localities.js'
assert.equal(zones.length,areas.length)
for(const [i,names] of zones.entries())for(const zone of names){assert.equal(zoneOf(zone),i);assert.equal(parseSearch(zone).result.zone,zone);assert.equal(parseSearch('Khu vực '+zone).result.zone,zone)}
for(const zone of ['Văn Quán','Trần Phú','Nguyễn Khuyến']){
 const query=parseSearch(zone+' Hà Đông 2tr5').result
 assert.equal(query.zone,zone);assert.equal(query.area,'1');assert.equal(query.budget,'4')
 assert(fits({area:1,budget:4,extra:{zone}},query))
 assert(!fits({area:1,budget:4},query))
}
assert(parseSearch('Văn Quán Cầu Giấy').error)
const fixed={...upgraded,extra:{...upgraded.extra,min:upgraded.budget,move:''}}
assert(fullScore(fixed,upgraded).parts.budget>0)
assert.equal(fullScore(fixed,fixed).parts.budget,100)
assert.equal(fullScore(fixed,upgraded).parts.move,null)
assert(!fits(upgraded,{score:'1'},()=>({score:99,canInvite:false})))
assert(!fits({budget:1,room:{price:3000000}},{budget:'4',room:'on'}))
assert(fits({budget:8,room:{price:2500000}},{budget:'4',room:'on'}))
console.log('LOCALITY_AND_SCORE_OK')
import {connectionIndex,reasonsFor} from './public/connections.js'
{
 const rows=[{sent:true,received:true,saved:true},{sent:true},{received:true},{saved:true},{},{},{}].map((p,i)=>({id:String(i),messages:[],...upgraded,...p}))
 let calls=0
 const score=p=>{calls++;return {...fullScore(upgraded,p),canInvite:p.id!=='4'}}
 const idx=connectionIndex(rows,score,new Map([['5',{y:0}]]),false)
 assert.equal(calls,rows.length)
 assert.deepEqual(Object.fromEntries(Object.entries(idx.groups).map(([k,v])=>[k,v.length])),{linked:1,incoming:1,outgoing:1,new:4,saved:2,suggested:2})
 assert.deepEqual(idx.groups.suggested.map(p=>p.id),['3','6'])
 assert.equal(connectionIndex(rows,score,new Map(),true).groups.suggested.length,0)
 assert(reasonsFor(upgraded,rows[3],idx.scores.get('3')).includes('Cùng khu vực'))
 console.log('CONNECTION_GROUPS_OK')
}

{
 const {tally,trafficReport}=await import('./lib/traffic.js')
 const t=Date.UTC(2026,11,23,16,59), state={}
 const v={visit:'1'.repeat(32),guest:true,mobile:true,clicks:2,joined:true}
 assert(!tally(state,{visit:'invalid'},t))
 tally(state,v,t)
 assert.equal(state.days['2026-12-23'].joined,0)
 tally(state,{...v,start:true,clicks:5},t+500)
 tally(state,v,t+70000,true)
 tally(state,v,t+71000,true)
 tally(state,{visit:'2'.repeat(32),guest:true},t+72000)
 tally(state,{visit:'3'.repeat(32)},t+73000)
 const rows=trafficReport(state,{daily:[{date:'2026-12-23'},{date:'2026-12-24'}]}).rows
 assert.deepEqual(rows[0],{date:'2026-12-23',opens:1,guests:1,mobile:1,clicks:5,engaged:1,starts:1,joined:1})
 assert.equal(rows[1].opens,2)
 assert.equal(rows[1].guests,1)
 tally(state,{visit:'4'.repeat(32)},t+86400000*61)
 assert.equal(Object.keys(state.visits).length,1)
 assert.equal(Object.keys(state.days).length,1)
 console.log('TRAFFIC_OK')
}
