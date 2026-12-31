// Anonymous document opens. Keep only short-lived deduplication keys and daily totals.
const day=t=>new Date(t+25200000).toISOString().slice(0,10)
const ttl=86400000
export function tally(state,b,now,joined=false){
 if(typeof b?.visit!=='string'||!/^[a-f0-9]{32}$/.test(b.visit))return false
 const visits=state.visits??={}, days=state.days??={}
 for(const k in visits)if(now-visits[k].at>=ttl)delete visits[k]
 for(const d in days)if(d<day(now-59*ttl))delete days[d]
 for(const d in state.sessionDays)if(d<day(now-59*ttl))delete state.sessionDays[d]
 for(const d in state.insights)if(d<day(now-59*ttl))delete state.insights[d]
 if(b.v2===true)return sessionTally(state,b,now,joined,visits)
 let v=visits[b.visit]
 if(v?.v2)return false
 if(!v){
  if(Object.keys(visits).length>=5000)return false
  v=visits[b.visit]={at:now,guest:joined||b.guest===true,clicks:0}
  state.since??=now
  const row=days[day(now)]??={opens:0,guests:0,mobile:0,clicks:0,engaged:0,starts:0,joined:0}
  row.opens++
  if(v.guest)row.guests++
  if(b.mobile===true)row.mobile++
 }
 const r=days[day(v.at)]
 if(Number.isInteger(b.clicks)&&b.clicks>v.clicks&&b.clicks<=500){
  if(!v.clicks)r.engaged++
  r.clicks+=b.clicks-v.clicks;v.clicks=b.clicks
 }
 if(v.guest&&(joined||b.start===true)&&!v.start){v.start=true;r.starts++}
 if(v.guest&&joined&&!v.joined){v.joined=true;r.joined++}
 return true
}
// Daily counters only. No session identifiers leave the server.
const size=13
function shift(a,k,n){a[k]=(a[k]||0)+n}
// Source attribution only for new sessions with journey measurements.
const channels=new Set(['facebook','zalo','messenger','instagram','tiktok','google','youtube','threads','email','qr','campus','friends','housing','other','unknown'])
const campaigns=new Set(['vietnext','student_hub','housing','ptit'])
export function registrationCampaign(b){
 return b?.v2===true&&b.guest===true&&!b.login&&!b.internal&&typeof b.visit==='string'&&/^[a-f0-9]{32}$/.test(b.visit)&&campaigns.has(b.camp)?b.camp:undefined
}
function campaignContribution(a,v,n){
 if(!v.guest||v.login||!campaigns.has(v.camp))return
 const k='camp_'+v.camp+'_'
 shift(a,k+(v.joined?'joined':'left'),n)
 if(v.start||v.joined)shift(a,k+'starts',n)
 shift(a,k+'ms',v.j[0]*n)
}
function channelContribution(a,v,n){
 if(!channels.has(v.src)||v.login)return
 const key='ch_'+v.src+'_'
 shift(a,key+'ms',v.j[0]*n)
 shift(a,key+(v.joined?'joined':'left'),n)
 if(v.start||v.joined)shift(a,key+'starts',n)
 if(!v.joined&&v.j[0]<15000&&v.j[1]===1&&!v.start)shift(a,key+'quick',n)
}
function contribution(a,v,n){
 channelContribution(a,v,n)
 campaignContribution(a,v,n)
 const [ms,mask,last]=v.j
 const group=v.joined?'joined':v.login?'login':'guest'
 shift(a,group,n)
 shift(a,'ms',n*ms)
 shift(a,'h'+new Date(v.at+25200000).getUTCHours(),n)
 shift(a,'band'+(ms<15000?0:ms<60000?1:ms<180000?2:3),n)
 if(group==='guest'){
  shift(a,'guestMs',n*ms)
  shift(a,'exit'+last,n)
 }
 for(let i=0;i<size;i++)if(mask&(1<<i)){
  shift(a,group+'View'+i,n)
  if(group!=='login')shift(a,'reach'+i,n)
 }
}
function updateJourney(v,b,now){
 if(!v.guest||!Array.isArray(b.j)||b.j.length!==4)return
 const [ms,mask,last,seq]=b.j
 if(!b.j.every(Number.isSafeInteger)||ms<0||ms>82800000||mask<1||mask>=1<<size||last<0||last>=size||!(mask&(1<<last))||seq<1||seq>1e9)return
 if(v.j&&seq<=v.j[3])return
 v.j=[Math.max(v.j?.[0]||0,Math.min(ms,Math.max(0,now-v.at)+60000)),mask|(v.j?.[1]||0),last,seq]
 v.seen=now
}
export function trafficReport(state,s,now=Date.now()){
 const dates=new Set(s.daily.map(x=>x.date)), insights={}
 // Work on copies so subtracting active sessions never changes the saved totals.
 const campaignDays={}
 for(const date of dates){
  const raw=state.insights?.[date]||{},row=campaignDays[date]={}
  for(const code of campaigns)for(const field of ['joined','left','starts','ms']){
   const key='camp_'+code+'_'+field
   if(raw[key])row[key]=raw[key]
  }
 }
 for(const d of dates)for(const [k,n] of Object.entries(state.insights?.[d]||{}))shift(insights,k,n)
 // Recompute pending on read, without changing stored counters or requiring a cron.
 for(const v of Object.values(state.visits||{})){
  if(!v.j||v.joined||v.login||now-v.seen>=1800000||now-v.at>=23*3600000||!dates.has(day(v.at)))continue
  if(v.guest&&campaigns.has(v.camp)){
   campaignContribution(insights,v,-1)
   shift(insights,'camp_'+v.camp+'_pending',1)
   const row=campaignDays[day(v.at)]
   campaignContribution(row,v,-1)
   shift(row,'camp_'+v.camp+'_pending',1)
  }
  if(channels.has(v.src)){
   channelContribution(insights,v,-1)
   shift(insights,'ch_'+v.src+'_pending',1)
  }
  shift(insights,'pending',1)
  shift(insights,'exit'+v.j[2],-1)
  for(let i=0;i<size;i++)if(v.j[1]&(1<<i))shift(insights,'reach'+i,-1)
 }
 const history=Object.entries(state.days||{}).filter(([date])=>date>=day(now-59*ttl)).sort(([a],[b])=>b.localeCompare(a)).map(([date,r])=>({date,...r}))
 return {campaignDays,insights,history,sessionSince:state.sessionSince||null,sessions:s.daily.map(({date})=>({date,...state.sessionDays?.[date]})),since:state.since||null,rows:s.daily.map(({date})=>({date,...state.days?.[date]}))}
}

// v2 sessions are aggregated separately from legacy page opens.
const buckets=['first','today','week','month','unknown']
function sessionTally(state,b,now,joined,visits){
 const series=state.sessionDays??={}
 let v=visits[b.visit]
 if(v&&!v.v2)return false
 if(v?.internal)return true
 if(!v){
  if(Object.keys(visits).length>=5000)return false
  if(b.internal===true){
   visits[b.visit]={v2:true,internal:true,at:now}
   return true
  }
  state.sessionSince??=now
  v=visits[b.visit]={v2:true,at:now,camp:registrationCampaign(b),src:channels.has(b.src)?b.src:undefined,guest:joined||b.guest===true,mobile:b.mobile===true,
   gap:buckets.includes(b.gap)?b.gap:'unknown',clicks:0,opens:0}
 }
 const r=series[day(v.at)]??={sessions:0,guests:0,first:0,today:0,week:0,month:0,unknown:0,mobile:0,clicks:0,engaged:0,starts:0,joined:0,logins:0,opens:0,internal:0}
 function add(sign){
  if(v.j)contribution((state.insights??={})[day(v.at)]??={},v,sign)
  r.sessions+=sign
  if(v.mobile)r.mobile+=sign
  if(v.guest){r.guests+=sign;r[v.gap]+=sign}
  if(v.clicks)r.engaged+=sign
  r.clicks+=sign*v.clicks
  r.opens+=sign*v.opens
  if(v.start)r.starts+=sign
  if(v.joined)r.joined+=sign
  if(v.login)r.logins+=sign
 }
 if(v.opens)add(-1)
 if(b.internal===true){
  visits[b.visit]={v2:true,internal:true,at:v.at}
  r.internal++
  return true
 }
 v.opens=Math.max(v.opens,Number.isInteger(b.opens)&&b.opens<=500?b.opens:1,1)
 if(Number.isInteger(b.clicks)&&b.clicks<=500)v.clicks=Math.max(v.clicks,b.clicks)
 if(v.guest){
  if(!v.joined&&!v.login)updateJourney(v,b,now)
  if(joined||b.start===true)v.start=true
  if(joined)v.joined=true
  v.login=!v.joined&&(v.login===true||b.login===true)
 }
 add(1)
 return true
}
