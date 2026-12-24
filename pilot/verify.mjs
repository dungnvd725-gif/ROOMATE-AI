import { defaults, fullScore, prompts } from "./public/model.js";
// Integration test in isolated memory. Never read or write the member database.
import { run } from "./api/pilot.js";
import { clearCheck } from "./lib/storage.js";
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
  await call(a,"join",{ ...upgraded, login:"test01@example.com",matchConsent:false },400);
  const initial = await call(a, "join", {
    ...upgraded,
    photo: "data:image/jpeg;base64,/9j/2Q==",
    login: "test01@example.com",
  });
  const first = (await call(b, "join", { ...data, login: "test02" })).people[0];
  assert.equal(first.photo, "data:image/jpeg;base64,/9j/2Q==");
  await call(b,"stats",{admin:true},403);
  await call(b,"overview",{admin:true},403);
  await call(b,"archives",{},403);
  assert.equal((await call(a,"update",{...upgraded,profileVersion:0})).profileVersion,1);
  await call(a,"update",{...upgraded,profileVersion:0},409);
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
  const saved=await call(b,"saveSearch",{criteria:{area:"0",smoke:"1",photo:"on",school:"0",home:"1",score:"2",age:"21",pets:"1"}})
  assert.equal(saved.searches.length,1)
  assert.equal(saved.searches[0].criteria.age,"21")
  await call(b,"saveSearch",{criteria:{score:"5"}},400)
  assert(!saved.people[0].permissions && !saved.people[0].searches)
  assert.equal((await call(a,"read")).searches.length,0)
  assert.equal((await call(b,"removeSearch",{searchId:saved.searches[0].id})).searches.length,0)
  const revision=data.revision
  assert.equal((await call(a,"privacy",{paused:true,revision})).people.length,0)
  assert.equal((await call(b,"read")).people.length,0)
  await call(b,"message",{to:first.id,text:"Hello"},400)
  assert.equal((await call(a,"privacy",{paused:false,revision})).people.length,1)
  await call(a, "logout");
  await call(a, "login", { login: "test01@example.com", pass });
  assert.equal((await call(a, "read")).people[0].messages[0].text, "Hello");
  await call(b, "block", { to: first.id });
  assert.equal((await call(a, "read")).people.length, 0);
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
  clearCheck(file);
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
 }finally{clearCheck(key)}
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
 console.log('FIT_RANKING_OK')
}
