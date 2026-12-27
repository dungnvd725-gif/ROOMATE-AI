import {createHash,randomUUID} from 'node:crypto'
import {allowed,grant} from './stats.js'

const digest=value=>createHash('sha256').update(value).digest('hex')
const ownerHash='6c55f87a1d9cc2501792bb7fc74a601c07b4a175c1be38b244b2ceb71bba563b'
const valid=email=>email.length<=254 && /^[a-z0-9][a-z0-9._+-]{0,63}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)

export function initialRoles(source=''){
  const list=[...new Set(source.toLowerCase().split(',').map(s=>s.trim()).filter(valid))]
  return {members:list.filter(email=>digest(email)!==ownerHash).map(email=>({email,key:digest('initial:'+email)}))}
}
export function authorize(user,identity,roles){
  delete user.delegate
  grant(user,identity)
  if(!identity?.sub || identity.sub!==user.googleSub || allowed(user))return
  const entry=roles.members.find(m=>m.email===identity.email)
  if(entry)user.delegate={key:entry.key,session:digest(user.session),sub:identity.sub}
}
export function hasAccess(user,roles){
  if(allowed(user))return true
  const d=user?.delegate
  return !!(d && user.session && digest(user.session)===d.session && user.googleSub===d.sub &&
    roles?.members.some(m=>m.key===d.key))
}
export function changeRoles(actor,roles,b,check){
  check(allowed(actor),'Chỉ chủ sở hữu được thay đổi quyền.',403)
  const email=typeof b.email==='string'?b.email.trim().toLowerCase():''
  check(valid(email),'Nhập địa chỉ email Google hợp lệ.')
  check(digest(email)!==ownerHash,'Không thể thay đổi quyền chủ sở hữu.')
  const existing=roles.members.find(m=>m.email===email)
  if(b.op==='add'){
    check(!existing,'Email này đã có quyền quản trị.')
    roles.members.push({email,key:randomUUID()})
  }else{
    check(b.op==='remove' && existing,'Quyền đã thay đổi. Hãy làm mới danh sách.')
    roles.members=roles.members.filter(m=>m!==existing)
  }
}
export function protectTarget(target,actor,roles,check){
  if(!target || allowed(actor))return
  check(!allowed(target) && digest(String(target.login||'').toLowerCase())!==ownerHash &&
    !(target.googleSub && (!roles.ownerSub || roles.ownerSub===target.googleSub)),
    'Tài khoản được bảo vệ. Chủ sở hữu cần đăng nhập Google để xác nhận quyền.')
}
