import {createHash} from 'node:crypto';

// Only called after Google signature, audience, email and nonce validation.
export function grant(user, identity) {
  delete user.adminSession;
  if (identity?.sub && user.googleSub === identity.sub &&
      createHash('sha256').update(identity.email).digest('hex') === '6c55f87a1d9cc2501792bb7fc74a601c07b4a175c1be38b244b2ceb71bba563b')
    user.adminSession = user.session;
}
export function allowed(user) {
  return !!(user?.googleSub && user.session && user.session === user.adminSession);
}

export function invite(sender, target, now=Date.now()) {
  if (sender.sent.includes(target.id)) return;
  const accepted = target.sent.includes(sender.id);
  const owner = accepted ? target : sender;
  const peer = accepted ? sender : target;
  owner.activity ??= {};
  const entry = owner.activity[peer.id] ??= {sent:0, matched:0};
  if (!accepted) {
    entry.sent++; delete entry.since; entry.started=now;
    track(owner,peer,"sent",now);
    entry.pending = true;
  } else {
    if (entry.pending) entry.matched++;
    entry.pending = false;
    entry.connected = true;
    delete sender.activity?.[target.id]?.since;
    entry.since=now;
    entry.delay=entry.started ? now-entry.started : null;
    track(owner,peer,"connections",now);
  }
  sender.sent.push(target.id);
}

export function stats(users) {
  const index = new Map(users.map(u=>[u.id,u]));
  const pairs = new Set();
  const totals = {members:users.length, visible:0, pending:0, active:0, chatting:0,
    senders:0, invitations:0, accepted:0, pairs:0};
  for (const u of users) {
    const history = Object.entries(u.activity || {});
    if (history.some(([,e])=>e.sent)) totals.senders++;
    for (const [id,e] of history) {
      totals.invitations += e.sent;
      totals.accepted += e.matched;
      if (e.connected) pairs.add([u.id,id].sort().join(':'));
    }
    if (u.adminHidden || u.paused || u.locked) continue;
    if (!u.p.extra?.hidden) totals.visible++;
    for (const id of u.sent) {
      const v = index.get(id);
      if (!v || v.adminHidden || v.locked || v.paused || v.blocked.includes(u.id) || u.blocked.includes(id)) continue;
      if (!v.sent.includes(u.id)) {
        if (!u.p.extra?.hidden && !v.p.extra?.hidden) totals.pending++;
      } else if (u.id < id) {
        totals.active++;
        if (u.messages.some(m=>m.to===id) && v.messages.some(m=>m.to===u.id)) totals.chatting++;
      }
    }
  }
  totals.pairs = pairs.size;
  return totals;
}

const day = ms => new Date(ms + 7*3600000).toISOString().slice(0,10);
const shift = (d,n) => new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10);
const launch = "2026-12-22";

export function track(user,peer,key,now=Date.now()){
  user.activity ??= {};
  const item = user.activity[peer.id] ??= {sent:0,matched:0};
  item.days ??= {};
  const today=day(now);
  const row=item.days[today] ??= {};
  row[key]=(row[key]||0)+1;
  // Preserve ordering even on the same day. No profile identity or chat text in these markers.
  if(key==="sent"){
    item.origin=today;
    item.viewBeforeInvite=Object.entries(user.usage||{}).some(([d,v])=>d<=today&&d>=day(user.joinedAt||0)&&v.features?.profile>0);
    row.orderedSent=!!(row.orderedSent||item.viewBeforeInvite);
  }
  if(key==="connections"&&item.viewBeforeInvite!=null)
    row.orderedMatch=!!(row.orderedMatch||item.viewBeforeInvite);
  if(key==="messages"&&item.viewBeforeInvite!=null)
    row.orderedChat=!!(row.orderedChat||(item.viewBeforeInvite&&item.since&&item.since>=item.started));
  if(key==="connections"){
    const cohort=item.days[item.origin];
    if(cohort) cohort.accepted=(cohort.accepted||0)+1;
    delete item.origin;
  }
}
export function prune(users,now){
  const from=shift(day(now),-59);
  for(const u of users) for(const item of Object.values(u.activity||{})){
    if(item.viewBeforeInvite!=null&&day(item.started||0)<from)delete item.viewBeforeInvite;
    for(const d of Object.keys(item.days||{})) if(d<from) delete item.days[d];
  }
}
function bucket(){
  return {joined:0,senders:0,sent:0,accepted:0,pairs:0,connections:0,declines:0,withdrawals:0,ended:0,messages:0};
}
export function report(users,period,now=Date.now(),start,end){
  const valid=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&shift(d,0)===d;
  const custom=valid(start)&&valid(end)&&end>=start&&end<=day(now)&&start>=launch&&start>=shift(day(now),-59);
  const today=custom?end:day(now);
  const size=custom?1+(Date.parse(end)-Date.parse(start))/86400000:[1,7,14,30].includes(period)?period:7;
  const from=shift(today,1-size), prior=shift(from,-size);
  const days=new Map();
  for(let d=prior;d<=today;d=shift(d,1)) if(d>=launch) days.set(d,bucket());
  const areas={},budgets={},sleep={};
  const tally=(obj,k)=>obj[k]=(obj[k]||0)+1;
  let photos=0,bios=0,paused=0,saved=0;
  const entries=[];
  for(const u of users){
    if(u.adminHidden || u.paused || u.locked) paused++;
    else if(!u.p.extra?.hidden){
      tally(areas,u.p.area);tally(budgets,u.p.budget);tally(sleep,u.p.sleep);
      if(u.p.photo) photos++;
      if(u.p.bio?.trim()) bios++;
    }
    saved+=u.saved?.length||0;
    if(u.joinedAt && days.has(day(u.joinedAt))) days.get(day(u.joinedAt)).joined++;
    for(const [id,e] of Object.entries(u.activity||{})){
      const pair=[id,u.id].sort().join(':');
      for(const [date,row] of Object.entries(e.days||{})){
        if(!days.has(date)) continue;
        entries.push({date,row,pair,sender:u.id});
        const dest=days.get(date);
        for(const k of Object.keys(dest)) dest[k]+=row[k]||0;
      }
    }
  }
  function summarize(start,end){
    const result=bucket(),senders=new Set(),pairs=new Set();
    for(const [date,row] of days) if(date>=start&&date<=end)
      for(const k of Object.keys(result)) result[k]+=row[k];
    for(const e of entries) if(e.date>=start&&e.date<=end){
      if(e.row.sent) senders.add(e.sender);
      if(e.row.connections) pairs.add(e.pair);
    }
    result.senders=senders.size;result.pairs=pairs.size;
    return result;
  }
  return {now,today,from:from<launch?launch:from,launch,size,
    current:summarize(from,today),previous:prior>launch&&prior>=shift(day(now),-59)?summarize(prior,shift(from,-1)):null,
    daily:[...days.keys()].filter(d=>d>=from).map(date=>({date,...summarize(date,date)})),
    areas,budgets,sleep,photos,bios,paused,saved,all:stats(users)};
}
