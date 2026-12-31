// GA4 basic consent mode. No Google tag requests before explicit opt-in.
// Application events and virtual screens are fixed strings, never profile data.
export const validMeasurementId = value => typeof value === 'string' && /^G-[A-Z0-9]{4,20}$/.test(value)
export const eventNames = Object.freeze({
 search:'roommate_search',profile:'view_profile',pairAnalysis:'pair_analysis',fitVote:'fit_feedback',fitSort:'fit_sort',map:'campus_map_open',district:'district_view',bill:'cost_calculator_open',assistant:'assistant_use',inbox:'inbox_open',living:'living_open',joinStart:'signup_start',join:'sign_up',login:'login',google:'login',keyLogin:'login',update:'profile_update',invite:'invite_sent',accepted:'connection_accepted',message:'message_sent',room:'room_saved',roomRemoved:'room_removed',house:'household_action',agreement:'agreement_saved',agree:'agreement_accepted',flash:'ai_suggestion'
})
const screens = new Set(['home','discover','connections','inbox','places','living','edit','privacy'])
const key = 'rm:analytics-consent:v3'
let id='', choice='', screen='home', previous='', loaded=false, enabled=false, blocked=false
const flags = {ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'}
const internalKey='rm:internal'
function internal(){try{return localStorage.getItem(internalKey)==='1'}catch{return false}}
function exclude(){
 blocked=true
 try{localStorage.setItem(internalKey,'1')}catch{}
 excludeSession()
 apply()
 document.querySelector('#analyticsConsent')?.remove()
}
function stored(){try{return localStorage.getItem(key)||''}catch{return ''}}
function send(...args){window.gtag?.(...args)}
function referrer(){try{return document.referrer?new URL(document.referrer).origin+'/':''}catch{return ''}}
function url(){return location.origin+'/#'+screen}
function view(){
 if(!enabled||screen===previous)return
 send('event','page_view',{page_location:url(),page_title:'RoommateMatch | '+screen,page_referrer:previous?location.origin+'/#'+previous:referrer()})
 previous=screen
}
export function analyticsScreen(value){
 if(!screens.has(value))return
 screen=value
 view()
}
export function analyticsEvent(type){
 if(!enabled||!Object.hasOwn(eventNames,type))return
 send('event',eventNames[type],{page_location:url(),page_title:'RoommateMatch | '+screen})
}
function clearCookies(){
 // Expire the GA cookies for both host-only and current-domain variants.
 for(const item of document.cookie.split(';')){
  const name=item.trim().split('=')[0]
  if(!/^_ga(?:_|$)|^_gid$|^_gat(?:_|$)/.test(name))continue
  for(const domain of ['', '; Domain='+location.hostname]){
   document.cookie=name+'=; Max-Age=0; Path=/; SameSite=Lax'+domain
  }
 }
}
function apply(){
 syncVisit()
 if(!id)return
 window['ga-disable-'+id]=choice!=='yes'||blocked
 if(choice!=='yes'||blocked){
  enabled=false;previous=''
  if(choice==='no')clearCookies()
  return
 }
 if(enabled)return
 enabled=true
 if(!loaded){
  loaded=true
  window.dataLayer=window.dataLayer||[]
  window.gtag=function(){window.dataLayer.push(arguments)}
  send('consent','default',{...flags,analytics_storage:'denied'})
  send('consent','update',{...flags,analytics_storage:'granted'})
  send('js',new Date())
  send('config',id,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:url(),page_referrer:referrer(),cookie_expires:60*60*24*180,cookie_update:false})
  const tag=document.createElement('script')
  tag.async=true
  tag.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(id)
  tag.referrerPolicy='no-referrer'
  tag.onerror=()=>{loaded=false;enabled=false;previous='';tag.remove()}
  document.head.append(tag)
 }else send('consent','update',{...flags,analytics_storage:'granted'})
 view()
}
function setChoice(value){
 if(value==='no')try{localStorage.removeItem('rm:analytics-consent:v2')}catch{}
 choice=value
 try{localStorage.setItem(key,value)}catch{}
 apply()
 document.querySelector('#analyticsConsent')?.remove()
}
function button(label,action,primary=false){
 const b=document.createElement('button');b.type='button';b.textContent=label
 b.className=primary?'primary':'outline';b.onclick=action;return b
}
export function analyticsPreferences(){
 if(!ready||blocked)return
 if(document.querySelector('#analyticsConsent'))return
 const panel=document.createElement('section')
 panel.id='analyticsConsent';panel.className='analyticsConsent'
 panel.setAttribute('aria-label','Tùy chọn thống kê')
 const heading=document.createElement('h3');heading.textContent='Thống kê trải nghiệm'
 const copy=document.createElement('p');copy.textContent='Bạn có đồng ý để RoommateMatch và Google Analytics đo lượt mở trang, lượt bấm, loại màn hình, đăng nhập và đăng ký? Trình duyệt lưu mốc hoạt động để nhận biết lần ghé lại trong 30 ngày. Không gửi nội dung hồ sơ hay tin nhắn vào thống kê. Bạn có thể đổi lựa chọn ở cuối trang.'
 const link=document.createElement('a');link.href='/chinh-sach.html#cookie';link.textContent='Quyền riêng tư và cookie'
 const actions=document.createElement('div')
 actions.append(button('Không đồng ý',()=>setChoice('no')),button('Đồng ý',()=>setChoice('yes'),true))
 panel.append(heading,copy,link,actions);document.body.append(panel)
}
export function analyticsAvailable(){return ready&&!blocked}
export function analyticsInit(value,admin=false,signed=false){
 member=signed
 if(ready||location.hostname!=='roommatematch-hanoi.vercel.app')return
 ready=true;observeVisits()
 id=validMeasurementId(value)?value:'';blocked=!!admin||internal();choice=stored()
 if(blocked)exclude()
 if(!choice){try{if((localStorage.getItem('rm:analytics-consent:v2')||localStorage.getItem('rm:analytics-consent:v1'))==='no')choice='no'}catch{}}
 apply()
 if(!blocked&&!['yes','no'].includes(choice))analyticsPreferences()
 window.addEventListener('storage',e=>{if(e.key===internalKey&&internal()&&!blocked)exclude();if(e.key===key){choice=stored();apply();if(!choice&&!blocked)analyticsPreferences();else document.querySelector('#analyticsConsent')?.remove()}})
}
export function analyticsAdmin(admin,signed=false,login=false){
 member=signed
 if(!ready)return
 if(admin&&!blocked)return exclude()
 blocked=!!admin||internal()
 if(!blocked&&login&&signed&&visit?.guest){
  current();visit.login=true;saveSession();flushVisit()
 }
 if(blocked)document.querySelector('#analyticsConsent')?.remove()
 if(ready)apply()
}

// One short-lived key shared by tabs. Only the gap bucket leaves the browser.
const sessionKey='rm:traffic-session:v2',lastKey='rm:traffic-last:v2',idle=1800000
let member=false
function readSession(){
 try{return JSON.parse(localStorage.getItem(sessionKey))}catch{return null}
}
function saveSession(){
 if(!visit||blocked||choice!=='yes')return
 try{
  localStorage.setItem(sessionKey,JSON.stringify(visit))
  localStorage.setItem(lastKey,String(visit.last))
 }catch{}
}
function excludeSession(){
 const s=visit||readSession()
 if(choice==='yes'&&s?.v2&&Date.now()-s.at<86400000){
  post({v2:true,visit:s.visit,internal:true})
 }
 try{localStorage.removeItem(sessionKey);localStorage.removeItem(lastKey)}catch{}
}
function post(snapshot){
 fetch('/api/pilot',{method:'POST',credentials:'omit',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({...snapshot,action:'traffic'})}).catch(()=>{})
}
function current(open=false){
 if(!ready||blocked||choice!=='yes'||!window.crypto?.randomUUID)return
 const now=Date.now(),saved=readSession()
 if(saved?.v2&&(!visit||saved.last>=visit.last))visit=saved
 if(!visit||now<visit.last||now-visit.last>=idle||now-visit.at>=23*3600000){
  let gap='unknown'
  try{
   const prior=Number(localStorage.getItem(lastKey)),delta=now-prior
   if(!prior||delta>=30*86400000)gap='first'
   else if(delta>=idle)gap=delta<86400000?'today':delta<7*86400000?'week':'month'
  }catch{}
  visit={v2:true,visit:crypto.randomUUID().replaceAll('-',''),guest:!member,mobile:window.matchMedia('(max-width: 760px)').matches,clicks:0,opens:1,start:!!document.querySelector('#join'),gap,at:now}
 }else if(open)visit.opens=Math.min(500,visit.opens+1)
 visit.last=now
 saveSession()
}
let visit=null,flushTimer,ready=false
export function visitSnapshot(){
 if(!visit||choice!=='yes'||blocked)return
 current()
 const {at,last,...snapshot}=visit
 return snapshot
}
function flushVisit(){
 clearTimeout(flushTimer);flushTimer=null
 if(visit&&Date.now()-visit.last<idle&&!blocked&&choice==='yes'){
  const {at,last,...snapshot}=visit
  post(snapshot)
 }
}
function syncVisit(){
 if(!ready||blocked||choice!=='yes'){
  visit=null;clearTimeout(flushTimer);flushTimer=null
  if(choice!=='yes')try{localStorage.removeItem(sessionKey);localStorage.removeItem(lastKey)}catch{}
  return
 }
 if(visit||document.hidden)return
 current(true)
 flushVisit()
}
export function registrationOpened(){
 if(!visit)return
 current()
 if(visit.guest&&!visit.start){visit.start=true;saveSession();flushVisit()}
}
function observeVisits(){
 document.addEventListener('click',e=>{
  if(!visit||!e.isTrusted||!e.target.closest('button,a[href]')||e.target.closest('#analyticsConsent'))return
  current()
  visit.clicks=Math.min(500,visit.clicks+1)
  saveSession()
  if(!flushTimer)flushTimer=setTimeout(flushVisit,20000)
 },true)
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(flushTimer)flushVisit();return}
  if(!visit)return syncVisit()
  const old=visit.visit
  current()
  if(old!==visit.visit)flushVisit()
 })
}
