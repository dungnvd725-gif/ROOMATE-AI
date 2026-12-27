// Presentation only. No persistence, network requests or changes to account state.
const main=document.querySelector('main')
const dialog=document.querySelector('dialog')
function button(label,action){
 const el=document.createElement('button')
 el.type='button'
 el.textContent=label
 el.onclick=action
 return el
}
function sections(){
 const finder=main.querySelector('.landing .finder')
 if(!finder||main.querySelector('.rmLinks'))return
 const links=document.createElement('nav')
 links.className='rmLinks'
 links.setAttribute('aria-label','Đi nhanh trên trang chủ')
 for(const [selector,label,path] of [
  ['#areas','Khu vực','M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0'],
  ['.wkBanner','Thử 7 ngày','M4 5H20V21H4Z M8 3V7M16 3V7M4 10H20 M9 15l2 2 4-4'],
  ['#guideTitle','Cẩm nang','M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20']
 ]){
  const target=main.querySelector(selector)
  if(!target)continue
  const link=button(label,()=>{
    target.tabIndex=-1
    target.focus({preventScroll:true})
    const top=Math.max(0,document.querySelector('header').getBoundingClientRect().bottom)
    window.scrollBy({top:target.getBoundingClientRect().top-top-16,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
  })
  link.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>')
  links.append(link)
 }
 if(links.children.length)finder.after(links)
}
let watcher,inboxMode=0
function mail(){

 const list=main.querySelector('#mailList'),input=main.querySelector('#rmThreadFind')
 if(main.querySelector('.mailModes'))return
 watcher?.disconnect()
 if(!list||!input){inboxMode=0;return}
 const choices=document.createElement('div')
 choices.className='mailModes'
 choices.setAttribute('role','group')
 choices.setAttribute('aria-label','Lọc cuộc trò chuyện')
 let mode=inboxMode
 const empty=document.createElement('div')
 empty.className='mailNone'
 empty.innerHTML='<p role="status"></p>'
 empty.append(button('Xem tất cả',()=>{
  input.value=''
  mode=inboxMode=0
  input.dispatchEvent(new Event('input',{bubbles:true}))
  update()
  choices.firstChild.focus()
 }))
 function update(){
  let visible=0,total=0,unread=0,fresh=0,drafts=0
  for(const row of list.querySelectorAll('[data-a="talk"]')){
   const pending=!!row.querySelector('.counter'),draft=!!row.querySelector('.draftFlag'),newChat=draft?row.querySelector('.draftFlag').dataset.fresh==='true':row.querySelector('span>small')?.textContent==='Bắt đầu trò chuyện'
   total++;if(pending)unread++;if(newChat)fresh++;if(draft)drafts++
   row.hidden=mode===1?!pending:mode===2?!newChat:mode===3?!draft:false
   if(!row.hidden)visible++
  }
  Array.from(choices.children).forEach((b,i)=>{
   b.setAttribute('aria-pressed',String(i===mode))
   b.textContent=['Tất cả','Chưa đọc','Chưa nhắn','Bản nháp'][i]+' ('+[total,unread,fresh,drafts][i]+')'
  })
  empty.hidden=!!visible||!mode||!!list.querySelector('.rmNoThread')
  empty.firstChild.textContent=input.value.trim()?'Không tìm thấy tên trong nhóm này.':mode===3?'Chưa có bản nháp trong phiên này.':mode===1?'Bạn đã đọc hết tin nhắn.':'Không có kết nối nào chưa nhắn.'
 }
 ;['Tất cả','Chưa đọc','Chưa nhắn','Bản nháp'].forEach((t,i)=>choices.append(button(t,()=>{mode=inboxMode=i;update()})))
 list.before(choices)
 list.after(empty)
 watcher=new MutationObserver(update)
 watcher.observe(list,{childList:true})
 update()
}
function enhanceSearch(){
 for(const input of main.querySelectorAll('#rmThreadFind,#hubSearch')){
   if(input.dataset.hasClear)continue
   input.dataset.hasClear='1'
   const clear=button('Xóa tìm kiếm',()=>{
     input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));input.focus()
   })
   clear.className='rmClearQuery'
   const update=()=>{clear.hidden=!input.value}
   input.addEventListener('input',update)
   input.parentElement.after(clear);update()
 }
}
function pagingAndMessages(){
 const steps=main.querySelector('.resultsList .pageSteps')
 if(steps&&!main.querySelector('.resultsList .rmPageJump')){
  const nums=steps.querySelector('strong')?.textContent.match(/Trang (\d+) \/ (\d+)/)
  const action=steps.querySelector('button')?.dataset.a
  if(nums&&Number(nums[2])>2&&action==='resultPage'){
   const label=document.createElement('label'),select=document.createElement('select')
   label.className='rmPageJump';label.textContent='Đến trang'
   for(let i=1;i<=Number(nums[2]);i++)select.add(new Option(String(i),String(i)))
   select.value=nums[1]
   select.onchange=()=>{
    const jump=button('',()=>{})
    jump.hidden=true;jump.dataset.a=action;jump.dataset.id=String(Number(select.value)-Number(nums[1]))
    steps.append(jump);jump.click();jump.remove()
   }
   label.append(select);steps.after(label)
  }
 }
 const field=main.querySelector('#chat input[name="text"]'),tools=main.querySelector('.mailTools')
 if(!field||!tools||tools.querySelector('.rmRemaining')||field.maxLength<1)return
 const note=document.createElement('small')
 note.className='rmRemaining';note.setAttribute('role','status')
 tools.append(note)
 const update=()=>{
  const left=field.maxLength-field.value.length
  note.hidden=left>60
  note.textContent=left>0?'Còn '+left+' ký tự':'Đã đạt giới hạn '+field.maxLength+' ký tự'
 }
 field.addEventListener('input',update)
 field.addEventListener('focus',update)
 field.form.addEventListener('submit',()=>{note.hidden=true})
 tools.addEventListener('click',()=>requestAnimationFrame(update))
 update()
}
function quickNavigation(){
 const thread=main.querySelector('#msgs'),tools=main.querySelector('.mailTools')
 if(thread&&tools&&!tools.querySelector('.rmLatest')){
   let latest=Number(thread.dataset.lastAt||0),pending=false
   const jump=button('↓ Tin gần nhất',()=>thread.scrollTo({top:thread.scrollHeight,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'}))
   jump.className='rmLatest'
   tools.prepend(jump)
   function update(){
     const next=Number(thread.dataset.lastAt||0)
     if(next>latest&&!thread.lastElementChild?.classList.contains('mine'))pending=true
     latest=next
     jump.hidden=thread.scrollHeight-thread.scrollTop-thread.clientHeight<72
     if(jump.hidden)pending=false
     jump.textContent=pending?'↓ Có tin mới':'↓ Tin gần nhất'
     jump.classList.toggle('hasNew',pending)
   }
   thread.addEventListener('scroll',update,{passive:true})
   new MutationObserver(update).observe(thread,{childList:true})
   update()
 }
 const results=main.querySelector('.resultsList'),search=main.querySelector('#phrase')
 if(results&&search&&search.getClientRects().length&&results.querySelectorAll('.grid > *').length>=4&&!results.querySelector('.rmReturnSearch')){
   const back=button('↑ Quay lại tìm kiếm',()=>focusSearch(search))
   back.className='rmReturnSearch'
   results.append(back)
 }
}
function threadSearch(){
 const thread=main.querySelector('#msgs'),top=main.querySelector('.mailTop')
 if(!thread||!top||top.querySelector('.findMessages'))return
 const bar=document.createElement('div')
 bar.className='findMessages';bar.hidden=true
 const input=document.createElement('input')
 input.type='search';input.placeholder='Tìm tin nhắn';input.setAttribute('aria-label','Tìm trong tin nhắn đang hiển thị')
 const status=document.createElement('small')
 status.setAttribute('role','status')
 const toggle=button('',()=>{
  bar.hidden=false;top.classList.add('isSearching');input.focus()
 })
 toggle.className='rmFindChat'
 toggle.title='Tìm trong cuộc trò chuyện'
 toggle.setAttribute('aria-label',toggle.title)
 toggle.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>'
 const normalize=t=>t.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d')
 let hits=[],index=-1
 const prev=button('↑',()=>move(-1)),next=button('↓',()=>move(1)),close=button('×',end)
 for(const [b,label] of [[prev,'Tin trước'],[next,'Tin sau'],[close,'Đóng tìm kiếm']])b.setAttribute('aria-label',label)
 function move(step,scroll=true){
  thread.querySelector('.rmHit')?.classList.remove('rmHit')
  index=hits.length?(index+step+hits.length)%hits.length:-1
  const hit=hits[index]
  prev.disabled=next.disabled=hits.length<2
  status.textContent=!input.value.trim()?'':hit?(index+1)+'/'+hits.length:'0/0'
  if(hit){
   hit.classList.add('rmHit')
   if(scroll)hit.scrollIntoView({block:'center',behavior:'instant'})
  }
 }
 function find(fresh){
  const q=normalize(input.value.trim())
  hits=q?[...thread.querySelectorAll('p')].filter(p=>normalize(p.firstChild?.textContent||'').includes(q)):[]
  if(fresh||index<0||index>=hits.length)index=hits.length-1
  move(0,fresh)
 }
 function end(){
  input.value='';find(false);bar.hidden=true;top.classList.remove('isSearching');toggle.focus()
 }
 input.oninput=()=>find(true)
 bar.onkeydown=e=>{
   if(e.isComposing)return
   if(e.key==='Escape'){e.preventDefault();end()}
   if(e.key==='Enter'&&e.target===input){e.preventDefault();move(e.shiftKey?-1:1)}
 }
 bar.append(input,status,prev,next,close)
 top.append(toggle,bar)
 find(false)
 new MutationObserver(()=>{if(!bar.hidden)find(false)}).observe(thread,{childList:true})
}
function filterShortcuts(){
 const form=main.querySelector('#filters')
 if(!form||form.querySelector('.rmFilterJumps'))return
 const groups=form.querySelectorAll('fieldset')
 const results=form.querySelector('[data-a="goMatches"]')
 if(groups.length!==3||!results)return
 const links=document.createElement('div')
 links.className='rmFilterJumps'
 links.setAttribute('role','group')
 links.setAttribute('aria-label','Đi nhanh đến nhóm bộ lọc')
 groups.forEach((group,i)=>{
   links.append(button(['Khu vực và giá','Nếp sống','Ưu tiên khác'][i],()=>{
    group.tabIndex=-1
    group.focus({preventScroll:true})
    group.scrollIntoView({block:'start'})
   }))
 })
 links.append(button(results.textContent.trim(),()=>results.click()))
 form.prepend(links)
}
function chatStarters(){
 const thread=main.querySelector('#msgs'),input=main.querySelector('#chat input[name="text"]')
 if(!thread||!input||thread.dataset.starters)return
 thread.dataset.starters='1'
 function offer(){
   const box=thread.querySelector('.firstChat')
   if(!box||box.querySelector('.rmOpener'))return
   const group=document.createElement('div')
   group.className='rmOpener'
   group.innerHTML='<small>Chọn câu mở lời rồi sửa trước khi gửi</small>'
   for(const [title,line] of [['Ngày chuyển','Chào bạn, bạn dự định chuyển vào thời gian nào nhỉ?'],['Ngân sách','Chào bạn, bạn dự tính chi bao nhiêu mỗi tháng cho cả tiền phòng và điện nước?'],['Giờ giấc','Chào bạn, bạn thường đi ngủ lúc mấy giờ và thích phòng yên tĩnh từ lúc nào?']]){
     group.append(button(title,()=>{
       if(input.value){input.focus();return}
       input.value=line
       input.dispatchEvent(new Event('input',{bubbles:true}))
       input.focus()
     }))
   }
   group.hidden=!!input.value
   box.append(group)
 }
 input.addEventListener('input',()=>{const g=thread.querySelector('.rmOpener');if(g)g.hidden=!!input.value})
 new MutationObserver(offer).observe(thread,{childList:true})
 offer()
}
function refresh(){
 chatStarters()
 filterShortcuts()
 threadSearch()
 quickNavigation()
 pagingAndMessages()
 enhanceSearch()
 sections()
 mail()
 const heading=main.querySelector('.resultsList h2:has(.rmTotal)')
 const phrase=main.querySelector('#phrase')
 if(heading&&!main.querySelector('.rmTalkIdeas')&&!main.querySelector('.resultsList .noResults')){
   const ideas=document.createElement('details')
   ideas.className='rmTalkIdeas'
   ideas.innerHTML='<summary>Chưa biết mở lời thế nào?</summary><p>Chọn một câu để sao chép rồi chỉnh lại khi nhắn tin.</p>'
   const status=document.createElement('p')
   status.setAttribute('role','status')
   for(const line of [
     'Chào bạn, mình đang tìm người ở ghép. Bạn dự tính chi bao nhiêu mỗi tháng nếu tính cả điện, nước và phí dịch vụ?',
     'Bạn thường ngủ lúc mấy giờ? Nếu một trong hai cần học hoặc làm việc khuya thì mình sắp xếp thế nào cho tiện nhỉ?',
     'Nếu ở cùng nhau, bạn thích chia lịch dọn phòng theo tuần hay mỗi người phụ trách một việc?'
   ]){
     const item=button(line,async()=>{
       try{await navigator.clipboard.writeText(line);status.textContent='Đã sao chép. Bạn có thể sửa câu này trước khi gửi.'}
       catch{const range=document.createRange();range.selectNodeContents(item);const selection=getSelection();selection.removeAllRanges();selection.addRange(range);status.textContent='Hãy chọn Sao chép để lưu câu vừa chọn.'}
     })
     ideas.append(item)
   }
   ideas.append(status)
   heading.after(ideas)
 }
 if(heading&&phrase&&phrase.getClientRects().length&&!heading.querySelector('.rmRefine')){
   const refine=button('Sửa tìm kiếm',()=>focusSearch(phrase))
   refine.className='rmRefine'
   heading.append(refine)
 }
 const box=main.querySelector('.resultsList .noResults')
 const best=box?.querySelector('[data-a="untag"]')
 if(!box||box.querySelector('.relaxChoices'))return
 const tags=main.querySelectorAll('.searchActions .tags [data-a="untag"]')
 if(!tags.length)return
 const group=document.createElement('div')
 group.className='relaxChoices'
 for(const tag of tags){
  if(tag.dataset.id===best?.dataset.id)continue
  const item=button('Bỏ '+tag.textContent.replace(/\s*×$/,''),()=>tag.click())
  item.className='relaxItem'
  group.append(item)
 }
 if(group.childElementCount){
  const more=document.createElement('details')
  more.innerHTML='<summary>Chọn điều kiện khác để bỏ</summary>'
  more.append(group)
  box.append(more)
 }
}
new MutationObserver(refresh).observe(main,{childList:true})
new MutationObserver(()=>{
 const close=dialog.querySelector('.dialogBar .close')
 if(close&&close.textContent.trim()==='Đóng ×')close.innerHTML='Đóng<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M6 18L18 6"/></svg>'
}).observe(dialog,{childList:true})
refresh()

function focusSearch(input){
 input.focus({preventScroll:true})
 input.select()
 input.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
}
document.addEventListener('keydown',e=>{
 if(e.key!=='/'||e.isComposing||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||dialog.open||
    e.target.closest('input,textarea,select,[contenteditable]'))return
 const input=[...main.querySelectorAll('#phrase,#rmThreadFind,#hubSearch')].find(x=>x.getClientRects().length)
 if(input){e.preventDefault();focusSearch(input)}
})
const network=document.createElement('div')
network.className='rmNetwork'
network.setAttribute('role','status')
network.hidden=true
document.body.append(network)
let onlineTimer
function connectivity(){
 clearTimeout(onlineTimer)
 network.hidden=false
 network.classList.toggle('restored',navigator.onLine)
 network.textContent=navigator.onLine?'Đã có mạng. Hãy thử lại thao tác vừa rồi.':'Đang ngoại tuyến. Hãy giữ trang mở nếu bạn chưa lưu.'
 if(navigator.onLine)onlineTimer=setTimeout(()=>network.hidden=true,5000)
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!dialog.open&&!e.isComposing&&e.target.matches('#rmThreadFind,#hubSearch')&&e.target.value){
   e.preventDefault();e.target.value='';e.target.dispatchEvent(new Event('input',{bubbles:true}))
 }
})
if(!navigator.onLine)connectivity()
window.addEventListener('offline',connectivity)
window.addEventListener('online',connectivity)

// Generate prompts locally from the visible comparison, without copying profile values.
function addQuestions(){
 const table=dialog.querySelector('.profileSheet .rmCompare + table')
 if(!table||dialog.querySelector('.rmQuestions'))return
 const items=[
  [/ngân sách|chi phí|tiền thuê/i,'Ngân sách','Bạn muốn tổng tiền phòng, điện nước và dịch vụ mỗi tháng nằm trong khoảng nào?'],
  [/chuyển|dọn vào/i,'Ngày chuyển','Bạn có thể chuyển vào từ ngày nào? Nếu lệch lịch thì mình tính tiền tháng đầu ra sao?'],
  [/ngủ|giờ giấc/i,'Giờ nghỉ','Nếu một người cần học khuya thì từ mấy giờ mình nên dùng tai nghe và tắt đèn chính?'],
  [/sạch|dọn dẹp|vệ sinh/i,'Việc nhà','Bạn thích chia lịch dọn phòng theo tuần hay mỗi người phụ trách một việc?'],
  [/khách|bạn bè/i,'Đón khách','Nếu có bạn đến chơi thì mình báo trước bao lâu và nên kết thúc lúc mấy giờ?'],
  [/thú cưng|nuôi/i,'Thú cưng','Bạn có dự định nuôi thú cưng hoặc cần lưu ý gì về dị ứng không?'],
  [/hút thuốc/i,'Khói thuốc','Mình có thể thống nhất giữ phòng và khu vực chung không có khói thuốc không?'],
  [/khu vực/i,'Khu vực','Bạn ưu tiên khu vực nào và muốn đi học hoặc đi làm trong bao lâu?']
 ]
 const labels=Array.from(table.querySelectorAll('tbody tr:not(.yes)'),r=>r.cells[0]?.textContent||'')
 const relevant=items.filter(([re])=>labels.some(l=>re.test(l)))
 const list=relevant.length?relevant:items.slice(0,3)
 const el=document.createElement('details')
 el.className='rmQuestions'
 el.innerHTML='<summary>'+(relevant.length?'Gợi ý trao đổi về điểm khác nhau':'Ba câu nên hỏi trước khi ở cùng')+'</summary><p>Chọn chủ đề để soạn câu hỏi. Bạn tự quyết định khi nào gửi.</p>'
 const topics=document.createElement('div'),field=document.createElement('textarea'),status=document.createElement('p')
 field.setAttribute('aria-label','Câu hỏi có thể chỉnh sửa')
 field.rows=3
 status.setAttribute('role','status')
 const buttons=list.map(([,label,line],i)=>button(label,()=>{
   buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
   field.value=line
   status.textContent=''
 }))
 topics.append(...buttons)
 const copy=button('Sao chép câu hỏi',async()=>{
   const text=field.value.trim()
   if(!text){field.focus();status.textContent='Hãy nhập câu hỏi trước khi sao chép.';return}
   try{await navigator.clipboard.writeText(text);status.textContent='Đã sao chép. Bạn có thể dán vào tin nhắn.'}
   catch{field.focus();field.select();status.textContent='Đã chọn nội dung. Hãy dùng lệnh Sao chép trên thiết bị.'}
 })
 field.oninput=()=>{status.textContent=''}
 el.append(topics,field,copy,status)
 table.after(el)
 buttons[0].click()
}
new MutationObserver(addQuestions).observe(dialog,{childList:true})
addQuestions()
