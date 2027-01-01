import {report} from './stats.js';
import {fields,fullScore,prompts} from '../public/model.js';
const date=t=>new Date(t+25200000).toISOString().slice(0,10);
const reasons=['Spam','Nghi lừa đảo','Quấy rối','Mạo danh','Nội dung không phù hợp'];
export function record(u,action,b,now){
  const day=date(now);
  u.lastSeen=now;
  u.usage??={};
  const d=u.usage[day]??={hours:{},areas:{},filters:{}};
  const hour=(new Date(now).getUTCHours()+7)%24;
  const increment=(obj,k)=>obj[k]=(obj[k]||0)+1;
  increment(d.hours,hour);
  const feature=action==='signal'?b.kind:action==='house'&&b.op==='moveIn'?'moveIn':action==='house'&&['expense','cancelCost','confirmCost'].includes(b.op)?'ledger':action;
  if(['flash','room','pairAnalysis','moveIn','fitVote','fitSort','ledger','profile','inbox','district','map','bill','living','route','compare','house','agreement','agree','message','save'].includes(feature))
    increment(d.features??={},feature);
  if(action==='signal'){
    if(b.kind==='assistant') increment(d,'assistant');
    else if(b.kind==='search'){
      increment(d,'search');
      if(Number.isInteger(b.area)&&fields.area[1][b.area]) increment(d.areas,b.area);
      for(const key of ['area','zone','room','eligible','noise','guest','clean','budget','gender','score','sleep','smoke','school','photo','pets','age','home'])
        if(Array.isArray(b.filters)&&b.filters.includes(key)) increment(d.filters,key);
    }
  } else increment(d,'actions');
  for(const k in u.usage) if(k<date(now-59*86400000)) delete u.usage[k];
}
export function flag(me,target,b,now,check){
  check(reasons.includes(b.reason),'Chọn lý do báo cáo.');
  target.flags??=[];
  check(!target.flags.some(f=>f.by===me.id&&!f.closed),'Báo cáo của bạn đang được xử lý.');
  target.flags=target.flags.filter(f=>!f.closed||f.closed>now-2592000000);
  check(target.flags.length<150,'Đã đủ báo cáo.');
  target.flags.push({by:me.id,reason:b.reason,at:now});
}
export function moderate(users,me,b,now,check){
  const t=users.find(u=>u.id===b.to);
  check(t&&t!==me,'Không thể thao tác với tài khoản này.');
  if(b.op==='resolve'){
    const f=t.flags?.find(f=>f.at===b.at&&f.by===b.by&&!f.closed);
    check(f,'Báo cáo đã thay đổi.');
    f.closed=now;
  }else if(['hide','restore','limit','allow'].includes(b.op)){
    const key=['hide','restore'].includes(b.op)?'adminHidden':'inviteLimited';
    const enabled=['hide','limit'].includes(b.op);
    check(!!t[key]!==enabled && (reasons.includes(b.reason)||(!enabled&&b.reason==='Đã xác minh')),'Kiểm tra lại trạng thái và lý do.');
    if(enabled)t[key]=true;
    else delete t[key];
  }else{
    check(['lock','unlock'].includes(b.op)&&!!t.locked!==(b.op==='lock')&&reasons.includes(b.reason),'Kiểm tra trạng thái và lý do.');
    t.locked=b.op==='lock';
    if(t.locked){t.session=null;delete t.challenge;delete t.adminSession}
  }
  t.audit=[{at:now,op:b.op,reason:b.op==='resolve'?'Đã xem xét':b.reason,actor:me.id},...(t.audit||[])].slice(0,50);
}
// Legacy rows can establish calendar-day order only. Keep estimates separate.
function addJourney(user,history,joined,end,result){
  const viewed=history.filter(([day,d])=>day>=joined&&day<=end&&d.features?.profile>0).at(-1)?.[0];
  result.counts[0]++;
  result.confirmed[0]++;
  if(!viewed)return;
  let best=1,verified=1;
  for(const item of Object.values(user.activity||{})){
    let step=1;
    for(const [day,r] of Object.entries(item.days||{}).filter(([d])=>d>=viewed&&d<=end).sort(([a],[b])=>a.localeCompare(b))){
      if(r.sent&&r.orderedSent!==false){
        step=2;
        if(r.orderedSent||day>viewed)verified=Math.max(verified,2);
      }
      if(step>=2&&r.connections&&r.orderedMatch!==false){
        step=3;
        if(r.orderedMatch)verified=Math.max(verified,3);
      }
      if(step>=3&&r.messages&&r.orderedChat!==false){
        step=4;
        if(r.orderedChat)verified=4;
      }
      best=Math.max(best,step);
    }
  }
  for(let i=1;i<=best;i++)result.counts[i]++;
  for(let i=1;i<=verified;i++)result.confirmed[i]++;
}
// Expand in steps only after checking backups and capacity. Never truncate existing data.
export function memberLimit(value=process.env.RM_MEMBER_LIMIT){
 return ['100','150','250','500','750','1000'].includes(value)?Number(value):100;
}
// Only counts and times for the current connection. Messages are a bounded window.
function milestones(u,v,home,since,now){
 const valid=t=>Number.isSafeInteger(t)&&t>0&&t<=now&&(!since||t>=since)
 const times=(a,b)=>a.messages.filter(m=>m.to===b.id&&valid(m.at)).map(m=>m.at)
 const a=times(u,v),b=times(v,u),all=[...a,...b]
 const step=(key,at)=>{
  const list=Array.isArray(home?.[key])?home[key]:[]
  const count=Number(list.includes(u.id))+Number(list.includes(v.id))
  return {count,at:count===2&&valid(home?.[at])?home[at]:null}
 }
 return {sides:Number(!!a.length)+Number(!!b.length),last:all.length?Math.max(...all):null,
  plan:step('planned','plannedAt'),visit:step('visited','visitedAt'),live:step('residents','togetherAt')}
}
const stayDays=[7,30]
function anchor(n,now){
 const t=n.togetherAt??n.stay?.start
 return Number.isSafeInteger(t)&&t>0&&t<=now?t:0
}
export function stayView(n,id,other,now){
 const start=anchor(n,now)
 if(!start)return null
 const elapsed=(now-start)/86400000
 const active=n.togetherAt===start&&[id,other].every(x=>n.residents?.includes(x))
 const day=active&&elapsed>=7?(elapsed>=30?30:7):0
 const mine=stayDays.filter(d=>n.stay?.start===start&&n.stay[d]?.[id]).map(d=>({day:d,...n.stay[d][id]}))
 return day||mine.length?{day,mine}:null
}
export function saveStay(n,id,other,b,now,check){
 const view=stayView(n,id,other,now)
 check(view&&stayDays.includes(b.day),'Chưa đến mốc phản hồi.')
 if(b.erase===true){
  check(view.mine.some(r=>r.day===b.day))
  delete n.stay[b.day][id]
  if(!stayDays.some(d=>Object.keys(n.stay[d]||{}).length))delete n.stay
  return
 }
 check(view.day===b.day&&typeof b.still==='boolean'&&Number.isInteger(b.score)&&b.score>=1&&b.score<=5,'Kiểm tra mốc và mức hài lòng.')
 check(b.still?b.reason===null:Number.isInteger(b.reason)&&b.reason>=0&&b.reason<5,'Chọn lý do hoặc bỏ qua.')
 if(n.stay?.start!==n.togetherAt)n.stay={start:n.togetherAt}
 n.stay[b.day]??={}
 n.stay[b.day][id]={still:b.still,score:b.score,reason:b.reason}
 if(!b.still){
  n.residents=n.residents.filter(x=>x!==id)
  delete n.togetherAt
 }
}
function tallyStay(rows,n,a,b,now){
 const start=anchor(n,now)
 if(!start)return
 for(const row of rows){
  if(now-start<row.day*86400000)continue
  const entries=n.stay?.start===start?n.stay[row.day]:null
  const replies=[entries?.[a],entries?.[b]].filter(Boolean)
  if(!n.togetherAt&&!replies.length)continue
  row.eligible++
  if(replies.length===2&&replies.every(x=>x.still))row.both++
  for(const r of replies){
   row.answers++
   row.sum+=r.score
   if(r.still)row.still++
   else row.reasons[r.reason]++
  }
 }
}
function publicStay(r){
 const {day,eligible,answers}=r
 const base={day,eligible,answers}
 if(answers<5)return base
 return {...base,both:r.both,still:r.still,average:Math.round(r.sum*10/answers)/10,
  reasons:answers-r.still>=5?r.reasons:null}
}

export function overview(users,me,b,now,check,includePath=false,ownerSub=null){
  const s=report(users,b.period,now,b.from,b.until);
  if (b.from || b.until) check(b.from===s.from && b.until===s.today,"Khoảng ngày không hợp lệ.");
  const profiles=[],links=[],flags=[],audit=[],hours={},areas={},filters={};
  const outcomes={pairs:0,chat:0,agreement:0,chores:0,ledger:0,moved:0};
  const rooms={total:0,photos:0,videos:0,slots:0,withPrice:0,byArea:{}};
  const usage={repeats:{},overlap:[0,0,0,0],rooms,outcomes,windows:[0,0,0],features:{},days:s.daily.map(({date})=>({date,people:0,events:0})),frequency:[0,0,0,0],sendersMatched:0};
  // Aggregate only. Never include answers, bios or photos in the report.
  const retention=()=>[1,3,7,14,30].map(day=>({day,eligible:0,returned:0,waiting:0}));
  // Exposure is restricted to signup day, before any measured return.
  const featureReturn=usage.featureReturn=retention().map(({day})=>({day,n:0,y:0,waiting:0,by:Object.create(null)}));
  const localToday=date(now);
  const journey=usage.journey={none:0,one:0,planned:0,visited:0,slots:Math.max(0,memberLimit()-users.length)};
  const daily=new Map(usage.days.map(row=>[row.date,row]));
  const bucket=()=>({joined:0,complete:0,connected:0,chat:0,plan:0,visit:0,live:0,pairs:0})
  const rowsFor=keys=>Object.fromEntries(keys.map(k=>[k,bucket()]))
  const sources=usage.sources=rowsFor(['friends','campus','housing','other'])
  const campaigns=usage.campaigns=rowsFor(['vietnext','student_hub','housing','ptit'])
  for(const item of Object.values(campaigns))item.days={}
  const platforms=usage.platforms=rowsFor(['facebook','zalo','messenger','unknown'])
  const total=usage.sourceTotal=bucket(),cohort=new Map()
  total.days={}
  const pool=()=>({timing:Array.from({length:5},()=>({values:[],missing:0})),path:[0,0,0,0,0],moved:0,n:0,ready:0,paired:0,waiting:0,steps:[0,0,0,0,0,0],missing:[0,0,0]})
  const focus=total.focus={districts:fields.area[1].map(()=>({current:0,stale:0,seeking:0,hosts:0,slots:0,budgets:{},signups:0,moved:0})),active:0,staff:0,recent:0,previous:0,all:pool(),by:Object.fromEntries(Object.keys(campaigns).map(c=>[c,pool()]))}
  const roomHistory=new Map(),roomImpact=new Map()
  const ops=focus.ops={shared:{any:Array(7).fill(0),chain:Array(7).fill(0)},outcomes:{area:{},budget:{},fit:{}},hello:0,ready:0,pending:0,soon:0,checkIn:0,deciding:0,living:0}
  const answerers=new Set(),visitReasons=Array(6).fill(0)
  ops.intros=Array.from({length:6},()=>({sent:0,accepted:0,declined:0,closed:0,fast:0,timed:0,ms:0}))
  const staff=u=>!!(u.delegate||u.adminSession||ownerSub&&u.googleSub===ownerSub)
  const seven=date(now-7*86400000),fourteen=date(now-14*86400000)

  for(const person of users){
    if(!(person.joinedAt>0&&person.joinedAt<=now&&daily.has(date(person.joinedAt))))continue
    const via=['friends','campus','housing'].includes(person.inviteVia)?person.inviteVia:'other'
    const network=via!=='other'&&['facebook','zalo','messenger'].includes(person.inviteChannel)?person.inviteChannel:'unknown'
    const segment=[sources[via],platforms[network],total,total.days[date(person.joinedAt)]??=bucket()]
    if(typeof person.entryCampaign==='string'&&Object.hasOwn(campaigns,person.entryCampaign)){
      const campaign=campaigns[person.entryCampaign]
      const bySignup=campaign.days[date(person.joinedAt)]??=bucket()
      segment.push(campaign,bySignup)
    }
    cohort.set(person.id,segment)
  }

  const move=usage.moveWindow={from:date(now-29*86400000),until:localToday,recent:0,unknown:0,total:0,waiting:0};
  const windowTime=t=>Number.isSafeInteger(t)&&t>0&&t<=now;
  const follow=[7,30].map(day=>({day,eligible:0,answers:0,still:0,both:0,sum:0,reasons:[0,0,0,0,0]}));
  const growth={
    registered:users.length, limit:memberLimit(), activeComplete:0, recent:[0,0], visible:0, housing:0, intro:0, scenarios:0, complete:0,
    byArea:{}, hourPeople:Array(24).fill(0),
    cohorts:retention(), sameCohort:retention(),
    pending:[0,0,0], unknownWait:0
  };
  // Aggregate day-level signals without exposing identifiers or storing additional events.
  const segment=()=>({base:0,search:0,view:0,invite:0,accepted:0,message:0,repeat:0,viewInvite:0,sameDay:0});
  const segments=usage.segments=[segment(),segment(),segment()];
  const windows=usage.activation=[3,7].map(days=>({days,waiting:0,eligible:0,view:0,invite:0,returning:0}));
  const funnel=usage.funnel=[0,7].map(days=>({days,counts:[0,0,0,0,0],confirmed:[0,0,0,0,0]}));
  // Keep aggregates only. The last calendar day must be complete in Vietnam.
  const cohorts=usage.cohorts=[1,3,7].map(days=>({days,waiting:0,groups:[]}));
  const cohortIndex=cohorts.map(c=>{
    const index=new Map();
    for(const {date:day} of usage.days){
      const until=date(Date.parse(day+'T00:00:00+07:00')+(c.days-1)*86400000);
      if(until>s.today||until>=date(now))continue;
      const group={date:day,counts:[0,0,0,0,0],confirmed:[0,0,0,0,0]};
      c.groups.push(group);
      index.set(day,{group,until});
    }
    c.groups.sort((a,b)=>a.date.localeCompare(b.date));
    return index;
  });
  
  let searches=0,assistant=0,active=0,returning=0;
  // Group local signup dates, including empty and partial weeks.
  const weeks=new Map(),bySignupDay=new Map();
  for(const day of [...daily.keys()].sort()){
    const ms=Date.parse(day),offset=(new Date(ms).getUTCDay()+6)%7;
    const monday=date(ms-offset*86400000);
    if(!weeks.has(monday))weeks.set(monday,{monday,sunday:date(ms+(6-offset)*86400000),from:day,total:0,each:retention(),same:retention()});
    const week=weeks.get(monday);
    week.to=day;
    bySignupDay.set(day,week);
  }
  usage.signupWeeks=[...weeks.values()];
  const ids=new Map(users.map(u=>[u.id,u]));
  const order=new Map(users.map((u,i)=>[u.id,i]));
  const receivedBy=new Map();
  for(const sender of users)for(const [id,entry] of Object.entries(sender.activity||{})){
    if(ids.has(id)&&entry?.sent)receivedBy.set(id,(receivedBy.get(id)||0)+entry.sent);
  }
  const add=(a,b)=>{for(const k in b)a[k]=(a[k]||0)+b[k]};
  for(const u of users){
    if(!staff(u)){
      for(const [id,item] of Object.entries(u.activity||{})){
        const peer=ids.get(id)
        if(!peer||staff(peer))continue
        for(const [day,metrics] of Object.entries(item.days||{})){
          if(day<s.from||day>s.today||!metrics.intro)continue
          for(const [key,row] of Object.entries(metrics.intro)){
            if(!/^[0-5]$/.test(key))continue
            const total=ops.intros[key]
            for(const k of Object.keys(total))if(Number.isSafeInteger(row[k])&&row[k]>=0)total[k]+=row[k]
          }
        }
      }
    }
    if(u.lastSeen>0&&u.lastSeen<=now){
      if(now-u.lastSeen<300000)growth.recent[0]++;
      if(now-u.lastSeen<3600000)growth.recent[1]++;
    }
    const observed=Array(5).fill(false),earliest=Array(5).fill(Infinity)
    let memberMoved=false,visible=false,finished=false,memberLink=false,dialogue=false,hasInvite=false,gaps=[]
    const segment=cohort.get(u.id)
    const source=segment?.[0]
    const reached=new Set()
    const mark=k=>{if(segment&&!reached.has(k)){reached.add(k);for(const row of segment)row[k]++}}
    if(source){
      mark('joined');
      // The report interval selects signups. Observe completed local days up to now.
      const signup=date(u.joinedAt),initial=u.usage?.[signup];
      const seen=new Set(Object.keys(initial?.features||{}).filter(k=>initial.features[k]>0));
      if(initial?.search)seen.add('search');
      if(initial?.assistant)seen.add('assistant');
      if(Object.values(u.activity||{}).some(a=>a.days?.[signup]?.sent>0))seen.add('invite');
      const week=bySignupDay.get(signup);
      week.total++;
      const mature=date(u.joinedAt+30*86400000)<localToday;
      for(const [index,row] of growth.cohorts.entries()){
        const segment=featureReturn[index];
        const fixed=growth.sameCohort[index],each=week.each[index],same=week.same[index];
        const target=date(u.joinedAt+row.day*86400000);
        if(!mature){fixed.waiting++;same.waiting++}
        if(target>=localToday){
          row.waiting++;each.waiting++;segment.waiting++;
          const available=date(u.joinedAt+(row.day+1)*86400000);
          if(!row.available||available<row.available)row.available=available;
          continue;
        }
        const activeDay=!!u.usage?.[target];
        segment.n++;
        if(activeDay)segment.y++;
        for(const key of seen){
          const tally=segment.by[key]??=[0,0];
          tally[0]++;
          if(activeDay)tally[1]++;
        }
        row.eligible++;each.eligible++;
        if(activeDay){row.returned++;each.returned++}
        if(mature){
          fixed.eligible++;same.eligible++;
          if(activeDay){fixed.returned++;same.returned++}
        }
      }
    }
    if(!u.adminHidden&&!u.paused&&!u.locked&&!u.p.extra?.hidden){
      const p=u.p;
      const housing=!!u.room||['ready','seeking'].includes(p.extra?.housing);
      const intro=!!p.bio?.trim();
      const answers=p.extra?.answers||{};
      const scenarios=prompts.filter(q=>Number.isInteger(+answers[q.id])&&+answers[q.id]>0&&+answers[q.id]<=q.options.length).length>=3;
      visible=true;finished=housing&&intro&&scenarios;gaps=[!housing,!intro,!scenarios]
      growth.visible++;
      if(housing)growth.housing++;
      if(intro)growth.intro++;
      if(scenarios)growth.scenarios++;
      if(housing&&intro&&scenarios){
        growth.complete++;mark('complete');
        if(windowTime(u.lastSeen)&&date(u.lastSeen)>=move.from)growth.activeComplete++;
        growth.byArea[p.area]=(growth.byArea[p.area]||0)+1;
      }
    }
    if(u.room&&!u.adminHidden&&!u.paused&&!u.locked&&!u.p.extra?.hidden){
      const r=u.room;
      rooms.total++;rooms.photos+=r.count;rooms.videos+=Number(r.video);rooms.slots+=r.slots;
      if(r.price)rooms.withPrice++;
      rooms.byArea[r.area]=(rooms.byArea[r.area]||0)+1;
    }
    const history=Object.entries(u.usage||{}).sort(([a],[b])=>b.localeCompare(a));
    const used=new Set(), repeated=new Set();
    for(const [i,n] of [1,7,30].entries()){
      const since=new Date(Date.parse(s.today)-(n-1)*86400000).toISOString().slice(0,10);
      if(since<date(now-59*86400000)||since<s.launch) usage.windows[i]=null;
      else if(history.some(([key])=>key>=since&&key<=s.today)) usage.windows[i]++;
    }
    const invites=new Set();
    let matched=false;
    for(const item of Object.values(u.activity||{})){
      for(const [day,row] of Object.entries(item.days||{})){
        if(!daily.has(day))continue;
        if(row.sent)invites.add(day);
        if(row.accepted)matched=true;
      }
    }
    if(matched)usage.sendersMatched++;
    const joined=u.joinedAt>0&&u.joinedAt<=now?date(u.joinedAt):null;
    if(daily.has(joined)){
      addJourney(u,history,joined,s.today,funnel[0]);
      cohorts.forEach((c,i)=>{
        const entry=cohortIndex[i].get(joined);
        if(!entry){c.waiting++;return}
        addJourney(u,history,joined,entry.until,entry.group);
      });
    }
    if(daily.has(joined))for(const w of windows){
      const end=date(u.joinedAt+(w.days-1)*86400000);
      if(end>s.today||end>=date(now)){w.waiting++;continue}
      w.eligible++;

      const first=history.filter(([day])=>day>=joined&&day<=end);
      if(first.some(([,d])=>d.features?.profile))w.view++;
      if([...invites].some(day=>day>=joined&&day<=end))w.invite++;
      if(first.some(([day])=>day>joined))w.returning++;
    }
    const activeHours=new Set();
    let count=0;
    for(const [key,d] of history) if(key>=s.from&&key<=s.today){
      const row=daily.get(key);
      row.people++;
      for(const [h,v] of Object.entries(d.hours))if(v>0&&+h>=0&&+h<24)activeHours.add(+h);
      row.events+=Object.values(d.hours).reduce((sum,v)=>sum+v,0);
      for(const [k,v] of Object.entries({...d.features,search:d.search,assistant:d.assistant})){
        if(!v)continue;
        const stat=usage.features[k]??={people:0,events:0};
        stat.events+=v;
        if(!used.has(k)){stat.people++;used.add(k)}
        else if(!repeated.has(k)){usage.repeats[k]=(usage.repeats[k]||0)+1;repeated.add(k)}
      }
      count++;add(hours,d.hours);add(areas,d.areas);add(filters,d.filters);
      searches+=d.search||0;assistant+=d.assistant||0;
    }
    const viewed=used.has('profile'),sentInPeriod=invites.size>0;
    const sameDay=viewed&&[...invites].some(day=>u.usage[day]?.features?.profile);
    if(count||sentInPeriod)for(const group of [segments[0],daily.has(joined)?segments[1]:joined&&joined<s.from?segments[2]:null]){
      if(!group)continue;
      group.base++;
      if(used.has('search'))group.search++;
      if(viewed)group.view++;
      if(sentInPeriod)group.invite++;
      if(sentInPeriod&&matched)group.accepted++;
      if(used.has('message'))group.message++;
      if(count>1)group.repeat++;
      if(viewed&&sentInPeriod)group.viewInvite++;
      if(sameDay)group.sameDay++;
    }
    if(used.has('profile')){
      if(used.has('search'))usage.overlap[0]++;
      if(sentInPeriod)usage.overlap[1]++;
    }
    if(used.has('inbox')&&used.has('message'))usage.overlap[2]++;
    if(used.has('district')&&used.has('map'))usage.overlap[3]++;
    for(const h of activeHours)growth.hourPeople[h]++;
    if(count){active++;usage.frequency[count===1?0:count<=3?1:count<=6?2:3]++}
    if(count>1)returning++;
    let sent=0,received=receivedBy.get(u.id)||0,connected=0;
    for(const [id,entry] of Object.entries(u.activity||{}))if(ids.has(id))sent+=entry?.sent||0;
    for(const peer of [...new Set(u.sent)].filter(id=>ids.has(id)).sort((a,b)=>order.get(a)-order.get(b))){
      const v=ids.get(peer);
      if(!v)continue;
      if(!staff(v))hasInvite=true
      if(u.sent.includes(v.id)&&!v.sent.includes(u.id)&&!u.blocked.includes(v.id)&&!v.blocked.includes(u.id)&&
         !u.paused&&!v.paused&&!u.locked&&!v.locked&&!u.adminHidden&&!v.adminHidden){
        const t=u.activity?.[v.id]?.started;
        if(!(t>0&&t<=now))growth.unknownWait++;
        else growth.pending[now-t<86400000?0:now-t<259200000?1:2]++;
      }

      if(!u.sent.includes(v.id)||!v.sent.includes(u.id)||u.adminHidden||v.adminHidden||u.paused||v.paused||u.locked||v.locked||u.blocked.includes(v.id)||v.blocked.includes(u.id))continue;
      if(u.id<v.id&&!staff(u)&&!staff(v)){
        const home=u.notes?.[v.id],slot=home?.appointment
        const done=home?.residents?.length===2
        const visited=home?.visited||[]
        // Classify each current pair once on each dimension. No location inference.
        const area=u.p.area===v.p.area?fields.area[1][u.p.area]||'Chưa rõ':'Khác khu vực'
        const cost=Math.min(u.p.budget,v.p.budget)
        const band=!Number.isInteger(cost)?'Chưa rõ':cost<3?'Dưới 2 triệu':cost<6?'2 đến 3 triệu':'Trên 3 triệu'
        const score=fullScore(u.p,v.p,true).score
        const fit=!Number.isFinite(score)?'Chưa rõ':score>=90?'90% trở lên':score>=80?'80 đến dưới 90%':score>=70?'70 đến dưới 80%':'Dưới 70%'
        for(const [group,label] of [['area',area],['budget',band],['fit',fit]]){
          const row=ops.outcomes[group][label]??={pairs:0,visited:0,living:0}
          row.pairs++
          if(visited.includes(u.id)&&visited.includes(v.id))row.visited++
          if(done)row.living++
        }

        for(const member of [u,v]){
          const answer=home?.visitAnswers?.[member.id]
          if(visited.includes(member.id)&&answer&&answer.at<=now&&now-answer.at<30*86400000&&Number.isInteger(answer.choice)&&answer.choice>=0&&answer.choice<6){
            answerers.add(member.id)
            visitReasons[answer.choice]++
          }
        }
        const start=u.activity?.[v.id]?.since||v.activity?.[u.id]?.since||0
        const replied=(a,b)=>a.messages.some(m=>m.to===b.id&&m.at>=start&&m.at<=now)
        const bothMarked=k=>home?.[k]?.includes(u.id)&&home[k].includes(v.id)
                // Count a connected pair at most once per channel or partner, requiring agreement on the same item.
        const past=new Map()
        for(const row of home?.roomMilestones||[]){
          for(const key of ['total','source:'+row.source,...(row.partner?['partner:'+row.partner]:[])]){
            const flags=past.get(key)||[false,false,false,false,false]
            past.set(key,flags.map((v,i)=>v||!!row.at[i]))
          }
        }
        for(const [key,flags] of past){
          const counts=roomHistory.get(key)||[0,0,0,0,0]
          roomHistory.set(key,counts.map((n,i)=>n+Number(flags[i])))
        }
        const local=new Map()
        for(const room of home?.shortlist||[]){
          const channel=room.source||'unknown'
          const keys=[['channel',channel],['total','all']]
          if(room.partner)keys.push(['partner',room.partner])
          const same=stage=>[u,v].every(person=>room.steps?.[person.id]?.includes(stage))
          const flags=[true,room.votes[u.id]==='yes'&&room.votes[v.id]==='yes',same('planned'),same('visited'),same('residents')&&bothMarked('residents')]
          for(const [type,name] of keys){
            const key=type+':'+name
            if(!roomImpact.has(key))roomImpact.set(key,{type,name,counts:[0,0,0,0,0]})
            const prior=local.get(key)||[]
            local.set(key,flags.map((hit,i)=>hit||prior[i]))
          }
        }
        for(const [key,hits] of local)hits.forEach((hit,i)=>{if(hit)roomImpact.get(key).counts[i]++})

        const steps=[true,replied(u,v)&&replied(v,u),windowTime(home?.firstRoomSaved),windowTime(home?.firstRoomAgreed),bothMarked('planned'),bothMarked('visited'),bothMarked('residents')]
        let continuous=true
        steps.forEach((yes,i)=>{
          if(yes)ops.shared.any[i]++
          else continuous=false
          if(continuous)ops.shared.chain[i]++
        })
        if(done)ops.living++
        else if(visited.length===2)ops.deciding++
        else if(visited.length||slot?.accepted&&slot.when+3600000<=now)ops.checkIn++
        else if(slot?.when>now){
          if(!slot.accepted)ops.pending++
          else if(slot.when-now<=86400000)ops.soon++
        }else if(!slot?.accepted&&!home?.planned?.length){
          if(replied(u,v)&&replied(v,u))ops.ready++
          else ops.hello++
        }
      }

      connected++;
      if(segment){
        mark('connected')
        const home=u.id<v.id?u.notes?.[v.id]:v.notes?.[u.id]
        const since=u.activity?.[v.id]?.since||v.activity?.[u.id]?.since||0
        const sentAfter=(a,b)=>a.messages.some(m=>m.to===b.id&&m.at>=since&&m.at<=now&&m.at>0)
        const both=sentAfter(u,v)&&sentAfter(v,u)
        if(!staff(v)){memberLink=true;if(both)dialogue=true}
        if(both)mark('chat')
        const confirmed=key=>Array.isArray(home?.[key])&&home[key].includes(u.id)&&home[key].includes(v.id)
          if(!staff(u)&&!staff(v)){
            const peer=cohort.has(v.id)
            const channel=Object.hasOwn(focus.by,u.entryCampaign)?focus.by[u.entryCampaign]:null
            const stages=[true,both,confirmed('planned'),confirmed('visited'),confirmed('residents')]
            const validTime=t=>Number.isSafeInteger(t)&&t>=u.joinedAt&&t>=(v.joinedAt||0)&&t<=now
            const start=validTime(since)?since:null
            const first=(a,b)=>a.messages.reduce((min,m)=>m.to===b.id&&validTime(m.at)&&m.at>=since?Math.min(min,m.at):min,Infinity)
            const times=[start,both?Math.max(first(u,v),first(v,u)):null,home?.plannedAt,home?.visitedAt,home?.togetherAt]
            stages.forEach((yes,i)=>{
              if(!yes)return
              observed[i]=true
              const t=times[i]
              if(validTime(t)&&(!start||t>=start))earliest[i]=Math.min(earliest[i],t)
            })

            for(const bucket of [focus.all,channel]){
              if(!bucket)continue
              const shared=peer&&(bucket===focus.all||u.entryCampaign===v.entryCampaign)
              if(shared&&u.id>v.id)continue
              stages.forEach((yes,i)=>{if(yes)bucket.path[i]++})
            }
            if(stages[4])memberMoved=true
          }

        if(confirmed('planned'))mark('plan')
        if(confirmed('visited'))mark('visit')
        if(confirmed('residents')){
          mark('live')
          // Count this pair once per bucket, even if both members signed up together.
          const peerRows=cohort.get(v.id)
          for(const row of segment)if(u.id<v.id||!peerRows?.includes(row))row.pairs++
        }
      }
      if(u.id<v.id){
        const e=[u.activity?.[v.id],v.activity?.[u.id]].find(a=>a?.since);
        const home=u.notes?.[v.id];
        if(includePath&&home) tallyStay(follow,home,u.id,v.id,now);
        const count=Number(!!home?.residents?.includes(u.id))+Number(!!home?.residents?.includes(v.id));
        if(count===1)move.waiting++;
        if(count===2){
          move.total++;
          const at=home.togetherAt;
          if(!windowTime(at)||at<e?.since)move.unknown++;
          else if(date(at)>=move.from)move.recent++;
        }
        if(e?.since&&daily.has(date(e.since))){
          outcomes.pairs++;
          const n=u.notes?.[v.id];
          const left=u.messages.some(m=>m.to===v.id&&m.at>=e.since),right=v.messages.some(m=>m.to===u.id&&m.at>=e.since);
          if(left&&right)outcomes.chat++;
          else if(left||right)journey.one++;
          else journey.none++;
          if(n?.planned?.includes(u.id)&&n.planned.includes(v.id))journey.planned++;
          if(n?.visited?.includes(u.id)&&n.visited.includes(v.id))journey.visited++;
          if(n?.residents?.length===2)outcomes.moved++;
          if(n?.approved?.length===2)outcomes.agreement++;
          if(n?.tasks?.some(t=>t.done))outcomes.chores++;
          if(n?.ledger?.some(t=>t.confirmed&&t.kind==="split"))outcomes.ledger++;
        }
        const since=windowTime(e?.since)?e.since:null;
        const path=includePath?milestones(u,v,home,since,now):null;
        links.push({a:u.id,b:v.id,score:fullScore(u.p,v.p,true).score,
          chat:path?path.sides===2:u.messages.some(m=>m.to===v.id)&&v.messages.some(m=>m.to===u.id),
          since,delay:e?.delay??null,...(path?{path}:{})});
      }
    }
    
    if(staff(u))focus.staff++
    else{
      const district=focus.districts[u.p.area]
      if(district){
        if(source){district.signups++;if(memberMoved)district.moved++}
        const recent=u.demand?.state==='looking'&&windowTime(u.demand.at)&&now-u.demand.at<14*86400000
        if(visible){
          if(!recent)district.stale++
          else{
            district.current++
            if(u.room||u.p.extra?.housing==='ready')district.hosts++
            else if(u.p.extra?.housing==='seeking')district.seeking++
            if(Number.isInteger(u.p.budget)&&fields.budget[1][u.p.budget])district.budgets[u.p.budget]=(district.budgets[u.p.budget]||0)+1
          }
        }
      }
      if(visible&&u.room&&u.demand?.state==='looking'&&windowTime(u.demand.at)&&now-u.demand.at<14*86400000){
        const area=focus.districts[u.room.area]
        if(area&&Number.isInteger(u.room.slots)&&u.room.slots>0)area.slots+=u.room.slots
      }

      const qualified=finished&&windowTime(u.lastSeen)&&date(u.lastSeen)>=move.from
      if(qualified){
        focus.active++
        if(joined&&joined<localToday){
          if(joined>=seven)focus.recent++
          else if(joined>=fourteen)focus.previous++
        }
      }
      if(source){
        const channel=Object.hasOwn(focus.by,u.entryCampaign)?focus.by[u.entryCampaign]:null
        for(const row of [focus.all,channel]){
          if(!row)continue
          row.n++
          if(memberMoved)row.moved++
          observed.forEach((yes,i)=>{
            if(!yes)return
            if(Number.isFinite(earliest[i]))row.timing[i].values.push(earliest[i]-u.joinedAt)
            else row.timing[i].missing++
          })
          if(qualified){row.ready++;if(memberLink)row.paired++}
          if(now-u.joinedAt<48*3600000){row.waiting++;continue}
          const step=!visible?0:!finished?1:!memberLink?(hasInvite?3:2):!dialogue?4:5
          row.steps[step]++
          if(step===1)gaps.forEach((v,i)=>{if(v)row.missing[i]++})
        }
      }
    }

    profiles.push({id:u.id,name:u.p.name,area:u.p.area,joined:u.joinedAt||null,seen:u.lastSeen||null,sent,received,connected,
      adminHidden:!!u.adminHidden,inviteLimited:!!u.inviteLimited,
      state:u.locked?'Đã khóa':u.adminHidden?'Quản trị đã ẩn':u.hostOnly?'Chủ trọ':u.paused?'Tạm dừng':u.p.extra?.hidden?'Tạm ẩn':'Hiển thị',
      history:history.map(([day,d])=>[day,d.actions||0,d.search||0,d.assistant||0]),
      alert:Object.values(u.activity||{}).reduce((n,e)=>n+(e.days?.[date(now)]?.sent||0),0)>=10});
    for(const f of u.flags||[])if(ids.has(f.by))flags.push({...f,to:u.id});
    for(const a of u.audit||[]) audit.push({...a,to:u.id});
  }
  if(answerers.size>=5)ops.reasons=visitReasons
  for(const bucket of [focus.all,...Object.values(focus.by)]){
    bucket.timing=bucket.timing.map(({values,missing})=>{
      values.sort((a,b)=>a-b)
      const n=values.length,i=Math.floor(n/2)
      return {n,missing,mean:n?Math.round(values.reduce((a,b)=>a+b,0)/n):null,median:n?Math.round((values[i]+values[n-1-i])/2):null}
    })
  }

  for(const group of cohorts.find(c=>c.days===7).groups){
    for(const key of ['counts','confirmed']){
      group[key].forEach((count,i)=>{funnel[1][key][i]+=count});
    }
  }
  return {roomHistory:Object.fromEntries(roomHistory),roomImpact:[...roomImpact.values()],follow:includePath?follow.map(publicStay):[],growth,usage,s,profiles,links,flags,audit,hours,areas,filters,searches,assistant,active,returning,self:me.id,reasons};
}
