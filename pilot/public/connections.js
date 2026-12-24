import {compareFit,train,vector} from './fit.js'
export function connectionIndex(people,score,votes,hidden){
 const groups={linked:[],incoming:[],outgoing:[],new:[],saved:[],suggested:[]}
 const scores=new Map()
 for(const p of people){
  const key=p.sent?(p.received?'linked':'outgoing'):(p.received?'incoming':'new')
  groups[key].push(p)
  if(p.saved)groups.saved.push(p)
  scores.set(p.id,score(p))
 }
 const samples=people.filter(p=>votes.has(p.id)).map(p=>({x:vector(scores.get(p.id)),y:votes.get(p.id).y}))
 const model=train(samples)
 const rank=(a,b)=>compareFit(scores.get(a.id),scores.get(b.id),model)
 groups.linked.sort((a,b)=>(b.messages.at(-1)?.at||0)-(a.messages.at(-1)?.at||0))
 groups.new.sort(rank)
 if(!hidden)groups.suggested=groups.new.filter(p=>scores.get(p.id).canInvite&&votes.get(p.id)?.y!==0).slice(0,6)
 return {groups,scores,model}
}
export function reasonsFor(me,p,m){
 const why=[]
 if(me.extra?.zone&&me.extra.zone===p.extra?.zone&&me.area===p.area)why.push('Cùng khu '+me.extra.zone)
 else if(me.area===p.area)why.push('Cùng khu vực')
 if(me.extra&&p.extra&&m.parts.budget>0)why.push('Ngân sách giao nhau')
 if(me.sleep===p.sleep)why.push('Cùng khung giờ ngủ')
 if(me.clean===p.clean)why.push('Cùng lịch dọn dẹp')
 if(m.lifestyle.aligned)why.push(m.lifestyle.aligned+' tình huống cùng quan điểm')
 return why.slice(0,2).join(', ')||'Mức chấp nhận hai chiều '+m.acceptance+'%'
}
