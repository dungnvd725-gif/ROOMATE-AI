import {randomUUID} from 'node:crypto'

// Stored once on the lower-id member. The two strings follow canonical member order.
export function sweepDuos(member,now){
 if(!member?.duos)return
 for(const [key,d] of Object.entries(member.duos))if(d.until<=now)delete member.duos[key]
 if(!Object.keys(member.duos).length)delete member.duos
}
export function changeDuo(me,u,b,now,check){
 check(me.sent.includes(u.id)&&u.sent.includes(me.id),'Cần kết nối hai chiều.',403)
 const left=me.id<u.id,owner=left?me:u,key=left?u.id:me.id
 sweepDuos(owner,now)
 const current=owner.duos?.[key]
 if(b.op==='start'){
  check(!current,'Đã có phiên chung. Hãy cập nhật.',409)
  check(!me.inviteLimited,'Tạm giới hạn gửi lời mời.',403)
  check(!me.lastDuo||now-me.lastDuo>=30000,'Vui lòng chờ 30 giây giữa hai lời mời.',429)
  owner.duos??={}
  check(Object.keys(owner.duos).length<10,'Đã đủ 10 phiên. Hãy kết thúc một phiên trước.')
  owner.duos[key]={id:randomUUID(),until:now+48*3600000,host:left?0:1,v:['','']}
  me.lastDuo=now
  return
 }
 check(current&&current.id===b.session,'Phiên đã thay đổi hoặc hết hạn. Hãy cập nhật.',409)
 if(b.op==='end'){delete owner.duos[key];return}
 check(b.op==='vote'&&typeof b.choices==='string'&&/^[012]{4}$/.test(b.choices),'Cần chọn đủ bốn tình huống.')
 const slot=left?0:1
 check(!current.v[slot]||current.v[slot]===b.choices,'Lựa chọn đã được chốt trên thiết bị khác.',409)
 current.v[slot]=b.choices
}
export function duoView(me,u,now){
 const left=me.id<u.id,slot=left?0:1
 const d=left?me.duos?.[u.id]:u.duos?.[me.id]
 if(!d||d.until<=now||!me.sent.includes(u.id)||!u.sent.includes(me.id))return
 const mine=d.v[slot],theirs=d.v[1-slot]
 return {id:d.id,until:d.until,host:d.host===slot,done:!!mine,ready:!!theirs,
  ...(mine&&theirs?{mine,theirs}:{})}
}