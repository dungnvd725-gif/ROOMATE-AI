// Anonymous document opens. Keep only short-lived deduplication keys and daily totals.
const day=t=>new Date(t+25200000).toISOString().slice(0,10)
const ttl=86400000
export function tally(state,b,now,joined=false){
 if(typeof b?.visit!=='string'||!/^[a-f0-9]{32}$/.test(b.visit))return false
 const visits=state.visits??={}, days=state.days??={}
 for(const k in visits)if(now-visits[k].at>=ttl)delete visits[k]
 for(const d in days)if(d<day(now-59*ttl))delete days[d]
 for(const d in state.sessionDays)if(d<day(now-59*ttl))delete state.sessionDays[d]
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
export function trafficReport(state,s){
 return {sessionSince:state.sessionSince||null,sessions:s.daily.map(({date})=>({date,...state.sessionDays?.[date]})),since:state.since||null,rows:s.daily.map(({date})=>({date,...state.days?.[date]}))}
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
  v=visits[b.visit]={v2:true,at:now,guest:joined||b.guest===true,mobile:b.mobile===true,
   gap:buckets.includes(b.gap)?b.gap:'unknown',clicks:0,opens:0}
 }
 const r=series[day(v.at)]??={sessions:0,guests:0,first:0,today:0,week:0,month:0,unknown:0,mobile:0,clicks:0,engaged:0,starts:0,joined:0,logins:0,opens:0,internal:0}
 function add(sign){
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
  if(joined||b.start===true)v.start=true
  if(joined)v.joined=true
  v.login=!v.joined&&(v.login===true||b.login===true)
 }
 add(1)
 return true
}
