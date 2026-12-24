// GA4 basic consent mode. No Google tag requests before explicit opt-in.
// Application events and virtual screens are fixed strings, never profile data.
export const validMeasurementId = value => typeof value === 'string' && /^G-[A-Z0-9]{4,20}$/.test(value)
export const eventNames = Object.freeze({
 search:'roommate_search',profile:'view_profile',pairAnalysis:'pair_analysis',fitVote:'fit_feedback',fitSort:'fit_sort',map:'campus_map_open',district:'district_view',bill:'cost_calculator_open',assistant:'assistant_use',inbox:'inbox_open',living:'living_open',joinStart:'signup_start',join:'sign_up',login:'login',google:'login',keyLogin:'login',update:'profile_update',invite:'invite_sent',accepted:'connection_accepted',message:'message_sent',room:'room_saved',roomRemoved:'room_removed',house:'household_action',agreement:'agreement_saved',agree:'agreement_accepted',flash:'ai_suggestion'
})
const screens = new Set(['home','discover','connections','inbox','places','living','edit','privacy'])
const key = 'rm:analytics-consent:v2'
let id='', choice='', screen='home', previous='', loaded=false, enabled=false, blocked=false
const flags = {ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'}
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
 const copy=document.createElement('p');copy.textContent='Bạn có đồng ý để RoommateMatch và Google Analytics đo lượt mở trang, lượt bấm, loại màn hình và đăng ký? Không gửi nội dung hồ sơ hay tin nhắn vào thống kê. Bạn có thể đổi lựa chọn ở cuối trang.'
 const link=document.createElement('a');link.href='/chinh-sach.html#cookie';link.textContent='Quyền riêng tư và cookie'
 const actions=document.createElement('div')
 actions.append(button('Không đồng ý',()=>setChoice('no')),button('Đồng ý',()=>setChoice('yes'),true))
 panel.append(heading,copy,link,actions);document.body.append(panel)
}
export function analyticsAvailable(){return ready&&!blocked}
export function analyticsInit(value,admin=false){
 if(ready||location.hostname!=='roommatematch-hanoi.vercel.app')return
 ready=true;observeVisits()
 id=validMeasurementId(value)?value:'';blocked=!!admin;choice=stored()
 if(!choice){try{if(localStorage.getItem('rm:analytics-consent:v1')==='no')choice='no'}catch{}}
 apply()
 if(!blocked&&!['yes','no'].includes(choice))analyticsPreferences()
 window.addEventListener('storage',e=>{if(e.key===key){choice=stored();apply();if(!choice&&!blocked)analyticsPreferences();else document.querySelector('#analyticsConsent')?.remove()}})
}
export function analyticsAdmin(admin){
 blocked=!!admin
 if(blocked)document.querySelector('#analyticsConsent')?.remove()
 if(ready)apply()
}

// One random key per page load. No persistent visitor ID or click targets.
let visit=null,flushTimer,ready=false
export function visitSnapshot(){return visit&&choice==='yes'&&!blocked?{...visit}:undefined}
function flushVisit(){
 clearTimeout(flushTimer);flushTimer=null
 const snapshot=visitSnapshot()
 if(!snapshot)return
 fetch('/api/pilot',{method:'POST',credentials:'omit',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({...snapshot,action:'traffic'})}).catch(()=>{})
}
function syncVisit(){
 if(!ready||blocked||choice!=='yes'){visit=null;clearTimeout(flushTimer);flushTimer=null;return}
 if(visit||!window.crypto?.randomUUID)return
 visit={visit:crypto.randomUUID().replaceAll('-',''),guest:screen==='home',mobile:window.matchMedia('(max-width: 760px)').matches,clicks:0,start:!!document.querySelector('#join')}
 flushVisit()
}
export function registrationOpened(){
 if(visit?.guest&&!visit.start){visit.start=true;flushVisit()}
}
function observeVisits(){
 document.addEventListener('click',e=>{
  if(!visit||!e.isTrusted||!e.target.closest('button,a[href]')||e.target.closest('#analyticsConsent')||visit.clicks>=500)return
  visit.clicks++
  if(!flushTimer)flushTimer=setTimeout(()=>{flushTimer=null;flushVisit()},20000)
 },true)
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&flushTimer)flushVisit()})
}
