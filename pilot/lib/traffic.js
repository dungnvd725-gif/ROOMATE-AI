// Anonymous document opens. Keep only short-lived deduplication keys and daily totals.
const day=t=>new Date(t+25200000).toISOString().slice(0,10)
const ttl=86400000
export function tally(state,b,now,joined=false){
 if(typeof b?.visit!=='string'||!/^[a-f0-9]{32}$/.test(b.visit))return false
 const visits=state.visits??={}, days=state.days??={}
 for(const k in visits)if(now-visits[k].at>=ttl)delete visits[k]
 for(const d in days)if(d<day(now-59*ttl))delete days[d]
 let v=visits[b.visit]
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
 return {since:state.since||null,rows:s.daily.map(({date})=>({date,...state.days?.[date]}))}
}
