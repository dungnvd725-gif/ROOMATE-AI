import {fullScore} from '../public/model.js'
import {fits} from '../public/search.js'
import {compareFit} from '../public/fit.js'

const fields=new Set('area zone budget age gender noise clean sleep guest smoke score school home pets room eligible photo word'.split(' '))
export function validQuery(q){
 return q && [4,12].includes(q.size) && Number.isSafeInteger(q.index) && q.index>=0 && q.index<1000 &&
 ['match','connect','recent','points','budget','move'].includes(q.sort) &&
 q.filter && typeof q.filter==='object' && !Array.isArray(q.filter) &&
 Object.entries(q.filter).every(([k,v])=>fields.has(k)&&
 (typeof v==='string'&&v.length<=256||Number.isSafeInteger(v)))
}

// Called only after mutual visibility and account restrictions are applied.
export function discovery(users,me,q,target){
 if(!q)return {rows:users}
 const areas=Object.create(null),zones=new Map(),rooms=Object.create(null),cache=new Map()
 const sources=new Map()
 const score=p=>{
  if(!cache.has(p))cache.set(p,fullScore(me.p,sources.get(p),true))
  return cache.get(p)
 }
 const matches=[],sent=new Set(me.sent)
 for(const u of users){
  const p={...u.p,id:u.id,room:u.room,sent:sent.has(u.id),received:u.sent.includes(me.id),activityAt:u.lastSeen,editedAt:u.profileEditedAt,postedAt:u.joinedAt||0}
  areas[p.area]=(areas[p.area]||0)+1
  if(p.extra?.zone){
   const key=p.area+'|'+p.extra.zone
   zones.set(key,(zones.get(key)||0)+1)
  }
  if(p.room){
   const r=rooms[p.room.area]??={count:0,slots:0,min:0}
   r.count++;r.slots+=p.room.slots||0
   if(p.room.price&&(!r.min||p.room.price<r.min))r.min=p.room.price
  }
  sources.set(p,u.p)
  if(fits(p,q.filter,score))matches.push(p)
 }
 const recent=(a,b)=>b.postedAt-a.postedAt
 const cost=p=>q.filter.room?(p.room?.price||(p.budget+1)*500000):p.budget
 const compare={connect:q.sort==='connect'?connectOrder(score):null,recent,points:(a,b)=>score(b).score-score(a).score,
  budget:(a,b)=>cost(a)-cost(b),move:(a,b)=>(a.extra?.move||'z').localeCompare(b.extra?.move||'z')}[q.sort]
 matches.sort((a,b)=>compare?.(a,b)||compareFit(score(a),score(b),null)||recent(a,b))
 const size=q.size,total=matches.length,index=Math.min(q.index,Math.max(0,Math.ceil(total/size)-1))
 const ids=matches.slice(index*size,(index+1)*size).map(p=>p.id)
 const keep=new Set([...ids,...me.sent,...(me.saved||[]),target])
 const rows=users.filter(u=>keep.has(u.id)||u.sent.includes(me.id))
 return {rows,meta:{ids,index,size,total,all:users.length,areas,zones:Object.fromEntries(zones),rooms}}
}


function connectOrder(score){
 const now=Date.now(),cache=new Map()
 function value(p){
  if(cache.has(p))return cache.get(p)
  const m=score(p),tier=m.eligible?2:m.canInvite?1:0
  const updated=Math.max(p.activityAt||0,p.editedAt||0,p.postedAt||0)
  const fresh=updated>0&&updated<=now&&now-updated<=7*86400000
  const points=tier*1000+(p.sent?0:p.received?300:150)+m.score+(fresh?6:0)
  cache.set(p,points)
  return points
 }
 return (a,b)=>value(b)-value(a)
}
