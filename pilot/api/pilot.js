import {rules,views,validRules,effective} from '../public/permissions.js'
import {initialRoles,authorize,hasAccess,changeRoles,protectTarget} from '../lib/access.js'
import {changeDuo,duoView,sweepDuos} from '../lib/duo.js'
import {discovery,validQuery} from '../lib/discovery.js';
import {withMemberWrite,avatarMembers,readRoster} from '../lib/backend.js';
import {zoneOf} from '../public/localities.js'
import {flash,reserve,topics,freeKey,localAdvice} from '../lib/flash.js'
import {visible,readAlbum,editRoom,discardAlbum} from '../lib/room.js'
import {snapshot,interval,readArchive} from "../lib/archive.js";
import {record,flag,overview,moderate,memberLimit,stayView,saveStay} from "../lib/admin.js";
import {invite,track,prune,report,stats,allowed} from "../lib/stats.js";
import { publicKey, verifyChallenge } from "../lib/turnstile.js";
import { OAuth2Client } from "google-auth-library";
const googleClient = new OAuth2Client();
const audience = process.env.GOOGLE_CLIENT_ID?.trim();
const configured =
  !!audience &&
  /^[0-9]+-[a-z0-9_-]+\.apps\.googleusercontent\.com$/i.test(audience);
const nonceCookie = (value) =>
  "rmgoogle=" +
  value +
  "; HttpOnly; Path=/api/pilot; SameSite=Strict; Max-Age=" +
  (value ? 1800 : 0) +
  (process.env.VERCEL ? "; Secure" : "");
async function googleIdentity(req) {
  check(configured, "Đăng nhập Google chưa được cấu hình.");
  const nonce = req.headers.cookie?.match(
    /(?:^|; )rmgoogle=([a-f0-9]{48})(?:;|$)/,
  )?.[1];
  check(nonce, "Vui lòng đóng và mở lại cửa sổ đăng nhập.");
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: str(req.body.credential, 6000),
      audience,
    });
    const claims = ticket.getPayload();
    if (
      !claims?.sub ||
      claims.email_verified !== true ||
      !claims.email ||
      claims.nonce !== nonce
    )
      throw Error();
    return {
      sub: claims.sub,
      email: claims.email.toLowerCase(),
      name: claims.name?.slice(0, 35) || "",
    };
  } catch {
    check(false, "Không xác nhận được tài khoản Google. Hãy đăng nhập lại.");
  }
}
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { SCHOOL_CAMPUSES, HOMETOWNS } from "../public/profile-catalog.js";
function extra(x, max) {
  const valid = (v, n = 5) => Number.isInteger(v) && v >= 1 && v <= n;
  check(
    x && Number.isInteger(x.min) && x.min >= 0 && x.min <= max,
    "Kiểm tra lại khoảng ngân sách.",
  );
  check([0, 1, 2, 3].includes(x.preferred));
  check(
    x.move === "" ||
      (typeof x.move === "string" &&
        /^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(x.move) &&
        Number.isFinite(Date.parse(x.move))),
  );
  check(x.school === "" || SCHOOL_CAMPUSES.some((t) => t.value === x.school));
  check(x.hometown === "" || HOMETOWNS.includes(x.hometown));
  const out = {
    min: x.min,
    move: x.move,
    preferred: x.preferred,
    school: x.school,
    hometown: x.hometown,
    noPets: !!x.noPets,
    noSmoking: !!x.noSmoking,
    ...(['ready','seeking'].includes(x.housing)?{housing:x.housing}:{}),
    hidden: !!x.hidden,
    answers: {},
    habits: {},
    tolerances: {},
    weights: {},
  };
  for (const k of Object.keys(habits)) {
    const t = x.tolerances?.[k];
    check(
      valid(x.habits?.[k]) &&
        valid(x.weights?.[k]) &&
        Array.isArray(t) &&
        t.length === 2 &&
        t.every((v) => valid(v)) &&
        t[0] <= t[1],
      "Kiểm tra mức chấp nhận.",
    );
    out.habits[k] = x.habits[k];
    out.tolerances[k] = t;
    out.weights[k] = x.weights[k];
  }
  for (const q of prompts) {
    const v = x.answers?.[q.id];
    if (v !== undefined) {
      check(valid(v, q.options.length));
      out.answers[q.id] = v;
    }
  }
  return out;
}
function verifyPassword(me, pass) {
  check(
    timingSafeEqual(
      scryptSync(strPass(pass), me.salt, 64),
      Buffer.from(me.key, "hex"),
    ),
    "Mật khẩu chưa đúng.",
  );
}
function rotate(me) {
  const value = randomBytes(16).toString("hex");
  me.recovery = hash(value);
  return value;
}
import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import {
  randomBytes,
  createHash,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { fields, habits, prompts, fullScore } from "../public/model.js";
const path = "pilot-v1.json",
  access = "private",
  id = () => randomBytes(24).toString("hex");
const hash = (x) => createHash("sha256").update(x).digest("hex");
function check(ok, message = "Thông tin chưa hợp lệ.", status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
function str(v, max, min = 1) {
  check(typeof v === "string" && v.trim().length >= min && v.length <= max);
  return v.trim();
}
function profile(b) {
  const p = {
    name: str(b.name, 35, 2),
    bio: str(b.bio, 250, 0),
    age: b.age,
    gender: b.gender,
    photo: b.photo || "",
  };
  check(
    Number.isInteger(p.age) &&
      p.age >= 18 &&
      p.age <= 99 &&
      [0, 1, 2].includes(p.gender),
  );
  check(
    typeof p.photo === "string" &&
      p.photo.length < 20000 &&
      (!p.photo ||
        /^data:image\/webp;base64,UklGR[A-Za-z0-9+/=]+$/.test(p.photo)),
  );
  for (const [k, [, opts]] of Object.entries(fields)) {
    check(Number.isInteger(b[k]) && opts[b[k]]);
    p[k] = b[k];
  }
  if (b.extra) {
    p.extra = extra(b.extra, b.budget);
    if(b.extra.zone){
      check(zoneOf(b.extra.zone)===p.area,"Chọn lại khu vực nhỏ trong quận.");
      p.extra.zone=b.extra.zone;
    }
  }
  return p;
}
const revision="2026-12-22";
function searchCriteria(input){
  const filters={}
  for(const key of ["area","zone","budget","sleep","smoke","gender","noise","clean","guest","eligible","room","photo","age","pets","school","home","score"]){
    const value=input?.[key]
    if(value==null||value==="") continue
    if(["eligible","room","photo"].includes(key))check(value==="on")
    else if(key==="zone")check(zoneOf(value)>=0&&String(zoneOf(value))===input.area)
    else if(key==="age")check(typeof value==="string" && /^\d{2}$/.test(value) && +value>=18)
    else {
      const values=({gender:[0,1,2],school:SCHOOL_CAMPUSES,home:HOMETOWNS,pets:[0,1],score:[0,1,2]})[key]||fields[key][1]
      check(typeof value==="string" && /^\d{1,2}$/.test(value) && +value<values.length)
    }
    filters[key]=value
  }
  check(Object.keys(filters).length>0,"Chọn ít nhất một tiêu chí trước khi lưu.")
  return filters
}
import {tally,trafficReport,registrationCampaign} from '../lib/traffic.js'
import {get as getLedger,put as putLedger,BlobPreconditionFailedError as SpendConflict} from '../lib/backend.js'
const spendKeys=['vietnext','student_hub','housing','ptit']
const vnDay=t=>new Date(t+25200000).toISOString().slice(0,10)
async function readSpend(path){
 const file=await getLedger(path+'.campaign-costs.json')
 const days=file?await new Response(file.stream).json():{}
 if(!days||typeof days!=='object'||Array.isArray(days)||file&&!file.blob.etag)throw Error('Invalid ledger')
 return {days,tag:file?.blob.etag}
}
async function writeSpend(path,b,now){
 const day=b.day,amounts=b.amounts
 check(typeof day==='string'&&/^\d{4}-\d\d-\d\d$/.test(day)&&Number.isFinite(Date.parse(day))&&vnDay(Date.parse(day))===day&&day>=vnDay(now-59*86400000)&&day<=vnDay(now),'Chọn ngày hợp lệ trong 60 ngày gần nhất.')
 check(amounts&&typeof amounts==='object'&&!Array.isArray(amounts)&&Object.keys(amounts).length===4&&spendKeys.every(k=>amounts[k]===null||Number.isSafeInteger(amounts[k])&&amounts[k]>=0&&amounts[k]<=1000000000),'Mỗi khoản phải là số đồng nguyên từ 0 đến 1 tỷ hoặc để trống.')
 const {days,tag}=await readSpend(path)
 const message='Chi phí đã thay đổi. Hãy làm mới báo cáo và kiểm tra lại trước khi lưu.'
 check((days[day]?.version??0)===b.version,message,409)
 const entry={version:b.version+1,amounts}
 days[day]=entry
 try{await putLedger(path+'.campaign-costs.json',JSON.stringify(days),{ifMatch:tag})}
 catch(e){if(e instanceof SpendConflict)check(false,message,409);throw e}
 return entry
}
async function trafficStore(file,visit,joined=false){
 for(let i=0;i<4;i++){
  const old=await get(file,{access,useCache:false,headers:{'Accept-Encoding':'identity'}})
  const state=old?await new Response(old.stream).json():{}
  if(!visit)return state
  if(!tally(state,visit,Date.now(),joined))return null
  try{
   await put(file,JSON.stringify(state),{access,contentType:'application/json',addRandomSuffix:false,...(old?{allowOverwrite:true,ifMatch:old.blob.etag}:{})})
   return true
  }catch(e){if(!(e instanceof BlobPreconditionFailedError)&&old)throw e}
 }
 throw Error('Traffic busy')
}
const limits = new Map();
export default async function handler(req, res) {
  return run(req, res, path);
}
// Scope the version to this login. It is never accepted as authorization.
// Reuse only the image digest within a snapshot. Tags are still bound to the viewer.
const imageKeys=new WeakMap();
function avatarTag(u,token){
 let key=imageKeys.get(u);
 if(!key){key=hash(u.p.photo);imageKeys.set(u,key)}
 return hash(token+':'+u.id+':'+key).slice(0,24);
}
function rosterTag(rows,me,token,now){
 const sent=new Set(me.sent),saved=new Set(me.saved||[]);
 const parts=[token,me.id,!!me.paused,!!me.adminHidden,!!me.inviteLimited,me.profileVersion];
 for(const u of rows){
  const outgoing=sent.has(u.id),incoming=u.sent.includes(me.id);
  parts.push(u.id,outgoing!==incoming?(outgoing?me.activity?.[u.id]:u.activity?.[me.id])?.started:null,!!u.inviteLimited,u.profileVersion,u.profileEditedAt,u.room?.version,
    Number(outgoing)+2*Number(incoming)+4*Number(saved.has(u.id)));
  if(!outgoing||!incoming)continue;
  const n=me.id<u.id?me.notes?.[u.id]:u.notes?.[me.id];
  const d=duoView(me,u,now);
  const a=me.messages.filter(m=>m.to===u.id),b=u.messages.filter(m=>m.to===me.id);
  parts.push(a.length,b.length,a.at(-1)?.at,b.at(-1)?.at,n?.togetherAt?Math.min(30,Math.floor((now-n.togetherAt)/86400000)):0,n?.rev,n?.version,n?.approved?.length,d?.id,d?.done,d?.ready);
 }
 return hash(JSON.stringify(parts));
}
// Counts belong to the invitation's send day in Vietnam. Older invites have no marker.
function openingResult(sender,recipient,result,now){
 const entry=sender.activity?.[recipient.id]
 const day=entry?.introDay
 if(!day)return
 const row=entry.days?.[day]?.intro?.[entry.introKey]
 if(row){
   row[result]++
   if(result==='accepted'||result==='declined'){
     const wait=now-entry.started
     if(Number.isFinite(wait)&&wait>=0){
       row.timed++;row.ms+=wait
       if(wait<=86400000)row.fast++
     }
   }
 }
 delete entry.introDay;delete entry.introKey
}
function openingSent(entry,now){
 const day=new Date(now+25200000).toISOString().slice(0,10)
 const bucket=entry.days[day].intro??={}
 const key=entry.opening??5
 const row=bucket[key]??={sent:0,accepted:0,declined:0,closed:0,fast:0,timed:0,ms:0}
 row.sent++
 entry.introDay=day;entry.introKey=key
}

const partnerTTL=14*86400000
async function partnerStore(path){
 const file=await getLedger(path+'.partner-rooms.json')
 const rows=file?await new Response(file.stream).json():[]
 if(!Array.isArray(rows)||file&&!file.blob.etag)throw Error('Invalid partner ledger')
 return {rows,tag:file?.blob.etag}
}
function partnerPublic(r,now){
 return r.live&&r.at<=now&&now-r.at<partnerTTL
}
function roomStats54(users){
 const result=new Map(),members=new Map(users.map(u=>[u.id,u]))
 for(const u of users){
  if(u.locked||u.paused||u.adminHidden)continue
  for(const [peer,home] of Object.entries(u.notes||{})){
   const v=members.get(peer)
   if(!v||v.locked||v.paused||v.adminHidden||!u.sent.includes(peer)||!v.sent.includes(u.id)||u.blocked.includes(peer)||v.blocked.includes(u.id))continue
   for(const r of home.shortlist||[]){
    const k=r.key+'@'+r.version
    if(!result.has(k))result.set(k,{saved:0,seen:0,reviews:new Map()})
    const row=result.get(k)
    row.saved++
    if([peer,u.id].every(id=>r.steps?.[id]?.includes('visited')))row.seen++
    for(const id of [peer,u.id]){
     const entry=r.feedback?.[id]
     if(entry&&(!row.reviews.has(id)||row.reviews.get(id).at<entry.at))row.reviews.set(id,entry)
    }
   }
  }
 }
 return r=>{
  const x=result.get(r.id+'@'+r.version)
  if(!x)return {saved:0,seen:0,count:0,flags:[0,0,0]}
  const reviews=[...x.reviews.values()],rated=reviews.filter(a=>a.rating)
  return {saved:x.saved,seen:x.seen,count:rated.length,stars:rated.length?Math.round(10*rated.reduce((n,a)=>n+a.rating,0)/rated.length)/10:null,flags:['price','full','wrong'].map(k=>reviews.filter(a=>a.issue===k).length)}
 }
}
async function clearHost54(path,me){
 const host=hash('room-host:'+me.id)
 const {rows,tag}=await partnerStore(path)
 const next=rows.filter(x=>x.host!==host)
 if(rows.length!==next.length)await putLedger(path+'.partner-rooms.json',JSON.stringify(next),{ifMatch:tag})
}

const tourDay55=86400000
const hostKey55=u=>hash('room-host:'+u.id)
const guestKey55=u=>hash('room-visit:'+u.id)
async function visitStore55(path,now){
 const name=path+'.room-visits.json',file=await getLedger(name)
 const rows=file?await new Response(file.stream).json():[]
 if(!Array.isArray(rows)||file&&!file.blob.etag)throw Error('Invalid viewing ledger')
 return {rows:rows.filter(t=>t.when>now-30*tourDay55),async save(list){
  try{await putLedger(name,JSON.stringify(list),{ifMatch:file?.blob.etag})}
  catch(e){if(e instanceof SpendConflict)check(false,'Lịch vừa thay đổi. Hãy làm mới.',409);throw e}
 }}
}
function liveRooms55(rows,users,now){
 const hosts=new Map(users.map(u=>[hostKey55(u),u]))
 return rows.filter(r=>{
  const u=hosts.get(r.host)
  return partnerPublic(r,now)&&r.slots>0&&(!r.host||u&&!u.locked&&!u.adminHidden&&!u.inviteLimited)
 })
}
function state55(t,rooms,now){
 if(t.state==='cancelled'||t.state==='declined'||t.state==='visited')return t.state
 if(!rooms.some(r=>r.id===t.room&&r.version===t.version&&r.host===t.host))return 'stale'
 if(t.state==='waiting'&&t.when<=now)return 'expired'
 if(t.state==='accepted'&&t.when+7*tourDay55<now)return 'past'
 return t.state
}
function channel56(t,users,state,now){
 if(!['waiting','accepted','visited'].includes(state)||now>t.when+7*tourDay55||t.silenced)return false
 const h=users.find(u=>hostKey55(u)===t.host),g=users.find(u=>guestKey55(u)===t.guest)
 return !!(h&&g&&![h,g].some(u=>u.locked||u.adminHidden||u.inviteLimited)&&!h.blocked.includes(g.id)&&!g.blocked.includes(h.id))
}
function result56(t){
 if(t.hostChoice==='rent'&&t.guestChoice==='rent')return 'rented'
 if(t.hostChoice==='pass'||t.guestChoice==='pass')return 'passed'
 return t.hostChoice||t.guestChoice?'single':'unknown'
}
async function market55(path,me,users,now,thread){
 const rooms=liveRooms55((await partnerStore(path)).rows,users,now)
 const host=me&&hostKey55(me),guest=me&&guestKey55(me)
 const list=rooms.map(r=>({
  id:r.id,version:r.version,name:r.name,area:r.area,slots:r.slots,price:r.price,utilities:r.utilities,fees:r.fees,
  deposit:r.deposit,distance:r.distance,expiresAt:r.at+partnerTTL,checkedAt:r.checkedAt,direct:!!r.host,own:!!host&&host===r.host,
  url:!r.host&&me?r.url:undefined
 }))
 const visits=me?(await visitStore55(path,now)).rows.filter(t=>t.host===host||t.guest===guest).map(t=>{
  const state=state55(t,rooms,now),incoming=t.host===host
  const chat=channel56(t,users,state,now),log=t.chat||[],seen=incoming?t.hostRead:t.guestRead
  const messages=chat&&thread===t.code?log.map(m=>({mine:m.host===incoming,at:m.at,text:m.text})):undefined
  return {chat,messages,unread:chat?log.slice(seen||0).filter(m=>m.host!==incoming).length:0,choice:incoming?t.hostChoice:t.guestChoice,outcome:result56(t),code:t.code,name:t.name,area:t.area,when:t.when,party:t.party,incoming,state,rev:t.rev,
   place:['accepted','visited'].includes(state)?t.place:undefined,marked:!!(incoming?t.hostSeen:t.guestSeen)}
 }):[]
 return {list,visits,logged:!!me,hostOnly:!!me?.hostOnly,now}
}
async function changeVisit55(path,me,users,b,now){
 const rooms=liveRooms55((await partnerStore(path)).rows,users,now)
 const store=await visitStore55(path,now),list=store.rows
 const host=hostKey55(me),guest=guestKey55(me)
 if(b.op==='ask'){
  check(!me.hostOnly&&!me.inviteLimited&&!me.adminHidden,'Tài khoản này chưa thể gửi lịch.',403)
  const r=rooms.find(r=>r.id===b.room&&r.version===b.version)
  check(r?.host&&host!==r.host,'Tin đã đổi hoặc không hỗ trợ đặt lịch trực tiếp.',409)
  const landlord=users.find(u=>hostKey55(u)===r.host)
  check(landlord&&!landlord.blocked.includes(me.id)&&!me.blocked.includes(landlord.id),'Không thể liên hệ.',403)
  check([1,2].includes(b.party)&&b.party<=r.slots,'Không đủ chỗ.')
  check(Number.isSafeInteger(b.when)&&b.when>=now+1800000&&b.when<Math.min(now+14*tourDay55,r.at+partnerTTL)&&b.when%60000===0,'Chọn giờ cách hiện tại ít nhất 30 phút và trước khi tin hết hạn.')
  const hour=new Date(b.when+25200000).getUTCHours()
  check(hour>=7&&hour<21,'Giờ xem từ 7h đến trước 21h.')
  const open=list.filter(t=>t.guest===guest&&['waiting','accepted'].includes(state55(t,rooms,now))&&t.when>now)
  check(!open.some(t=>t.room===r.id),'Bạn đã có lịch chờ hoặc được nhận cho phòng này.',409)
  check(open.length<5&&list.filter(t=>t.guest===guest&&now-t.at<tourDay55).length<8&&list.length<3000,'Đã đạt giới hạn yêu cầu. Hãy thử lại sau.',429)
  list.unshift({code:id().slice(0,18),host:r.host,guest,room:r.id,version:r.version,name:r.name,area:r.area,party:b.party,when:b.when,at:now,state:'waiting',rev:1})
 }else{
  const t=list.find(t=>t.code===b.code)
  check(t&&(t.guest===guest||t.host===host),'Không có quyền xử lý lịch.',403)
  const incoming=t.host===host,state=state55(t,rooms,now)
  check(t.rev===b.rev,'Lịch đã cập nhật, hãy làm mới.',409)
  if(['message','read','mute'].includes(b.op)){
   check(channel56(t,users,state,now),'Cuộc trò chuyện đã đóng.',403)
   const log=t.chat??=[]
   if(b.op==='mute'){t.silenced=true;delete t.chat}
   else{
    if(b.op==='message'){
     check(typeof b.text==='string'&&b.text.trim()&&b.text.length<=320&&!/[\u0000-\u0008\u000b-\u001f\u202a-\u202e]/u.test(b.text),'Tin nhắn cần từ 1 đến 320 ký tự.')
     check(log.length===b.count,'Có tin mới. Hãy tải lại trước khi gửi.',409)
     check(log.length<60&&log.filter(m=>m.host===incoming&&now-m.at<60000).length<8,'Tối đa 8 tin mỗi phút và 60 tin mỗi lịch.',429)
     log.push({host:incoming,at:now,text:b.text.trim()})
    }
    const key=incoming?'hostRead':'guestRead'
    if(b.op==='read'&&(t[key]||0)===log.length)return
    t[key]=log.length
   }
  }else if(b.op==='rent'||b.op==='pass'){
   check(state==='visited'&&now>=t.when,'Cần cả hai bên xác nhận đã xem.',409)
   t[incoming?'hostChoice':'guestChoice']=b.op
   t[incoming?'hostChoiceAt':'guestChoiceAt']=now
  }else if(b.op==='seen'){
   check(!(incoming?t.hostSeen:t.guestSeen),'Bạn đã xác nhận.',409)

   check(state==='accepted'&&now>=t.when,'Chỉ xác nhận sau giờ hẹn.',409)
   t[incoming?'hostSeen':'guestSeen']=true
   if(t.hostSeen&&t.guestSeen)t.state='visited'
  }else{
   check(state==='waiting'||state==='accepted'&&t.when>now,'Lịch không còn hiệu lực.',409)
   if(b.op==='cancel'){t.state='cancelled';delete t.place}
   else{
    check(incoming&&state==='waiting'&&['accept','decline'].includes(b.op),'Chỉ chủ tin được phản hồi.',403)
    if(b.op==='accept'){
     check(!me.adminHidden&&!me.inviteLimited&&typeof b.place==='string'&&/^[\p{L}\p{M}0-9 ,.-]{5,80}$/u.test(b.place.trim())&&b.place.replace(/\D/g,'').length<8,'Nhập điểm gặp công cộng, không kèm số điện thoại.')
     check(!list.some(x=>(x.host===t.host||x.guest===t.guest)&&Math.abs(x.when-t.when)<1800000&&state55(x,rooms,now)==='accepted'),'Một bên đã có lịch trong vòng 30 phút.',409)
     t.state='accepted';t.place=b.place.trim()
    }else t.state='declined'
   }
  }
  if(!['message','read','mute'].includes(b.op))t.rev++
 }
 await store.save(list)
}
async function control55(path,users,now,rows){
 const rooms=liveRooms55(rows,users,now),stats={lease:{rented:0,passed:0,single:0,unknown:0,mature:0,week:0},live:rooms.length,direct:rooms.filter(x=>x.host).length,slots:rooms.reduce((s,x)=>s+x.slots,0),pending:rows.filter(x=>x.pending).length,waiting:0,accepted:0,visited:0,total:0,declined:0,cancelled:0,past:0,stale:0,expired:0}
 for(const t of (await visitStore55(path,now)).rows){
  if(t.state==='visited'&&t.when<=now){
   const k=result56(t)
   stats.lease[k]++
   if(t.when<=now-7*tourDay55){
    stats.lease.mature++
    if(k==='rented'&&Math.max(t.hostChoiceAt,t.guestChoiceAt)<=t.when+7*tourDay55)stats.lease.week++
   }
  }
  if(t.at<now-30*tourDay55)continue
  stats.total++;stats[state55(t,rooms,now)]++
 }
 return stats
}

async function fees53(path,b,now){
 const name=path+'.partner-fees.json'
 const file=await getLedger(name)
 const entries=file?await new Response(file.stream).json():[]
 if(!Array.isArray(entries)||file&&!file.blob.etag)throw Error('Invalid fee ledger')
 if(!b)return entries
 const {ref,partner,expected,received,day,version}=b
 check(typeof ref==='string'&&/^[A-Z][A-Z0-9_-]{2,23}$/.test(ref)&&!/\d{9}/.test(ref),'Dùng mã riêng từ 3 đến 24 ký tự, bắt đầu bằng chữ, không dùng số điện thoại.')
 check(typeof day==='string'&&/^20\d\d-\d\d-\d\d$/.test(day)&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day&&day<=new Date(now+25200000).toISOString().slice(0,10),'Ngày ghi nhận không hợp lệ.')
 check([expected,received].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9)&&received<=expected,'Tiền đã thu phải nằm trong khoản dự kiến.')
 const old=entries.find(r=>r.ref===ref)
 check(old?version===old.version&&old.partner===partner:version===0,'Trùng mã hoặc bản ghi đã thay đổi. Hãy tải lại.',409)
 if(!old){
  check(entries.length<1500&&partner&&(await partnerStore(path)).rows.some(r=>r.partner===partner),'Chọn mã đối tác đã có tin.')
 }
 const payments=old?.payments||[]
 const opening=old?.opening??old?.received??0
 const delta=received-(old?.received||0)
 if(delta){
  const date=b.paymentDay||day
  check(typeof date==='string'&&/^20\d\d-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date&&date<=new Date(now+25200000).toISOString().slice(0,10),'Ngày thu hoặc điều chỉnh không hợp lệ.')
  check(payments.length<150,'Đã đạt giới hạn 150 lần cập nhật khoản thu.')
  payments.push({day:date,amount:delta,at:now})
 }
 const entry={ref,partner,day,expected,received,opening,payments,at:now,version:version+1}
 if(old)Object.assign(old,entry)
 else entries.unshift(entry)
 try{await putLedger(name,JSON.stringify(entries),{ifMatch:file?.blob.etag})}
 catch(e){if(e instanceof SpendConflict)check(false,'Sổ vừa thay đổi. Hãy tải lại.',409);throw e}
 return entries
}
function remember53(space,a,b,now){
 for(const r of space.shortlist||[]){
  const source=r.source||'unknown',partner=r.partner||''
  const log=space.roomMilestones??=[]
  let row=log.find(x=>x.source===source&&x.partner===partner)
  if(!row){row={source,partner,at:[]};log.push(row)}
  const both=stage=>[a,b].every(k=>r.steps?.[k]?.includes(stage))
  const flags=[true,r.votes[a]==='yes'&&r.votes[b]==='yes',both('planned'),both('visited'),both('residents')&&[a,b].every(k=>space.residents?.includes(k))]
  flags.forEach((ok,i)=>{if(ok)row.at[i]??=i===0?r.at||now:now})
 }
}

async function managePartner(path,b,now,host){
 const {rows,tag}=await partnerStore(path)
 const old=rows.find(r=>r.id===b.key)
 check(b.key?old&&old.version===b.version:b.version===0,'Tin đã thay đổi. Hãy tải lại.',409)
 if(host){
  check(['save','pause','remove'].includes(b.op)&&(!old||old.host===host),'Bạn chỉ được sửa tin của mình.',403)
  if(b.op==='save'){
   check(b.consent===true,'Hãy xác nhận quyền đăng tin.')
   check(old||rows.filter(x=>x.host===host).length<3&&rows.filter(x=>x.host&&!x.live).length<40,'Đã đủ tin chờ duyệt hoặc đủ 3 tin của bạn.')
   b={...b,partner:old?.partner||'CT-'+host.slice(0,12).toUpperCase().replace(/[0-9]/g,d=>'ABCDEFGHIJ'[d]),source:'host'}
  }
 }
 check(['save','show','pause','remove','verify','unverify'].includes(b.op))
 if(b.op==='save'){
  const {name,source,area,price,slots,url}=b
  const partner=typeof b.partner==='string'?b.partner.trim().toUpperCase():''
  check(!partner||/^[A-Z][A-Z0-9_-]{1,17}$/.test(partner)&&!/[0-9]{8}/.test(partner),'Mã đối tác từ 2 đến 18 ký tự, bắt đầu bằng chữ cái, không dùng số điện thoại.')
  const costs={}
  for(const field of ['utilities','fees','deposit','distance']){
   const x=b[field]??null
   check(x===null||Number.isInteger(x)&&x>=0&&x<=(field==='distance'?200000:100000000),'Chi phí hoặc khoảng cách không hợp lệ.')
   costs[field]=x
  }
  check(typeof name==='string'&&/^[\p{L}\p{M}\d ._-]{3,55}$/u.test(name.trim())&&!/\d{8}/.test(name),'Dùng tên tin ngắn, không ghi số điện thoại.')
  check(['host','zalo','facebook'].includes(source)&&Number.isInteger(area)&&area>=0&&area<20)
  check(Number.isInteger(price)&&price>=0&&price<=100000000&&Number.isInteger(slots)&&slots>=1&&slots<=6)
  check(typeof url==='string'&&url.length<350&&/^https:\/\/(?:(?:www\.|m\.)?facebook\.com|zalo\.me)\/[a-zA-Z0-9._\/-]+$/.test(url)&&!url.includes('..')&&!url.includes('zalo.me/g/'),'Dùng liên kết công khai Facebook hoặc Zalo, bỏ phần sau dấu hỏi.')
  check(!rows.some(r=>r!==old&&r.url===url&&r.name===name.trim()),'Tin này đã có trong danh sách.')
  check(old||rows.length<100,'Đã đủ 100 tin. Hãy xóa tin không còn dùng.')
  const r=old||{id:'partner-'+id(),version:0}
  if(host){r.host=host;r.pending=true;r.withdrawn=false}
  delete r.checkedAt
  Object.assign(r,{partner,...costs,name:name.trim(),source,area,price,slots,url,version:r.version+1,at:now,live:false})
  if(!old)rows.unshift(r)
 }else{
  check(old)
  if(b.op==='verify'||b.op==='unverify'){
   check(!host&&partnerPublic(old,now),'Chỉ đối chiếu tin đang hiển thị.',409)
   check((old.checkedAt||0)===(b.previousCheck||0),'Trạng thái kiểm tra đã thay đổi.',409)
   if(b.op==='verify'){
    check(old.price>0&&b.priceChecked===true&&b.slotsChecked===true&&b.locationChecked===true,'Cần đối chiếu giá, khu vực và chỗ trống với chủ trọ.')
    old.checkedAt=now
   }else delete old.checkedAt
  }
  else if(b.op==='remove')rows.splice(rows.indexOf(old),1)
  else{
   check(b.op!=='show'||b.confirmed===true,'Cần xác nhận quyền chia sẻ và chỗ trống.')
   if(host&&b.op==='pause')old.withdrawn=true
   check(b.op!=='show'||!old.withdrawn,'Chủ trọ đã tạm ẩn. Cần chủ trọ gửi lại tin.',409)
   delete old.checkedAt;old.pending=false;old.at=now;old.live=b.op==='show';old.version++
  }
 }
 try{await putLedger(path+'.partner-rooms.json',JSON.stringify(rows),{ifMatch:tag})}
 catch(e){if(e instanceof SpendConflict)check(false,'Nguồn phòng vừa thay đổi. Tải lại trước khi lưu.',409);throw e}
 return rows
}
async function roomPool(users,me,peer,path,now){
 const limit=(1+Math.min(me.p.budget,peer.p.budget))*500000
 check(Number.isSafeInteger(limit)&&limit>0,'Cần có ngân sách của cả hai.')
 const choices=[]
 function addRoom(r,details){
  if(!r||r.slots<2||!Number.isInteger(r.slots))return
  const area=Number(me.p.area===r.area)+Number(peer.p.area===r.area)
  if(!area||r.price>limit||!Number.isInteger(r.price)||r.price<0)return
  choices.push({...details,area:r.area,slots:r.slots,price:r.price,size:r.size,version:r.version,areaMatches:area})
 }
 for(const u of users)if(u.room&&visible(u,me)&&visible(u,peer)&&!u.p.extra?.hidden)addRoom(u.room,{id:u.id,name:u.p.name})
 let unavailable=false
 try{
  for(const r of (await partnerStore(path)).rows)if(partnerPublic(r,now))addRoom(r,{id:r.id,name:r.name,checkedAt:r.checkedAt,approvedAt:r.at,source:r.source,url:r.url,utilities:r.utilities,fees:r.fees,deposit:r.deposit,distance:r.distance})
 }catch{unavailable=true}
 choices.sort((a,b)=>Number(!a.price)-Number(!b.price)||b.areaMatches-a.areaMatches||a.price-b.price||b.slots-a.slots||a.id.localeCompare(b.id))
 return {choices,limit,unavailable}
}
function boardRows(space,choices,me,peer){
 return (space?.shortlist||[]).map((item,index)=>{
  const r=choices.find(x=>x.id===item.key&&x.version===item.version)
  const track={feedback:item.feedback?.[me.id],mySteps:item.steps?.[me.id]||[],peerSteps:item.steps?.[peer.id]||[],ref:item.ref}
  if(!r)return {index,unavailable:true,...track}
  const mine=item.votes[me.id],other=item.votes[peer.id]
  return {...r,...track,index,mine,other,agreed:mine==='yes'&&other==='yes'}
 })
}
async function editBoard(space,users,me,peer,path,b,now){
 const list=space.shortlist??=[]
 const item=list[b.index]
 if(b.choice==='remove'){
  check(Number.isInteger(b.index)&&item,'Phòng đã bị gỡ.',409)
  list.splice(b.index,1)
  return
 }
 if(b.choice==='feedback'){
  check(Number.isInteger(b.index)&&item&&item.key===b.key&&item.version===b.listingVersion,'Tin đã thay đổi.',409)
  if(b.clear===true){if(item.feedback)delete item.feedback[me.id];return}
  const room=(await partnerStore(path)).rows.find(r=>r.id===item.key&&r.version===item.version&&partnerPublic(r,now))
  check(room&&room.host!==hash('room-host:'+me.id),'Tin không thể nhận phản hồi.',409)
  check(['','price','full','wrong'].includes(b.issue)&&Number.isInteger(b.rating)&&b.rating>=0&&b.rating<=5&&(b.issue||b.rating),'Chọn lý do báo tin hoặc số sao.')
  check(!b.rating||item.steps?.[me.id]?.includes('visited'),'Hãy xác nhận đã xem phòng trước.')
  item.feedback??={}
  item.feedback[me.id]={rating:b.rating,issue:b.issue,at:now}
  return
 }
 if(b.choice==='mark'){
  check(Number.isInteger(b.index)&&item&&['planned','visited','residents'].includes(b.stage)&&typeof b.value==='boolean')
  if(!item.ref){
   const {choices}=await roomPool(users,me,peer,path,now)
   const current=choices.find(x=>x.id===item.key&&x.version===item.version)
   check(current,'Tin đã thay đổi.',409)
   item.source=current.source||'member'
   item.ref=id().slice(-8)
   if(current.source)item.partner=(await partnerStore(path)).rows.find(x=>x.id===item.key&&x.version===item.version)?.partner||''
  }
  if(b.value&&b.stage==='residents'){
   check(space.residents?.includes(me.id),'Hãy xác nhận ở chung trong không gian chung trước.')
   check(!list.some(x=>x!==item&&x.steps?.[me.id]?.includes('residents')),'Hãy bỏ xác nhận ở phòng cũ trước.')
  }
  item.steps??={}
  const marks=new Set(item.steps[me.id]||[])
  if(b.value)marks.add(b.stage)
  else marks.delete(b.stage)
  item.steps[me.id]=[...marks]
  if(b.stage==='visited'&&!b.value&&item.feedback?.[me.id])item.feedback[me.id].rating=0
  return
 }
 const {choices}=await roomPool(users,me,peer,path,now)
 if(b.choice==='save'){
  const r=choices.find(r=>r.id===b.key&&r.version===b.listingVersion)
  check(r&&!list.some(x=>x.key===r.id&&x.version===r.version),'Tin đã thay đổi hoặc đã lưu. Hãy tải lại.',409)
  check(list.length<8,'Hai bạn có thể lưu tối đa 8 phòng. Hãy gỡ một phòng cũ.')
  let partner=''
  if(r.source){
   const origin=(await partnerStore(path)).rows.find(x=>x.id===r.id&&x.version===r.version&&partnerPublic(x,now))
   check(origin,'Tin vừa thay đổi.',409)
   partner=origin.partner||''
  }
  list.push({key:r.id,version:r.version,votes:{},at:now,partner,source:r.source||'member',ref:id().slice(-8)})
  space.firstRoomSaved??=now
 }else{
  check(Number.isInteger(b.index)&&item&&['yes','maybe','no'].includes(b.choice))
  check(choices.some(r=>r.id===item.key&&r.version===item.version),'Tin không còn phù hợp. Tải lại danh sách.',409)
  if(b.choice==='yes')for(const x of list)if(x.votes[me.id]==='yes')delete x.votes[me.id]
  item.votes[me.id]=b.choice
  if(item.votes[me.id]==='yes'&&item.votes[peer.id]==='yes')space.firstRoomAgreed??=now
 }
}

export async function run(req, res, path) {
  const archivePath=path+".reports.json";
  res.setHeader("Cache-Control", "private, no-store");
  try {
    if (req.method === "GET") {
      if (configured && req.url?.includes("google=1")) {
        const nonce = id();
        res.setHeader("Set-Cookie", nonceCookie(nonce));
        return res.json({ clientId: audience, nonce });
      }
      return res.json({ online: true, mapsEmbed:process.env.PUBLIC_MAPS_EMBED_KEY||null, gemini: !!freeKey(), google: configured, turnstile: publicKey(), analytics: /^G-[A-Z0-9]{4,20}$/.test(process.env.GA4_MEASUREMENT_ID||"") ? process.env.GA4_MEASUREMENT_ID : null });
    }
    check(
      req.method === "POST" &&
        req.headers["content-type"] === "application/json" &&
        (!req.headers.origin ||
          new URL(req.headers.origin).host === req.headers.host),
      "Yêu cầu không hợp lệ.",
      403,
    );
    const b = req.body,
      action = b.action,
      now = Date.now();
    const query=b.pagedPhotos===true?b.discovery:undefined;
    if(query!==undefined)check(validQuery(query),"Yêu cầu phân trang không hợp lệ.");
    const preview=Object.hasOwn(b,"previewAdmin");
    if(preview)check(["overview","archives"].includes(action)&&typeof b.previewAdmin==="string"&&b.previewAdmin.length<=254,
      "Chế độ xem trước chỉ cho phép đọc.",403);
    check(JSON.stringify(b).length < (action==="room"?3800000:30000),"Tệp quá lớn. Chọn tối đa 2,8 MB sau khi nén.");
    if (
      [
        "login",
        "google",
        "linkGoogle",
        "join",
        "recover",
        "roomVisit","hostDesk","partnerFees","signal","flag","moderate","roles","exportRequest","room",
        "keyStart",
        "keyLogin",
      ].includes(action)
    ) {
      const ip = (action==="signal"?"signal:":action==="room"?"room:":"")+(req.headers["x-real-ip"] || "local");
      if (limits.size > 5000) limits.clear();
      let rate = limits.get(ip);
      if (!rate || rate.end < now)
        limits.set(ip, (rate = { n: 0, end: now + 60000 }));
      check(++rate.n <= (action==="signal"?60:15), "Vui lòng thử lại sau một phút.", 429);
    }
    const trafficFile=path+'.traffic.json'
    if(action==='traffic'){
      check(req.headers.origin&&typeof b.visit==='string'&&/^[a-f0-9]{32}$/.test(b.visit)&&JSON.stringify(b).length<350)
      const key='traffic:'+(req.headers['x-real-ip']||'local')
      if(limits.size>5000)limits.clear()
      if(!(limits.get(key)?.end>now))limits.set(key,{n:0,end:now+60000})
      check(++limits.get(key).n<=90,'Vui lòng thử lại sau.',429)
      return res.json({ok:!!await trafficStore(trafficFile,b)})
    }
    if (action === "read" && !req.headers.cookie?.includes("rm="))
      return res.json({});

    const identity =
      action === "google" ||
      action === "linkGoogle" ||
      (action === "join" && b.credential)
        ? await googleIdentity(req)
        : null;
    // Google registration already proves ownership via a verified ID token
    // bound to this browser nonce. Password signup and recovery need Turnstile.
    if (!path.startsWith("checks/") && !(action==="join" && identity?.sub))
      await verifyChallenge(action, b.turnstileToken);
    const token = hash(
      req.headers.cookie?.match(/(?:^|; )rm=([a-f0-9]{48})(?:;|$)/)?.[1] || "",
    );
    if(action==='roomMarket'){
      const roster=await readRoster(path)
      const member=roster.find(x=>x.session===token&&x.expire>now)
      check(!member?.locked,'Tài khoản đã bị khóa.',403)
      return res.json(await market55(path,member,roster,now,b.code))
    }
    if(action==="avatarPage"){
      check(typeof b.viewer==="string"&&b.viewer.length<=128&&
        Array.isArray(b.ids)&&b.ids.length>0&&b.ids.length<=12&&
        b.ids.every(id=>typeof id==="string"&&id.length<=128));
      const users=await avatarMembers(path,b.viewer,b.ids);
      const me=users.find(u=>u.id===b.viewer&&u.session===token&&u.expire>Date.now());
      check(me,"Vui lòng đăng nhập lại.",401);
      check(!me.locked,"Tài khoản đã bị khóa.",403);
      const ids=new Set(b.ids);
      const photos=users.filter(u=>ids.has(u.id)&&u.p.photo&&visible(u,me))
        .map(u=>({id:u.id,tag:avatarTag(u,token),photo:u.p.photo}));
      return res.json({photos});
    }
    // Hold the row lock only through the member change. The callback for
    // cookies, analytics, AI and response rendering runs after COMMIT.
    const archiveDue=users=>users.length>0&&Date.now()-(users[0].archiveAttempt||0)>=interval;
    const processMembers = async () => {
      const old = action==="read"?null:await get(path, {access, useCache:false});
      const users = action==="read"?await readRoster(path):old?await new Response(old.stream).json():[];
      const now = Date.now();
      let me = users.find((u) => u.session === token && u.expire > now),
        cookie,
        recovery,
        optionsJSON;
      let brief;
      // A verified operator can manage the site without a matching profile.
      // The operator session cannot perform member actions or claim an old profile.
      const operatorPath=path+".operator.json";
      const rolePath=path+".roles.json";
      const management=["partnerFees","partnerRooms","overview","campaignCost","moderate","archives","stats","roles","journal","rightsHistory","exportRequest","logout"].includes(action);
      const roleFile=(identity||management||me?.delegate)?await get(rolePath):null;
      const roles=roleFile?await new Response(roleFile.stream).json():
        initialRoles(path.startsWith("checks/")?"":process.env.RM_INITIAL_ADMINS);
      const persistRoles=()=>put(rolePath,JSON.stringify(roles),{ifMatch:roleFile?.blob.etag});
      // Changes and their audit entries commit in the same member transaction.
      const logPath=path+".admin-events.json";
      async function journal(){
        const file=await get(logPath);
        const entries=file?await new Response(file.stream).json():[];
        return {entries,version:file?.blob.etag};
      }
      // History belongs to a particular grant. Re-adding an email creates a new key.
      const historyPath=m=>path+".rights-"+hash(m.key)+".json";
      const versionOf=(m,number,permissions,at,source,restoredFrom=null)=>({
        id:hash(JSON.stringify(["rights",m.key,number,permissions])),
        number,permissions:[...permissions],at,source,restoredFrom
      });
      function legacyVersions(m,entries){
        const current=effective(m),number=m.revision||0;
        const fallback=[versionOf(m,number,current,null,"baseline")];
        const changes=[];
        let grant;
        for(const event of entries){
          if(event.target!==m.email||event.actor!=="owner")continue;
          if(event.op==="grant"){grant=event;break}
          if(event.op==="revoke"||event.op==="restoreRights")return fallback;
          if(event.op==="permissions")changes.push(event);
        }
        if(changes.length!==number)return fallback;
        const versions=[],selected=new Set(current);
        const ordered=()=>rules.filter(([key])=>selected.has(key)).map(([key])=>key);
        for(const [i,event] of changes.entries()){
          if(!Number.isFinite(event.at)||typeof event.reason!=="string")return fallback;
          versions.push(versionOf(m,number-i,ordered(),event.at,"legacy"));
          const seen=new Set();
          for(const part of event.reason.split(" · ")){
            const item=rules.find(([,label])=>part==="Thêm: "+label||part==="Gỡ: "+label);
            if(!item||seen.has(item[0]))return fallback;
            const key=item[0],added=part.startsWith("Thêm: ");
            if(selected.has(key)!==added)return fallback;
            seen.add(key);
            if(added)selected.delete(key);else selected.add(key);
          }
          if(!validRules(ordered()))return fallback;
        }
        // Earlier grants started either with all delegate rights or summary only.
        if(selected.size!==rules.length&&!(selected.size===1&&selected.has("summary")))return fallback;
        versions.push(versionOf(m,0,ordered(),grant?.at||null,grant?"grant":"baseline"));
        return versions;
      }
      async function rightsHistory(m,entries){
        const file=await get(historyPath(m));
        const versions=file?await new Response(file.stream).json():legacyVersions(m,entries);
        const current=effective(m);
        check(versions.length&&versions[0].number===(m.revision||0)&&
          versions[0].permissions.length===current.length&&current.every(k=>versions[0].permissions.includes(k)),
          "Lịch sử chưa khớp quyền hiện tại. Hãy làm mới để kiểm tra.",409);
        return {versions,etag:file?.blob.etag};
      }
      async function audit(user,op,target="",reason=""){
        if(!hasAccess(user,roles))return;
        const actor=allowed(user)?"owner":roles.members.find(m=>m.key===user.delegate.key).email;
        const {entries,version}=await journal();
        entries.unshift({at:now,actor,op,target,reason});
        await put(logPath,JSON.stringify(entries.slice(0,2000)),{ifMatch:version});
      }
      const settings=()=>({
        admins:roles.members.map(m=>m.email),
        grants:roles.members.map(m=>({email:m.email,permissions:effective(m),revision:hash(JSON.stringify([m.key,m.revision||0]))}))
      });
      const signIn=async account=>{
        authorize(account,identity,roles);
        await audit(account,'login');
        if(allowed(account)&&roles.ownerSub!==account.googleSub){
          roles.ownerSub=account.googleSub;
          await persistRoles();
        }
      };
      async function sessions(){
        const file=await get(operatorPath);
        const data=file?await new Response(file.stream).json():{};
        const active=(data.sessions||[data]).filter(o=>o.expire>now && hasAccess(o,roles));
        return {active,save:list=>put(operatorPath,JSON.stringify({sessions:list}),{ifMatch:file?.blob.etag})};
      }
      if(!me && req.headers.cookie?.includes("rm=") && management){
        const {active,save}=await sessions();
        const operator=active.find(o=>o.session===token);
        if(operator && !users.some(u=>u.googleSub===operator.googleSub && u.locked)){
          if(action==="logout"){
            await audit(operator,'logout');
            await save(active.filter(o=>o!==operator));
            return () => {
              res.setHeader("Set-Cookie","rm=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"+(process.env.VERCEL?"; Secure":""));
              return res.json({});
            };
          }
          me=operator;
        }
      }
      const oldAlbum=me?.album;
      const rpID = process.env.VERCEL
        ? "roommatematch-hanoi.vercel.app"
        : "localhost";
      const expectedOrigin = process.env.VERCEL
        ? "https://" + rpID
        : "http://localhost:8041";
      if (action === "google") {
        me = users.find((u) => u.googleSub === identity.sub);
        if (!me) {
          const raw=id();
          const operator={id:"operator",googleSub:identity.sub,session:hash(raw),expire:now+3600000};
          await signIn(operator);
          if(hasAccess(operator,roles)){
            const {active,save}=await sessions();
            operator.id="operator-"+hash(identity.sub).slice(0,16);
            await save([...active.filter(o=>o.googleSub!==identity.sub),operator]);
            return () => {
              res.setHeader("Set-Cookie",[
                "rm="+raw+"; HttpOnly; Path=/; SameSite=Lax; Max-Age=3600"+(process.env.VERCEL?"; Secure":""),
                nonceCookie("")
              ]);
              return res.json({operatorOnly:true});
            };
          }
          check(
            !users.some((u) => u.login === identity.email),
            "Email này đã có tài khoản. Hãy đăng nhập bằng mật khẩu rồi liên kết Google trong Hồ sơ.",
          );
          return () => res.json({
            signup: { name: identity.name, email: identity.email },
          });
        }
        cookie = id();
        me.session = hash(cookie);
        me.expire = now + 604800000;
      } else if (
        ["enrollStart", "enroll", "keyStart", "keyLogin"].includes(action)
      ) {
        const enroll = action.startsWith("enroll");
        if (!enroll)
          me = users.find(
            (u) => u.login === str(b.login, 120, 4).toLowerCase(),
          );
        check(
          me && (enroll || me.device),
          "Chưa có khóa truy cập. Hãy đăng nhập với mật khẩu và thêm khóa trong Hồ sơ.",
        );
        if (enroll) verifyPassword(me, b.pass);
        if (action.endsWith("Start")) {
          optionsJSON = enroll
            ? await generateRegistrationOptions({
                rpID,
                rpName: "RoommateMatch",
                userID: Buffer.from(me.id),
                userName: me.login,
                authenticatorSelection: {
                  userVerification: "required",
                  residentKey: "preferred",
                },
              })
            : await generateAuthenticationOptions({
                rpID,
                userVerification: "required",
                allowCredentials: [{ id: me.device.id }],
              });
          me.challenge = {
            value: optionsJSON.challenge,
            enroll,
            until: now + 120000,
          };
        } else {
          const c = me.challenge;
          check(
            c && c.until > now && c.enroll === enroll,
            "Yêu cầu đã hết hạn. Hãy thử lại.",
          );
          const opts = {
            response: b.response,
            expectedOrigin,
            expectedRPID: rpID,
            expectedChallenge: c.value,
            requireUserVerification: true,
          };
          try {
            if (enroll) {
              const r = await verifyRegistrationResponse(opts);
              check(r.verified);
              const { id, publicKey, counter } = r.registrationInfo.credential;
              me.device = {
                id,
                publicKey: Buffer.from(publicKey).toString("base64"),
                counter,
              };
            } else {
              check(b.response.id === me.device.id);
              const r = await verifyAuthenticationResponse({
                ...opts,
                credential: {
                  ...me.device,
                  publicKey: Buffer.from(me.device.publicKey, "base64"),
                },
              });
              check(r.verified);
              me.device.counter = r.authenticationInfo.newCounter;
              cookie = id();
              me.session = hash(cookie);
              me.expire = now + 604800000;
            }
          } catch {
            check(false, "Không xác nhận được khóa truy cập. Hãy thử lại.");
          }
          delete me.challenge;
        }
      } else if (["login", "join", "recover"].includes(action)) {
        const login = str(b.login, 120, 4).toLowerCase();
        check(
          /^[a-z0-9._-]{4,30}$/.test(login) ||
            /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(login),
          "Nhập email hợp lệ hoặc tên không dấu 4–30 ký tự.",
        );
        check(
          typeof b.pass === "string" &&
            b.pass.length >= 10 &&
            b.pass.length <= 120,
          "Mật khẩu cần từ 10 đến 120 ký tự.",
        );
        me = users.find((u) => u.login === login);
        const salt = me?.salt || id(),
          key = scryptSync(b.pass, salt, 64);
        if (action === "join") {
          check(!me, "Tên đăng nhập đã được dùng.");
          if (identity)
            check(
              identity.email === login &&
                !users.some((u) => u.googleSub === identity.sub),
              "Tài khoản Google đã được dùng hoặc email không khớp.",
            );
          check(users.length < memberLimit(), "Đợt thử nghiệm đã đủ "+memberLimit()+" thành viên.");
          const isHost=b.role==='host'
          check(b.consent === true && b.terms===true && (isHost||b.matchConsent===true) && b.revision===revision,"Hãy tải lại trang và xem lại các lựa chọn đồng ý.");

          me = {
            joinedAt:now,
            ...(registrationCampaign(b.traffic)?{entryCampaign:b.traffic.camp}:{}),
            ...(/^[a-f0-9]{32}$/.test(b.traffic?.visit||'')&&['friends','campus','housing'].includes(b.inviteVia)?{
              inviteVia:b.inviteVia,
              ...(['facebook','zalo','messenger'].includes(b.inviteChannel)?{inviteChannel:b.inviteChannel}:{})
            }:{}),
            permissions:{revision,acceptedAt:now,account:true,matching:!isHost},...(isHost?{hostOnly:true,paused:true}:{}),
            login,
            salt,
            key: key.toString("hex"),
            id: id(),
            sent: [],
            blocked: [],
            messages: [],
            p: isHost?{name:str(b.name,40,2),extra:{hidden:true}}:profile(b),
          };
          if(!isHost)check(['ready','seeking'].includes(me.p.extra?.housing),'Chọn tình trạng phòng ở bước Kế hoạch ở ghép trước khi đăng ký.');
          if(!isHost&&b.profileForm===2)check(['quiet','chores','expenses'].every(k=>me.p.extra?.answers?.[k]),'Vui lòng trả lời 3 câu về sống chung.');
          if (identity) me.googleSub = identity.sub;
          users.push(me);
          recovery = rotate(me);
        } else if (action === "recover") {
          check(
            me?.recovery && hash(str(b.code, 64)) === me.recovery,
            "Tên đăng nhập hoặc mã khôi phục không đúng.",
          );
          me.salt = id();
          me.key = scryptSync(b.pass, me.salt, 64).toString("hex");
          delete me.device;
          delete me.googleSub;
          delete me.challenge;
          recovery = rotate(me);
        } else
          check(
            me && timingSafeEqual(key, Buffer.from(me.key, "hex")),
            "Chưa đăng nhập được. Kiểm tra thông tin đăng nhập. Tài khoản cũ có thể đang chờ đồng bộ.",
          );
        cookie = id();
        me.session = hash(cookie);
        me.expire = now + 604800000;
      } else {
        check(me, "Vui lòng đăng nhập lại.", 401);
        check(!me.locked,"Tài khoản đã bị khóa.",403);
        if(preview)check(allowed(me),"Chỉ chủ sở hữu được xem trước.",403);
        const subject=preview?roles.members.find(m=>m.email===b.previewAdmin):null;
        if(preview)check(subject,"Quản trị viên này không còn trong danh sách.",409);
        if(me.hostOnly)check(!['privacy','update','room','needStatus','invite','message','house','duo','agreement','agree','save','saveSearch'].includes(action),'Tài khoản chủ trọ không tham gia ghép đôi.',403)
        const owner=!preview&&allowed(me);
        const rights=preview?effective(subject):owner?rules.map(([k])=>k):hasAccess(me,roles)?effective(roles.members.find(m=>m.key===me.delegate?.key)):[];
        const can=k=>owner||rights.includes(k);
        const requireRight=k=>check(can(k),"Quyền đã thay đổi. Hãy làm mới trang quản trị.",403);
        if(action==='roomVisit'){
          check(me.p&&req.headers.origin,'Vui lòng đăng nhập.',403)
          await changeVisit55(path,me,users,b,now)
          const data=await market55(path,me,users,now,b.code)
          return ()=>res.json(data)
        }
        if(action==='hostDesk'){
          check(req.headers.origin&&me.p&&!me.adminHidden&&!me.inviteLimited,'Tài khoản chưa thể gửi tin.',403)
          const host=hash('room-host:'+me.id)
          const rows=b.op==='list'?(await partnerStore(path)).rows:await managePartner(path,b,now,host)
          const stats=roomStats54(users)
          const mine=rows.filter(r=>r.host===host).map(({host,partner,...r})=>{
            const {saved,seen,count,stars}=stats(r)
            return {...r,live:!!partnerPublic(r,now),saved,seen,...(count>=3?{count,stars}:{})}
          })
          return ()=>res.json({rows:mine})
        }
        if(action==='partnerFees'){
          check(owner&&req.headers.origin,'Chỉ chủ dự án được quản lý khoản thu.',403)
          const entries=await fees53(path,b,now)
          return ()=>res.json({entries})
        }
        if(action==='partnerRooms'){
          check(owner&&req.headers.origin,'Chỉ chủ dự án được quản lý nguồn phòng.',403)
          const rows=await managePartner(path,b,now)
          const stats=roomStats54(users);return ()=>res.json({rows:rows.map(r=>({...r,metrics:stats(r)}))})
        }
        if(action==="campaignCost"){
          check(owner&&req.headers.origin,"Chỉ chủ sở hữu được cập nhật chi phí.",403)
          const entry=await writeSpend(path,b,now)
          return ()=>res.json({entry})
        }
        if(action==="rightsHistory"){
          check(owner,"Chỉ chủ sở hữu được xem lịch sử quyền.",403);
          const entry=roles.members.find(m=>m.email===b.email);
          check(entry,"Quản trị viên không còn trong danh sách.",409);
          const {versions}=await rightsHistory(entry,(await journal()).entries);
          const {revision}=settings().grants.find(g=>g.email===entry.email);
          return res.json({versions,revision});
        }
        if(action==="journal"){
          check(allowed(me),"Chỉ chủ sở hữu được xem nhật ký quản trị.",403);
          return res.json({entries:(await journal()).entries});
        }
        if(action==="exportRequest"){
          check(hasAccess(me,roles),"Phiên quản trị không hợp lệ.",403);
          check(["csv","excel","print","backupCsv"].includes(b.format));
          check(Number.isInteger(b.section)&&b.section>=0&&b.section<=9);
          check(b.section!==9||allowed(me),"Chỉ chủ sở hữu được xuất nhật ký.",403);
          if(b.format==="backupCsv")requireRight("archives");
          else requireRight(views[b.section]);
          requireRight(b.format==="backupCsv"?"csv":b.format);
          await audit(me,b.format,String(b.section));
          return ()=>res.json({ok:true});
        }
        if(action==="roles"){
          if(!allowed(me)&&hasAccess(me,roles)){
            await audit(me,"denied");
            return ()=>res.status(403).json({error:"Chỉ chủ sở hữu được thay đổi quyền."});
          }
          check(owner,"Chỉ chủ sở hữu được phân quyền.",403);
          const email=typeof b.email==="string"?b.email.trim().toLowerCase():"";
          if(["permissions","matrix","restoreRights"].includes(b.op)){
            const restore=b.op==="restoreRights";
            const updates=b.op==="matrix"?b.updates:[{email,revision:b.revision,permissions:b.permissions}];
            check(Array.isArray(updates)&&updates.length>0&&updates.length<=roles.members.length,"Danh sách cập nhật không hợp lệ.");
            const revisions=new Map(settings().grants.map(g=>[g.email,g.revision]));
            const {entries,version}=await journal();
            const events=[],writes=[];
            for(const edit of updates){
              check(edit&&typeof edit.email==="string","Danh sách quyền không hợp lệ.");
              const entry=roles.members.find(m=>m.email===edit.email);
              check(entry&&revisions.has(edit.email)&&revisions.get(edit.email)===edit.revision,
                "Quyền đã thay đổi ở phiên khác. Chưa lưu thay đổi nào. Hãy làm mới trước khi chỉnh lại.",409);
              revisions.delete(edit.email);
              const {versions,etag}=await rightsHistory(entry,entries);
              const prior=restore?versions.slice(1).find(v=>v.id===b.versionId):null;
              if(restore)check(prior,"Không tìm thấy phiên bản có thể khôi phục.",409);
              const next=restore?prior.permissions:edit.permissions;
              check(validRules(next),"Danh sách quyền không hợp lệ.");
              const before=effective(entry);
              const changes=rules.filter(([key])=>before.includes(key)!==next.includes(key))
                .map(([key,label])=>(before.includes(key)?"Gỡ: ":"Thêm: ")+label);
              check(changes.length,"Chưa có thay đổi.");
              entry.permissions=[...next];
              entry.revision=(entry.revision||0)+1;
              const latest=versionOf(entry,entry.revision,next,now,b.op,prior?.number??null);
              writes.push({name:historyPath(entry),etag,body:JSON.stringify([latest,...versions].slice(0,100))});
              events.push({at:now,actor:"owner",op:restore?"restoreRights":"permissions",target:entry.email,
                reason:(restore?"Khôi phục bản "+prior.number+" · ":"")+changes.join(" · ")});
            }
            for(const write of writes)await put(write.name,write.body,{ifMatch:write.etag});
            await put(logPath,JSON.stringify([...events,...entries].slice(0,2000)),{ifMatch:version});
          }else{
            changeRoles(me,roles,b,check);
            if(b.op==="add"){
              const added=roles.members.find(m=>m.email===email);
              added.permissions=["summary"];
              await put(historyPath(added),JSON.stringify([versionOf(added,0,added.permissions,now,"grant")]),{});
            }
            await audit(me,b.op==="add"?"grant":"revoke",email,b.op==="add"?"Chỉ xem báo cáo tổng hợp":"");
          }
          roles.ownerSub=me.googleSub;
          await persistRoles();
          return ()=>res.json(settings());
        }
        if(action==="album")return res.json(await readAlbum(users,me,b,check));
        if(action==="flash"){
          const peer=users.find(u=>u.id===b.to&&visible(u,me));
          check(b.consent===true&&peer,"Không thể phân tích hồ sơ này.");
          brief=topics(me.p,peer.p);
          if(path.startsWith("checks/")||!freeKey())return () => res.json({advice:localAdvice(brief),source:"local",reason:"not_configured"});
          try{reserve(users,me,now,check)}catch{return () => res.json({advice:localAdvice(brief),source:"local",reason:"quota"})}
        }else if(action==="room"){
          await editRoom(me,b,path,check,str,id);
          if(me.p.extra)delete me.p.extra.housing;
        }else if(action==="overview"||action==="moderate"||action==="archives"){
          check(hasAccess(me,roles),"Đăng nhập bằng Google quản trị.",403);
          if(action==="archives"){
            if(preview)check(can("archives"),"Quyền xem bản sao đã thay đổi. Hãy làm mới.",409);
            requireRight("archives");
            const {items}=await readArchive(archivePath);
            if(preview)return res.json({items});
            await audit(me,"archive");
            return ()=>res.json({items});
          }
          if(action==="overview"){
            const showPath=can("members")&&can("pairs")&&can("history")&&can("behavior");
            const full=overview(users,me,b,now,check,showPath,roles.ownerSub);
            const {now:stamp,from,today,launch}=full.s;
            const result={rights,s:{now:stamp,from,today,launch,daily:[]},profiles:[],links:[],flags:[],audit:[]};
            if(owner)Object.assign(result,settings());
            if(preview)result.previewAdmin=subject.email;
            if(can("summary")){
              for(const k of ["s","growth","areas","hours","active","returning"])result[k]=full[k];
              const {days,rooms,outcomes,windows,frequency}=full.usage;
              result.usage={days,rooms,outcomes,windows,frequency};
              if(can("behavior")){
                Object.assign(result,{usage:full.usage,hours:full.hours,filters:full.filters});
                result.usage.journey.limit=memberLimit();
                result.usage.journey.registered=users.length;result.usage.journey.hostAccounts=users.filter(u=>u.hostOnly).length;
                if(!can("traffic")){delete result.usage.campaigns;delete result.usage.sources;delete result.usage.platforms;delete result.usage.sourceTotal;}
              }
            }
            if(can("members")){
              result.profiles=can("history")?full.profiles:full.profiles.map(({history,...p})=>p);
              result.self=preview?users.find(u=>u.delegate?.key===subject.key&&u.googleSub&&u.googleSub===u.delegate.sub)?.id||null:me.id;
              if(!owner){
                const protectedIds=new Set();
                for(const user of users)protectTarget(user,{},roles,ok=>{if(!ok)protectedIds.add(user.id)});
                result.profiles=result.profiles.map(p=>protectedIds.has(p.id)?{...p,protected:true}:p);
              }
              result.reasons=full.reasons;
              if(can("pairs"))result.links=full.links;
              if(showPath&&can("summary"))result.follow=full.follow;
              if(can("flags"))result.flags=full.flags;
              if(can("audit"))result.audit=full.audit;
            }
            if(can("traffic")){
              if(owner){
                result.roomImpact=full.roomImpact
                result.roomHistory=full.roomHistory
                try{result.partnerFees=await fees53(path)}catch{result.partnerFees=null}
                try{const stats=roomStats54(users);result.partnerRooms=(await partnerStore(path)).rows.map(r=>({...r,metrics:stats(r)}))}
                catch{result.partnerRooms=null}
                try{result.roomControl=await control55(path,users,now,result.partnerRooms)}catch{result.roomControl=null}
              }
              try{result.traffic=trafficReport(await trafficStore(trafficFile),full.s)}
              catch{result.traffic=null}
              if(owner&&result.traffic){
                try{
                  const {days}=await readSpend(path)
                  result.spend=Object.fromEntries(full.s.daily.filter(r=>days[r.date]).map(r=>[r.date,days[r.date]]))
                }catch{result.spend=null}
              }
            }
            if(preview)return res.json(result);
            try{const at=await snapshot(users,now,archivePath);if(can('archives'))result.archivedAt=at}
            catch{result.archiveFailed=true}
            if(b.open===true){
              await audit(me,"dashboard");
              return ()=>res.json(result);
            }
            return res.json(result);
          }
          check(["resolve","hide","restore","limit","allow","lock","unlock"].includes(b.op));
          requireRight(b.op);
          protectTarget(users.find(u=>u.id===b.to),me,roles,check);
          moderate(users,me,b,now,check);
          await audit(me,b.op,b.to,b.op==="resolve"?"Đã xem xét":b.reason);
        } else if(action==="signal"){
          check(["assistant","search","profile","inbox","district","map","bill","living","route","compare","fitVote","fitSort","pairAnalysis"].includes(b.kind));
        } else if (action === "stats") {
          check(hasAccess(me,roles), "Cần đăng nhập bằng Google quản trị.", 403);
          requireRight("summary");
          return res.json({stats:b.period ? report(users,b.period,now) : stats(users)});
        }
        else if (action === "linkGoogle" || action === "unlinkGoogle") {
          verifyPassword(me, b.pass);
          if (identity) {
            check(
              !me.googleSub &&
                !users.some(
                  (u) =>
                    u.googleSub === identity.sub ||
                    (u !== me && u.login === identity.email),
                ),
              "Google đã liên kết với tài khoản khác.",
            );
            me.googleSub = identity.sub;
          } else { delete me.googleSub; delete me.adminSession; }
        } else if (action === "rotate" || action === "removeKey") {
          verifyPassword(me, b.pass);
          if (action === "rotate") recovery = rotate(me);
          else {
            delete me.device;
            delete me.challenge;
          }
        } else if(action==="privacy"){
          check(typeof b.paused==="boolean" && b.revision===revision)
          me.paused=b.paused
          me.permissions={...me.permissions,matching:!b.paused,matchingAt:now,matchingRevision:revision}
        } else if(action==="needStatus"){
          check(!me.paused&&!me.adminHidden&&['looking','found','rest'].includes(b.state))
          check(b.profileVersion===(me.profileVersion||0),"Hồ sơ đã đổi. Tải lại rồi xác nhận lại.",409)
          const stop=b.state!=='looking'
          check(stop||!me.p.extra?.hidden||b.publish===true,"Cần xác nhận hiển thị lại hồ sơ.")
          me.demand={state:b.state,at:now}
          me.p.extra={...me.p.extra,hidden:stop}
          me.profileVersion=(me.profileVersion||0)+1

        } else if(action==="saveSearch"){
          const item=searchCriteria(b.criteria)
          me.searches??=[]
          check(!me.searches.some(x=>JSON.stringify(x.criteria)===JSON.stringify(item)),"Bộ lọc này đã được lưu.")
          check(me.searches.length<5,"Bạn đã lưu 5 bộ lọc. Hãy xóa bớt một bộ trước khi lưu.")
          me.searches.push({id:id(),criteria:item})
        } else if(action==="removeSearch"){
          me.searches=(me.searches||[]).filter(x=>x.id!==b.searchId)
        } else if (action === "update") {
          check(b.profileVersion===(me.profileVersion||0),"Hồ sơ đã thay đổi. Hãy sao chép phần cần giữ rồi tải lại để tránh ghi đè.",409);
          const nextProfile=profile(b);
          if(me.room&&nextProfile.extra)delete nextProfile.extra.housing;
          else if(nextProfile.extra&&b.extra.housing===undefined&&me.p.extra?.housing)nextProfile.extra.housing=me.p.extra.housing;
          if(nextProfile.extra&&b.extra.zone===undefined&&me.p.area===nextProfile.area&&me.p.extra?.zone)nextProfile.extra.zone=me.p.extra.zone;
          if(me.p.extra?.hidden!==nextProfile.extra?.hidden||me.p.area!==nextProfile.area||me.p.extra?.housing!==nextProfile.extra?.housing)delete me.demand
          me.p=nextProfile;me.profileEditedAt=now;
          me.profileVersion=(me.profileVersion||0)+1;
        }
        else if (action === "logout" || action === "delete") {
          await audit(me,action);
          cookie = "";
          me.session = null;
          if (action === "delete") {
            check(
              timingSafeEqual(
                scryptSync(strPass(b.pass), me.salt, 64),
                Buffer.from(me.key, "hex"),
              ),
              "Sai mật khẩu.",
            );
            const calendar=await visitStore55(path,now)
            const remaining=calendar.rows.filter(t=>t.host!==hostKey55(me)&&t.guest!==guestKey55(me))
            if(remaining.length!==calendar.rows.length)await calendar.save(remaining)
            await clearHost54(path,me)
            users.splice(users.indexOf(me), 1);
            for (const u of users) {
              if(u.flags)u.flags=u.flags.filter(f=>f.by!==me.id);
              if(u.audit)u.audit=u.audit.filter(a=>a.actor!==me.id);
              if (u.activity) delete u.activity[me.id];
              if (u.notes) delete u.notes[me.id];
              if(u.duos)delete u.duos[me.id];
              u.saved = u.saved?.filter((i) => i !== me.id);
              u.sent = u.sent.filter((i) => i !== me.id);
              u.blocked = u.blocked.filter((i) => i !== me.id);
              u.messages = u.messages.filter((m) => m.to !== me.id);
            }
          }
          me = null;
        } else if (action !== "read") {
          const u = users.find((x) => x.id === b.to);
          check(
            u &&
              u !== me && !u.adminHidden && !me.adminHidden && !u.locked && !u.paused && !me.paused &&
              !me.blocked.includes(u.id) &&
              !u.blocked.includes(me.id),
            "Không còn hồ sơ này.",
          );
          const owner = me.id < u.id ? me : u,
            peer = owner === me ? u : me;
          if(action==="duo")changeDuo(me,u,b,now,check);
          else if(action==="flag") flag(me,u,b,now,check);
          else if (action === "agreement" || action === "agree" || action === "house") {
            check(
              me.sent.includes(u.id) && u.sent.includes(me.id),
              "Hai bạn chưa kết nối.",
            );
            owner.notes ??= {};
            const current = owner.notes[peer.id];
            check(current || Object.keys(owner.notes).length < 10,"Đã đủ 10 không gian chung.");
            if(action==="house"){
              const space=current || {version:0,text:"",approved:[]};
              check(b.rev===(space.rev||0),"Không gian chung đã thay đổi. Hãy tải lại.",409);
              const tasks=space.tasks||[];
              const today=new Date(now+25200000).toISOString().slice(0,10);
              const validDay=d=>typeof d==="string"&&/^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d);
              const ledger=space.ledger??=[];
              if(['shortlist','moveIn'].includes(b.op))remember53(space,me.id,u.id,now)
              if(b.op==="shortlist"){
                await editBoard(space,users,me,u,path,b,now)
              }else if(b.op==="visitAnswer"){
                check(space.visited?.includes(me.id),"Hãy xác nhận đã xem phòng trước.")
                if(b.choice===null){
                  if(space.visitAnswers)delete space.visitAnswers[me.id]
                }else{
                  check(Number.isInteger(b.choice)&&b.choice>=0&&b.choice<6,"Chọn một ý kiến hợp lệ.")
                  space.visitAnswers??={}
                  space.visitAnswers[me.id]={choice:b.choice,at:now}
                }
              }else if(b.op==="stay"){
                saveStay(space,me.id,u.id,b,now,check);
              }else if(b.op==="appointment"){
                const slot=space.appointment
                const upcoming=slot&&slot.when>now
                if(b.choice==='propose'){
                  check(!upcoming,"Đã có lịch sắp tới. Hãy hủy lịch cũ trước.",409)
                  check(Number.isSafeInteger(b.when)&&b.when>now&&b.when<=now+60*86400000&&Number.isInteger(b.place)&&b.place>=0&&b.place<3,"Chọn giờ trong 60 ngày tới và điểm hẹn hợp lệ.")
                  check(!space.visited?.length&&!space.residents?.length,"Hai bạn đã qua bước hẹn xem phòng.")
                  space.appointment={when:b.when,place:b.place,by:me.id,accepted:false}
                }else{
                  check(slot&&['accept','cancel'].includes(b.choice),"Lịch hẹn không còn hiệu lực.",409)
                  if(b.choice==='accept'){
                    check(slot.by===u.id&&!slot.accepted&&upcoming,"Chỉ người nhận mới có thể đồng ý lịch còn hạn.",409)
                    slot.accepted=true
                    if(space.planned?.length!==2)space.plannedAt=now
                    space.planned=[me.id,u.id]
                  }else{
                    if(slot.accepted&&upcoming&&!space.visited?.length&&!space.residents?.length){
                      space.planned=[];delete space.plannedAt
                    }
                    delete space.appointment
                  }
                }

              }else if(b.op==="viewing"){
                check(['planned','visited'].includes(b.stage)&&typeof b.value==='boolean');
                const previous=space[b.stage]||[];
                const list=previous.filter(id=>id!==me.id);
                if(b.value)list.push(me.id);
                if(b.stage==='planned'&&space.appointment?.when>now){
                  if(!b.value)delete space.appointment
                  else check(space.appointment.accepted,"Hãy xác nhận lịch cụ thể trong Thông báo.")
                }
                if(b.stage==='visited'&&!b.value&&space.visitAnswers)delete space.visitAnswers[me.id]
                space[b.stage]=list;
                const key=b.stage==='planned'?'plannedAt':'visitedAt';
                if(list.length!==2)delete space[key];
                else if(previous.length!==2)space[key]=now;
              }else if(b.op==="moveIn"){
                check(typeof b.value==="boolean");
                const wasTogether=space.residents?.length===2;
                space.residents=(space.residents||[]).filter(id=>id!==me.id);
                if(b.value)space.residents.push(me.id);
                else for(const x of space.shortlist||[])if(x.steps?.[me.id])x.steps[me.id]=x.steps[me.id].filter(k=>k!=='residents')
                if(space.residents.length!==2)delete space.togetherAt;
                else if(!wasTogether){space.togetherAt=now;delete space.stay;}
              }else if(b.op==="expense"){
                check(ledger.length<80,"Sổ thử nghiệm đã đủ 80 khoản.");
                check(validDay(b.day)&&b.day<=today,"Ngày chi không hợp lệ.");
                check(Number.isSafeInteger(b.amount)&&b.amount>0&&b.amount<=100000000,"Nhập từ 1 đến 100 triệu đồng.");
                check(["split","repay"].includes(b.kind));
                ledger.push({by:me.id,day:b.day,title:str(b.title,64),amount:b.amount,kind:b.kind,confirmed:false});
              }else if(["confirmCost","cancelCost"].includes(b.op)){
                const entry=ledger[b.index];
                check(Number.isInteger(b.index)&&entry&&!entry.confirmed,"Khoản này không còn chờ xác nhận.");
                if(b.op==="confirmCost"){
                  check(entry.by!==me.id);
                  entry.confirmed=true;
                }else ledger.splice(b.index,1);
              }else if(b.op==="add"){
                check(!b.due||validDay(b.due));
                check(tasks.length<24,"Hãy xóa bớt việc cũ (tối đa 24 việc).");
                check(["self","other","both"].includes(b.who));
                tasks.push({due:b.due||null,title:str(b.title,80),who:b.who==="both"?null:b.who==="self"?me.id:u.id,done:false});
              }else{
                check(Number.isInteger(b.index)&&!!tasks[b.index]);
                if(b.op==="remove") tasks.splice(b.index,1);
                else {check(b.op==="toggle");tasks[b.index].done=!tasks[b.index].done;}
              }
              if(['shortlist','moveIn'].includes(b.op))remember53(space,me.id,u.id,now)
              owner.notes[peer.id]={...space,tasks,rev:b.rev+1};
            }else{
              check(b.version===(current?.version||0),"Thỏa thuận đã đổi. Hãy tải lại để xem bản mới.",409);
              if(action==="agreement"){
                owner.notes[peer.id]={...current,text:str(b.text,1800),version:b.version+1,approved:[me.id],at:now};
              }else{
                check(current?.version && !current.approved.includes(me.id));
                current.approved.push(me.id);
              }
            }
          } else if (action === "save") {
            me.saved ??= [];
            const saved = me.saved.includes(u.id);
            const desired = typeof b.saved === "boolean" ? b.saved : !saved;
            if (desired !== saved)
              me.saved = desired ? [...me.saved, u.id] : me.saved.filter(x => x !== u.id);
          } else if (action === "block") {
            if(me.sent.includes(u.id)!==u.sent.includes(me.id)){
              openingResult(me,u,'closed',now);openingResult(u,me,'closed',now)
            }
            me.blocked.push(u.id);
            if (owner.notes) delete owner.notes[peer.id];
            if(owner.duos)delete owner.duos[peer.id];
          } else if (action === "invite") {
            check(!me.inviteLimited||u.sent.includes(me.id),"Quản trị viên đã tạm giới hạn gửi lời mời mới.",403);
            check(
              !me.p.extra?.hidden && !u.p.extra?.hidden,
              "Hồ sơ đang tạm ẩn.",
            );
            check(
              fullScore(me.p, u.p).canInvite,
              "Hai hồ sơ chưa đáp ứng điều kiện ghép đôi.",
            );
            const accepting=u.sent.includes(me.id)
            if(b.acceptOnly===true)check(accepting,"Lời mời đã được rút.",409)
            if(Object.hasOwn(b,'opening')){
              check(!accepting&&!me.sent.includes(u.id),"Lời mời đã thay đổi. Hãy mở lại hồ sơ.",409)
              check(b.opening===null||Number.isInteger(b.opening)&&b.opening>=0&&b.opening<5,"Chọn chủ đề hợp lệ.")
            }
            const first=!accepting&&!me.sent.includes(u.id)
            invite(me,u,now);
            if(first){
              me.activity[u.id].opening=b.opening??null
              openingSent(me.activity[u.id],now)
            }else if(accepting)openingResult(u,me,'accepted',now)
            if(accepting&&u.activity?.[me.id])delete u.activity[me.id].opening
          } else if (action === "withdraw") {
            openingResult(me,u,'closed',now);openingResult(u,me,'closed',now)
            if(me.activity?.[u.id])delete me.activity[u.id].opening
            if(u.activity?.[me.id])delete u.activity[me.id].opening
            if(me.sent.includes(u.id)) track(me,u,u.sent.includes(me.id)?"ended":"withdrawals",now);
            me.sent = me.sent.filter((x) => x !== u.id);
            u.sent = u.sent.filter((x) => x !== me.id);
            if (owner.notes) delete owner.notes[peer.id];
            if(owner.duos)delete owner.duos[peer.id];
          } else if (action === "decline") {
            check(!me.sent.includes(u.id));
            if(u.activity?.[me.id])delete u.activity[me.id].opening
            if(u.sent.includes(me.id)){
              openingResult(u,me,'declined',now)
              track(u,me,"declines",now)
            }
            u.sent = u.sent.filter((x) => x !== me.id);
          } else if (action === "message") {
            check(
              me.sent.includes(u.id) && u.sent.includes(me.id),
              "Hai bạn chưa kết nối.",
            );
            track(me,u,"messages",now);
            me.messages.push({ to: u.id, text: str(b.text, 350), at: now });
            me.messages = me.messages.slice(-40);
          } else check(false);
        }
      }
      check(!me?.locked,"Tài khoản đã bị khóa.",403);
      if (cookie && me) await signIn(me);
      let due=false;
      if (action !== "read") {
        if(me && (cookie||!["keyStart","enrollStart"].includes(action)))record(me,action,b,now);
        sweepDuos(me,now);
        prune(old?.scoped?[me]:users,now);
        due=!old?.scoped&&!path.startsWith("checks/")&&archiveDue(users);
        if(due)users[0].archiveAttempt=now;
        const payload = JSON.stringify(users);
        const options = {
          access,
          contentType: "application/json",
          addRandomSuffix: false,
          ...(old ? { allowOverwrite: true, ifMatch: old.blob.etag } : {}),
        };
        if (old && !old.blob.etag) throw Error("Missing ETag");
        await put(path, payload, options);
        if(action==="delete"||(action==="room"&&oldAlbum!==me?.album))await discardAlbum(oldAlbum);
      }
      return async () => {
        if(due){
          try{await snapshot(users,now,archivePath)}
          catch{console.warn("REPORT_ARCHIVE_DELAYED")}
        }
        if(action==='join'&&b.traffic?.visit){
          // Signup is already committed. Never fail it on an analytics error.
          try{
            const write=trafficStore(trafficFile,b.traffic,true)
            if(path.startsWith('checks/'))await write
            else await Promise.race([write,new Promise(r=>setTimeout(r,1200))])
          }catch{console.warn('TRAFFIC_DELAYED')}
        }
        if(brief){
          const advice=await flash(freeKey(),brief);
          return res.json(advice?{advice,source:"gemini"}:{advice:localAdvice(brief),source:"local",reason:"unavailable"});
        }
        if(["moderate","signal","flag"].includes(action))return res.json({ok:true});
        if (optionsJSON) return res.json({ optionsJSON });
        if (identity && cookie === undefined)
          res.setHeader("Set-Cookie", nonceCookie(""));
        if (cookie !== undefined) {
          const sessionCookie =
            "rm=" +
            cookie +
            "; HttpOnly; Path=/; SameSite=Lax; Max-Age=" +
            (cookie ? 604800 : 0) +
            (process.env.VERCEL ? "; Secure" : "");
          res.setHeader(
            "Set-Cookie",
            identity ? [sessionCookie, nonceCookie("")] : sessionCookie,
          );
        }
        if (!me) return res.json({});
        const visibleUsers=users.filter(u=>visible(u,me));
        if(action==='read'&&b.pairRooms){
          const peer=visibleUsers.find(u=>u.id===b.pairRooms&&me.sent.includes(u.id)&&u.sent.includes(me.id))
          check(peer,"Bạn cần có kết nối đang hoạt động.",403)
          const {limit,choices,unavailable}=await roomPool(users,me,peer,path,now)
          const space=me.id<peer.id?me.notes?.[peer.id]:peer.notes?.[me.id]
          const board=boardRows(space,choices,me,peer)
          const start=Number.isSafeInteger(b.start)&&b.start>=0?b.start:0
          return res.json({limit,board,rev:space?.rev||0,unavailable,total:choices.length,choices:choices.slice(start,start+5)})
        }

        const baseTag=b.pagedPhotos===true?rosterTag(visibleUsers,me,token,now):undefined;
        const syncTag=query?hash(baseTag+JSON.stringify(query)):baseTag;
        if(action==="read"&&syncTag&&b.syncTag===syncTag)return res.json({unchanged:true,draftKey:hash("draft:"+me.id)});
        const {rows:pageRows,meta}=discovery(visibleUsers,me,query,action==="read"?(typeof b.roomTarget==="string"?b.roomTarget:undefined):b.to);
        // Evaluate only visible candidates, after the unchanged-response shortcut.
        const paired=new Map()
        if(!me.inviteLimited&&!me.p.extra?.hidden&&me.demand?.state==='looking'&&me.demand.at<=now&&now-me.demand.at<1209600000){
          const candidates=[]
          const outgoing=new Set(me.sent)
          for(const u of visibleUsers){
            if(outgoing.has(u.id)||u.sent.includes(me.id)||u.inviteLimited||u.p.extra?.hidden)continue
            const a=fullScore(me.p,u.p)
            if(!a.eligible||!a.canInvite||!(a.score>=80))continue
            const fit=Math.min(a.you_accept,a.other_accept)
            if(!(fit>=80))continue
            const local=(u.room?.area??u.p.area)===me.p.area
            const room=local&&me.p.extra?.housing==='seeking'&&!!u.room
            candidates.push({u,fit,rank:a.score+fit/10+(room?6:local?3:0)})
          }
          const included=new Set(pageRows)
          for(const {u,fit} of candidates.sort((a,b)=>b.rank-a.rank||b.fit-a.fit||a.u.id.localeCompare(b.u.id)).slice(0,3)){
            paired.set(u,fit)
            if(!included.has(u))pageRows.push(u)
          }
        }

        const people=pageRows.map((u) => {
            const sent = me.sent.includes(u.id),
              received = u.sent.includes(me.id);
            const pending=sent!==received?(sent?me.activity?.[u.id]:u.activity?.[me.id]):null
            const messages =
              sent && received
                ? [
                    ...me.messages.filter((m) => m.to === u.id),
                    ...u.messages.filter((m) => m.to === me.id),
                  ].sort((a, b) => a.at - b.at)
                : [];
            const n =
              sent && received
                ? me.id < u.id
                  ? me.notes?.[u.id]
                  : u.notes?.[me.id]
                : null;
            const note = n
              ? {
                  visitAnswer:n.visitAnswers?.[me.id]?.choice,appointment:n.appointment?{when:n.appointment.when,place:n.appointment.place,mine:n.appointment.by===me.id,accepted:n.appointment.accepted}:undefined,
                  stay:stayView(n,me.id,u.id,now),version: n.version, rev:n.rev||0, tasks:n.tasks||[], ledger:n.ledger||[], at:n.at,
                  planned:!!n.planned?.includes(me.id),bothPlanned:n.planned?.length===2,
                  visited:!!n.visited?.includes(me.id),bothVisited:n.visited?.length===2,
                  text: n.text, moved:!!n.residents?.includes(me.id),livingTogether:n.residents?.length===2,togetherAt:n.residents?.length===2?n.togetherAt:null,
                  mine: n.approved.includes(me.id),
                  both: n.approved.length === 2,
                }
              : null;
            return {
              ...u.p,
              ...(b.pagedPhotos===true&&u.p.photo?{photo:true}:{}),
              opening:pending?.opening,invitedAt:pending?.started,mutualFit:paired.get(u),room:u.room, postedAt:u.joinedAt||null,editedAt:u.profileEditedAt||null,
              note, duo:sent&&received?duoView(me,u,now):undefined,
              saved: !!me.saved?.includes(u.id),
              id: u.id,
              sent,
              received,
              messages,
            };
          });
        if(!query&&action==="read"&&typeof b.pulse==="string"){
          const signature=JSON.stringify(people.filter(p=>p.sent||p.received).map(p=>[p.id,p.sent,p.received,p.messages.at(-1)?.at||0,p.note?.rev||0,p.note?.version||0,!!p.note?.both,...(p.duo?[p.duo.id,p.duo.done,p.duo.ready]:[])]));
          if(!people.some(p=>p.note?.stay?.day)&&signature===b.pulse&&(!Array.isArray(b.roster)||(b.roster.join(',')===people.map(p=>p.id).join(',')&&b.hiddenByAdmin===!!me.adminHidden&&b.limited===!!me.inviteLimited)))return res.json({unchanged:true,draftKey:hash("draft:"+me.id)});
        }
        if(b.pagedPhotos===true)people.forEach((p,i)=>{if(p.photo)p.avatarTag=avatarTag(pageRows[i],token)});
        return res.json({
          discovery:meta,syncTag,avatarViewer: b.pagedPhotos===true?me.id:undefined,
          profileVersion: me.profileVersion||0,
          draftKey:hash("draft:"+me.id),
          admin: hasAccess(me,roles),
          googleLinked: !!me.googleSub,
          paused: !!me.paused,hiddenByAdmin:!!me.adminHidden,limited:!!me.inviteLimited,
          permissions: me.permissions,
          searches: me.searches||[],
          me: {...me.p,hostOnly:!!me.hostOnly,demand:me.demand,room:me.room,postedAt:me.joinedAt||null,editedAt:me.profileEditedAt||null},serverTime:now,
          hasKey: !!me.device,
          recovery,
          people,
        });
      };
    };
    const readOnly = preview||["read","album","journal","rightsHistory","stats"].includes(action)||(action==="overview"&&b.open!==true);
    const result = readOnly ? await processMembers() : await withMemberWrite(path,processMembers,{action,token,to:b.to,archiveDue});
    return typeof result === "function" ? await result() : result;
  } catch (e) {
    if (path.startsWith("checks/") && !e.status)
      console.log(
        "Check step failure",
        e.cause?.code,
        e.stack?.split("\n").slice(1, 4).join(" ").slice(0, 190),
      );
    if (!e.status)
      console.error(
        "Pilot storage",
        e.constructor.name,
        e instanceof BlobPreconditionFailedError ? "stale" : "unavailable",
      );
    return res.status(e.status || 503).json({
      error: e.status
        ? e.message
        : "Chưa thể lưu hoặc tải dữ liệu. Vui lòng thử lại.",
    });
  }
}
function strPass(s) {
  check(typeof s === "string" && s.length <= 120);
  return s;
}

