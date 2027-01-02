import {takeInitialRead} from './session-start.js'
import {greeting,conversationIdeas} from './homie.js'
import {zones,zoneOf} from './localities.js'
import {areaCounts,drawAreaMap,stopAreaMap} from './area-map.js'
import {guestStep,visitSnapshot,registrationOpened,analyticsInit,analyticsAdmin,analyticsScreen,analyticsEvent,analyticsPreferences,analyticsAvailable} from './analytics.js'
import {analyze,pairFacts,pairAdvice} from './pair.js'
let geminiReady=false, mapsKey=''
const vnd=n=>n.toLocaleString('vi-VN')+' ₫'
function pairView(p,m){
 const report=analyze(me,p)
 const {lo,hi,shared,different,n,clustered}=report
 const model=train([...votes.values()])
 const price=p.room?.price
 const gap=price-(me.budget+1)*500000
 const priceText=price?'<p>Tiền phòng của '+esc(p.name)+' '+(gap>0?'vượt '+vnd(gap):'nằm trong mức tối đa của bạn')+', chưa tính phụ phí.</p>':''
 const topic=different[0]?.question||(lo>hi?'Mỗi người có thể dành tối đa bao nhiêu tiền nhà mỗi tháng?':'Mình cùng trao đổi về tiền nhà, ngày chuyển và giờ giấc nhé?')
 return '<section class="duet"><div class="duetHead"><small>HAI HỒ SƠ</small><h3>Bạn và '+esc(p.name)+'</h3><div class="duetData"><div><strong>'+m.score+'%</strong>tương thích</div><div><strong>'+ (lo>hi?'Chưa giao nhau':lo===hi?vnd(lo):vnd(lo)+' đến '+vnd(hi))+'</strong>ngân sách chung mỗi người / tháng</div></div></div><div class="duetBody">'+
 (m.reasons.length?'<p class="difference">'+esc(m.reasons.join('. '))+'</p>':'')+priceText+
 (shared.length?'<h4>Cùng quan điểm</h4>'+shared.slice(0,3).map(i=>'<div class="commonRow"><b>'+esc(i.topic)+'</b><span>'+esc(i.one).replace('–',' đến ')+'</span></div>').join(''):'')+
 (different.length?'<h4>Nên trao đổi trước</h4>'+different.slice(0,3).map(i=>'<details class="discussion"><summary>'+esc(i.topic)+'</summary><div><b>Bạn</b>'+esc(i.one)+'</div><div><b>'+esc(p.name)+'</b>'+esc(i.two)+'</div><p>'+esc(i.question)+'</p></details>').join(''):'')+
 '<blockquote>'+esc(topic)+'</blockquote>'+btn('pairDraft',paired(p)?'Soạn tin nhắn':'Sao chép câu hỏi','primary',p.id)+
 '<div class="flashTip"><h4>Gợi ý trao đổi</h4><p class="adviceCopy">'+esc(pairAdvice(pairFacts(me,p)))+'</p><small>Gợi ý từ tiêu chí hai hồ sơ, xử lý trên thiết bị.</small>'+(geminiReady?'<div class="geminiOption"><p>Gemini có thể soạn thêm một cách mở lời. Nếu chọn, chỉ tên chủ đề và hai chỉ báo chung về khu vực, ngân sách được gửi tới Google. Dữ liệu có thể dùng để cải thiện dịch vụ Google ở hạn mức miễn phí.</p>'+btn('flash','Tạo thêm với Gemini','outline',p.id)+'<output aria-live="polite"></output></div>':'')+'</div>'+
 '<small>'+(clustered?'Thuật toán phân nhóm mức khác biệt của '+n+' câu trả lời và thói quen bằng K-means trên thiết bị.':'So sánh trực tiếp trên dữ liệu đã có. Chưa đủ mức khác biệt để phân nhóm.')+' Điểm theo tiêu chí hồ sơ, không dự đoán khả năng ở cùng thành công.'+(model?' Theo phản hồi của bạn, hồ sơ này '+(model.adjust(m)>0.25?'được ưu tiên hơn':model.adjust(m)<-0.25?'được ưu tiên ít hơn':'gần mức trung bình')+' trong Gợi ý riêng.':'')+'</small></div></section>'
}
function roomLine(p,own=false){
 const r=p.room
 const ready=r||p.extra?.housing==='ready'
 const title=ready?'Đã có phòng':p.extra?.housing==='seeking'?'Chưa có phòng':'Chưa cập nhật tình trạng phòng'
 const price=r?.price?vnd(r.price)+'/người':'Thỏa thuận'
 const meta=r?'<small>'+esc(fields.area[1][r.area])+'<br>'+price+'</small>':''
 const action=r&&!own?btn('roomTour','Xem phòng','tourLink',p.id):''
 return '<div class="housingLine '+(ready?'available':p.extra?.housing==='seeking'?'seeking':'unknown')+'">'+icon('M3 10L12 3L21 10V21H14V14H10V21H3Z')+'<div>'+title+meta+'</div>'+action+'</div>'
}
const facilityPaths=[
 'M2 5H22V13H2ZM5 10H19M7 16Q7 20 4 20M12 16V21M17 16Q17 20 20 20',
 'M4 2H20V22H4ZM7 5H9M17 14A5 5 0 1 1 7 14A5 5 0 1 1 17 14M8 14Q10 12 12 14T16 14',
 'M5 2H19V22H5ZM5 10H19M8 6V8M8 13V16',
 'M2 10H22M4 10V16Q4 20 9 20H15Q20 20 20 16V10M8 7Q6 5 8 3M13 7Q11 5 13 3',
 'M2 8Q12 0 22 8M5 12Q12 6 19 12M8 16Q12 12 16 16M12 20V19',
 'M3 3H21V21H3ZM10 17V7H13A3 3 0 1 1 13 13H10',
 'M2 12H22M3 21H21M5 21V5H19V21M9 12V21M15 12V21M12 5V12',
 'M3 2H21V22H3ZM8 16V8M5.5 11L8 8L10.5 11M16 8V16M13.5 13L16 16L18.5 13'
]
// Keep room IDs and estimates in tab memory. Resolve the visible rooms again on every view.
let rcOwner,rcIds=[],rcDiff=false
let rcBudget='',rcCosts=new Map(),rcExpanded=false
function rcPlanner(chosen){
 const input=(label,key,value)=>'<label>'+label+'<input type="text" autocomplete="off" inputmode="numeric" placeholder="Chưa nhập" data-plan="'+key+'" value="'+(value||'')+'"></label>'
 return '<details class="rcPlan"'+(rcExpanded?' open':'')+'><summary>Tính chi phí theo ngân sách</summary><p>Nhập phần bạn trả bằng đồng. Chỉ cộng phí ngoài giá thuê. Nhập 0 nếu không mất phí hoặc không cần cọc.</p>'+
 input('Ngân sách mỗi tháng','budget',rcBudget)+
 '<div class="rcEditor"><label>Nhập chi phí cho phòng<select>'+chosen.map((p,i)=>'<option value="'+i+'">'+(i+1)+'. '+esc(p.name)+' / '+esc(fields.area[1][p.room.area])+'</option>').join('')+'</select></label>'+
 chosen.map((p,i)=>{
  const c=rcCosts.get(p.id)||{}
  return '<div class="rcInputs"'+(i?' hidden':'')+'>'+(!p.room.price?input('Giá thuê dự kiến','rent',c.rent):'')+input('Phí mỗi tháng','extra',c.extra)+input('Tiền cọc một lần','deposit',c.deposit)+'</div>'
 }).join('')+'</div><div class="rcError" role="status" aria-live="assertive"></div><div class="rcReport" role="status"></div><button type="button" class="outline">Nhập lại chi phí</button></details>'
}
function rcAmount(el,error){
 const raw=el.value.trim().replace(/\s*₫$/,'')
 const digits=raw.replace(/[.\s]/g,'')
 if(!/^(?:\d*|\d{1,3}(?:[. ]\d{3})+)$/.test(raw)||digits.length>10){
  el.value=el.defaultValue
  error.textContent='Số tiền chưa hợp lệ. Đã giữ giá trị trước. Nhập tối đa 10 chữ số, ví dụ 2500000.'
  return null
 }
 error.textContent=''
 el.value=el.defaultValue=digits
 return digits
}
function rcBalance(total,known){
 if(!rcBudget)return ''
 const diff=Number(rcBudget)-total
 const delta=diff<0?(known?'Vượt ':'Vượt ít nhất ')+vnd(-diff):!known?'Chưa đủ phí để đối chiếu':diff?'Còn '+vnd(diff):'Vừa đủ ngân sách'
 return '<div class="rcBalance'+(diff<0?' rcOver':!known?' rcUnknown':'')+'">'+delta+'</div>'+
  (known&&Number(rcBudget)>0?'<progress aria-label="Phần ngân sách đã dùng" max="'+Number(rcBudget)+'" value="'+Math.min(total,Number(rcBudget))+'"></progress>':'')
}
function rcBind(chosen){
 const plan=modal.querySelector('.rcPlan')
 if(!plan)return
 const select=plan.querySelector('select'),groups=Array.from(plan.querySelectorAll('.rcInputs'))
 plan.ontoggle=()=>{if(plan.isConnected)rcExpanded=plan.open}
 select.onchange=()=>groups.forEach((g,i)=>g.hidden=i!==select.selectedIndex)
 function report(){
  plan.querySelector('.rcReport').innerHTML=chosen.map((p,i)=>{
   const c=rcCosts.get(p.id)||{},rent=Number(p.room.price||c.rent)
   const total=rent+Number(c.extra||0)
   const line=(title,value)=>'<div><span>'+title+'</span><b>'+value+'</b></div>'

   return '<article><strong>'+(i+1)+'. '+esc(p.name)+'</strong>'+(!rent?'<p>Nhập giá thuê dự kiến để tính.</p>':
    line(c.extra?'Mỗi tháng':'Chưa gồm phí',vnd(total))+
    line('Tháng đầu gồm cọc',c.deposit&&c.extra?vnd(total+Number(c.deposit)):!c.extra?'Chưa rõ phí':'Chưa rõ cọc')+
    rcBalance(total,c.extra))+'</article>'
  }).join('')
 }
 plan.oninput=e=>{
  const el=e.target,key=el.dataset.plan
  if(!key)return
  const digits=rcAmount(el,plan.querySelector('.rcError'))
  if(digits===null)return
  if(key==='budget')rcBudget=digits
  else{
   const id=chosen[groups.indexOf(el.closest('.rcInputs'))].id
   rcCosts.set(id,{...rcCosts.get(id),[key]:digits})
  }
  report()
 }
 plan.querySelector('button').onclick=()=>{
  rcBudget='';rcCosts.clear()
  plan.querySelectorAll('input').forEach(el=>el.value=el.defaultValue='')
  plan.querySelector('.rcError').textContent=''
  report();plan.querySelector('input').focus()
 }
 report()
}
function rcRooms(){
 if(!me||paused||hiddenByAdmin)return []
 return people.filter(p=>p.room&&p.id!==me.id)
}
function rcSync(){
 const owner=me&&!paused&&!hiddenByAdmin?(me.id||avatarViewer||me):null
 if(!owner||owner!==rcOwner){rcIds=[];rcOwner=owner;rcDiff=false;rcBudget="";rcCosts.clear();rcExpanded=false}
 if(rcIds.length&&!pageMeta){
  const rooms=rcRooms()
  rcIds=rcIds.filter(id=>rooms.some(p=>p.id===id))
  for(const id of rcCosts.keys())if(!rcIds.includes(id))rcCosts.delete(id)
 }
}
function rcCaption(){return 'So sánh phòng'+(rcIds.length?' ('+rcIds.length+'/3)':'')}
function rcRefresh(){
 rcSync()
 document.querySelectorAll('[data-a=rcOpen]').forEach(el=>(el.querySelector('span')||el).textContent=rcCaption())
 const bar=modal.querySelector('.rcBar')
 if(bar){
  const id=bar.dataset.room
  bar.innerHTML=btn('rcToggle',rcIds.includes(id)?'Bỏ khỏi so sánh':'Thêm để so sánh','outline',id)+btn('rcOpen',rcCaption(),'')+'<small role="status"></small>'
 }
}
function rcReadTour(id){
 const bar=modal.querySelector('.rcBar')
 if(bar?.dataset.room!==id||!rcIds.includes(id))return
 const costs={}
 for(const el of modal.querySelectorAll('.rtCalc [data-cost]'))costs[el.dataset.cost]=el.defaultValue
 rcCosts.set(id,costs)
}
function rcToggle(id){
 rcSync()
 if(!rcRooms().some(p=>p.id===id)){modal.close();return note('Phòng này hiện không còn hiển thị.')}
 const adding=!rcIds.includes(id)
 if(adding&&rcIds.length>=3){
  const msg=modal.querySelector('.rcBar small')
  if(msg)msg.textContent='Đã chọn đủ 3 phòng. Mở bảng so sánh để bỏ bớt một phòng.'
  return
 }
 rcIds=adding?[...rcIds,id]:rcIds.filter(x=>x!==id)
 if(!adding)rcCosts.delete(id)
 else rcReadTour(id)
 rcDiff=false
 if(modal.querySelector('.rcBoard'))return rcOpen()
 rcRefresh()
 modal.querySelector('.rcBar small').textContent=adding?'Đã thêm. Bạn có thể chọn tiếp trong bảng so sánh.':'Đã bỏ khỏi danh sách.'
 modal.querySelector('.rcBar [data-a=rcToggle]').focus({preventScroll:true})
}
function rcOpen(){
 if(pageMeta)return loadPage(true,()=>rcOpen())
 rcRefresh()
 if(!me||paused||hiddenByAdmin)return
 const rooms=rcRooms(),chosen=rcIds.map(id=>rooms.find(p=>p.id===id)),others=rooms.filter(p=>!rcIds.includes(p.id))
 const n=chosen.length
 const prices=chosen.map(p=>p.room.price).filter(x=>x>0)
 const low=Math.min(...prices),gap=Math.max(...prices)-low
 const option=p=>esc(fields.area[1][p.room.area])+' / '+(p.room.price?vnd(p.room.price):'Thỏa thuận')+' / '+esc(p.name)
 const picker=n<3&&others.length?'<label>Chọn thêm phòng<select class="rcPick"><option value="">Chọn theo khu vực, giá và người đăng</option>'+others.map((p,i)=>'<option value="'+i+'">'+option(p)+'</option>').join('')+'</select></label>':''
 const row=(name,fn)=>'<div class="rcRow"><b>'+name+'</b><div>'+chosen.map(p=>'<span>'+fn(p.room,p)+'</span>').join('')+'</div></div>'
 const amenity=(r,i)=>(r.amenities||[]).includes(i)
 const rows=amenityLabels.map((title,i)=>{
  const values=chosen.map(p=>amenity(p.room,i))
  if(rcDiff&&values.every(v=>v===values[0]))return ''
  return row(title,r=>amenity(r,i)?'<strong>Có</strong>':'Chưa rõ')
 }).join('')
 const summary=n<2?'Chọn từ 2 đến 3 phòng để so sánh.':prices.length<2?'Chưa đủ giá công bố để tính chênh lệch.':gap?'Giá công bố cao nhất và thấp nhất chênh '+vnd(gap)+' mỗi người mỗi tháng.':'Các mức giá đã công bố bằng nhau.'
 open('<section class="rcBoard rcN'+n+'"><h2>So sánh phòng</h2><p class="rcLead">'+(rooms.length?summary:'Chưa có phòng nào để so sánh.')+'</p>'+picker+
 (n?'<div class="rcHeads">'+chosen.map(p=>'<div><b>'+esc(p.name)+'</b><span>'+esc(fields.area[1][p.room.area])+'</span>'+btn('roomTour','Xem phòng','',p.id)+btn('rcToggle','Bỏ chọn','',p.id)+'</div>').join('')+'</div>'+
 row('Tiền thuê mỗi người mỗi tháng',r=>r.price?'<b>'+vnd(r.price)+'</b>'+(prices.length>=2&&gap>0&&r.price===low?'<small>Thấp nhất</small>':''):'Thỏa thuận')+
 rcPlanner(chosen)+row('Diện tích phòng',r=>r.size?r.size+' m²':'Chưa rõ')+row('Chỗ còn trống',r=>r.slots??'Chưa rõ')+
 '<div class="rcHeading"><h3>Tiện nghi</h3>'+(n>1?btn('rcDiff',rcDiff?'Hiện tất cả':'Chỉ xem khác biệt'):'')+'</div><div class="rcAmenities">'+(rows||'<p>Các phòng có cùng danh sách tiện nghi đã đánh dấu.</p>')+'</div>'+
 '<small>“Chưa rõ” nghĩa là người đăng chưa cung cấp thông tin. Hãy hỏi thêm về tiền cọc và các khoản ngoài tiền thuê.</small>':'')+
 '<small>Lựa chọn chỉ giữ trong lần mở trang này.</small></section>',false)
 rcBind(chosen)
 const select=modal.querySelector('.rcPick')
 if(select)select.onchange=()=>{if(select.value!==''&&others[+select.value])rcToggle(others[+select.value].id)}
}
function roomTour(id){
 const p=people.find(x=>x.id===id)
 if(!me||paused||hiddenByAdmin||!p?.room)return note('Phòng hiện không còn hiển thị.')
 const r=p.room, area=esc(fields.area[1][r.area]),scene=placeIds.indexOf(+r.area)
 const media=r.count||r.video
 const perks=(r.amenities||[]).filter(i=>amenityLabels[i]).map(i=>'<span>'+icon(facilityPaths[i])+amenityLabels[i]+'</span>').join('')
 const prompts=['Tiền điện, nước và dịch vụ tính thế nào?','Cọc bao nhiêu và khi nào được hoàn lại?','Mình có thể chuyển vào từ ngày nào?','Giờ giấc, khách đến chơi và việc dọn phòng có quy định gì?']
 if(!media)prompts.unshift('Bạn có thể gửi ảnh phòng hiện tại được không?')
 rcSync()
 const owner=rcOwner
 const cost=(name,title,value=rcCosts.get(id)?.[name]||'')=>'<label>'+title+'<input type="text" inputmode="numeric" autocomplete="off" placeholder="Chưa nhập" data-cost="'+name+'" value="'+value+'"></label>'
 open(`<article class="roomTour">
 <div class="rtHeader"><h2>Phòng ở ${area}</h2><span>Người đăng <b>${esc(p.name)}</b></span></div>
 ${media?'<div class="gallery" aria-label="Ảnh và video phòng"></div>':'<div class="rtScene">'+(scene>=0?localPhoto(scene):'')+'<span>Ảnh minh họa khu vực</span></div><small class="rtNote">Người đăng chưa thêm ảnh phòng.</small>'}
 <div class="rtPrice"><div><strong>${r.price?vnd(r.price):'Thỏa thuận'}</strong><small>Tiền thuê mỗi người mỗi tháng</small></div>
 <div class="rtFacts"><span>${icon('M3 3H21V21H3ZM7 3V7M12 3V6M17 3V7M3 12H7M3 17H6')}${r.size?r.size+' m²':'Chưa rõ diện tích'}</span><span>${icon(tabPaths.connections)}Còn ${r.slots} chỗ</span></div></div>
 <div class="rcBar" data-room="${esc(id)}"></div><section><h3>Tiện nghi</h3><div class="rtPerks">${perks||'Chưa có thông tin tiện nghi.'}</div></section>
 <section><h3>Lời người đăng</h3><p class="roomText">${esc(r.description||'Chưa có mô tả.')}</p></section>
 <details class="rtCalc"><summary>Dự tính chi phí của bạn</summary>
 <p>Nhập phần bạn trả bằng đồng. Chỉ cộng phí ngoài tiền thuê. Nhập 0 nếu không mất phí hoặc không cần cọc.</p>
 ${r.price?'':cost('rent','Tiền thuê mỗi tháng')}
 ${cost('extra','Điện, nước và phí khác mỗi tháng')}${cost('deposit','Tiền cọc một lần')}
 <div class="rtError" role="status" aria-live="assertive"></div><div aria-live="polite" class="rtTotals"></div>
 <small>Chi phí của phòng đã chọn tự cập nhật trong bảng so sánh. Số liệu chỉ giữ đến khi tải lại trang hoặc bỏ chọn phòng.</small>
 <button class="rtCompare primary" type="button">So sánh với chi phí này</button><div class="rtNotice" role="status"></div></details>
 <details class="rtAsk"><summary>Câu hỏi trước khi xem phòng</summary>
 ${prompts.map(q=>'<label><input type="checkbox" checked>'+q+'</label>').join('')}
 <button type="button" class="outline">Sao chép câu đã chọn</button><div role="status"></div></details>
 <p class="rtSafety">Hãy xem phòng trực tiếp và kiểm tra hợp đồng trước khi đặt cọc.</p>
 <div class="rtActions">${btn('detail','Xem hồ sơ',paired(p)?'outline':'primary',id)}${paired(p)?btn('talk','Nhắn tin','primary',id):''}</div></article>`,false)
 rcRefresh()
 const root=modal.querySelector('.roomTour'),calc=root.querySelector('.rtCalc'),ask=root.querySelector('.rtAsk')
 function update(){
  const values={rent:r.price}
  for(const input of calc.querySelectorAll('[data-cost]'))values[input.dataset.cost]=input.defaultValue
  const total=Number(values.rent)+Number(values.extra||0)
  calc.querySelector('.rtTotals').innerHTML=!Number(values.rent)?'Nhập tiền thuê để tính tổng.':
   '<span>'+(values.extra?'Mỗi tháng':'Chưa gồm phí')+'<b>'+vnd(total)+'</b></span>'+
   '<span>Tháng đầu gồm cọc<b>'+(values.extra&&values.deposit?vnd(total+Number(values.deposit)):!values.extra?'Chưa rõ phí':'Chưa rõ cọc')+'</b></span>'+
   (rcBudget?'<span>Ngân sách mỗi tháng<b>'+vnd(Number(rcBudget))+'</b></span>'+rcBalance(total,values.extra):'')
 }
 function current(){
  rcSync()
  if(owner===rcOwner&&rcRooms().some(x=>x.id===id)&&root.isConnected)return true
  modal.close();note('Vui lòng mở lại phòng để cập nhật thông tin.')
  return false
 }
 calc.oninput=e=>{
  if(!current()||rcAmount(e.target,calc.querySelector('.rtError'))===null)return
  rcReadTour(id);update()
 }
 calc.querySelector('.rtCompare').onclick=()=>{
  if(!current())return
  if(!rcIds.includes(id)){
   if(rcIds.length>=3){
    calc.querySelector('.rtNotice').textContent='Đã đủ 3 phòng. Hãy bỏ bớt một phòng trong bảng so sánh trước khi thêm.'
    return
   }
   rcToggle(id)
  }
  rcReadTour(id);rcExpanded=true;rcOpen()
  const picker=modal.querySelector('.rcPlan select')
  if(picker){
   picker.selectedIndex=rcIds.indexOf(id);picker.onchange()
   modal.querySelector('.rcPlan summary').focus({preventScroll:true})
   modal.querySelector('.rcPlan').scrollIntoView({block:'center'})
  }
 }
 update()
 ask.querySelector('button').onclick=async()=>{
  const selected=Array.from(ask.querySelectorAll('input:checked'),el=>el.parentElement.textContent)
  const msg=ask.querySelector('[role=status]')
  if(!selected.length){msg.textContent='Hãy chọn ít nhất một câu.';return}
  const body=['Chào bạn, mình muốn hỏi thêm về phòng ở '+fields.area[1][r.area]+'.',...selected].join('\n')
  try{await navigator.clipboard.writeText(body);msg.textContent='Đã sao chép. Bạn có thể dán vào tin nhắn.'}
  catch{const field=document.createElement('textarea');field.value=body;field.readOnly=true;msg.replaceChildren('Sao chép thủ công bên dưới.',field);field.select()}
 }
 if(media)showAlbum(root.querySelector('.gallery'),id,r.version)
}
function tourSlides(box){
 const nodes=Array.from(box.children)
 if(!nodes.length){box.textContent='Chưa có ảnh phòng.';return}
 const rail=document.createElement('div')
 rail.className='rtRail'
 rail.append(...nodes);box.append(rail)
 if(nodes.length===1)return
 const bar=document.createElement('div')
 bar.className='rtControls'
 bar.innerHTML='<button type="button" aria-label="Ảnh trước">'+icon('M15 5L8 12L15 19')+'</button><span aria-live="polite"></span><button type="button" aria-label="Ảnh sau">'+icon('M9 5L16 12L9 19')+'</button>'
 box.append(bar)
 const [prev,next]=bar.querySelectorAll('button')
 let index=-1
 function sync(){
  const i=Math.round(rail.scrollLeft/(rail.clientWidth||1))
  if(i===index||!nodes[i])return
  nodes[index]?.pause?.();index=i
  prev.disabled=!i;next.disabled=i===nodes.length-1
  bar.querySelector('span').textContent=(nodes[i].tagName==='VIDEO'?'Video ':'Ảnh ')+(i+1)+' / '+nodes.length
 }
 const go=step=>rail.scrollTo({left:rail.clientWidth*(index+step),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
 prev.onclick=()=>go(-1);next.onclick=()=>go(1)
 rail.onscroll=sync;sync()
}
function roomSummary(p,own){
 const r=p.room
 if(!r)return ''
 return '<section class="roomIntro"><small>ĐÃ CÓ PHÒNG</small><h3>'+fields.area[1][r.area]+(r.size?', '+r.size+' m²':'')+'</h3><b>'+ (r.price?vnd(r.price)+' / người / tháng':'Chi phí thỏa thuận')+'</b><p>Còn '+r.slots+' chỗ</p><p class="roomText">'+esc(r.description)+'</p>'+
 (r.amenities||[]).map(i=>'<span class="tag">'+amenityLabels[i]+'</span>').join('')+
 (r.count||r.video?'<div class="gallery" aria-live="polite">'+btn('viewRoom','Xem '+[r.count?r.count+' ảnh':'',r.video?'1 video':''].filter(Boolean).join(' và '),'outline',own?'self':p.id||'self')+'</div>':'')+'</section>'
}
function register54(){
 open('<form id="join" data-host="1"><section class="stage"><h2>Đăng ký chủ trọ</h2><p>Quản lý phòng và theo dõi lượt lưu và số cặp xác nhận đã xem phòng. Tài khoản này không hiển thị trong danh sách tìm bạn ở ghép.</p><label>Tên hiển thị<input name="name" required minlength="2" maxlength="40" placeholder="Tên chủ trọ hoặc cơ sở"></label>'+account+password(true)+
 '<p>'+policyLink('dieu-khoan','Điều khoản sử dụng')+' · '+policyLink('rieng-tu','Quyền riêng tư')+'</p><label><input type="checkbox" name="terms" required> Tôi đồng ý với điều khoản sử dụng.</label><label><input type="checkbox" name="consent" required> Tôi đồng ý lưu thông tin để tạo tài khoản và quản lý tin.</label></section><button class="primary" type="submit">Tạo tài khoản chủ trọ</button>'+btn('login','Đã có tài khoản? Đăng nhập')+'</form>',false)
}
let roomFilters55={basis:'rent',area:'',limit:'',party:'1',direct:false,checked:false,order:'area'},tab55='rooms',take55=8
function go55(tab){
 tab55=tab||'rooms'
 modal.close()
 if(location.hash!=='#tim-phong')location.hash='tim-phong'
 else render()
 scrollTo(0,0)
}
function browse55(){
 stopAreaMap()
 pageBusy++
 header.innerHTML='<nav style="display:flex;align-items:center;justify-content:space-between;width:100%;max-width:1160px;margin:auto;box-sizing:border-box;padding:0 5%;gap:12px;flex-wrap:wrap"><a href="#" style="font-size:17px;color:#08483f;text-decoration:none;font-weight:800">RoommateMatch</a><a href="#" style="font-weight:650;color:#07594d">Trang chủ</a></nav>'
 $('footer').innerHTML=''
 const owner=draftKey
 main.innerHTML='<section id="market55" class="wrap"><p role="status">Đang tìm phòng tại Hà Nội…</p></section>'
 const root=$('#market55')
 const style=document.createElement('style')
 style.textContent="#market55{max-width:1100px;padding:18px 18px 110px;margin:auto;color:#123c37;box-sizing:border-box}\n#market55 *{box-sizing:border-box;min-width:0}\n#market55 .lead55{background:linear-gradient(120deg,#073e37,#106656);padding:clamp(20px,4vw,44px);border-radius:24px;color:white}\n#market55 .lead55 small{color:#a5efcf;font-weight:700;font-size:12px}\n#market55 .lead55 h1{color:white;letter-spacing:-.035em;font-size:clamp(27px,5vw,42px);margin:12px 0}\n#market55 .lead55 p{color:#e6fff7;max-width:560px;margin:0}\n#market55 .line55{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:14px 0}\n#market55 .filters55,#market55 .rooms55{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));align-items:start}\n#market55 .filters55{grid-template-columns:repeat(4,minmax(0,1fr));margin-top:18px}\n#market55 label{font-weight:600;font-size:14px;display:block}\n#market55 select,#market55 input:not([type=checkbox]){font:inherit;font-size:16px;font-weight:450;background:white;border:1px solid #c1d7d1;color:#163e38;border-radius:12px;min-height:46px;padding:8px;width:100%;display:block;margin:5px 0}\n#market55 input[type=checkbox]{width:18px;height:18px;vertical-align:middle;accent-color:#086253;display:inline}\n#market55 article{padding:17px 18px 8px;background:#fff;border-radius:19px;border:1px solid #d2e4df;box-shadow:0 5px 18px #083f3507;overflow-wrap:anywhere}\n#market55 article>.line55:first-child{margin:0 0 10px;justify-content:space-between;color:#07574f}\n#market55 article h3{font-size:21px;line-height:1.3;margin:8px 0}\n#market55 article>strong{font-size:17px;color:#086457}\n#market55 p{font-size:15px;line-height:1.55}\n#market55 button{min-height:44px;font-size:14px;padding:10px 15px}\n#market55 .badge55{background:#e3f6ef;padding:6px 10px;border-radius:10px;color:#075647;font-weight:650}\n#market55 summary{font-size:14px;cursor:pointer;font-weight:650;padding:10px 0}\n#market55 .slot55{padding:10px 0}\n#market55 [hidden]{display:none!important}\n#market55 [role=status]:empty{display:none}\n#market55 [role=status]{background:#fff6e4;padding:12px;border-radius:12px;color:#67420a}\n@media(max-width:720px){#market55 .filters55{grid-template-columns:1fr 1fr;align-items:end}#market55{padding:12px 12px 100px}#market55 .line55{gap:7px}#market55 button{padding:9px 12px}}\n"
 style.textContent+="#market55 .alerts56:not(:empty),#market55 .calendar56{display:grid;gap:6px;background:#edf7f3;padding:14px;border-radius:15px;margin:12px 0;color:#0b534a;font-size:14px}\n#market55 .thread56{border-top:1px solid #dfebe7;padding-bottom:14px}\n#market55 .thread56>.line55{justify-content:space-between}\n#market55 .chat56{max-height:295px;overflow:auto;display:flex;flex-direction:column;gap:12px;margin-bottom:14px;overscroll-behavior:contain}\n#market55 .chat56 div{flex:none;align-self:flex-start;border-radius:16px 16px 16px 4px;padding:10px 13px;background:#eef3f2;max-width:90%;font-size:15px;white-space:pre-wrap}\n#market55 .chat56 .mine56{background:#075a50;color:white;align-self:flex-end;border-radius:16px 16px 4px 16px}\n#market55 .chat56 small{display:block;font-size:11px;color:inherit;opacity:.85;margin-top:4px}\n#market55 .compose56{display:block;width:100%;padding:12px;border-radius:14px;font:inherit;font-size:16px;line-height:1.45;border:1px solid #abcac2;resize:vertical}\n#market55 [data-market=mute]{display:block;margin-top:10px;color:#8f3725;background:transparent;border:0}\n"
 style.textContent+="#market55 .tabs57{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0 20px}#market55 .tabs57 button{display:flex;align-items:center;justify-content:space-between;gap:8px;background:white;border:1px solid #c7dfd7;color:#145448;border-radius:15px;line-height:1.35;padding:10px 13px}#market55 .tabs57 button[aria-pressed=true]{background:#074c42;color:white;border-color:#074c42}#market55 .tabs57 span{background:#e4f6ed;color:#074c42;border-radius:10px;font-size:13px;padding:2px 7px}#market55 .hint57{color:#705113;background:#fff6dc;border-radius:12px;padding:10px 12px;font-size:14px}#market55 .composeMeta57{display:flex;justify-content:space-between;gap:8px;margin-top:7px;color:#395e58;font-size:13px}#market55 .line55 button{white-space:normal;overflow-wrap:anywhere;max-width:100%}#market55 button:focus-visible{outline:3px solid #cf8411;outline-offset:3px}@media(max-width:560px){#market55 .tabs57{display:grid;grid-template-columns:1fr 1fr}#market55 .tabs57 button{font-size:13px;padding:8px 10px;gap:4px}}"

 style.textContent+=`
 #market55 .budget58{display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin:12px 0}
 #market55 .budget58 select{width:auto;max-width:100%}
 #market55 .money58{display:grid;gap:6px;padding:12px 14px;background:#edf7f3;border-radius:14px;margin:12px 0;color:#114e43;font-size:14px;line-height:1.5}
 #market55 .money58 div{display:flex;gap:4px 12px;flex-wrap:wrap;justify-content:space-between}
 #market55 .money58 small{color:#655023;font-size:13px}
 #market55 .pick58{margin:4px 0 8px;width:100%;border:1px solid #b3d5cb;border-radius:12px;background:white;color:#07594d;font-weight:650}
 #market55 .pick58[aria-pressed=true]{background:#e1f6ed;border-color:#17725f}
 #market55 .pick58:disabled{opacity:.6}
 #market55 .board58{background:#f2f8f6;border:1px solid #cfe4dc;padding:clamp(12px,2vw,24px);border-radius:20px;margin:16px 0;overflow-wrap:anywhere;scroll-margin-top:80px}
 #market55 .board58 h2{font-size:20px;line-height:1.3;margin:0;color:#074c42}
 #market55 .board58 p{margin:7px 0 14px;font-size:14px}
 #market55 .board58 .line55{margin:0;justify-content:space-between}
 #market55 .compare58{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(245px,100%),1fr))}
 #market55 .compare58 section{background:white;border:1px solid #d6e8e2;border-radius:16px;padding:14px}
 #market55 .compare58 h3{margin:4px 0 9px;font-size:18px}
 #market55 .compare58 dl{margin:12px 0;font-size:14px}
 #market55 .compare58 dl div{display:flex;justify-content:space-between;gap:5px 10px;flex-wrap:wrap;padding:7px 0;border-bottom:1px solid #e3ece9}
 #market55 .compare58 dd{margin:0;font-weight:650}
 #market55 .compare58 strong{display:block;font-size:19px;color:#07594d}
 #market55 .compare58 small{font-size:13px;color:#385e56}
 #market55 .board58:empty{display:none}
 #market55 .room58{scroll-margin-top:85px}
 `
 main.append(style)
 let data,busy=false
 const current=()=>root.isConnected&&owner===draftKey&&location.hash==='#tim-phong'
 const button=(op,title,i='',primary=false)=>'<button type="button" data-market="'+op+'" data-index="'+i+'" class="'+(primary?'primary':'outline')+'">'+title+'</button>'
 const day=n=>new Date(n+25200000).toISOString().slice(0,10)
 const when=n=>new Date(n).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'})
 const options=(rows,v)=>rows.map(([k,t])=>'<option value="'+k+'" '+(String(v)===String(k)?'selected':'')+'>'+esc(t)+'</option>').join('')
 const area=r=>esc(fields.area[1][r.area]||'Hà Nội')
 const cost=r=>r.price&&Number.isInteger(r.fees)&&Number.isInteger(r.utilities)?r.price+r.fees+r.utilities:null
 const label={waiting:'Chờ phản hồi',accepted:'Đã đồng ý',cancelled:'Đã hủy',declined:'Đã từ chối',expired:'Quá giờ phản hồi',past:'Đã qua',stale:'Tin đã đổi hoặc hết hạn',visited:'Hai bên xác nhận đã xem'}
 const timeNow=()=>Date.now()+(data.offset||0)
 const chosen58=new Set()
 const key58=r=>JSON.stringify([r.id,r.version])
 const first58=r=>cost(r)!=null&&Number.isInteger(r.deposit)?cost(r)+r.deposit:null
 const money58=n=>n==null?'Chưa rõ':vnd(n)
 const amount58=(r,k)=>k==='first'?first58(r):k==='total'?cost(r):r.price||null
 const missing58=r=>[!r.price&&'giá thuê',r.utilities==null&&'điện nước',r.fees==null&&'phí khác',r.deposit==null&&'tiền cọc'].filter(Boolean)
 function board58(){
  const selected=data.list.filter(r=>chosen58.has(key58(r)))
  if(!selected.length)return ''
  selected.sort((a,b)=>(cost(a)??Infinity)-(cost(b)??Infinity)||a.name.localeCompare(b.name,'vi'))
  const best=cost(selected[0])
  const complete=selected.filter(r=>cost(r)!=null).length
  return '<div class="line55"><h2>So sánh phòng ('+selected.length+'/3)</h2>'+button('clear58','Bỏ chọn tất cả')+'</div><p>Ước tính mỗi người. Tháng đầu gồm một tháng thuê, điện nước, phí khác và tiền cọc. Phòng đã chọn vẫn ở đây khi đổi bộ lọc.</p><div class="compare58">'+selected.map(r=>{
   const i=data.list.indexOf(r),monthly=cost(r),diff=monthly==null?null:monthly-best
   const note=monthly==null?'Chưa đủ thông tin để so sánh':complete<2?'Tổng mỗi tháng':diff?'Cao hơn '+vnd(diff)+' mỗi tháng':'Mức thấp nhất trong các tin đủ phí'
   const details=[['Tiền thuê',money58(r.price||null)],['Điện nước',money58(r.utilities)],['Phí khác',money58(r.fees)],['Tiền cọc',money58(r.deposit)],['Tháng đầu',money58(first58(r))],['Đến PTIT Hà Đông',r.distance==null?'Chưa rõ':r.distance.toLocaleString('vi-VN')+' m']]
   return '<section><small>'+area(r)+' · '+r.slots+' chỗ</small><h3>'+esc(r.name)+'</h3><strong>'+money58(monthly)+(monthly==null?'':' / tháng')+'</strong><small>'+note+'</small><dl>'+details.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl><div class="line55">'+button('show58','Xem tin',i,true)+button('pick58','Bỏ chọn',i)+'</div></section>'
  }).join('')+'</div>'
 }
 function sync58(){
  const board=root.querySelector('.board58')
  board.innerHTML=board58()
  for(const b of root.querySelectorAll('.pick58')){
   const on=chosen58.has(key58(data.list[Number(b.dataset.index)]))
   b.setAttribute('aria-pressed',String(on))
   b.disabled=!on&&chosen58.size>=3
   b.textContent=on?'Bỏ chọn':b.disabled?'Đã chọn đủ 3 phòng':'Chọn so sánh'
  }
  for(const b of root.querySelectorAll('[data-market=board58]')){
   b.hidden=!chosen58.size
   b.textContent='Xem so sánh ('+chosen58.size+')'
  }
 }
 function roomCard(r){
  const i=data.list.indexOf(r),total=cost(r),end=r.expiresAt||timeNow()+14*86400000
  return '<article class="room58" tabindex="-1" data-room58="'+i+'"><div class="line55"><small>'+area(r)+' · '+r.slots+' chỗ</small>'+(r.checkedAt?'<small class="badge55">Đã đối chiếu</small>':'')+'</div><h3>'+esc(r.name)+'</h3><strong>'+(r.price?vnd(r.price)+' / người / tháng':'Cần hỏi giá thuê')+'</strong><div class="money58"><div>Mỗi tháng, gồm phí <b>'+money58(total)+'</b></div><div>Tháng đầu, gồm cọc <b>'+money58(first58(r))+'</b></div>'+(missing58(r).length?'<small>Cần hỏi thêm về '+missing58(r).join(', ')+'.</small>':'')+'</div>'+
   '<button class="pick58" type="button" data-market="pick58" data-index="'+i+'">Chọn so sánh</button><button class="outline" type="button" data-market="board58" hidden>Xem so sánh</button>'+
   '<details><summary>Chi phí và chi tiết</summary><p>'+[['Tiền cọc',r.deposit],['Điện nước',r.utilities],['Phí khác',r.fees]].map(([k,n])=>k+' · '+(n==null?'Chưa rõ':vnd(n))).join('<br>')+'</p><p>'+(r.checkedAt?'Chủ dự án đối chiếu giá, khu vực và chỗ trống với chủ trọ ngày '+day(r.checkedAt).split('-').reverse().join('/')+'. ':'')+'Hãy xem phòng trước khi chuyển tiền.</p></details>'+
   '<div class="line55">'+(r.own?btn('hostDesk','Quản lý tin này','outline'):!data.logged?btn('login',r.direct?'Đăng nhập để hẹn xem':'Đăng nhập để xem nguồn','primary'):r.direct&&data.hostOnly?'<small>Tài khoản dành cho chủ trọ</small>':r.direct&&end<=timeNow()+1800000?'<small>Tin sắp hết hạn</small>':r.direct?button('ask','Hẹn xem với chủ trọ',i,true):'<a href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">Liên hệ qua tin gốc</a>')+'</div>'+
   '<div class="slot55" hidden><label>Ngày xem<input type="date" min="'+day(timeNow())+'" max="'+day(end-1)+'" value="'+day(Math.min(end-1,timeNow()+86400000))+'"></label><label>Giờ Hà Nội<input type="time" min="07:00" max="20:59" value="17:30"></label><label>Số người ở<select>'+options(r.slots>1?[[1,'1 người'],[2,'2 người']]:[[1,'1 người']],roomFilters55.party)+'</select></label><p>Hẹn trước giờ tin hết hạn lúc '+when(end)+'. Chủ trọ nhận giờ hẹn, số người và mã lịch. Theo dõi phản hồi ở Lịch xem.</p>'+button('send','Gửi yêu cầu',i,true)+'</div></article>'
 }
 let active56='',filter57=0
 const pending57=t=>t.state==='visited'&&!t.choice
 const action57=t=>t.state==='waiting'&&t.incoming||t.state==='accepted'&&t.when<=timeNow()&&!t.marked||pending57(t)
 const upcoming57=t=>t.state==='accepted'&&t.when>timeNow()
 const groups57=[['Tất cả',()=>true],['Cần phản hồi',action57],['Tin chưa đọc',t=>t.unread>0],['Sắp xem',upcoming57]]
 function agenda57(){
  if(!data.visits.length)return '<p>Bạn chưa có lịch xem phòng.</p>'
  const records=data.visits.map((t,i)=>({t,i}))
  const rank=t=>t.unread?0:action57(t)?1:upcoming57(t)?2:t.state==='waiting'?3:4
  const rows=records.filter(({t})=>groups57[filter57][1](t)||t.code===active56)
  rows.sort(({t:a},{t:b})=>rank(a)-rank(b)||(rank(a)===2||rank(a)===3?a.when-b.when:b.when-a.when))
  const tabs=groups57.map(([label,test],i)=>'<button type="button" data-market="filter57" data-index="'+i+'" aria-pressed="'+(filter57===i)+'">'+label+'<span>'+data.visits.filter(test).length+'</span></button>').join('')
  const pinned=rows.some(({t})=>t.code===active56&&!groups57[filter57][1](t))
  return '<div class="tabs57" role="group" aria-label="Lọc lịch xem">'+tabs+'</div>'+(pinned?'<p>Cuộc trò chuyện đang mở được giữ lại cho đến khi bạn thu gọn.</p>':'')+'<div class="rooms55">'+(rows.map(({t,i})=>visitCard(t,i)).join('')||'<p>Không có lịch trong mục này.</p>')+'</div>'
 }
 const drafts56=Object.create(null)
 root.addEventListener('input',e=>{
  if(!e.target.matches('.compose56'))return
  const t=data.visits[Number(e.target.closest('.thread56').querySelector('[data-market=message]').dataset.index)]
  drafts56[t.code]=e.target.value
  e.target.closest('.thread56').querySelector('.length57').textContent=e.target.value.length+' / 320'
 })
 function remind56(t){
  const left=t.when-timeNow()
  if(t.state!=='accepted')return ''
  if(left<=0)return t.marked?'':'Đã đến giờ · Xác nhận sau khi xem'
  if(left>86400000)return ''
  const m=Math.ceil(left/60000)
  return m<=60?'Còn '+m+' phút':'Trong 24 giờ tới'
 }
 function alerts56(){
  const soon=data.visits.filter(t=>remind56(t)).sort((a,b)=>a.when-b.when)
  const n=data.visits.reduce((a,t)=>a+(t.unread||0),0)
  return (n?'<b>'+n+' tin mới trong lịch xem</b>':'')+(soon.length?'<strong>'+remind56(soon[0])+'</strong>'+esc(soon[0].name)+' · '+when(soon[0].when):'')
 }
 function tools56(t,i){
  let html=''
  if(t.state==='accepted'&&t.when>timeNow())html+='<div class="calendar56">'+(remind56(t)?'<b>'+remind56(t)+'</b>':'')+button('ics','Thêm vào lịch',i)+'<small>Mở tệp để bật nhắc giờ. Nếu hủy hẹn, hãy xóa sự kiện trên máy.</small></div>'
  if(t.state==='visited'){
   const label={rented:'Hai bên xác nhận đã thuê',passed:'Có bên không thuê',single:'Một bên xác nhận thuê',unknown:'Bạn đã thuê phòng này chưa?'}
   html+='<div class="calendar56"><b>'+label[t.outcome||'unknown']+'</b><small>Kết quả của bạn · '+(t.choice==='rent'?'Đã thuê':t.choice==='pass'?'Không thuê':'Chưa trả lời')+'</small><div class="line55">'+button('rent','Đã thuê',i,t.choice==='rent')+button('pass','Không thuê',i,t.choice==='pass')+'</div></div>'
  }
  if(!t.chat)return html
  if(active56!==t.code||!t.messages)return html+'<div class="line55">'+button('read',(t.incoming?'Nhắn người xem':'Nhắn chủ trọ')+(t.unread?' · '+t.unread+' mới':''),i,true)+'</div>'
  return html+'<section class="thread56"><div class="line55"><b>'+(t.incoming?'Người xem phòng':'Chủ trọ')+'</b>'+button('close','Thu gọn',i)+'</div><div class="chat56" role="log">'+(t.messages.map(m=>'<div class="'+(m.mine?'mine56':'other56')+'">'+esc(m.text)+'<small>'+when(m.at)+'</small></div>').join('')||'<small>Hỏi về chi phí, chỗ để xe hoặc điểm hẹn.</small>')+'</div><label>Tin nhắn<textarea class="compose56" rows="2" maxlength="320" placeholder="Nhập tin nhắn…">'+esc(drafts56[t.code]||'')+'</textarea></label><div class="composeMeta57"><span class="quota57">'+(60-t.messages.length)+' tin còn lại</span><span class="length57">'+(drafts56[t.code]||'').length+' / 320</span></div><div class="line55">'+(t.messages.length<60?button('message','Gửi',i,true):'<button type="button" data-market="message" data-index="'+i+'" disabled>Đã đủ 60 tin</button>')+button('read','Tải tin mới',i)+'</div><small>Chỉ hai bên xem được. Tránh gửi giấy tờ hoặc chuyển cọc trước khi xem. Nhắn tối đa 60 tin trong mỗi lịch, đến 7 ngày sau giờ hẹn nếu lịch còn hiệu lực.</small>'+button('mute','Đóng và xóa trò chuyện',i)+'</section>'
 }
 function handle56(t,op,card){
  if(op==='ics'){
   const left=t.when-timeNow()
   if(left<=0)return note('Đã đến giờ xem.')
   const stamp=n=>new Date(n).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
   const alarm=[1440,60,10].filter(m=>left>m*60000)
   if(!alarm.length)alarm.push(0)
   const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//RoommateMatch//Tour//VI','BEGIN:VEVENT','UID:'+t.code+'@roommatematch-hanoi.vercel.app','DTSTAMP:'+stamp(timeNow()),'DTSTART:'+stamp(t.when),'DURATION:PT1H','SUMMARY:Xem phòng · RoommateMatch','DESCRIPTION:Mở Lịch xem trên RoommateMatch để xem điểm hẹn.',...alarm.flatMap(m=>['BEGIN:VALARM','TRIGGER:-PT'+m+'M','ACTION:DISPLAY','DESCRIPTION:Sắp đến giờ xem phòng','END:VALARM']),'END:VEVENT','END:VCALENDAR','']
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}))
   a.download='RoommateMatch-'+t.code.slice(-6)+'.ics';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
   return
  }
  if(op==='close'){active56='';return paint()}
  if(op==='mute'&&!confirm('Xóa tin nhắn của cả hai và đóng trò chuyện cho lịch này? Lịch xem vẫn được giữ.'))return
  if(['rent','pass'].includes(op)){
   if(t.choice===op)return
   if(!confirm('Xác nhận '+(op==='rent'?'đã thuê':'không thuê')+' phòng '+t.name+'? Hai bên sẽ thấy kết quả.'))return
  }
  if(op==='message'&&!drafts56[t.code]?.trim())return card.querySelector('textarea').focus()
  if(op==='message'&&t.messages.length>=60)return note('Lịch này đã đủ 60 tin.')
  return run({action:'roomVisit',op,code:t.code,rev:t.rev,...(op==='message'?{text:drafts56[t.code],count:t.messages.length}:{})},op==='read'?'':op==='message'?'Đã gửi tin nhắn.':'Đã cập nhật.')
 }
 let fetching56=false
 const watcher56=setInterval(async()=>{
  if(!current()){clearInterval(watcher56);return}
  if(document.hidden||!data||busy)return
  const el=root.querySelector('.alerts56')
  if(el&&el.innerHTML!==alerts56())el.innerHTML=alerts56()
  const thread=active56,previous=data,box=root.querySelector('.chat56')
  if(!thread||!box||fetching56||tab55!=='visits')return
  fetching56=true
  try{
   const response=await fetch('/api/pilot',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'roomMarket',code:thread}),signal:deadline(12000)})
   if(!response.ok)return
   const fresh=await response.json()
   if(!current()||busy||data!==previous||active56!==thread||!box.isConnected)return
   const updated=fresh.visits.find(v=>v.code===thread),before=data.visits.find(v=>v.code===thread)
   if(!updated?.chat||updated.rev!==before.rev){
    data=fresh;data.offset=fresh.now-Date.now();active56='';paint('Trạng thái lịch vừa thay đổi.');return
   }
   if(updated.messages?.length>before.messages.length){
    const follow=box.scrollHeight-box.scrollTop-box.clientHeight<45
    for(const m of updated.messages.slice(before.messages.length))box.insertAdjacentHTML('beforeend','<div class="'+(m.mine?'mine56':'other56')+'">'+esc(m.text)+'<small>'+when(m.at)+'</small></div>')
    box.querySelector(':scope > small')?.remove()
    if(follow)box.scrollTop=box.scrollHeight
    Object.assign(before,updated)
    const section=box.closest('section')
    section.querySelector('.quota57').textContent=(60-updated.messages.length)+' tin còn lại'
    if(updated.messages.length>=60){
     const send=section.querySelector('[data-market=message]')
     send.disabled=true;send.textContent='Đã đủ 60 tin'
    }
    root.querySelectorAll('.tabs57 span').forEach((el,i)=>el.textContent=data.visits.filter(groups57[i][1]).length)
    el.innerHTML=alerts56()
    box.closest('section').querySelector('[data-market=read]').textContent='Đánh dấu đã đọc'
   }
  }catch{}finally{fetching56=false}
 },30000)

 function visitCard(t,i){
  const incoming=t.incoming,open=t.state==='waiting',booked=t.state==='accepted',future=t.when>timeNow()
  return '<article><div class="line55"><small>'+ (incoming?'Lịch nhận':'Lịch gửi')+' · '+esc(t.code.slice(-6).toUpperCase())+'</small><small class="badge55">'+label[t.state]+'</small></div><h3>'+esc(t.name)+'</h3><strong>'+when(t.when)+'</strong><p>'+area(t)+' · '+t.party+' người ở</p>'+
   (pending57(t)?'<p class="hint57">Bạn đã xem phòng. Hãy cập nhật kết quả thuê khi có quyết định.</p>':'')+
   (t.place?'<p>Điểm gặp · <b>'+esc(t.place)+'</b></p>':'')+
   (open&&incoming?'<label>Điểm gặp công cộng<input maxlength="80" placeholder="Ví dụ Cổng chính PTIT Hà Đông"></label><small>Chỉ người gửi lịch thấy điểm hẹn. Không ghi địa chỉ nhà hoặc số điện thoại.</small>':'')+
   '<div class="line55">'+(open&&incoming?button('accept','Đồng ý',i,true)+button('decline','Từ chối',i):open||booked&&future?button('cancel','Hủy lịch',i):booked?t.marked?'<small>Đã ghi nhận, chờ phía còn lại.</small>':button('seen','Xác nhận đã xem',i,true):'')+'</div>'+tools56(t,i)+'</article>'
 }
 function paint(message=''){
  if(!current())return
  const f=roomFilters55
  if(data.hostOnly)tab55='visits'
  if(!data.logged)tab55='rooms'
  const visits=tab55==='visits'
  const available=new Set(data.list.map(key58))
  for(const key of chosen58)if(!available.has(key))chosen58.delete(key)
  const pool=data.list.filter(r=>(!f.area||r.area===Number(f.area))&&r.slots>=Number(f.party)&&(!f.direct||r.direct)&&(!f.checked||r.checkedAt))
  const unknown=f.limit?pool.filter(r=>amount58(r,f.basis)==null).length:0
  const rows=pool.filter(r=>!f.limit||(amount58(r,f.basis)??Infinity)<=Number(f.limit))
  const amount=r=>amount58(r,f.order)??Infinity
  rows.sort((a,b)=>(f.order==='area'?area(a).localeCompare(area(b),'vi'):amount(a)-amount(b))||a.name.localeCompare(b.name,'vi'))
  const waiting=data.visits.filter(t=>t.unread||action57(t)||remind56(t)).length
  root.innerHTML='<div class="lead55"><small>ROOMMATEMATCH　 /　 HÀ NỘI</small><h1>'+(visits?'Lịch xem phòng':'Tìm phòng tại Hà Nội')+'</h1><p>'+(visits?'Giờ Hà Nội · Mở từng lịch để nhắn tin và xác nhận kết quả.':'Tìm cho riêng bạn hoặc cho hai người. Bạn có thể hẹn xem trước khi có bạn ở ghép.')+'</p></div>'+
   '<div class="line55">'+(!data.hostOnly?button('rooms','Tìm phòng','',!visits):btn('hostDesk','Tin của tôi','outline'))+(data.logged?button('visits','Lịch xem'+(waiting?' ('+waiting+')':''),'',visits):btn('join','Tạo hồ sơ','outline'))+button('refresh','Làm mới')+'</div><p role="status">'+esc(message)+'</p>'+
   '<div class="alerts56" aria-live="polite">'+alerts56()+'</div>'+(visits?agenda57()+'<small>Chỉ hiển thị lịch trong 30 ngày kể từ giờ hẹn. Khi tin thay đổi hoặc hết hạn, hãy hẹn lại.</small>':
    '<div class="filters55"><label>Khu vực<select name="area">'+options([['','Toàn Hà Nội'],...fields.area[1].map((v,i)=>[i,v])],f.area)+'</select></label><label>Tối đa mỗi người<select name="limit">'+options([['','Mọi mức giá'],...[1,1.5,2,2.5,3,4,5,7,10].map(n=>[n*1e6,vnd(n*1e6)])],f.limit)+'</select></label><label>Số chỗ tối thiểu<select name="party">'+options([[1,'1 chỗ'],[2,'2 chỗ']],f.party)+'</select></label><label>Sắp xếp<select name="order">'+options([['area','Khu vực'],['price','Giá thuê thấp nhất'],['total','Tổng tháng thấp nhất'],['first','Tháng đầu thấp nhất']],f.order)+'</select></label></div>'+
    '<div class="budget58"><label>Tính ngân sách theo<select name="basis">'+options([['rent','Tiền thuê'],['total','Tổng mỗi tháng'],['first','Tháng đầu gồm cọc']],f.basis)+'</select></label></div>'+
    '<div class="line55"><label><input name="direct" type="checkbox" '+(f.direct?'checked':'')+'> Hẹn trực tiếp</label><label><input name="checked" type="checkbox" '+(f.checked?'checked':'')+'> Đã đối chiếu</label></div><div class="line55">'+button('apply','Áp dụng bộ lọc','',true)+button('reset','Đặt lại')+'</div>'+
    '<div class="board58" tabindex="-1"></div>'+(unknown?'<p>'+unknown+' tin chưa đủ thông tin để lọc theo ngân sách. Chọn “Mọi mức giá” để xem.</p>':'')+'<h2>'+rows.length+' tin phù hợp</h2><div class="rooms55">'+(rows.slice(0,take55).map(roomCard).join('')||'<p>'+(data.list.length?'Hãy thử mở rộng khu vực hoặc mức giá.':'Hiện chưa có tin còn chỗ. Bạn có thể quay lại sau hoặc tìm bạn cùng thuê.')+'</p>')+'</div>'+(rows.length>take55?button('more','Xem thêm phòng'):''))
  if(!visits)sync58()
 }
 async function run(payload,message,nextTab){
  if(busy)return
  busy=true
  const result=root.querySelector('[role=status]')
  result.textContent='Đang cập nhật…'
  try{
   const response=await fetch('/api/pilot',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:deadline(16000)})
   const d=await response.json()
   if(!response.ok)throw Error(d.error||'Chưa tải được dữ liệu.')
   if(!current())return
   if(nextTab){active56='';tab55=nextTab;filter57=0}
   if((payload.op==='message'&&drafts56[payload.code]===payload.text)||payload.op==='mute')delete drafts56[payload.code]
   if(payload.action==='roomVisit'){
    active56=['message','read'].includes(payload.op)?payload.code:''
    if(payload.op==='ask')filter57=0
   }
   cached56=null;data=d;data.offset=d.now-Date.now()
   if(active56&&!d.visits.some(t=>t.code===active56&&t.chat&&t.messages))active56=''
   if(payload.action==='roomVisit')tab55='visits'
   paint(message)
   if(payload.code&&active56){const box=root.querySelector('.chat56');if(box){box.scrollTop=box.scrollHeight;box.scrollIntoView({block:'center'})}}else if(payload.action==='roomVisit')scrollTo(0,0)
  }catch(e){
   result.textContent=e.message
   result.scrollIntoView({block:'center'})
   if(!data)root.insertAdjacentHTML('beforeend',button('refresh','Thử lại'))
  }finally{busy=false}
 }
 root.onclick=e=>{
  const b=e.target.closest('[data-market]')
  if(!b)return
  e.stopPropagation()
  if(busy)return
  const op=b.dataset.market,i=Number(b.dataset.index),card=b.closest('article')
  if(op==='board58'){
   const board=root.querySelector('.board58')
   board.focus({preventScroll:true});board.scrollIntoView({block:'start'});return
  }
  if(op==='pick58'||op==='clear58'){
   const anchor=b.closest('.room58')
   const top=anchor?.getBoundingClientRect().top
   if(op==='clear58')chosen58.clear()
   else{
    const key=key58(data.list[i])
    if(chosen58.has(key))chosen58.delete(key)
    else if(chosen58.size<3)chosen58.add(key)
   }
   sync58()
   root.querySelector('[role=status]').textContent=chosen58.size?'Đã chọn '+chosen58.size+'/3 phòng.':'Đã bỏ chọn tất cả phòng.'
   if(anchor)window.scrollBy({top:anchor.getBoundingClientRect().top-top,behavior:'instant'})
   return
  }
  if(op==='show58'){
   let target=root.querySelector('[data-room58="'+i+'"]')
   if(!target){
    Object.assign(roomFilters55,{area:'',limit:'',party:'1',direct:false,checked:false})
    take55=data.list.length
    paint('Đã mở rộng bộ lọc để hiện phòng đã chọn.')
    target=root.querySelector('[data-room58="'+i+'"]')
   }
   target?.focus({preventScroll:true});target?.scrollIntoView({block:'start'});return
  }
  if(op==='filter57'){
   active56='';filter57=i;paint()
   root.querySelector('.tabs57 [aria-pressed=true]')?.focus({preventScroll:true})
   return
  }
  if(op==='refresh')return run({action:'roomMarket',code:active56})
  if(op==='rooms'||op==='visits')return run({action:'roomMarket'},'',op)
  if(op==='apply'||op==='reset'){
   for(const el of root.querySelectorAll('[name]'))roomFilters55[el.name]=el.type==='checkbox'?op==='apply'&&el.checked:op==='apply'?el.value:el.options[0].value
   take55=8;return paint('Đã cập nhật kết quả.')
  }
  if(op==='more'){take55+=8;return paint()}
  if(op==='ask'){
   const slot=card.querySelector('.slot55');slot.hidden=!slot.hidden
   if(!slot.hidden)slot.scrollIntoView({block:'nearest'});return
  }
  if(op==='send'){
   const slot=card.querySelector('.slot55'),[date,time]=slot.querySelectorAll('input'),r=data.list[i]
   const when=Date.parse(date.value+'T'+time.value+':00+07:00')
   if(!Number.isFinite(when))return note('Chọn ngày và giờ xem.')
   return run({action:'roomVisit',op:'ask',room:r.id,version:r.version,when,party:Number(slot.querySelector('select').value)},'Đã gửi lịch cho chủ trọ.')
  }
  const t=data.visits[i]
  if(['message','read','ics','close','mute','rent','pass'].includes(op))return handle56(t,op,card)
  if(!confirm('Xác nhận thao tác “'+b.textContent+'” cho '+t.name+' lúc '+when(t.when)+'?'))return
  return run({action:'roomVisit',op,rev:t.rev,code:t.code,place:card.querySelector('input')?.value},'Đã cập nhật lịch xem.')
 }
 run({action:'roomMarket'})
}

function hostHome54(){
 header.innerHTML='<nav><strong>RoommateMatch</strong>'+btn('logout','Đăng xuất','outline')+'</nav>'
 $('footer').innerHTML='<div class="wrap">'+btn('help','Trợ giúp')+policyLink('rieng-tu','Quyền riêng tư')+'</div>'
 main.innerHTML='<div class="wrap" style="max-width:780px;padding:22px 16px 90px"><section style="padding:26px 22px;background:#074c42;color:white;border-radius:24px"><small style="color:#bcf1d9">TÀI KHOẢN CHỦ TRỌ</small><h1 style="font-size:28px;color:white;overflow-wrap:anywhere;margin:12px 0">'+esc(me.name)+'</h1><p style="color:#ecfff8">Theo dõi tin đăng, cập nhật chỗ trống và xem phản hồi của người tìm phòng.</p><div class="rmActions">'+btn('hostDesk','Quản lý tin phòng','outline')+btn('calendar55','Lịch xem phòng','outline')+'</div></section>'+
 '<section class="panel"><h2>Trước khi đăng</h2><p>Chuẩn bị liên kết tin công khai và chi phí mỗi người. Chỉ những tin đã duyệt còn ít nhất hai chỗ mới có thể được gợi ý.</p><p>Tin có hiệu lực 14 ngày. Khi thay đổi giá hoặc số chỗ, bạn cần gửi duyệt lại.</p></section>'+settings()+'</div>'
}

async function hostDesk(){
 if(!me)return
 const owner=draftKey
 open('<section class="pkPlan" id="host53"><h2>Cổng chủ trọ</h2><p role="status">Đang tải tin của bạn…</p></section>',false)
 const root=modal.querySelector('#host53')
 let entries=[],busy=false
 const state=r=>r.pending?'Chờ duyệt':r.live?'Đang hiển thị':'Đã ẩn hoặc cần gửi lại'
 const active=()=>root.isConnected&&modal.open&&owner===draftKey
 async function send(op,row,data={}){
  if(!active()||busy)return
  busy=true
  try{
   const res=await fetch('/api/pilot',{method:'POST',headers:{'Content-Type':'application/json'},signal:deadline(15000),body:JSON.stringify({action:'hostDesk',op,key:row?.id,version:row?.version||0,...data})})
   const d=await res.json()
   if(!res.ok||!Array.isArray(d.rows))throw Error(d.error||'Không tải được tin.')
   if(active()){entries=d.rows;show(op==='save'?'Đã gửi để chủ dự án duyệt.':'')}
  }catch(e){if(active()){const status=root.querySelector('[role=status]');status.textContent=e.message;status.scrollIntoView({block:'center'})}}
  finally{busy=false}
 }
 function show(message){
  root.innerHTML='<h2>Cổng chủ trọ</h2><p role="status">'+esc(message)+'</p><p>Gửi tối đa 3 tin. Mỗi tin được duyệt hiển thị trong 14 ngày nếu còn ít nhất hai chỗ và phù hợp với nhu cầu của cặp.</p>'+
   (entries.length<3?btn('newHost','Gửi phòng cho thuê','primary'):'')+
   entries.map((r,i)=>'<article class="fitBox"><small>'+state(r)+' · '+esc(fields.area[1][r.area])+'</small><h3>'+esc(r.name)+'</h3><p>'+r.slots+' chỗ · '+(r.price?vnd(r.price)+'/người':'Hỏi giá')+'</p><p><b>'+(r.saved||0)+' cặp lưu · '+(r.seen||0)+' cặp xác nhận đã xem</b><br><small>'+(r.count?r.stars+' / 5 · '+r.count+' đánh giá':'Hiện điểm từ 3 người đánh giá')+'</small></p><div class="rmActions">'+btn('editHost','Cập nhật','outline',i)+(r.live||r.pending?btn('pauseHost','Tạm ẩn','outline',i):'')+btn('delHost','Gỡ tin','',i)+'</div></article>').join('')
 }
 function edit(row){
  const r=row||{}
  const input=(k,t,type='number',props='')=>'<label style="display:block;margin:12px 0">'+t+'<input name="'+k+'" type="'+type+'" value="'+esc(String(r[k]??''))+'" '+props+' style="width:100%;font-size:16px;box-sizing:border-box"></label>'
  root.innerHTML='<h2>'+(row?'Cập nhật phòng':'Gửi phòng cho thuê')+'</h2><p role="status"></p><p>Tin mới hoặc vừa sửa cần duyệt lại. Dùng tên ngắn, không ghi số điện thoại hoặc địa chỉ cụ thể.</p><form>'+
   input('name','Tên phòng','text','required maxlength="55"')+'<label>Khu vực<select name="area">'+fields.area[1].map((v,i)=>'<option value="'+i+'" '+(i===(r.area??me.area)?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>'+
   input('slots','Chỗ trống','number','min="1" max="6" required')+input('price','Tiền thuê / người / tháng (đồng)','number','min="0" required')+
   input('url','Tin công khai trên Facebook hoặc Zalo','url','required maxlength="349"')+
   '<details><summary>Chi phí bổ sung và khoảng cách</summary><p>Đơn vị đồng mỗi người. Bỏ trống nếu chưa rõ.</p>'+input('utilities','Điện nước mỗi tháng')+input('fees','Phí khác mỗi tháng')+input('deposit','Tiền cọc')+input('distance','Đến PTIT Hà Đông (m)')+'</details>'+
   '<label style="display:block;margin:16px 0"><input type="checkbox" required style="width:auto"> Tôi có quyền chia sẻ tin công khai và đã kiểm tra chỗ trống.</label><div class="rmActions"><button type="submit" class="primary">Gửi duyệt</button>'+btn('backHost','Quay lại','outline')+'</div></form>'
  const form=root.querySelector('form')
  form.onsubmit=e=>{
   e.preventDefault();e.stopPropagation()
   const data=Object.fromEntries(new FormData(form))
   for(const k of ['slots','area','price','utilities','fees','deposit','distance'])data[k]=data[k]===''?null:Number(data[k])
   send('save',row,{...data,consent:true})
  }
  root.querySelector('h2').scrollIntoView({block:'start'})
 }
 root.onclick=e=>{
  const b=e.target.closest('[data-a]')
  if(!b)return
  e.stopPropagation()
  if(busy)return
  const r=entries[Number(b.dataset.id)]
  if(b.dataset.a==='newHost')edit()
  if(b.dataset.a==='editHost')edit(r)
  if(b.dataset.a==='backHost')show('')
  if(b.dataset.a==='pauseHost'&&confirm('Tạm ẩn tin này?'))send('pause',r)
  if(b.dataset.a==='delHost'&&confirm('Gỡ tin khỏi nguồn phòng?'))send('remove',r)
 }
 await send('list')
}

function editor(){
 const r=me.room||{}
 open('<form id="roomForm"><h2>Phòng của tôi</h2><div class="pairs"><label>Khu vực<select name="area">'+fields.area[1].map((v,i)=>'<option value="'+i+'" '+(i===(r.area??me.area)?'selected':'')+'>'+v+'</option>').join('')+'</select></label><label>Chỗ còn trống<input type="number" name="slots" min="1" max="6" required value="'+(r.slots||1)+'"></label><label>Diện tích (m²)<input name="size" type="number" min="1" max="500" value="'+(r.size||'')+'"></label><label>Đồng / người / tháng<input type="text" name="price" inputmode="numeric" maxlength="11" placeholder="Thỏa thuận" value="'+(r.price?r.price.toLocaleString('vi-VN'):'')+'"></label></div>'+
 '<label>Mô tả phòng<textarea name="description" rows="4" maxlength="550" required placeholder="Ánh sáng, nội thất, điện nước, chỗ để xe và thời gian có thể vào ở…">'+esc(r.description)+'</textarea></label>'+
 '<fieldset class="amenities"><legend>Tiện ích có sẵn</legend>'+amenityLabels.map((v,i)=>'<label><input type="checkbox" name="amenity" value="'+i+'" '+(r.amenities?.includes(i)?'checked':'')+'>'+v+'</label>').join('')+'</fieldset>'+
 '<div class="dropRoom"><label>Thêm ảnh và video<input id="roomFiles" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" multiple></label><input type="file" id="swapPicker" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" hidden><small>Chọn thêm nhiều lần, tối đa 10 ảnh và 1 video MP4 hoặc WebM.</small><div class="albumMeter"></div><div class="gallery" id="roomPreview"></div></div><p class="privacyLine">Hiển thị cùng hồ sơ. Chỉ đăng nội dung bạn có quyền chia sẻ. Tránh lộ mặt người khác, số nhà và vị trí trong video.</p><div role="status"></div><button class="primary">Lưu phòng</button>'+(me.room?btn('removeRoom','Gỡ phòng','danger'):'')+'</form>',false)
 const f=$('#roomForm')
 f.version=r.version??null
 bindRoom(f,r)
}
function paintAlbum(box,files){
 box.replaceChildren()
 for(const file of files){
  const video=file.startsWith('data:video/')
  const node=document.createElement(video?'video':'img')
  if(video){node.controls=true;node.playsInline=true;node.preload='metadata'}
  else {
   node.alt='Ảnh phòng ở ghép'
   if(box.id!=='roomPreview'){
    node.tabIndex=0;node.setAttribute('role','button')
    node.setAttribute('aria-pressed','false');node.onclick=()=>node.setAttribute('aria-pressed',String(node.classList.toggle('expanded')))
    node.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();node.click()}}
   }
  }
  node.src=file
  box.append(node)
 }
}
async function showAlbum(box,to,version,f){
 box.textContent='Đang tải album…'
 try{
  const r=await fetch('/api/pilot',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'album',to,version})})
  const data=await r.json()
  if(!r.ok)throw Error(data.error)
  if(box.isConnected&&box.textContent==='Đang tải album…'){
   if(f){f.filesNow=data.files;tilesFor(f);f.querySelector('#roomFiles').disabled=false}
   else {paintAlbum(box,data.files);if(box.closest(".roomTour"))tourSlides(box)}
  }
 }catch(e){if(box.isConnected&&box.textContent==='Đang tải album…')box.innerHTML='Chưa tải được album. '+(f?'Mở lại phòng để thử lại.':btn('viewRoom','Thử lại','outline',to))}
}
async function compressRoom(file){
 if(['video/mp4','video/webm'].includes(file.type)){
  if(file.size>2800000)throw Error('Video vượt 2,8 MB. Chọn đoạn ngắn hơn.')
  return new Promise((resolve,reject)=>{
   const reader=new FileReader()
   reader.onload=()=>resolve(reader.result)
   reader.onerror=()=>reject(Error('Không đọc được video.'))
   reader.readAsDataURL(file)
  })
 }
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>16000000)throw Error('Chọn ảnh JPG, PNG hoặc WebP tối đa 16 MB mỗi ảnh.')
 const img=await createImageBitmap(file)
 const canvas=document.createElement('canvas'),scale=Math.min(1,1260/Math.max(img.width,img.height))
 canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale))
 canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
 img.close()
 let encoded
 for(const q of [0.84,0.74,0.63,0.55]){
  encoded=canvas.toDataURL('image/jpeg',q)
  if(encoded.length<345000)break
 }
 return encoded
}
const amenityLabels=['Điều hòa','Máy giặt','Tủ lạnh','Bếp','WiFi','Chỗ để xe','Ban công','Thang máy']
const temporary=new Map()
let roomCache
const cacheKey=key=>'rm:room:'+key
function resetRoom(key){
 roomCache=undefined
 try{sessionStorage.removeItem(cacheKey(key))}catch{}
}
function capture(f){
 if(f.sending||!f.isConnected||f.account!==draftKey)return
 const fields={}
 for(const key of ['area','size','price','slots','description'])fields[key]=f.elements[key].value
 roomCache={fields,version:f.version,account:f.account,amenities:selected(f),album:f.album,at:Date.now()}
 try{sessionStorage.setItem(cacheKey(f.account),JSON.stringify(roomCache))}
 catch{try{sessionStorage.removeItem(cacheKey(f.account))}catch{}}
}
const selected=f=>Array.from(f.querySelectorAll('[name=amenity]:checked'),el=>+el.value)
function bindRoom(f,r){
 f.account=draftKey
 f.filesNow=[]
 f.undo=[]
 const status=f.querySelector('[role=status]')
 if(!roomCache)try{roomCache=JSON.parse(sessionStorage.getItem(cacheKey(draftKey)))}catch{}
 const d=roomCache
 if(d&&d.version===f.version&&d.account===draftKey&&Date.now()-d.at<86400000){
  for(const key of ['area','size','price','slots','description'])f.elements[key].value=d.fields[key]
  for(const el of f.querySelectorAll('[name=amenity]'))el.checked=d.amenities.includes(+el.value)
  f.album=d.album;status.textContent='Đã mở lại bản nháp trong tab này.'
 }
 f.addEventListener('input',e=>{if(e.target.type!=='file')capture(f)})
 if(f.album){f.filesNow=f.album;tilesFor(f)}
 else if(r.count||r.video){
  f.querySelector('#roomFiles').disabled=true
  showAlbum($('#roomPreview'),'self',r.version,f)
 }else tilesFor(f)
}
function tilesFor(f){
 const box=f.querySelector('#roomPreview')
 paintAlbum(box,f.filesNow)
 Array.from(box.children).forEach((node,i)=>{
  const item=document.createElement('div')
  item.className='photoItem'
  node.replaceWith(item);item.append(node)
  item.insertAdjacentHTML('beforeend','<div>'+btn('swapFile','Thay','',i)+btn('dropFile','Gỡ','',i)+(i?btn('firstFile','Lên đầu','',i):'')+'</div>')
 })
 const used=f.filesNow.reduce((n,s)=>n+s.length,0)
 f.querySelector('.albumMeter').innerHTML='<span>'+f.filesNow.length+' tệp, '+(used*0.75/1000000).toLocaleString('vi-VN',{maximumFractionDigits:2})+' / 2,8 MB</span>'+(f.undo.length?btn('undoFile','Hoàn tác'):'')
}
function revise(f,next,undo=false){
 const videos=next.filter(x=>x.startsWith('data:video/')).length
 if(videos>1||next.length-videos>10)throw Error('Tối đa 10 ảnh và 1 video.')
 if(next.reduce((n,s)=>n+s.length,0)>3733600)throw Error('Album vượt 2,8 MB. Các tệp trước vẫn được giữ.')
 if(!undo){f.undo.push(f.filesNow);if(f.undo.length>12)f.undo.shift()}
 f.album=f.filesNow=next;tilesFor(f);capture(f)
}
function manageFile(a,b){
 const f=b.form,i=+b.dataset.id,next=f.filesNow.slice()
 if(f.processing||f.sending)return
 if(a==='swapFile'){
  f.replaceAt=i;return f.querySelector('#swapPicker').click()
 }
 if(a==='undoFile')return revise(f,f.undo.pop(),true)
 const [file]=next.splice(i,1)
 if(a==='firstFile')next.unshift(file)
 revise(f,next)
}
async function chooseRoomFiles(el){
 const f=el.form,status=f.querySelector('[role=status]'),files=Array.from(el.files)
 if(!files.length||f.processing||f.sending)return
 f.processing=true
 el.disabled=true;f.querySelector('.primary').disabled=true
 status.textContent='Đang xử lý ảnh…'
 try{
  if(files.length>11)throw Error('Tối đa 10 ảnh và 1 video.')
  const next=f.filesNow.slice()
  for(const file of files){
   const data=await compressRoom(file)
   if(el.id==='swapPicker')next[f.replaceAt]=data
   else next.push(data)
  }
  revise(f,next);status.textContent='Đã cập nhật bản nháp.'
 }catch(e){status.textContent=e.message}
 finally{el.value='';el.disabled=false;f.processing=false;f.querySelector('.primary').disabled=false}
}
async function saveRoom(f,remove=false){
 if(f.sending||f.querySelector('.primary').disabled)return
 if(remove&&!confirm('Gỡ phòng và xóa toàn bộ album?'))return
 const e=f.elements,status=f.querySelector('[role=status]')
 const data={version:f.version,remove,description:e.description.value,size:+e.size.value,area:+e.area.value,slots:+e.slots.value,price:Number(e.price.value.replaceAll('.','')),amenities:selected(f),files:remove?undefined:f.album}
 f.sending=true;status.textContent='Đang lưu…'
 try{
  await request('room',data);resetRoom(f.account)
  if(f.isConnected)modal.close()
  if(page!=='edit'||!$('#edit'))render()
  else{
   const aside=$('.profilePage aside')
   aside.innerHTML=ownerSummary()
   $('.rmProfile .pfSteps,.rmProfile .pfReady')?.remove()
   $('.profilePage').insertAdjacentHTML('beforebegin',profileProgress(true))
   const housing=$('#edit [name="housing"]')
   if(housing){housing.disabled=!!me.room;housing.value=me.room?'ready':me.extra?.housing||''}
  }
  note(remove?'Đã gỡ phòng.':'Đã lưu phòng.')
 }catch(err){status.textContent=err.message}
 finally{f.sending=false}
}
// Local illustrations only. No profile data is passed to third-party services.
function memberDrawing(kind){
 const scenes={
  profile:'<g transform="rotate(-7 78 50)"><rect x="31" y="12" width="95" height="76" rx="10" fill="#fffdf6"/><circle cx="60" cy="45" r="16" fill="#ffbc84"/><path d="M36 82q5-21 24-21t24 21" fill="#60bd9c"/><path d="M87 34h26M87 46h20M87 58h15"/></g><g transform="rotate(32 134 50)"><path d="M126 18h16v61l-8 14-8-14z" fill="#ffbe5b"/><path d="M126 18q0-9 8-9t8 9v9h-16z" fill="#ff8d74"/><path d="M126 79h16"/></g>',
  people:'<path d="M15 85q7-35 38-35t39 35Z" fill="#66ba99"/><circle cx="53" cy="34" r="18" fill="#ffe3a0"/><path d="M80 85q6-35 38-35t38 35Z" fill="#ff9e72"/><circle cx="118" cy="34" r="18" fill="#fffdf6"/><path d="M46 33v2m13-2v2m51-2v2m13-2v2m-75 6q5 6 10 0m54 0q5 6 10 0"/><path d="M85 32C59 14 83 3 85 17c6-14 25 0 0 15Z" fill="#ff8862"/>',
  chat:'<path d="M34 12h67q11 0 11 12v30q0 9-11 9H65L42 79V63h-8q-12 0-12-11V24q0-12 12-12Z" fill="#fffdf6"/><path d="M40 30h49M40 43h23"/><path d="M90 38h50q12 0 12 11v19q0 10-12 10h-5v13l-20-13H90q-11 0-11-10V49q0-11 11-11Z" fill="#ffb778"/><path d="M101 58h1m13 0h1m13 0h1" stroke-width="6"/>'
 };
 return '<svg class="rmDrawing" viewBox="0 0 172 102" aria-hidden="true" fill="none" stroke="#154d42" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 22v14M7 29h14m132-18v12m-6-6h12" stroke="#dd773c"/>'+scenes[kind]+'</svg>';
}
function memberTitle(kind,title,info,actions){
 return '<div class="rmTitle rmTitle-'+kind+'"><div><h1>'+title+'</h1><p>'+info+'</p></div><div class="rmShortcuts">'+actions+'</div>'+memberDrawing(kind)+'</div>';
}
function jumpProfile(target){
 const el=$(target==='security'?'.profilePage .settings':'.profilePage #edit');
 if(!el)return;
 el.tabIndex=-1;
 el.focus({preventScroll:true});
 el.scrollIntoView({block:'start',behavior:reduceMotion()?'instant':'smooth'});
}
// Use only saved fields for prompts and milestones, never the edit draft.
function profileSteps(p){
 const answers=p?.extra?.answers||{}
 const answered=prompts.filter(q=>Number.isInteger(+answers[q.id])&&+answers[q.id]>0&&+answers[q.id]<=q.options.length).length
 const left=Math.max(0,3-answered)
 const steps=[
  {done:!!p?.room||['ready','seeking'].includes(p?.extra?.housing),name:'Tình trạng phòng',field:'housing',title:'Bạn đã có phòng chưa?',hint:'Cho mọi người biết bạn muốn cùng tìm phòng hay đang tìm người ở cùng phòng có sẵn.',action:'Chọn tình trạng phòng'},
  {done:!!p?.bio?.trim(),name:'Giới thiệu ngắn',field:'bio',title:'Một chút về bạn',hint:'Bạn thích căn phòng yên tĩnh hay những bữa cơm chung? Một câu ngắn sẽ giúp người khác dễ bắt chuyện.',action:'Viết giới thiệu'},
  {done:!left,name:'Ba tình huống sống chung',field:'answers',title:'Bạn thích sống chung thế nào?',hint:'Trả lời thêm '+left+' tình huống để hai bạn dễ so sánh thói quen hằng ngày.',action:'Chọn câu trả lời'}
 ]
 const next=steps.find(x=>!x.done)
 return {steps,next,done:steps.filter(x=>x.done).length,complete:!next}
}
const profileQuiet=new Map()
const profileQuietKey=()=>draftKey?'rm:profile-tip:v1:'+draftKey:null
function profileQuietUntil(key){
 let date=profileQuiet.get(key)||0
 try{date=Math.max(date,Number(localStorage.getItem(key))||0)}catch{}
 return date
}
function quietProfile(){
 const key=profileQuietKey()
 if(!key)return
 const date=Date.now()+7*86400000
 profileQuiet.set(key,date)
 try{localStorage.setItem(key,String(date))}catch{}
}
window.addEventListener('storage',e=>{
 if(e.key&&e.key===profileQuietKey()&&Number(e.newValue)>Date.now())$('.pfTip')?.remove()
})
function profileProgress(edit=false){
 if(!me||hiddenByAdmin||paused||me.extra?.hidden)return ''
 const {steps,next,done,complete}=profileSteps(me)
 if(!edit){
  const key=profileQuietKey()
  if(complete||!key||profileQuietUntil(key)>Date.now())return ''
 }
 const check=icon('M5 12L10 17L20 6')
 if(complete)return '<section class="pfReady">'+check+'<div><strong>Hồ sơ cơ bản đã hoàn thiện</strong><p>Cảm ơn bạn đã chia sẻ. Giờ đây mọi người có thể hiểu hơn về bạn trước khi kết nối.</p></div></section>'
 const meter='<div class="pfMeter"><strong>'+done+'/3 mục đã lưu</strong><progress aria-label="Tiến độ hồ sơ cơ bản" max="3" value="'+done+'"></progress></div>'
 if(edit)return '<section class="pfSteps">'+meter+'<ul>'+steps.map(x=>'<li class="'+(x.done?'pfDone':'')+'">'+(x.done?check:icon('M12 3A9 9 0 1 1 11.99 3Z'))+(x.done?x.name+' đã lưu':btn('pfGo',x.action,'outline',x.field))+'</li>').join('')+'</ul><p>'+esc(next.hint)+' Tiến độ cập nhật sau khi lưu.</p></section>'
 return '<section class="pfTip" aria-label="Gợi ý riêng cho bạn"><div>'+meter+'<h3>'+next.title+'</h3><p>'+next.hint+'</p></div><div class="pfButtons">'+btn('pfGo',next.action,'primary')+btn('pfLater','Để sau 7 ngày')+'</div></section>'
}
let tipObserver
function watchProfileTip(){
 tipObserver?.disconnect()
 const tip=main.querySelector('.pfTip')
 if(!tip)return
 const key=profileQuietKey()
 if(!window.IntersectionObserver){quietProfile();return}
 tipObserver=new IntersectionObserver(([entry],observer)=>{
  if(!tip.isConnected||profileQuietKey()!==key){observer.disconnect();return}
  if(entry.isIntersecting&&entry.intersectionRatio>=.35){quietProfile();observer.disconnect()}
 },{threshold:.35})
 tipObserver.observe(tip)
}
function profileJump(field){
 const info=profileSteps(me),next=field?info.steps.find(x=>x.field===field&&!x.done):info.next
 if(!next||paused||hiddenByAdmin||me.extra?.hidden){$('.pfTip')?.remove();return}
 quietProfile()
 if(page!=='edit'){page='edit';render()}
 const f=$('#edit')
 if(!f)return
 const target=next.field==='answers'?[...f.querySelectorAll('select[name^="q_"]')].find(el=>!Number(el.value)):f.elements.namedItem(next.field)
 if(!target)return jumpProfile('edit')
 const stage=target.closest('.stage'),index=[...f.querySelectorAll('.stage')].indexOf(stage)
 if(index<Number(f.dataset.step))advance(f,index)
 for(let i=Number(f.dataset.step)+1;i<=index;i++){
  advance(f,i)
  if(+f.dataset.step!==i)return
 }
 const details=target.closest('details')
 if(details)details.open=true
 target.focus({preventScroll:true})
 const anchor=target.closest('label')||target
 anchor.scrollIntoView({block:'center',behavior:reduceMotion()?'instant':'smooth'})
}
function ownerSummary(){
 return btn('editRoom',me.room?'Quản lý phòng':'+ Thêm phòng của tôi','primary')+passport(me,true)+btn('preview','Xem hồ sơ','outline')
}
function spotlight(index=0){
 const stories=[
 ['Tìm người hợp nếp sống','So sánh giờ giấc, ngân sách và thói quen để tìm người phù hợp trước khi quyết định ở chung.','editorial-match',me?'Khám phá hồ sơ':'Thử ghép đôi',me?'exploreNow':'startTrial'],
 ['Chia sẻ phòng của bạn','Giới thiệu không gian bằng ảnh và video, cùng thông tin chi phí, tiện ích và số chỗ còn trống.','places-v2/19',me?'Phòng của tôi':'Tạo hồ sơ',me?'editRoom':'join'],
 ['Quản lý chi phí và việc nhà','Cùng xác nhận các khoản chi, phân công việc nhà và thống nhất thỏa thuận sống chung.','editorial-budget','Thử chia chi phí','bill']
 ]
 const [heading,copy,photo,label,action]=stories[index]
 return '<section class="spotlight" id="how"><div class="spotImage"><img loading="lazy" decoding="async" src="/'+photo+'.webp" alt="'+(index===1?'Minh họa phòng ở ghép có ba giường và góc học tập':'')+'"></div><div class="spotCopy"><div class="spotTabs">'+['Ghép đôi','Có phòng','Sống chung'].map((t,i)=>'<button data-a="spot" data-id="'+i+'" aria-pressed="'+(index===i)+'">'+t+'</button>').join('')+'</div><h2>'+heading+'</h2><p>'+copy+'</p>'+btn(action,label,'primary')+'</div></section>'
}
import {train,vector,compareFit} from './fit.js'
let clockOffset=0
const votes=new Map()
const todayVN=()=>new Date(Date.now()+clockOffset+25200000).toISOString().slice(0,10)
const dateVN=ms=>new Date(ms).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'})
function elapsed(ms){
 const min=Math.max(0,Math.floor((Date.now()+clockOffset-ms)/60000))
 return min<1?'Vừa đăng':'Đăng '+(min<60?min+' phút':min<1440?Math.floor(min/60)+' giờ':Math.floor(min/1440)+' ngày')+' trước'
}
function posted(p,full=false){
 if(!p.postedAt)return ''
 const d=new Date(p.postedAt),tz={timeZone:'Asia/Ho_Chi_Minh'}
 const day=d.toLocaleDateString('vi-VN',{...tz,day:'2-digit',month:'2-digit',year:'numeric'})
 const clock=d.toLocaleTimeString('vi-VN',{...tz,hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
 return '<div class="postDate"><time data-posted="'+p.postedAt+'" datetime="'+d.toISOString()+'">'+elapsed(p.postedAt)+'</time><span>Ngày đăng<b>'+day+'</b></span><span>Giờ đăng<b>'+clock+'</b></span>'+(full&&p.editedAt?'<small>Cập nhật lúc '+dateVN(p.editedAt)+'</small>':'')+'</div>'
}
setInterval(()=>{if(!document.hidden)document.querySelectorAll('[data-posted]').forEach(t=>t.textContent=elapsed(+t.dataset.posted))},30000)
function fitStatus(model){
 return model?'Gợi ý dựa trên '+votes.size+' hồ sơ. Yếu tố ảnh hưởng nhiều nhất đến thứ tự là '+model.topic+'.':'Đã đánh dấu '+votes.size+' hồ sơ. Cần ít nhất 4 hồ sơ, đủ hai loại phản hồi và có khác biệt để điều chỉnh thứ tự.'
}
function feedback(p){
 const mark=votes.get(p.id)?.y
 return '<section class="fitBox"><b>Gợi ý riêng cho bạn</b><p>Tùy chọn. Phản hồi chỉ giữ trong tab này đến khi tải lại. Hệ thống đếm lượt thao tác, không gửi lựa chọn hay nội dung chat để huấn luyện.</p><div>'+
 [[1,'Hợp với tôi'],[0,'Chưa phù hợp']].map(([v,t])=>btn(v?'fitYes':'fitNo',mark===v?'✓ '+t:t,mark===v?'primary':'outline',p.id)).join('')+
 (mark!=null?btn('fitUndo','Bỏ chọn','',p.id):'')+'</div><small>'+fitStatus(train([...votes.values()]))+' Chọn “Gợi ý riêng” trong Sắp xếp để áp dụng.</small></section>'
}
function ledgerView(p){
 const items=p.note?.ledger||[], accepted=items.filter(e=>e.confirmed)
 const total=accepted.reduce((s,e)=>s+(e.kind==='split'?e.amount:0),0)
 const net=accepted.reduce((s,e)=>s+(e.by===p.id?-1:1)*e.amount*(e.kind==='split'?0.5:1),0)
 const money=n=>n.toLocaleString('vi-VN')+' ₫'
 const name=esc(p.name)
 return '<div class="bookTotal"><small>Chi chung đã xác nhận</small><strong>'+money(total)+'</strong><b>'+(net===0?'Đã cân bằng':(net>0?name+' cần trả bạn':'Bạn cần trả '+name)+' '+money(Math.round(Math.abs(net))))+'</b><small>Chia đôi cho hai người, làm tròn số dư đến đồng. Còn '+(items.length-accepted.length)+' khoản chờ.</small></div>'+
 '<form id="expense"><h3>Ghi khoản đã trả</h3><label>Loại giao dịch<select name="kind"><option value="split">Tôi chi chung cho cả hai</option><option value="repay">Tôi hoàn tiền cho bạn cùng phòng</option></select></label><label>Nội dung<input maxlength="64" name="title" required placeholder="Ví dụ, tiền điện tháng 12"></label><div class="ledgerPair"><label>Số tiền (đồng)<input name="amount" type="text" maxlength="11" placeholder="350.000" inputmode="numeric" required></label><label>Ngày trả<input name="day" type="date" min="2000-01-01" max="'+todayVN()+'" value="'+todayVN()+'" required></label></div><small>Chỉ tính khi người kia xác nhận. Khoản đã xác nhận không sửa hoặc xóa riêng được. Đây là sổ ghi chép, không chuyển tiền.</small><button class="primary">Gửi để xác nhận</button></form>'+
 '<h3>Lịch sử ('+items.length+'/80)</h3>'+items.map((e,i)=>{
 const mine=e.by!==p.id
 return '<div class="costLine"><b>'+esc(e.title)+'</b><strong>'+money(e.amount)+'</strong><small>'+e.day.split('-').reverse().join('/')+', '+(mine?'Bạn':name)+(e.kind==='split'?' chi chung':' hoàn tiền')+'</small><div>'+(e.confirmed?'Đã xác nhận':(mine?'Chờ xác nhận':btn('nestConfirm','Xác nhận','primary',i))+btn('nestCancel',mine?'Rút lại':'Từ chối','',i))+'</div></div>'
 }).reverse().join('')+btn('bill','Dự tính chi phí hàng tháng','outline')
}
import {bindDraft,forget} from "./draft.js";
let draftKey,profileVersion;
import { mountChallenge, clearChallenge, challengeToken, waiting } from "./turnstile.js";
import {describe,parseSearch,suggestions,fits} from './search.js'
import { SCHOOL_CAMPUSES, HOMETOWNS, schoolCampus } from "./profile-catalog.js";
import { scenarioGroups, checkProfileConsistency } from "./cohabitation.js";
import {
  fields,
  compare,
  defaults,
  habits,
  prompts,
  fullScore,
} from "./model.js";
const $ = (s) => document.querySelector(s),
  main = $("main"),
  modal = $("dialog"),
  header = $("header");
let me,
  people = [],
  page = "discover",
  focusId,
  choice = { area: 0, budget: 4, sleep: 1 },
  tested = false,
  filter = {},
  timer;
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const icon = (path) =>
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  path +
  '"/></svg>';
const pin = icon(
  "M20 10Q20 15 12 22Q4 15 4 10A8 8 0 1 1 20 10 M15 10a3 3 0 1 1-6 0a3 3 0 1 1 6 0",
);
const moon = icon("M20 15A9 9 0 0 1 9 3A9.3 9.3 0 1 0 20 15Z");
const wallet = icon(
  "M20 8V5H5A2 2 0 0 0 5 9H21V20H5Q3 20 3 18V7M21 13H16V16H21",
);
const btn = (a, t, c = "", id = "") =>
  `<button type="button" class="${c}" data-a="${a}" data-id="${id}">${t}</button>`;
const go = btn("join", "Tạo hồ sơ", "primary");
const genders = ["Nữ", "Nam", "Khác"];
const opts = (arr, v) =>
  arr
    .map(
      (x, i) =>
        `<option value="${i}" ${String(v) === String(i) ? "selected" : ""}>${x}</option>`,
    )
    .join("");
function select(k, p, all = false, symbol = "") {
  let [name, arr] = fields[k] || ["Giới tính", genders];
  return `<label>${symbol}<span>${name}<select name="${k}">${all ? '<option value="">Tất cả</option>' : ""}${opts(arr, p[k])}</select></span></label>`;
}
const examples = [
  [
    "Linh Chi",
    23,
    0,
    0,
    4,
    1,
    0,
    0,
    0,
    0,
    "Mình làm thiết kế, thích trồng cây và nấu bữa tối cùng bạn ở chung.",
  ],
  [
    "Minh Quân",
    25,
    1,
    2,
    5,
    2,
    1,
    1,
    1,
    0,
    "Mình thường làm việc muộn, sau 22h luôn đeo tai nghe.",
  ],
  [
    "Hà My",
    24,
    0,
    1,
    3,
    0,
    1,
    1,
    2,
    0,
    "Mình dậy sớm đi chạy, cuối tuần hay mời bạn đến nấu ăn.",
  ],
  [
    "Đức Anh",
    26,
    1,
    0,
    6,
    1,
    2,
    0,
    1,
    1,
    "Mình đi làm cả tuần, muốn thống nhất lịch dọn nhà vào Chủ nhật.",
  ],
].map(
  (
    [name, age, gender, area, budget, sleep, clean, guest, noise, smoke, bio],
    i,
  ) => ({
    name,
    age,
    gender,
    area,
    budget,
    sleep,
    clean,
    guest,
    noise,
    smoke,
    bio,
    i,
    id: String(i),
  }),
);
function sampleMatch(p){
  const input=tested?choice:sampleFilter
  const keys=['area','budget','sleep']
  const chosen=keys.filter(k=>input[k]!=null&&input[k]!==''&&fields[k][1][input[k]]!==undefined)
  if(chosen.length===keys.length)return compare(input,p,keys)
  const rows=keys.map(k=>chosen.includes(k)?compare(input,p,[k]).rows[0]:
    {label:fields[k][0],you:'Chưa chọn',them:fields[k][1][p[k]],same:false})
  return {rows,score:null,selected:chosen.length}
}
const match = p => me ? fullScore(me,p) : sampleMatch(p);
function initials(name) {
  const words=String(name??'').normalize('NFC').match(/\p{L}[\p{L}\p{M}]*/gu)||[]
  if(!words.length)return ''
  const first=word=>Array.from(word)[0].toLocaleUpperCase('vi')
  return words.length===1?first(words[0]):first(words[0])+first(words.at(-1))
}
function paletteFor(p){
  let seed=0
  for(const ch of String(p.id||p.name||''))seed=(Math.imul(seed,31)+ch.codePointAt(0))>>>0
  return seed%8
}
function scoreBand(n){
  return n>=90?'jade':n>=80?'ocean':n>=70?'iris':'umber'
}
// Keep only current, permitted avatars in this tab. Coalesce all visible slots in a frame.
const avatarCache=new Map(),pendingPhotos=new Set(),loadingPhotos=new Set();
let photoFrame=0,avatarViewer;
function syncPhotos(rows){
 rcSync()
 if(modal.querySelector('.rcBoard')&&(!me||paused||hiddenByAdmin||modal.querySelectorAll('.rcHeads>div').length!==rcIds.length))modal.close()
 const allowed=new Set(rows.map(p=>p.avatarTag).filter(Boolean));
 for(const key of avatarCache.keys())if(!allowed.has(key))avatarCache.delete(key);
}
function applyPhoto(slot,src){
 if(!slot.isConnected||!src)return;
 const img=new Image();
 img.alt='';img.className='pic';img.decoding='async';
 img.onload=()=>{if(slot.isConnected&&avatarCache.get(slot.dataset.tag)===src)slot.replaceWith(img)};
 img.src=src;
}
function queuePhoto(slot){
 const key=slot.dataset.tag;
 if(avatarCache.has(key))return applyPhoto(slot,avatarCache.get(key));
 if(loadingPhotos.has(key))return;
 pendingPhotos.add(slot);
 if(!photoFrame)photoFrame=requestAnimationFrame(flushPhotos);
}
function flushPhotos(){
 photoFrame=0;
 const batch=new Map();
 for(const slot of pendingPhotos){
  const {tag,member}=slot.dataset;
  if(slot.isConnected&&!loadingPhotos.has(tag))batch.set(tag,member);
 }
 pendingPhotos.clear();
 const pairs=[...batch];
 for(let i=0;i<pairs.length;i+=12)loadPhotos(pairs.slice(i,i+12));
}
// Some iOS versions provide AbortController but no AbortSignal.timeout.
function deadline(ms){
 if(typeof globalThis.AbortSignal?.timeout==='function')return AbortSignal.timeout(ms)
 const controller=new AbortController()
 setTimeout(()=>controller.abort(),ms)
 return controller.signal
}
async function loadPhotos(entries){
 const wanted=new Map(entries);
 for(const key of wanted.keys())loadingPhotos.add(key);
 try{
  const res=await fetch('/api/pilot',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({action:'avatarPage',viewer:avatarViewer,ids:[...wanted.values()]}),signal:deadline(10000)});
  if(!res.ok)return;
  const {photos}=await res.json();
  for(const {id,tag,photo} of photos){
   if(wanted.get(tag)!==id||!people.some(p=>p.id===id&&p.avatarTag===tag))continue;
   avatarCache.set(tag,photo);
   for(const slot of document.querySelectorAll('rm-avatar'))if(slot.dataset.tag===tag)applyPhoto(slot,photo);
  }
 }catch{/* Initials remain available on slow networks. */}
 finally{for(const key of wanted.keys())loadingPhotos.delete(key)}
}
const photoObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(items=>{
 for(const {target,isIntersecting} of items)if(isIntersecting){
  photoObserver.unobserve(target);queuePhoto(target);
 }
},{rootMargin:'240px'}):null;
customElements.define('rm-avatar',class extends HTMLElement{
 connectedCallback(){if(photoObserver)photoObserver.observe(this);else queuePhoto(this)}
 disconnectedCallback(){photoObserver?.unobserve(this);pendingPhotos.delete(this)}
});
function portrait(p) {
  if(p.avatarTag&&p.photo===true){
    const src=avatarCache.get(p.avatarTag);
    if(src)return '<img class="pic" loading="lazy" decoding="async" src="'+esc(src)+'" alt="">';
    return '<rm-avatar class="pic initials" data-member="'+esc(p.id)+'" data-tag="'+esc(p.avatarTag)+'" data-palette="'+paletteFor(p)+'" aria-hidden="true">'+esc(initials(p.name))+'</rm-avatar>';
  }
  return p.i != null
    ? `<div class="pic ex e${p.i}"></div>`
    : p.photo
      ? `<img class="pic" src="${esc(p.photo)}" alt="">`
      : `<div class="pic initials" data-palette="${paletteFor(p)}" aria-hidden="true">${initials(p.name)?esc(initials(p.name)):icon("M4 20V18a8 6 0 0 1 16 0V20 M16 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0")}</div>`;
}
const revision='2026-12-22'
let hiddenByAdmin=false,limited=false
const limitedFor=p=>limited&&!p.received
let searches=[],paused=false,permissions
const policyLink=(hash,label)=>'<a href="/chinh-sach.html#'+hash+'" rel="noopener" target="_blank">'+label+'</a>'
const heart=icon('M12 21L3 12C-3 4 7 0 12 7C17 0 27 4 21 12Z')
const shield=icon('M12 2L21 6V11Q20 19 12 22Q4 19 3 11V6ZM8 12L11 15L16 9')
const lens=icon('M17 17L22 22M19 11A8 8 0 1 1 3 11A8 8 0 1 1 19 11')
let sampleFilter={},trialMode=false
const cleanCriteria=c=>Object.fromEntries(Object.entries(c).filter(([,v])=>v!==''))
const currentCriteria=()=>cleanCriteria(me?filter:sampleFilter)
const searchPool=()=>me?people:examples
const countMatches=c=>searchPool().filter(p=>fits(p,c,match)).length
function setupPocket(f){
 if(!f||f.dataset.pocket)return
 f.dataset.pocket='1'
 if(f.id==='join'){
  const el=f.elements
  for(const [current,next] of [['login','pass'],['pass','name'],['name','age']]){
   el.namedItem(current)?.addEventListener('keydown',e=>{
    if(e.key!=='Enter'||e.isComposing||e.keyCode===229)return
    e.preventDefault()
    if(e.target.reportValidity())el.namedItem(next)?.focus()
   })
  }
  if(matchMedia('(max-width: 760px)').matches){
   const avatar=f.querySelector('.avatarBox'),preview=f.querySelector('.pkPreview')
   if(avatar&&preview){
    const more=document.createElement('details')
    more.innerHTML='<summary>Ảnh và giới thiệu (tùy chọn)</summary>'
    avatar.before(more)
    while(more.nextElementSibling){
     const node=more.nextElementSibling
     more.append(node)
     if(node===preview)break
    }
    if(el.bio.value||more.querySelector('img'))more.open=true
    f.addEventListener('invalid',e=>{if(more.contains(e.target))more.open=true},true)
   }
  }
 }
 const stages=[...f.querySelectorAll('.stage')]
 const bio=f.elements.namedItem('bio')
 const preview=f.querySelector('.pkPreview')
 const buttons=f.querySelectorAll('.progress button')
 const titles=['Cá nhân','Ở ghép','Thói quen','Tình huống','Xem lại']
 buttons.forEach((b,i)=>{
   b.setAttribute('aria-label','Bước '+(i+1)+' · '+titles[i])
   const label=document.createElement('small')
   label.textContent=titles[i]
   b.append(label)
 })
 function refresh(){
   const i=Number(f.dataset.step),stage=stages[i]
   if(!stage)return

   buttons.forEach((el,j)=>{if(i===j)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current')})
   const s=stage.querySelector('.pkCount')
   if(s)s.textContent=['quiet','chores','expenses'].filter(k=>+f.elements.namedItem('q_'+k)?.value>0).length+' / 3 câu chính'
   if(!preview||!bio)return
   for(const opt of f.querySelectorAll('[data-a=introLine]')){
     opt.setAttribute('aria-pressed',String(bio.value.includes(opt.textContent)))
   }
   const first=f.elements.namedItem('name').value.trim()
   preview.querySelector('strong').textContent=first||'Tên hiển thị của bạn'
   syncPortrait(f)
   preview.querySelector('p').textContent=bio.value.trim()||'Bạn thích không gian thế nào? Hãy kể một thói quen để người khác dễ bắt chuyện.'
   preview.querySelector('small').textContent=bio.value.length+' / '+bio.maxLength
 }
 f.addEventListener('input',refresh)
 f.addEventListener('change',refresh)
 f.addEventListener('click',()=>requestAnimationFrame(refresh))
 new MutationObserver(refresh).observe(f,{attributes:true,attributeFilter:['data-step']})
 refresh()
}
function quickFit(){
 if(!me||paused||!$('#fast'))return
 const {criteria,error}=queryDraft()
 if(error){$('.readQuery').textContent=error;return}
 const matching=criteria.area===String(me.area)&&criteria.budget===String(me.budget)
 if(matching){delete criteria.area;delete criteria.budget;delete criteria.zone}
 else{delete criteria.zone;criteria.area=String(me.area);criteria.budget=String(me.budget)}
 stageChoices(criteria,['area','budget','zone'])
}
function fitShortcut(c){
 if(!me||paused||fields.area[1][me.area]==null||fields.budget[1][me.budget]==null)return ''
 const picked=c.area===String(me.area)&&c.budget===String(me.budget)
 return '<button type="button" class="pkFit" data-a="quickFit" aria-pressed="'+picked+'">'+pin+'<span><strong>'+(picked?'Bỏ khu vực và ngân sách':'Tìm theo hồ sơ của bạn')+'</strong><small>'+esc(fields.area[1][me.area])+' · Tối đa '+esc(fields.budget[1][me.budget])+'</small></span>'+icon(picked?'M6 6L18 18M18 6L6 18':'M4 12H20M13 5L20 12L13 19')+'</button>'
}

function quickPanel(){
 const c=currentCriteria()
 const presets=me?[['area',String(me.area),'Cùng khu vực'],['budget',String(me.budget),'Trong ngân sách'],['score','1','Từ 80% phù hợp'],['noise','0','Yên tĩnh'],['smoke','0','Không hút thuốc']]:[['area','0','Cầu Giấy'],['budget','4','Đến 2,5 triệu'],['noise','0','Yên tĩnh'],['clean','0','Dọn hằng ngày']]
 const opt=(key,items)=>'<option value="">Tất cả</option>'+opts(items,c[key])
 return `<section class="finder" aria-label="Tìm bạn ở ghép">
 ${me&&!paused?'<div class="rmReturn" hidden></div>':""}
 <div class="findTop">${me?'<h2>Tìm nhanh</h2>'+btn('searches','Đã lưu'+(searches.length?' ('+searches.length+')':''),'toSaved'):['quick','try'].map((id,i)=>btn('findMode',i?'Ghép thử':'Tìm nhanh',Boolean(i)===trialMode?'selected':'',id).replace('<button ','<button aria-pressed="'+(Boolean(i)===trialMode)+'" ')).join('')}</div>
 ${me?"":'<p class="demoNote">Bạn đang xem hồ sơ mẫu. <button type="button" data-a="login">Đăng nhập</button> để xem thành viên.</p>'}<div id="finderBody" ${!me&&trialMode?'hidden':''}>
 ${fitShortcut(c)}<form id="fast" autocomplete="off">
 <div class="qField">${lens}<label for="phrase">Bạn muốn ở cùng ai?</label><input id="phrase" name="phrase" type="search" aria-describedby="searchHelp" aria-controls="hints" aria-autocomplete="list" aria-expanded="false" role="combobox" maxlength="100" placeholder="${me?'Khu vực, trường, tên, thói quen…':'Khu vực, tên, thói quen…'}">
 <div id="hints" role="listbox" hidden></div></div>
 <label>${wallet}Ngân sách tối đa<select name="budget">${opt('budget',fields.budget[1])}</select></label>
 <label>${moon}Giờ ngủ<select name="sleep">${opt('sleep',fields.sleep[1])}</select></label>
 </form>
 <div class="choiceLine"><strong>Tiêu chí</strong><button type="button" data-a="resetDraft" ${Object.keys(c).length?"":"disabled"}>Bỏ chọn</button></div>
 <div class="presets">${presets.map(([key,v,label])=>btn('preset',label,c[key]===v?'picked':'',key+':'+v).replace('<button ','<button aria-pressed="'+(c[key]===v)+'" ')).join('')}</div>
 <button type="submit" form="fast" class="primary applyChoices">Áp dụng bộ lọc<span class="choiceTotal">${Object.keys(c).length||""}</span></button>
 <small id="searchHelp">${me?'Thử “Hà Đông 2tr5”, “HUST 22 tuổi” hoặc “80% yên tĩnh”.':'Thử “nữ Cầu Giấy 2tr5” hoặc nhập tên trong hồ sơ mẫu.'}</small>
 <div class="readQuery" role="status" aria-live="polite" aria-atomic="true"></div>
 </div></section>`
}
function tags(c){
 return '<div class="tags">'+Object.entries(cleanCriteria(c)).map(([key,v])=>btn('untag',esc(describe(key,v))+' ×','',key)).join('')+(Object.keys(cleanCriteria(c)).length?btn('clearFind','Xóa tất cả'):'')+'</div>'
}
function fallback(c){
 if(pageMeta)return btn('clearFind','Xem tất cả hồ sơ','primary')
 const fewer=Object.keys(c).map(key=>{const next={...c};delete next[key];return [key,countMatches(next)]}).filter(([,n])=>n).sort((a,b)=>b[1]-a[1])[0]
 return fewer?btn('untag','Bỏ “'+esc(describe(fewer[0],c[fewer[0]]))+'” để xem '+fewer[1]+' hồ sơ','primary',fewer[0]):btn('clearFind','Xem tất cả hồ sơ','primary')
}
function normalizeZone(c){
 if(c.zone&&String(zoneOf(c.zone))!==c.area)delete c.zone
 return c
}
function quickResults(c){
 normalizeZone(c)
 signal("search",c)
 c=cleanCriteria(c)
 if(me){filter=c;filtersOpen=false;page='discover';render();if(!(pageMeta?.all??people.length)&&!Object.keys(c).length)note('Chưa có thành viên khác. Chọn tiêu chí để lưu tìm kiếm.')}
 else{
   guestStep(2);sampleFilter=c;tested=false;trialMode=false
   // Preserve the hero, district gallery and map state when only criteria change.
   const finder=main.querySelector('.landing .finder')
   const trial=finder?.querySelector('#try')
   if(finder&&trial&&main.querySelector('#examples')){
     trial.hidden=true
     finder.outerHTML=quickPanel()
     main.querySelector('.landing .finder').append(trial)
     showExamples()
   }else landing()
 }
 if(main.hasAttribute('aria-busy'))return
 const target=me?($('.resultsList h2')||$('.resultsList .noResults')||$('.noResults')):$('#examples')
 if(target){target.removeAttribute('data-art-wait');target.setAttribute('tabindex','-1');target.focus({preventScroll:true});target.scrollIntoView({block:'start',behavior:reduceMotion()?'instant':'smooth'})}
}
const reduceMotion=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches
function paintChoices(criteria){
 const count=Object.keys(cleanCriteria(criteria)).length
 $('.choiceTotal').textContent=count||''
 $('[data-a=resetDraft]').disabled=!count&&!$('#phrase').value

 for(const b of document.querySelectorAll('.presets [data-a=preset]')){
   const [k,v]=b.dataset.id.split(':'),on=criteria[k]===v
   b.classList.toggle('picked',on);b.setAttribute('aria-pressed',String(on))
 }
 const fit=$('.pkFit')
 if(fit&&me){
   const active=criteria.area===String(me.area)&&criteria.budget===String(me.budget)
   fit.setAttribute('aria-pressed',String(active))
   fit.querySelector('strong').textContent=active?'Bỏ khu vực và ngân sách':'Tìm theo hồ sơ của bạn'
 }
}
function draftSummary(criteria){
 const total=Object.keys(criteria).length
 const feedback=$('.readQuery')
 if(!total){feedback.textContent=Object.keys(currentCriteria()).length?'Áp dụng để xem tất cả hồ sơ.':'';return}
 if(me&&pageMeta){feedback.textContent='Đã chọn '+total+' tiêu chí. Áp dụng để xem kết quả.';return}
 const n=countMatches(criteria)
 feedback.textContent=n?n+(me?' hồ sơ phù hợp':' hồ sơ mẫu phù hợp'):'Chưa có kết quả. Thử bỏ bớt một tiêu chí.'
}
function stageChoices(criteria,keys){
 const form=$('#fast')
 form.pendingChoices??={}
 for(const k of keys){
   form.pendingChoices[k]=criteria[k]??null
   if(k==='budget')form.elements.budget.value=criteria[k]??''
 }
 hideHints()
 paintChoices(criteria)
 draftSummary(criteria)
}

function queryDraft(){
 const form=$('#fast')
 const {result,error}=parseSearch(form.elements.phrase.value,!!me)
 if(error)return {error}
 const base=form.startEmpty?{}:currentCriteria()
 if(form.elements.phrase.value.trim())delete base.word
 const criteria=cleanCriteria({...base,budget:form.elements.budget.value,sleep:form.elements.sleep.value,...result})
 for(const [k,v] of Object.entries(form.pendingChoices||{})){if(v==null)delete criteria[k];else criteria[k]=v}
 return {criteria:normalizeZone(criteria)}
}
let hintIndex=-1
function hideHints(){
 if(!$('#hints'))return
 $('#hints').hidden=true;$('#phrase').setAttribute('aria-expanded','false');$('#phrase').removeAttribute('aria-activedescendant');hintIndex=-1
}
function previewSearch(e){
 const input=$('#phrase'),box=$('#hints')
 const form=$('#fast')
 if(form.pendingChoices){if(e.target===input){for(const k of Object.keys(parseSearch(input.value,!!me).result||{}))delete form.pendingChoices[k]}else delete form.pendingChoices[e.target.name]}
 hideHints()
 const items=e.target===input?suggestions(input.value,!!me):[]
 if(items.length){
 box.innerHTML=items.map((item,i)=>'<button type="button" role="option" tabindex="-1" aria-selected="false" id="hint'+i+'" data-a="acceptHint" data-id="'+esc(item.label)+'">'+esc(item.label)+'</button>').join('')
 box.hidden=false;input.setAttribute('aria-expanded','true')
 }
 const {criteria,error}=queryDraft()
 if(criteria)paintChoices(criteria)
 else $('[data-a=resetDraft]').disabled=false
 if(error)$('.readQuery').textContent=error;else draftSummary(criteria)
}
document.addEventListener('keydown',e=>{
 if(e.target.id!=='phrase'||$('#hints').hidden)return
 if(e.key==='Escape'){e.preventDefault();hideHints();return}
 if(e.key==='Enter'&&hintIndex>=0){e.preventDefault();$('#hint'+hintIndex).click();return}
 if(!['ArrowUp','ArrowDown'].includes(e.key))return
 e.preventDefault()
 const items=[...$('#hints').children]
 hintIndex=hintIndex<0?(e.key==='ArrowDown'?0:items.length-1):(hintIndex+(e.key==='ArrowDown'?1:-1)+items.length)%items.length
 items.forEach((el,i)=>el.setAttribute('aria-selected',i===hintIndex))
 e.target.setAttribute('aria-activedescendant','hint'+hintIndex)
})
document.addEventListener('focusin',e=>{if(!e.target.closest('.qField'))hideHints()})
function finderAction(a,b){
 if(a==='resetDraft'){
   const form=$('#fast')
   form.startEmpty=true
   form.pendingChoices={}
   for(const key of ['phrase','budget','sleep'])form.elements[key].value=''
   hideHints()
   paintChoices({})
   $('.readQuery').textContent='Áp dụng để xem tất cả hồ sơ.'
   $('.applyChoices').focus({preventScroll:true})
   return
 }
 if(a==='acceptHint'){
 $('#phrase').value=b.dataset.id;$('#phrase').focus();previewSearch({target:$('#phrase')});hideHints();return
 }
 if(a==='findMode'){
 trialMode=b.dataset.id==='try';sampleFilter={};tested=false;landing()
 document.querySelector('.findTop .selected').focus({preventScroll:true});return
 }
 const c=currentCriteria()
 if(a==='clearFind')return quickResults({})
 if(a==='untag')delete c[b.dataset.id]
 if(a==='preset'){
 const draft=queryDraft()
 if(draft.error){$('.readQuery').textContent=draft.error;return}
 const [key,value]=b.dataset.id.split(':')
 const next=draft.criteria
 if(next[key]===value)delete next[key]
 else next[key]=value
 if(key==='area')delete next.zone
 return stageChoices(next,key==='area'?['area','zone']:[key])
 }
 quickResults(c)
}
function criteriaTitle(c){
 return Object.entries(cleanCriteria(c)).map(([k,v])=>describe(k,v)).join(', ')
}
function savedSearches(){
 open('<h2>Tìm kiếm đã lưu</h2><p>Lưu tối đa 5 bộ lọc trong tài khoản của bạn.</p>'+ (searches.length?searches.map(s=>'<div class="savedRow">'+btn('useSearch',esc(criteriaTitle(s.criteria)),'',s.id)+btn('removeSearch','Xóa','danger',s.id)+'</div>').join(''):'<p>Vào Khám phá, chọn Bộ lọc rồi nhấn Lưu tìm kiếm.</p>')+btn('goto','Mở bộ lọc','primary','filters'))
}
function privacyPanel(){
 open('<h2>Quyền riêng tư</h2><p>'+ (paused?'Đã dừng ghép đôi. Hồ sơ không hiển thị với bất kỳ thành viên nào.':'Bạn đang cho phép dùng hồ sơ để ghép đôi. '+(me.extra?.hidden?'Chỉ người đã kết nối thấy hồ sơ.':'Thành viên đăng nhập có thể xem hồ sơ và lựa chọn sinh hoạt của bạn.'))+'</p><p>Dừng ghép đôi sẽ rút đồng ý chia sẻ, ẩn hồ sơ cả với người đã kết nối và ngừng nhắn tin. Dữ liệu hiện có vẫn được giữ cho đến khi bạn xóa tài khoản.</p>'+policyLink('quyen','Xem các quyền dữ liệu')+'<div class="accountLinks">'+btn('togglePrivacy',paused?'Đồng ý chia sẻ lại hồ sơ để ghép đôi':'Rút đồng ý và dừng ghép đôi')+btn('downloadSelf','Tải bản sao hồ sơ và bộ lọc')+btn('goto','Quản lý hoặc xóa tài khoản','','settings')+'</div>')
}
let canManage = false;
function showStats(){ location.assign('/admin') }
function signal(kind,c={}){
 analyticsEvent(kind)
 if(!me||paused||!Object.keys(c).length&&kind==='search')return
 fetch('/api/pilot',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'signal',kind,filters:Object.keys(c),area:c.area!=null&&c.area!==''?Number(c.area):null})}).catch(()=>{})
}
function accountPanel(){
 const tools=[
  ['poster','Tạo poster ở ghép',glyph.share,'đăng bài ảnh chia sẻ'],
  ['bill','Chia tiền nhà',wallet,'điện nước chi phí ngân sách'],
  ['campusMap','Bản đồ trường học',pin,'khoảng cách đi học đại học'],
  ['topics','Gợi ý trò chuyện',glyph.chat,'câu hỏi làm quen'],
  ['week','Thử sống chung 7 ngày',glyph.calendar,'mô phỏng tình huống']
 ]
 const sections=[]
 if(me){
  const incoming=people.filter(p=>!p.sent&&p.received).length
  const unreadCount=threads().reduce((n,p)=>n+unread(p),0)
  sections.push(['Kết nối',[
   ...(!paused&&!hiddenByAdmin?[['notices','Thông báo và nhu cầu',glyph.calendar,'lịch hẹn thông báo',null,noticeItems().length]]:[]),
   ['goto','Tin nhắn',glyph.chat,'chat hộp thư','messages',unreadCount],
   ['goto','Lời mời đến',glyph.guests,'kết bạn','received',incoming],
   ['goto','Hồ sơ đã lưu',heart,'yêu thích','saved',people.filter(p=>p.saved).length],
   ['goto','Tìm kiếm đã lưu',lens,'bộ lọc','searches',searches.length]
  ]])
  if(!paused&&!hiddenByAdmin)tools.unshift(['rcOpen',rcCaption(),glyph.adjust,'so sánh giá tiền thuê ngân sách cọc'])
  tools.push(['allAreas','Danh sách khu vực',pin,'quận Hà Nội cẩm nang'],['goto','Không gian sống chung',glyph.book,'việc nhà thỏa thuận sổ chi','nest'])
  sections.push(['Hồ sơ và phòng ở',[
   ['preview','Xem hồ sơ của tôi',icon('M2 12Q12 -3 22 12Q12 27 2 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12'),'xem trước trang cá nhân'],
   ['goto','Chỉnh sửa hồ sơ',glyph.guests,'thông tin cá nhân ảnh đại diện','edit'],
   ['market55','Tìm phòng',pin,'phòng trọ cho thuê'],['calendar55','Lịch xem phòng',glyph.calendar,'hẹn chủ trọ'],
   ['hostDesk','Cổng chủ trọ',wallet,'gửi tin phòng đối tác'],
   ['editRoom','Phòng của tôi',icon('M3 10L12 3L21 10V21H14V14H10V21H3Z'),'cho thuê đăng phòng trọ']
  ]])
 }else sections.push(['Bắt đầu',[
  ['startTrial','Ghép thử ngay',heart,'điểm phù hợp tương thích'],
  ['allAreas','Khu vực Hà Nội',pin,'quận cẩm nang'],
  ['join','Tạo hồ sơ',glyph.guests,'đăng ký tài khoản'],
  ['login','Đăng nhập',shield,'tài khoản mật khẩu']
 ]])
 sections.push(['Tiện ích',tools],['Hỗ trợ và an toàn',[
  ...(me?[['goto','Quyền riêng tư',shield,'ẩn tạm dừng ghép','privacy'],['goto','Đăng nhập và bảo mật',glyph.adjust,'mật khẩu khóa','settings']]:[]),
  ['safety','An toàn khi ở ghép',shield,'cảnh giác cọc'],
  ['help','Trung tâm trợ giúp',glyph.book,'hướng dẫn hỗ trợ']
 ]])
 if(me&&canManage)sections.push(['Quản lý',[['stats','Quản trị và thống kê',glyph.adjust,'admin']]])
 const heading=me?portrait(me)+'<div><h2>'+esc(me.name)+'</h2><small>'+(googleLinked?'Đã liên kết Google':'Tài khoản RoommateMatch')+'</small></div>':'<div><h2>Khám phá RoommateMatch</h2><small>Tìm công cụ phù hợp cho lần ở ghép đầu tiên.</small></div>'
 open('<section class="rmMenu"><div class="rmMenuIntro">'+heading+'</div><label class="rmLookup">'+lens+'<input type="search" autocomplete="off" maxlength="64" aria-label="Tìm tính năng" placeholder="Tìm tính năng"></label><div class="rmHint" role="status"></div><div class="rmChoices"></div>'+
 (me?btn('logout','Đăng xuất','danger'):'')+'</section>',false)
 const root=modal.querySelector('.rmMenu'),input=root.querySelector('input'),list=root.querySelector('.rmChoices')
 modal.setAttribute('aria-label',me?'Tài khoản và tiện ích':'Tìm nhanh tiện ích')
 const arrow=icon('M9 5L16 12L9 19')
 function paint(){
  const tokens=normalize(input.value.trim()).split(/\s+/)
  let count=0
  list.innerHTML=sections.map(([title,items])=>{
   const rows=items.filter(([,name,,tags])=>tokens.every(t=>normalize(name+' '+tags+' '+title).includes(t)))
   count+=rows.length
   return rows.length?'<section><h3>'+title+'</h3><div>'+rows.map(([action,name,mark,,id,n])=>
    btn(action,'<i aria-hidden="true">'+mark+'</i><span>'+name+'</span>'+(n?'<b>'+n+'</b>':arrow),'rmMenuItem',id)).join('')+'</div></section>':''
  }).join('')
  root.querySelector('.rmHint').textContent=!count?'Chưa tìm thấy. Thử “tiền nhà” hoặc “bản đồ”.':tokens[0]?count+' kết quả':''
  const logout=root.querySelector('[data-a=logout]')
  if(logout)logout.hidden=!!tokens[0]
 }
 input.oninput=()=>{paint();modal.scrollTop=0}
 input.onkeydown=e=>{
  if(e.isComposing)return
  if(e.key==='Enter'||e.key==='ArrowDown'){e.preventDefault();list.querySelector('button')?.focus()}
 }
 paint()
}
async function memberAction(a,b){
 const id=b.dataset.id
 if(a==='account')return accountPanel()
 if(a==='privacy')return privacyPanel()
 if(a==='searches')return savedSearches()
 if(a==='downloadSelf'){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify({profile:me,searches,permissions,paused},null,2)],{type:'application/json'}))
 link.download='RoommateMatch-ho-so.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000);return
 }
 if(a==='useSearch'){const item=searches.find(x=>x.id===id);modal.close();if(item)runSearch({...item.criteria});return}
 if(a==='goto'){
 if(id==='messages'){modal.close();page='inbox';activePeer='';render();scrollTo(0,0);return}
 if(id==='nest')return room()
 if(id==='searches')return savedSearches()
 if(id==='privacy')return privacyPanel()
 if(id==='help')return openUtility('help')
 if(['messages','received','saved'].includes(id)){
 const [label,test]={messages:['Tin nhắn',p=>p.sent&&p.received],received:['Lời mời đến',p=>!p.sent&&p.received],saved:['Hồ sơ đã lưu',p=>p.saved]}[id]
 const matches=people.filter(test)
 open('<h2>'+label+'</h2>'+ (matches.length?matches.map(p=>btn('detail',portrait(p)+'<span>'+esc(p.name)+'<small>'+fields.area[1][p.area]+'</small></span>','contactRow',p.id)).join(''):'<p>Chưa có hồ sơ trong mục này.</p>')+btn('account','Quay lại tài khoản'));return
 }
 modal.close()
 if(id==='filters'){filtersOpen=true;page='discover';render();$('.filterBox')?.scrollIntoView();return}
 if(page!=='edit'){page='edit';render()}
 if(id==='settings')$('.settings').scrollIntoView()
 else $('#edit').scrollIntoView()
 return
 }
 b.disabled=true
 try{
 if(a==='togglePrivacy'){
 if(!confirm(paused?'Cho phép dùng hồ sơ và lựa chọn sinh hoạt để tính điểm và chia sẻ lại theo cài đặt hiển thị của bạn?':'Dừng ghép đôi và nhắn tin với tất cả thành viên?'))return
 await request('privacy',{paused:!paused,revision});modal.close();page='discover';render();scrollTo(0,0);return
 }
 if(a==='removeSearch'){await request('removeSearch',{searchId:id});if(page==='discover')dashboard();savedSearches();return}
 if(a==='saveSearch'){await request('saveSearch',{criteria:filter});filtersOpen=false;dashboard();note('Đã lưu bộ lọc vào Tìm kiếm đã lưu');return}
 if(a==='favorite'){await request('save',{to:id,saved:!people.find(p=>p.id===id)?.saved});dashboard();if($('.browse')){const x=people.find(p=>p.id===id);if(x)b.setAttribute('aria-pressed',String(x.saved))}note(people.find(p=>p.id===id)?.saved?'Đã lưu hồ sơ':'Đã bỏ lưu')}
 }catch(err){note(err.message)}finally{b.disabled=false}
}

const schoolName=value=>value?(schoolCampus(value)?.label||value):''
function sharedLiving(p){
 const same=k=>me[k]!=null&&me[k]===p[k]&&fields[k]?.[1]?.[p[k]]!=null
 const room=x=>x.room||x.extra?.housing==='ready'
 const seeking=x=>!room(x)&&x.extra?.housing==='seeking'
 const area=same('area')?fields.area[1][p.area]:''
 const cues=[]
 const add=(tag,line)=>cues.push([tag,line])
 if(room(p)&&seeking(me))add('Bạn ấy có phòng','Chào bạn, phòng bạn đang tìm người ở ghép có thể chuyển vào từ ngày nào?')
 else if(room(me)&&seeking(p))add('Bạn ấy đang tìm phòng','Chào bạn, mình đang tìm người ở cùng. Bạn dự định chuyển vào khoảng ngày nào?')
 else if(seeking(p)&&seeking(me))add('Cùng tìm phòng','Chào bạn, mình cũng đang tìm phòng'+(area?' ở '+area:'')+'. Bạn muốn cùng xem phòng vào ngày nào?')
 if(area)add('Cùng chọn '+area,'Ở '+area+', bạn ưu tiên gần trường hay gần tuyến xe buýt hơn?')
 if(same('budget'))add('Cùng mức ngân sách','Khoản tiền thuê bạn dự tính đã gồm điện, nước và phí dịch vụ chưa?')
 if(same('sleep'))add('Giờ ngủ tương tự','Hai đứa có giờ ngủ khá giống nhau. Bạn muốn phòng yên tĩnh từ mấy giờ?')
 if(same('noise'))add('Cùng gu không gian','Nếu cần gọi điện buổi tối, bạn thường chọn cách nào để cả hai cùng thoải mái?')
 return cues
}
function sharedNote(p,score){
 if(!me||paused||hiddenByAdmin||me.extra?.hidden||!score?.eligible||!score.canInvite||p.sent||limitedFor(p))return ''
 const cues=sharedLiving(p)
 if(!cues.length)return ''
 return '<div class="habitsList rmCommon">'+cues.slice(0,2).map(([label])=>'<span>'+esc(label)+'</span>').join('')+'</div>'
}

function card(p,computed=null) {
 const result=computed??match(p)
 const score=me||result.score!=null?result:null
 const favorite=me?`<button class="fav" data-a="favorite" data-id="${p.id}" aria-pressed="${!!p.saved}" aria-label="${p.saved?'Bỏ lưu':'Lưu'} hồ sơ ${esc(p.name)}">${heart}</button>`:''
 const paired=me&&p.sent&&p.received
 const secondary=!me?'':paired?btn('talk','Nhắn tin','primary',p.id):
 p.sent?btn('detail','Đã gửi lời mời','inviteWhy',p.id):
 limitedFor(p)||!score.canInvite||me.extra?.hidden?btn('inviteWhy','Vì sao chưa thể mời?','inviteWhy',p.id):
 btn('cardInvite',p.received?'Xem lời mời':score.eligible?'Gửi lời mời':'Xem và kết nối','primary',p.id)
 return `<article class="entry">${favorite}<div class="card">
 <div class="image">${portrait(p)}${score?'<b class="score" data-band="'+scoreBand(score.score)+'"><span>'+score.score+'%</span> tương thích</b>':''}</div>
 <section><h3>${esc(p.name)}, ${p.age}</h3>
 ${posted(p)}${sharedNote(p,score)}
 <div class="facts"><span>${pin}${zoneLabel(p)}${fields.area[1][p.area]}</span><span class="price">${wallet}${moneyRange(p)}</span></div>
 ${p.extra?.school?'<div class="education">'+glyph.book+esc(schoolName(p.extra.school))+'</div>':''}
 <div class="habitsList"><span>${fields.noise[1][p.noise]}</span><span>${fields.smoke[1][p.smoke]}</span>${fields.sleep[1][p.sleep]?'<span class="haSleep">'+moon+esc(fields.sleep[1][p.sleep])+'</span>':''}</div>
 ${p.bio?'<p>'+esc(p.bio)+'</p>':''}
 ${me&&!score.eligible?'<small class="difference">'+esc(score.reasons[0])+'</small>':''}
 ${me?.extra?.hidden&&!p.sent?'<small>Hồ sơ của bạn đang ẩn</small>':''}
 ${me?roomLine(p):""}
 ${me?pairNote(p,score):""}
 ${me?scoreBrief(score):''}
 <div class="cardActions">${btn('detail','Xem hồ sơ','seeProfile',p.id).replace('<button ', '<button aria-label="Xem hồ sơ '+esc(p.name)+'" ')}${secondary}</div></section></div></article>`
}
// Only carry public search criteria. Local draft restoration still takes precedence.
function guestPlan(criteria,base){
 const plan={...base}
 for(const k of ['area','budget']){
  const v=criteria[k]
  if(v!=null&&/^\d{1,2}$/.test(String(v))&&fields[k][1][+v]!=null)plan[k]=+v
 }
 return plan
}
function guestStart(){
 const area=sampleFilter.area??(tested?choice.area:null)
 const label=area!=null?fields.area[1][area]:null
 return '<section class="rmBridge"><div><strong>'+esc(label?'Bạn đang tìm người ở ghép tại '+label+'?':'Bạn muốn gặp người đang tìm bạn ở ghép?')+'</strong><p>Tạo hồ sơ để xem thành viên thật và gửi lời mời. Bạn có thể sửa khu vực và ngân sách trước khi đăng.</p></div>'+btn('joinFromSearch','Tạo hồ sơ miễn phí','primary')+'</section>'
}
function reviewSteps(profile){
 const {steps,done}=profileSteps(profile)
 return '<div class="rmReview"><strong>'+done+'/3 mục cơ bản trong bản xem trước</strong><progress max="3" value="'+done+'" aria-label="Số mục đã điền"></progress>'+
 steps.map((x,i)=>x.done?'<span>✓ '+x.name+'</span>':btn('fixProfile','Bổ sung '+x.name.toLowerCase(),'outline',i)).join('')+
 '<small>'+(done===3?'Xem lại thông tin bên dưới trước khi lưu.':'Bạn có thể quay lại bổ sung mà vẫn giữ nội dung đã nhập.')+'</small></div>'
}
function returnToField(f,index){
 if(!f||f.dataset.step!=='4')return
 const target=[f.elements.namedItem('housing'),f.elements.namedItem('bio'),[...f.querySelectorAll('select[name^="q_"]')].find(x=>!Number(x.value))][index]
 const field=target?.closest?target:target?.[0]
 if(!field)return
 const stage=[...f.querySelectorAll('.stage')].indexOf(field.closest('.stage'))
 if(stage<0||stage>3)return
 advance(f,stage)
 if(+f.dataset.step!==stage)return
 const details=field.closest('details')
 if(details)details.open=true
 field.focus({preventScroll:true})
 field.scrollIntoView({block:'center'})
}
// Only compare fields already visible to the two members. Never include notes or messages in a shared link.
function pairIdeas(p){
 const common=[],ask=[]
 const known=k=>Number.isInteger(me[k])&&Number.isInteger(p[k])&&fields[k]?.[1]?.[me[k]]!=null&&fields[k][1][p[k]]!=null
 for(const [key,label,question] of [
  ['area','Cùng tìm ở ','Bạn muốn ở gần khu nào để đi học hoặc đi làm thuận tiện?'],
  ['sleep','Cùng giờ ngủ · ','Nếu một người thức khuya, mình thống nhất giờ tắt đèn thế nào nhỉ?'],
  ['noise','Cùng thích không gian ','Bạn cần phòng yên tĩnh vào khung giờ nào?'],
  ['clean','Cùng dọn phòng · ','Bạn thích chia lịch dọn phòng theo ngày hay theo tuần?'],
  ['budget','Cùng mức chi tối đa · ','Tính cả điện nước và dịch vụ, bạn muốn chi tối đa bao nhiêu mỗi tháng?']
 ]){
  if(!known(key))continue
  if(me[key]===p[key])common.push(label+(key==='noise'?fields[key][1][p[key]].toLocaleLowerCase('vi'):fields[key][1][p[key]]))
  else ask.push(question)
 }
 return {common,question:ask[0]||'Bạn định chuyển vào khoảng ngày nào để mình cùng lên kế hoạch?'}
}
function pairNote(p,m){
 const {common,question}=pairIdeas(p)
 const title=common.length?common[0]:'Cần trao đổi thêm'
 return '<details class="duetFit"><summary>'+esc(title)+'</summary>'+
 common.slice(1,3).map(x=>'<div>'+esc(x)+'</div>').join('')+
 '<small>'+(m.canInvite?'Gợi ý trao đổi':'Hãy kiểm tra điều kiện bắt buộc trước')+'</small><div>'+esc(question)+'</div></details>'
}
function pairPath(p){
 const n=p.note||{},mine=p.messages.some(m=>m.to===p.id),reply=p.messages.some(m=>m.to!==p.id)
 return [
  ['Kết nối',2,'Hai bên đã đồng ý'],
  ['Trò chuyện',mine&&reply?2:mine||reply?1:0,mine&&reply?'Đã nhắn hai chiều':mine?'Đã gửi tin':reply?'Có tin đến':'Chưa nhắn'],
  ...[['Hẹn xem',n.bothPlanned,n.planned],['Xem phòng',n.bothVisited,n.visited],['Ở chung',n.livingTogether,n.moved]].map(([label,both,self])=>[label,both?2:self?1:0,both?'Cả hai xác nhận':self?'Bạn đã xác nhận':'Chưa ghi nhận'])
 ]
}
function pairProgress(p){
 const steps=pairPath(p)
 return '<div class="duetPath"><ol>'+steps.map(([label,state,detail],i)=>'<li data-state="'+state+'"><b aria-hidden="true">'+(state===2?'✓':i+1)+'</b><strong>'+label+'</strong><span>'+detail+'</span></li>').join('')+'</ol><small>Hẹn và xem phòng là tùy chọn. Chỉ xác nhận ở chung sau khi đã dọn vào.</small></div>'
}
const quietPairs=new Set()
function pairReminder(p){
 const n=p.note||{}
 if(paused||hiddenByAdmin||quietPairs.has(me.id+'/'+p.id))return ''
 const day=pendingStay(n)
 const label=day?'Chia sẻ sau '+day+' ngày':n.livingTogether||n.moved?'':n.bothVisited||n.visited?'Trao đổi trước khi dọn vào':n.bothPlanned||n.planned?'Chuẩn bị xem phòng':!p.messages.length?'Gợi ý mở lời':pairPath(p)[1][1]===2?'Cùng chọn lịch xem':''
 return label?'<span class="duetHint">'+label+'</span>':''
}
function pairActions(p){
 const n=p.note||{}
 const ready=pairPath(p)[1][1]===2&&!n.planned&&!n.bothPlanned&&!n.visited&&!n.bothVisited&&!n.moved&&!n.livingTogether
 return (ready?btn('planViewing','Chọn ngày và giờ gặp','duetDate',p.id):'')
}
function pairMute(p){
 const n=p.note||{},key=me.id+'/'+p.id
 return (!n.livingTogether||pendingStay(n)?btn('pairQuiet',quietPairs.has(key)?'Hiện lại gợi ý trong danh sách tin nhắn':'Ẩn gợi ý của cặp này đến khi tải lại trang','duetQuiet',p.id):'')
}

function nextTogether(p){
 const n=p.note||{}
 if(pendingStay(n))return ['Sau '+pendingStay(n)+' ngày ở chung','Bạn có thể chia sẻ trải nghiệm riêng trong không gian chung.','']
 if(n.livingTogether)return ['Đang ở cùng','Cả hai đã xác nhận ở chung. Mở không gian chung để chia việc nhà và theo dõi chi phí.','']
 if(n.moved)return ['Đã ghi nhận phía bạn','Chỉ tính là đã ở chung khi cả hai cùng xác nhận. Bạn có thể xem hoặc rút xác nhận trong mục Sống chung.','']
 if(n.bothVisited||n.visited)return ['Sau buổi xem phòng','Thống nhất tiền cọc, cách chia chi phí và ngày chuyển vào. Chỉ xác nhận ở chung khi hai bạn đã dọn vào.','Sau khi xem phòng, bạn thấy thế nào? Mình cùng rà lại tiền thuê, tiền cọc và cách chia chi phí nhé.']
 if(n.bothPlanned||n.planned)return ['Chuẩn bị xem phòng','Hẹn ở nơi công cộng và rủ thêm bạn đi cùng. Sau buổi xem, mỗi người tự xác nhận.','Mình gặp ở nơi công cộng gần phòng trước nhé. Bạn muốn cùng kiểm tra những khoản phí nào?']
 const mine=p.messages.some(m=>m.to===p.id),theirs=p.messages.some(m=>m.to!==p.id)
 if(mine&&theirs)return ['Hẹn xem phòng','Nếu cả hai thấy phù hợp, hãy thống nhất thời gian và điểm gặp công cộng. Không chuyển cọc trước khi kiểm tra phòng.','Bạn có muốn cùng đi xem phòng không? Bạn tiện ngày nào để mình hẹn gặp ở nơi công cộng gần đó?']
 if(mine)return ['Đã gửi lời chào','Hãy chờ bạn ấy trả lời. Bạn có thể chuẩn bị câu hỏi về giờ ngủ, khách đến chơi và tiền điện nước.','']
 return [theirs?'Tiếp lời bạn cùng phòng':'Bắt đầu trò chuyện','Hãy sửa lời nhắn theo cách của bạn. Chỉ chia sẻ những điều bạn thấy thoải mái.',theirs?'Cảm ơn bạn đã nhắn! Bạn muốn chuyển vào khi nào và dự kiến chi bao nhiêu mỗi tháng?':'Chào bạn! '+pairIdeas(p).question]
}
function showNextTogether(id){
 const p=threads().find(x=>x.id===id)
 if(!p||p.id!==activePeer||paused||hiddenByAdmin)return note('Kết nối không còn hiển thị.')
 const [title,hint,line]=nextTogether(p)
 open('<section class="rmRoute" data-peer="'+esc(id)+'"><small>Ở GHÉP CÙNG '+esc(p.name)+'</small><h2>'+title+'</h2><p>'+hint+'</p>'+pairProgress(p)+pairActions(p)+
 (line?'<blockquote>'+esc(line)+'</blockquote>'+btn('prepareLine',unsent.get(id)?.trim()?'Tiếp tục bản nháp':'Đưa vào ô nhắn','primary',id)+'<small>Bạn tự kiểm tra và nhấn Gửi.</small>':'')+
 btn('nest',p.note?.livingTogether?'Mở không gian chung':'Xem các mốc và xác nhận','outline',id)+pairMute(p)+'</section>',false)
}
function pollDelay(screen,quiet,active,typing){
 if(screen==='inbox')return typing||quiet<3?4500:active?9000:20000
 if(screen==='connections')return quiet>=3?45000:15000
 return quiet>=3?60000:20000
}
function showExamples() {
 if(Object.keys(sampleFilter).length){
 const list=examples.filter(p=>fits(p,sampleFilter,match))
 $('#examples').innerHTML='<h2>'+list.length+' hồ sơ mẫu phù hợp</h2>'+tags(sampleFilter)+(list.length?'<div class="grid">'+list.map(p=>card(p)).join('')+'</div>':'<div class="noResults"><h3>Thử bớt một điều kiện</h3>'+fallback(sampleFilter)+'</div>')+guestStart()
 return
 }

  $("#examples").innerHTML = 
    `<h2>${tested ? "Mức độ phù hợp với bạn" : "Gặp gỡ bạn ở ghép"}</h2>
 <p>4 hồ sơ mẫu. ${tested ? "Điểm tạm tính theo lựa chọn của bạn ở " + fields.area[1][choice.area] + ", " + fields.budget[1][choice.budget] + ", ngủ " + fields.sleep[1][choice.sleep] + "." : "Chọn một hồ sơ để khám phá điểm chung."}</p>
 <div class="grid">${[...examples]
   .sort((a, b) => (tested ? match(b).score - match(a).score : 0))
   .map(p=>card(p))
   .join("")}</div>`+ (tested?guestStart():"");
}
const placeIds=[0,1,7,11,2,3,4,5,8,10,6,9,12,13,14,15,16,17,18]
const landmarks=['Công viên Cầu Giấy','Tuyến Cát Linh – Hà Đông','Chùa Trấn Quốc','Hồ Hoàn Kiếm','Royal City','Văn Miếu','Công viên Thống Nhất','Sân vận động Mỹ Đình','Cầu Long Biên','Phố Phan Đình Phùng','Công viên Hòa Bình','Công viên Yên Sở','Làng gốm Bát Tràng','An Khánh','Chợ Văn Điển','Cổ Loa','Khu vực Hòa Lạc','Thành cổ Sơn Tây','Hồ Đồng Quan']
function areaCount(id){
 if(pageMeta)return pageMeta.areas[id]||0
 return people.filter(p=>p.area===id).length
}
async function campus(root,area,signal){
 if(!root)return
 root.setAttribute('aria-busy','true')
 root.textContent='Đang mở bản đồ…'
 try{
   const module=await import('./campus.js')
   if(root.isConnected)await module.campus(root,area,signal)
 }catch{
   if(root.isConnected)root.textContent='Chưa tải được bản đồ. Bạn có thể đóng và mở lại khu vực này.'
 }finally{root.removeAttribute('aria-busy')}
}
import {guidesByArea,dayIdeas} from './places.js'
const mapsBase="https://www.google.com/maps/"
const mapLink=(q,t)=>'<a target="_blank" rel="noopener noreferrer" href="'+mapsBase+'search/?api=1&query='+encodeURIComponent(q+', Hà Nội')+'">'+esc(t)+'</a>'
function fallbackScene(i){
 if(i>=10){
  const n=i-10
  return '<span class="outerScene" role="img" aria-label="Minh họa '+esc(fields.area[1][placeIds[i]])+'" style="background-position:'+n%3*50+'% '+Math.floor(n/3)*50+'%"></span>'
 }
 return '<span class="scene d'+i+'" role="img" aria-label="'+esc(landmarks[i])+'"></span>'
}
const placeObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting)entry.target.loadPhoto()
},{rootMargin:'260px'}):null
customElements.define('rm-place',class extends HTMLElement{
 connectedCallback(){
  if(this.childElementCount)return
  if(placeObserver&&!this.hasAttribute('data-guide'))placeObserver.observe(this)
  else this.loadPhoto()
 }
 disconnectedCallback(){placeObserver?.unobserve(this)}
 loadPhoto(){
  placeObserver?.unobserve(this)
  if(!this.isConnected||this.childElementCount)return
  const i=Number(this.dataset.scene)
  if(!Number.isInteger(i)||!landmarks[i])return
  const img=new Image(576,324)
  img.className='localPhoto'
  img.alt=this.hasAttribute('data-guide')?'':'Minh họa '+landmarks[i]
  img.decoding='async'
  if(!this.hasAttribute('data-guide')){img.loading='lazy';img.fetchPriority='low'}
  img.onerror=()=>{this.innerHTML=fallbackScene(i)}
  this.append(img)
  img.src='/places-v2/'+i+'.webp'
 }
})
function localPhoto(i,guide=false){
 return '<rm-place data-scene="'+i+'"'+(guide?' data-guide':'')+'></rm-place>'
}
function areaFacts(id){
 if(!me)return ''
 if(pageMeta){
  const r=pageMeta.rooms[id]
  return r?'<div class="areaFacts"><b>'+r.count+' phòng, còn '+r.slots+' chỗ</b>'+(r.min?'<br>Giá thấp nhất đã đăng '+vnd(r.min)+' mỗi người một tháng':'')+'<br>'+btn('areaRooms','Xem phòng tại đây','outline',id)+'</div>':''
 }
 const rooms=people.map(p=>p.room).filter(r=>r?.area===id)
 if(!rooms.length)return ''
 const slots=rooms.reduce((n,r)=>n+r.slots,0)
 const prices=rooms.map(r=>r.price).filter(Boolean)
 return '<div class="areaFacts"><b>'+rooms.length+' phòng, còn '+slots+' chỗ</b>'+(prices.length?'<br>Giá thấp nhất đã đăng '+vnd(Math.min(...prices))+' mỗi người một tháng':'')+'<br>'+btn('areaRooms','Xem phòng tại đây','outline',id)+'</div>'
}
function districtTrail(id){
 const places=zones[id]||[]
 if(places.length<2)return ''
 const url=mapsBase+'dir/?'+new URLSearchParams({api:1,origin:places[0]+', '+fields.area[1][id]+', Hà Nội',destination:places[1]+', '+fields.area[1][id]+', Hà Nội'})
 return '<section class="districtTrail"><small>GỢI Ý ĐI XEM PHÒNG</small><h3>Từ '+esc(places[0])+' đến '+esc(places[1])+'</h3><p>So sánh hai khu vào giờ bạn thường đi học hoặc đi làm. Khi về, để ý đường vào ngõ, đèn đường và chỗ để xe.</p><a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">Xem đường đi trên Google Maps</a></section>'
}
// Use the legacy activity sheet only if a neighbourhood strip cannot load.
document.addEventListener('error',event=>{
 const img=event.target
 if(img?.matches?.('.dayIdeas .momentPic > img')){
  img.parentElement.classList.add('legacyMoment')
  img.remove()
 }
},true)
function areaGuide(id){
 if(!me)guestStep(4)
 const [place,info,...names]=guidesByArea[id],i=placeIds.indexOf(id),area=fields.area[1][id]
 const [a,b]=names.map(t=>t.startsWith('Đại học ')&&!/^Đại học (Bách khoa|Kinh tế Quốc dân|Công nghiệp Hà Nội|Quốc gia|Phenikaa)/.test(t)?'Trường '+t:t)
 const ideas=dayIdeas(id).map(([n,title,q,description])=>{
   const photo=i<0?'':'<img alt="" width="960" height="240" loading="lazy" decoding="async" src="/guide-v3/'+id+'.webp">'
   const activity=n===0&&[2,7,9,14,16,18].includes(id)?'Cà phê và tự học':title
   const hint=activity===title?description:'Tìm bàn đủ sáng, có ổ cắm và chỗ ngồi yên tĩnh.'
   const position=(n%4)*100/3+'% '+Math.floor(n/4)*50+'%'
   return '<a href="'+mapsBase+'search/?api=1&query='+encodeURIComponent(q+' gần '+place+', '+area+', Hà Nội')+'" target="_blank" rel="noopener noreferrer"><span class="momentPic'+(photo?'':' legacyMoment')+'" style="background-position:'+position+'">'+photo+'</span><span><strong>'+activity+'</strong><small>'+hint+'</small></span></a>'
 }).join('')
 open(`<section class="areaGuide"><div class="placeLead">${i<0?'':'<figure>'+localPhoto(i,true)+'<figcaption>'+esc(landmarks[i])+'</figcaption></figure>'}<div><small>CẨM NANG HÀ NỘI</small><h2>${area}</h2>
 <h3>${mapLink(place,place)}</h3><p>${info}</p>${areaFacts(id)}</div></div>
 <h3>Một ngày ở ${area}</h3><div class="dayIdeas">${ideas}</div>
 <small class="ideaNote">Chọn một gợi ý để tìm địa điểm trên Google Maps.</small>
 ${localGuide(id)}${districtTrail(id)}${embeddedArea(area)}
 <div class="localLinks">${['Trạm xe buýt','Chợ','Bệnh viện','Siêu thị'].map(t=>mapLink(t+' gần '+place,t)).join('')}</div>
 <div id="campus"></div>
 <details><summary>Tìm thêm trường trên Google Maps</summary>${mapLink(a,a)}<br>${mapLink(b,b)}</details>
 ${btn('findHere',me?'Tìm bạn tại '+area:'Ghép thử tại '+area,'primary',id)}</section>`,false)
 campus($('#campus'),id,signal)
}

function embeddedArea(name){
 if(!mapsKey)return ''
 return '<iframe loading="lazy" title="Google Maps" class="embeddedArea" referrerpolicy="strict-origin-when-cross-origin" src="https://www.google.com/maps/embed/v1/place?key='+encodeURIComponent(mapsKey)+'&amp;q='+encodeURIComponent(name+', Hà Nội, Việt Nam')+'"></iframe>'
}
function localGuide(id){
 const areas=zones[id]||[]
 if(!areas.length)return ''
 const counts=areas.map(z=>pageMeta?(pageMeta.zones[id+'|'+z]||0):people.filter(p=>p.area===id&&p.extra?.zone===z).length)
 return '<section class="nearby"><h3>Phố và khu dân cư</h3><div>'+areas.map((z,i)=>me&&counts[i]?btn('zoneSearch',z+' ('+counts[i]+')','outline',z):mapLink(z+', '+fields.area[1][id],z)).join('')+'</div></section>'
}
function districtButton(id,i){
 const count=me?areaCount(id):0
 const current=me?filter.area===String(id):tested&&choice.area===id
 const subtitle=count?count+' hồ sơ':landmarks[i]||guidesByArea[id][0]
 return `<button type="button" data-a="district" data-id="${id}" ${current?'aria-current="true"':''}>
 <span class="district">${localPhoto(i)}</span>
 <strong>${fields.area[1][id]}</strong><small>${subtitle}</small><span class="zoneLine">${zones[id].slice(0,2).join(", ")}</span></button>`
}
function findDistricts(input){
 const section=input.closest('.districts')
 const query=normalize(input.value.trim()).replace(/\s+/g,' ')
 const hits=section.querySelector('.cityHits')
 const matches=query?placeIds.flatMap((id,i)=>{
  const terms=[fields.area[1][id],landmarks[i],...zones[id]]
  return terms.some(term=>term&&normalize(term).includes(query))?[districtButton(id,i)]:[]
 }):[]
 section.classList.toggle('citySearching',!!query)
 hits.innerHTML=matches.join('')
 section.querySelector('.cityCount').textContent=!query?'':matches.length?matches.length+' khu vực phù hợp':'Chưa tìm thấy. Thử tên quận hoặc khu dân cư khác nhé.'
}
function districts(){
 return `<section class="districts" id="areas" aria-labelledby="areaTitle">
 <div class="cityHead"><div><h2 id="areaTitle">Khám phá Hà Nội</h2>
 <p>${me?'Tìm bạn ở ghép gần trường và xem tiện ích quanh nhà.':'Chọn khu vực để xem tiện ích, đường đến trường và ghép thử.'}</p>
 </div>${btn("campusMap",pin+" Bản đồ trường học","outline mapOpen")}</div>
 <section class="cityFind" aria-label="Tìm khu vực">
 <label>${icon('M16 16L21 21M18 10.5A7.5 7.5 0 1 1 3 10.5A7.5 7.5 0 1 1 18 10.5')}<input type="search" aria-label="Tìm theo quận, địa danh hoặc khu dân cư" placeholder="Tìm quận, địa danh, khu dân cư" autocomplete="off" maxlength="70"></label>
 <span role="status" class="cityCount"></span></section>
 ${btn('allAreas',icon('M3 4H9V10H3ZM15 4H21V10H15ZM3 14H9V20H3ZM15 14H21V20H15Z')+'<span><strong>Xem tất cả khu vực</strong><small>'+(me&&!paused&&!hiddenByAdmin?'Xem số lượng và hồ sơ từng khu vực':'Khám phá '+placeIds.length+' khu vực Hà Nội')+'</small></span>'+icon('M4 12H20M13 5L20 12L13 19'),'hnLaunch')}
 <div class="areaGrid cityHits"></div>
 <div class="areaGrid">${placeIds.slice(0,10).map(districtButton).join('')}</div>
 <details class="moreHanoi"><summary><span class="areaExpand">Hiện thêm ${placeIds.length-10} thẻ khu vực</span><span class="areaFold">Thu gọn danh sách</span>${icon('M6 9L12 15L18 9')}</summary><div class="areaGrid">${placeIds.slice(10).map((id,i)=>districtButton(id,i+10)).join('')}</div></details>
</section>`
}
function allAreas(){
 if(pageMeta)return loadPage(true,()=>allAreas())
 const owner=me?.id
 const allowed=()=>!!me&&me.id===owner&&!paused&&!hiddenByAdmin
 const arrow=icon('M9 5L16 12L9 19')
 const back=icon('M15 5L8 12L15 19')
 const names=fields.area[1]
 const regions=()=>placeIds.map((id,i)=>({id,i,name:names[id],count:0}))
 const counts=()=>{
  const rows=regions()
  if(allowed()){
   const byId=new Map(rows.map(r=>[r.id,r]))
   for(const p of people)if(byId.has(p.area)&&p.id!==owner)byId.get(p.area).count++
  }
  return rows
 }
 let query='',alpha=!allowed(),scroll=0
 function directory(focusId){
  const rows=counts()
  open('<section class="hnIndex"><h2>Tất cả khu vực</h2><p>'+(allowed()?'Chọn khu vực để xem những người đang tìm bạn ở ghép.':'Chọn khu vực để mở cẩm nang.'+(!me?' Đăng nhập để xem hồ sơ thành viên.':''))+'</p>'+
   '<label class="hnSearch">'+lens+'<input type="search" aria-label="Tìm khu vực" maxlength="70" placeholder="Tên khu vực hoặc địa danh" autocomplete="off"></label>'+
   '<div class="hnTools"><span role="status"></span>'+(allowed()?'<button type="button" class="hnSort"></button>':'')+'</div><div class="hnRows"></div></section>',false)
  const root=modal.querySelector('.hnIndex'),input=root.querySelector('input'),sort=root.querySelector('.hnSort'),list=root.querySelector('.hnRows')
  input.value=query
  function paint(){
   const term=normalize(query.trim()).replace(/\s+/g,' ')
   const visible=rows.filter(r=>[r.name,landmarks[r.i],...zones[r.id]].some(t=>t&&normalize(t).includes(term)))
   visible.sort((a,b)=>(alpha?0:b.count-a.count)||a.name.localeCompare(b.name,'vi'))
   root.querySelector('[role=status]').textContent=visible.length+' khu vực'
   if(sort)sort.textContent=alpha?'Ưu tiên nhiều hồ sơ':'Xếp theo tên'
   list.innerHTML=visible.map(r=>'<button type="button" class="hnRow" data-region="'+r.id+'"><span class="hnThumb">'+localPhoto(r.i)+'</span><span><strong>'+esc(r.name)+'</strong><small>'+esc(zones[r.id].slice(0,2).join(', '))+'</small></span>'+(allowed()?'<b class="'+(r.count?'':'hnZero')+'">'+r.count+' hồ sơ</b>':'')+arrow+'</button>').join('')||'<p>Không tìm thấy khu vực. Hãy thử tên khác.</p>'
  }
  input.oninput=()=>{query=input.value;paint()}
  if(sort)sort.onclick=()=>{alpha=!alpha;paint()}
  list.onclick=e=>{
   const b=e.target.closest('[data-region]')
   if(!b)return
   scroll=modal.scrollTop
   const id=+b.dataset.region
   if(allowed())members(id)
   else guide(id,()=>directory(id))
  }
  paint()
  if(focusId!=null){
   modal.scrollTop=scroll
   list.querySelector('[data-region="'+focusId+'"]')?.focus({preventScroll:true})
  }
 }
 function returnTo(root,label,fn){
  if(!root)return
  const b=document.createElement('button')
  b.type='button';b.className='hnBack';b.innerHTML=back+esc(label)
  b.onclick=fn;root.prepend(b)
 }
 function guide(id,fn){
  areaGuide(id)
  returnTo(modal.querySelector('.areaGuide'),'Quay lại',fn)
 }
 function members(id,index=0){
  if(!allowed())return modal.close()
  const group=people.filter(p=>p.area===id&&p.id!==owner)
  const size=8,pages=Math.max(1,Math.ceil(group.length/size))
  index=Math.max(0,Math.min(index,pages-1))
  const slice=group.slice(index*size,index*size+size)
  open('<section class="hnIndex"><h2>'+esc(names[id])+'</h2><div class="hnTools"><strong>'+group.length+' hồ sơ</strong><button type="button" class="hnGuide">Cẩm nang khu vực</button></div>'+
   (group.length?slice.map((p,i)=>'<button type="button" class="hnRow" data-person="'+i+'">'+portrait(p)+'<span><strong>'+esc(p.name)+', '+esc(String(p.age))+'</strong><small>'+esc(moneyRange(p))+'</small></span>'+arrow+'</button>').join(''):'<p>Chưa có hồ sơ hiển thị ở đây. Bạn có thể xem cẩm nang hoặc chọn khu vực khác.</p>')+
   (pages>1?'<div class="hnPager"><button type="button" '+(!index?'disabled':'')+'>Trước</button><span>'+(index+1)+' / '+pages+'</span><button type="button" '+(index===pages-1?'disabled':'')+'>Sau</button></div>':'')+'</section>',false)
  const root=modal.querySelector('.hnIndex')
  returnTo(root,'Tất cả khu vực',()=>directory(id))
  root.querySelector('.hnGuide').onclick=()=>guide(id,()=>members(id,index))
  root.querySelectorAll('.hnPager button').forEach((b,i)=>b.onclick=()=>members(id,index+(i?1:-1)))
  root.querySelectorAll('[data-person]').forEach(b=>b.onclick=()=>{
   const p=slice[+b.dataset.person]
   if(!allowed()||!people.some(x=>x.id===p.id&&x.area===id))return members(id,index)
   const y=modal.scrollTop
   detail(p.id)
   returnTo(modal.querySelector('.profileSheet'),names[id],()=>{members(id,index);modal.scrollTop=y})
  })
 }
 directory()
}
function chooseDistrict(id){
 if(modal.open)modal.close()
 if(!me){
  const form=$('#fast')
  if(!trialMode&&form){
   for(const key of ['budget','sleep'])if(form.elements[key].value!=='')choice[key]=+form.elements[key].value
  }
  runSearch({area:id})
  $('#examples h2').textContent='Ghép thử tại '+fields.area[1][id]
  return
 }
 const draft=queryDraft()
 if(draft.error){note(draft.error);$('#phrase').focus();return}
 quickResults({...draft.criteria,area:id})
 $('.matches').scrollIntoView({block:'start',behavior:reduceMotion()?'instant':'smooth'})
}
const perks=[
 ['3 tiêu chí','Ghép thử','Chọn khu vực, ngân sách mỗi tháng và giờ ngủ. Điểm ghép thử giúp bạn so sánh với bốn hồ sơ mẫu. Khi đăng nhập, điểm được tính theo thông tin chi tiết của cả hai người.'],
 ['4 thói quen','Nếp sống','Bạn có thể chọn giờ ngủ, mức độ dọn dẹp, tần suất mời khách và thói quen nuôi thú cưng. Với từng mục, hãy đặt khoảng bạn chấp nhận và mức độ quan trọng.'],
 [prompts.length+' tình huống','Hiểu nhau hơn','Các câu hỏi tùy chọn giúp hai bạn biết nên trao đổi điều gì, từ cách chia hóa đơn tới việc giữ yên tĩnh. Bạn có thể trả lời dần khi sửa hồ sơ.'],
 ['Hai chiều','Kết nối','Chỉ khi hai bên cùng đồng ý, cuộc trò chuyện mới mở. Điểm tương thích không xác minh danh tính. Hãy gặp ở nơi công cộng và không chuyển cọc cho người lạ.']
]
function benefits(){
 return '<section class="why" data-art-wait><h2>Vì sao chọn RoommateMatch?</h2><div>'+perks.map(([value,label],i)=>btn('perk','<strong>'+value+'</strong><small>'+label+'</small><i aria-hidden="true"></i><span class="pkPlay" aria-hidden="true">'+icon('M8 5L19 12L8 19Z')+'</span>','perk p'+i,i)).join('')+'</div></section>'
}
function perkScene(k,n){
 const night=k===2||k===1&&n===0
 const person=(x,shirt,hair,flip=false)=>`<g transform="translate(${x} 0) scale(${flip?-1:1} 1)">
 <path fill="#264754" d="M-15 114h30l7 29h-12l-9-16-4 16h-12z"/>
 <path fill="${shirt}" d="M-21 119q-5-38 20-38t23 38Z"/>
 <path d="M-11 98q7 18 30 6" stroke="#ffc69a" stroke-width="8" fill="none" stroke-linecap="round"/>
 <g class="pkNod"><circle cy="68" r="19" fill="${hair}"/><rect x="-13" y="56" width="30" height="31" rx="14" fill="#ffcc9f"/>
 <path fill="${hair}" d="M-16 72Q-20 39 8 51Q22 54 18 65L6 59Q2 69-16 72"/>
 <circle cx="1" cy="70" r="1.5"/><circle cx="12" cy="70" r="1.5"/><path d="M4 76q3 4 7 0" fill="none" stroke="#813629" stroke-width="1.6" stroke-linecap="round"/></g></g>`
 const cat='<g fill="#e89043"><path d="M235 135q-15-25 4-33v-11l9 7 10-7v13q9 10-1 15l4 16z"/><path d="M238 132q-19 3-15-14" stroke="#e89043" stroke-width="6" fill="none"/><path d="M239 109h3m8 0h3" stroke="#482b21" stroke-width="3"/></g>'
 const badge=k===0?['1/3','2/3','3/3'][n]:k===1?['23:00','09:00','16:00','17:00'][n]:k===2?['22:35','22:35','22:35','22:30'][n]:['1/2','2/2','0/2'][n]
 return `<svg aria-hidden="true" viewBox="0 0 340 158" class="pkView">
 <rect width="340" height="158" fill="${night?'#243d57':'#f8e5c4'}"/>
 <rect y="123" width="340" height="35" fill="${night?'#965f53':'#e0a272'}"/>
 <rect x="15" y="14" width="90" height="88" rx="9" fill="${night?'#415578':'#91cfce'}" stroke="#fff4d8" stroke-width="5"/>
 <circle class="pkPop" cx="43" cy="39" r="14" fill="#ffe595"/>${night?'<circle cx="49" cy="34" r="13" fill="#415578"/>':''}
 <path fill="${night?'#20374c':'#669999'}" d="M18 99V72h17V60h18v22h11V50h19v17h19v32z"/>
 <path stroke="#fff4d8" stroke-width="4" d="M60 15v87M16 65h88"/>
 <ellipse cx="175" cy="143" rx="100" ry="10" fill="#f6d3a3"/>
 <rect x="80" y="76" width="174" height="54" rx="18" fill="#126561"/>
 <rect x="72" y="107" width="190" height="30" rx="11" fill="#21897e"/>
 <path d="M287 127h27l4-26h-35z" fill="#cb6841"/><path d="M299 102q-37-10-28-30 17 3 28 30Q283 51 306 51q10 14-7 51 10-33 30-29-4 25-30 29" fill="#398369"/>
 <g class="pkPop"><rect x="250" y="12" width="76" height="28" rx="14" fill="#fffdf5"/><text x="288" y="31" font-size="15" font-weight="700" text-anchor="middle" fill="#075548">${badge}</text></g>
 ${person(121,'#f88251','#31354a')}${person(213,'#ffd16f','#52382e',true)}
 ${k===1&&n===3?cat:''}
 ${k===1&&n===2?person(45,'#93bd9a','#302633'):''}
 ${k===1&&n===1?'<path class="pkPop" fill="#fff" d="M65 88l4 13 12 4-12 4-4 13-4-13-12-4 12-4zM252 54l3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/>':''}
 ${k===0?'<path class="pkPath" d="M121 39Q167 0 213 39" fill="none" stroke="#197769" stroke-width="3" stroke-linecap="round"/>':''}
 ${k===3&&n===0?'<g class="pkSend"><rect x="149" y="37" width="37" height="25" rx="5" fill="white"/><path d="M151 40l16 12 17-12" stroke="#00796c" stroke-width="3" fill="none"/></g>':''}
 ${k===3&&n===1||k===0&&n===2?'<path class="pkPop" fill="#e85241" d="M167 58C129 34 159 20 167 35C176 20 205 34 167 58"/>':''}
 ${k===2?'<g class="pkPop" fill="white"><path d="M132 17h67q8 0 8 8v13q0 8-8 8h-42l-12 9v-9h-13q-8 0-8-8V25q0-8 8-8"/><path d="M149 32h1m15 0h1m15 0h1" stroke="#006859" stroke-width="6" stroke-linecap="round"/></g>':''}
 </svg>`
}
function livingStories(root,first){
 const stories=[
 ['Họp nhóm','22:30',first[0],'Mai mình thi ca đầu. Mình tắt đèn nghỉ trước nhé?',first[1],first[2]],
 ['Điều hòa','21:00','Bạn thấy nóng, An lại dễ bị lạnh. Hai bạn sẽ thử cách nào?','Mình lạnh quá, tăng nhiệt độ lên chút được không?',
 ['Chỉnh hướng gió','Hẹn giờ tắt','Dùng quạt riêng'],
 [['Đổi hướng gió','Hướng cửa gió ra xa giường An. Sau 15 phút, hỏi xem cả hai đã dễ chịu chưa.'],['Thử trong một giờ','Cùng chọn nhiệt độ và hẹn giờ tắt. Nếu vẫn nóng, bàn lại trước khi ngủ.'],['Làm mát góc của bạn','Đặt quạt nhỏ bên bàn học và kiểm tra xem tiếng quạt có làm An khó ngủ không.']]],
 ['Tiền điện','19:30','Hóa đơn điện là 360.000 ₫. Bạn ở đủ 30 ngày, An ở 15 ngày. Bạn đề xuất cách chia nào?','Nửa tháng mình về quê, lần này mình chia thế nào nhỉ?',
 ['Chia đều','Theo ngày ở','Tách phí chung'],
 [['Mỗi người 180.000 ₫','Cách này dễ tính. Hãy hỏi An có đồng ý trả ngang nhau cho tháng vắng nhà dài ngày không.'],['Bạn 240.000 ₫, An 120.000 ₫','Bạn ở gấp đôi số ngày của An nên trả hai phần, An trả một phần. Đây là ước tính theo ngày ở.'],['Bạn 225.000 ₫, An 135.000 ₫','Giả sử tủ lạnh dùng hết 90.000 ₫ và hai bạn chia đều khoản này. Phần 270.000 ₫ còn lại chia theo ngày ở.']]],
 ['Việc bếp','20:15','An vừa nấu bữa tối, còn bạn sắp đến giờ học. Bồn rửa vẫn đầy bát.','Mình cần dùng bồn rửa để chuẩn bị đồ ăn sáng mai.',
 ['Chia việc ngay','Hẹn giờ rửa','Đổi ca'],
 [['Cùng làm trong 10 phút','Bạn rửa bát, An lau bàn. Nếu chưa xong, bạn nhận phần còn lại sau buổi học.'],['Hẹn cụ thể lúc 22h','Dọn thức ăn thừa, ngâm nồi và để trống một bên bồn. Hỏi An xem giờ đó có quá muộn không.'],['Đổi một việc tương đương','An rửa bát tối nay. Bạn nhận cả phần nấu và dọn bếp vào tối mai nếu An đồng ý.']]],
 ['Về muộn','23:45','Bạn vừa tan ca. An đã ngủ và cửa phòng thường phát ra tiếng động lớn.','Mai mình dậy sớm, lúc về bạn giúp mình giữ yên tĩnh nhé.',
 ['Chuẩn bị chìa khóa','Bật đèn nhỏ','Thống nhất giờ'],
 [['Mở cửa nhẹ nhàng','Lấy sẵn chìa khóa trước khi đến cửa, giữ tay nắm khi đóng và kiểm tra khóa sau khi vào.'],['Giữ ánh sáng vừa đủ','Dùng đèn lối đi để cất đồ, tránh chiếu vào giường An và chuẩn bị sẵn quần áo từ chiều.'],['Hẹn nhau từ trước','Chia sẻ lịch tan ca, thống nhất cách báo khi về muộn và cách liên lạc nếu quên chìa khóa.']]]
 ]
 let step=0
 const controls=root.querySelector('.pkOptions'),answer=root.querySelector('.pkAnswer')
 const bar=document.createElement('div')
 bar.className='pkStories'
 bar.innerHTML='<button type="button" aria-label="Tình huống trước">'+icon('M15 5L8 12L15 19')+'</button><strong aria-live="polite"></strong><button type="button" aria-label="Tình huống tiếp theo">'+icon('M9 5L16 12L9 19')+'</button>'
 root.querySelector('.pkScene').before(bar)
 function render(){
  const [topic,time,prompt,line,choices,results]=stories[step]
  bar.querySelector('strong').textContent=topic+' ('+(step+1)+'/'+stories.length+')'
  root.querySelector('.pkPrompt').textContent=prompt
  controls.innerHTML=choices.map(t=>'<button type="button" aria-pressed="false">'+t+'</button>').join('')
  const update=n=>{
   const [title,copy]=n===3?['An nhắn lúc '+time,'“'+line+'”']:results[n]
   showPerkArt(root,2,n,step,choices[n]||time)
   answer.innerHTML='<strong>'+title+'</strong><p>'+copy+'</p>'
   Array.from(controls.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)))
  }
  Array.from(controls.children).forEach((b,i)=>b.onclick=()=>update(i))
  update(3)
 }
 Array.from(bar.querySelectorAll('button')).forEach((b,i)=>b.onclick=()=>{
  step=(step+(i?1:-1)+stories.length)%stories.length
  render()
 })
 render()
}
function showPerkArt(root,k,n,story=0,tag=''){
 const stage=root.querySelector('.pkScene')
 const id=story?11+story:[[16,16,16],[8,4,5,6],[9,10,11,3],[1,2,0]][k][n]
 const caption=tag||[['1/3 tiêu chí','2/3 tiêu chí','3/3 tiêu chí'],['23:00','09:00','16:00','17:00'],['Giảm tiếng ồn','Đổi không gian','Đổi lịch họp','22:30'],['Đã gửi lời mời','Đã kết nối','Chưa kết nối']][k][n]
 const success=k===3&&n===1||k===0&&n===2
 const symbol=success?'M12 21L4 13C-3 6 6-1 12 6C18-1 27 6 20 13Z':k===3&&n===0?'M2 6H22V19H2ZM2 6L12 14L22 6':k===3?'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10':k===0?'M4 12L10 18L21 6':'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 6V12L16 14'
 const pic=new Image()
 pic.alt=''
 pic.decoding='async'
 stage.pending=pic
 stage.removeAttribute('aria-label')
 function draw(){
  if(!stage.isConnected||stage.pending!==pic)return
  const label=document.createElement('span')
  label.className='pkTag'
  label.innerHTML=icon(symbol)+caption
  const fx=document.createElement('div')
  fx.className='pkFX'
  fx.setAttribute('aria-hidden','true')
  if(story&&n!==3){
   const marks=['','M3 8H16Q22 8 19 4M5 12H21M3 16H14Q20 16 17 20','M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 6V18M15 9H10Q7 12 11 12H13Q17 12 14 15H9','M12 2Q10 10 3 12Q10 14 12 22Q14 14 21 12Q14 10 12 2Z','M20 15A9 9 0 1 1 9 4Q6 16 20 15']
   fx.classList.add('pkReaction','pkReact'+story)
   fx.innerHTML=icon(marks[story])
  }
  if(success)fx.innerHTML='<i></i>'.repeat(8)
  if(k===3&&n===0)fx.innerHTML=icon(symbol)
  stage.removeAttribute('aria-label');stage.replaceChildren(pic,label,fx)
 }
 function fallback(){
  if(stage.isConnected&&stage.pending===pic){stage.removeAttribute('aria-label');stage.innerHTML=story?'<div class="pkPlain">'+tag+'</div>':perkScene(k,n)}
 }
 pic.onload=draw
 pic.onerror=fallback
 pic.src='/perks-v2/'+id+'.webp'
 if(!stage.firstChild)stage.setAttribute('aria-label','Đang tải minh họa')
 const current=stage.querySelector('.pkTag')
 if(current)current.textContent=caption
 setTimeout(()=>{if(stage.pending===pic&&!pic.complete)fallback()},650)
}
function playPerk(root,k){
 const demos=[
  ['Bạn và An cùng tìm phòng ở Hà Đông. An dự tính 2 triệu mỗi tháng và ngủ lúc 23h. Chọn phương án của bạn.',
   ['1,5 triệu, ngủ 22h','2 triệu, ngủ 22h','2 triệu, ngủ 23h'],
   [['Trùng khu vực','Hai bạn còn khác ngân sách và giờ ngủ.'],['Trùng hai tiêu chí','Cùng khu vực và ngân sách. Hãy bàn thêm về giờ tắt đèn.'],['Trùng cả ba tiêu chí','Đây là số lựa chọn giống nhau trong ví dụ. Điểm ghép thực tế còn xét thông tin của cả hai.']]],
  ['Chọn một thói quen để xem hai bạn có thể thỏa thuận thế nào.',
   ['Giờ ngủ','Dọn dẹp','Đón khách','Thú cưng'],
   [['23h tắt đèn chung','Một người học khuya có thể dùng đèn bàn và đeo tai nghe.'],['Sáng thứ Bảy cùng dọn','Một người lau sàn, một người dọn bếp. Tuần sau đổi việc.'],['Hẹn trước khi mời bạn','Báo nhau trước một ngày và thống nhất giờ khách ra về.'],['Có thêm một chú mèo','Hỏi trước về dị ứng và thống nhất ai dọn khay cát mỗi ngày.']]],
  ['An cần ngủ sớm để mai đi thi. Bạn vẫn còn một cuộc họp nhóm. Bạn sẽ làm gì?',
   ['Đeo tai nghe','Đổi chỗ họp','Hẹn họp lại'],
   [['Vẫn còn tiếng nói','An có thể nghe thấy bạn phát biểu. Thử nhắn trong nhóm nếu chỉ cần nghe.'],['Giữ phòng yên tĩnh','Bạn chuyển đến khu sinh hoạt chung và nhắn An giờ mình về.'],['Thống nhất giờ khác','Bạn hỏi cả nhóm có thể chuyển sang sáng mai và gửi phần việc trước.']]],
  ['Thử xem khi nào cuộc trò chuyện giữa bạn và An được mở.',
   ['Bạn gửi lời mời','An đồng ý','Làm lại'],
   [['Chờ An phản hồi','Bạn đã đồng ý kết nối. Tin nhắn vẫn đóng cho đến khi An đồng ý.'],['Hai bạn có thể trò chuyện','“Chào An, cuối tuần mình gặp nhau ở quán cà phê gần trường nhé?”'],['Chưa có lời mời','Chọn “Bạn gửi lời mời” để bắt đầu mô phỏng.']]]
 ]
 const [prompt,choices,results]=demos[k]
 root.classList.add('pkMode'+k)
 if(k===2)return livingStories(root,demos[k])
 root.querySelector('.pkPrompt').textContent=prompt
 const controls=root.querySelector('.pkOptions')
 controls.innerHTML=choices.map(label=>'<button type="button">'+label+'</button>').join('')
 function select(n){
  const [title,copy]=results[n]
  showPerkArt(root,k,n)
  root.querySelector('.pkAnswer').innerHTML='<strong>'+title+'</strong><p>'+copy+'</p>'
  Array.from(controls.children).forEach((b,i)=>{
   b.setAttribute('aria-pressed',String(i===n&&!(k===3&&n===2)))
   b.classList.toggle('pkNext',k===3&&(n===2&&i===0||n===0&&i===1))
   if(k===3)b.disabled=i===1&&n===2||i===0&&n===1
  })
 }
 Array.from(controls.children).forEach((b,i)=>b.onclick=()=>select(i))
 select(k===3?2:0)
}
function benefitInfo(index){
 const [value,label,info]=perks[index]
 const [action,text]=index===2?['topics','Thử một câu hỏi']:index===3?['safety','Xem hướng dẫn an toàn']:me?['edit','Chỉnh sửa hồ sơ']:index===0?['startTrial','Ghép thử ngay']:['join','Tạo hồ sơ']
 open('<section class="pkDemo"><h2>'+label+'</h2><div class="pkScene"></div><p class="pkPrompt"></p><div class="pkOptions"></div><div class="pkAnswer" role="status" aria-atomic="true"></div><details><summary>Thông tin chi tiết</summary><p>'+info+'</p></details>'+(index===3?'<small>Hẹn gặp ở nơi công cộng. Không chuyển cọc cho người lạ.</small>':'')+btn(action,text,'primary')+'</section>',false)
 modal.querySelector('.dialogBar').insertAdjacentHTML('afterbegin','<b>Tình huống mô phỏng</b>')
 playPerk(modal.querySelector('.pkDemo'),index)
}
// Keep the search and account flows independent of the optional photo deck.
const moveSizes='(max-width: 760px) 86vw, (max-width: 1250px) 43vw, 570px';
const moveSources='/first-day-640.webp 640w, /first-day-1200.webp 1200w';
const homeScenes=[
 ['first-day-1200','Hai bạn sinh viên cùng mở đồ và sắp xếp cây xanh trong phòng mới','Ngày đầu về nhà mới','50% 36%'],
 ['hanoi-move','Hai người bạn trò chuyện bên cửa sổ','Góc chung cho cả hai','50% 43%'],
 ['editorial-room','Phòng hai giường đón ánh sáng tự nhiên','Mỗi người một góc riêng','50% 55%'],
 ['editorial-evening','Góc học tập bên cửa sổ lúc tối','Một khoảng lặng để học','50% 52%'],
 ['editorial-meet','Hai người trò chuyện tại quán cà phê','Buổi hẹn đầu ở quán quen','50% 44%']
];
let sceneIndex=0;
function sceneImage(i){
 const [file,alt,,position]=homeScenes[i];
 return '<img alt="'+alt+'" '+(i===0?'sizes="'+moveSizes+'" srcset="'+moveSources+'" ':'')+'src="/'+file+'.webp" draggable="false" fetchpriority="high" style="object-position:'+position+'">';
}
const inviteKinds={friends:'Bạn bè',campus:'Nhóm trường',housing:'Nhóm tìm trọ'}
const campaignText={
 vietnext:'Bạn ngủ sớm, bạn cùng phòng lại học khuya? Thử 4 tình huống để xem hai người có thể thống nhất cách sống chung ra sao.',
 student_hub:'Từ lịch học đến tiền phòng, tìm người có thể chia sẻ chi phí và tôn trọng giờ nghỉ của bạn.',
 ptit:'Tìm bạn ở ghép gần PTIT Hà Đông. So sánh ngân sách, giờ học và giờ nghỉ trước khi hẹn xem phòng.',
 housing:'Bạn có phòng trống hay muốn cùng thuê? So sánh chi phí và thói quen trước khi hẹn xem phòng.'
}
const campaignTag=(new URLSearchParams(location.search).get('utm_campaign')||'').trim().toLowerCase()
const campaignIntro=Object.hasOwn(campaignText,campaignTag)?campaignText[campaignTag]:''
function safeBrowserLink(){
 const url=new URL('/',location.origin),params=new URLSearchParams(location.search)
 for(const [k,allowed] of Object.entries({utm_campaign:['vietnext','student_hub','housing','ptit'],utm_source:['facebook','zalo','messenger','instagram','tiktok','google','youtube','threads','email','qr'],via:Object.keys(inviteKinds),channel:['facebook','zalo','messenger']})){
  const value=(params.get(k)||'').trim().toLowerCase()
  if(allowed.includes(value))url.searchParams.set(k,value)
 }
 if(url.searchParams.has('via')&&invitedDistrict!=='')url.searchParams.set('district',invitedDistrict)
 return url.href
}
const via=new URLSearchParams(location.search).get('via')
const invitePlatform=value=>['facebook','zalo','messenger'].includes(value)?value:''
const inviteChannel=invitePlatform(new URLSearchParams(location.search).get('channel'))
const inviteKind=Object.prototype.hasOwnProperty.call(inviteKinds,via||'')?via:''
const inviteLine={friends:'Cùng thử 4 tình huống ở ghép để xem mình hợp nhau ở điểm nào nhé!',campus:'Bạn đang tìm người ở ghép gần trường tại Hà Nội? Tạo hồ sơ miễn phí và tìm bạn cùng khu vực, hợp giờ giấc.',housing:'Đang có phòng trống hay cần người cùng thuê tại Hà Nội? Tìm bạn theo khu vực, ngân sách và nếp sống trên RoommateMatch.'}
function invitationArea(value){
 if(typeof value!=='string'||!/^(0|[1-9]\d?)$/.test(value))return ''
 return fields.area[1][+value]!=null?value:''
}
const invitedDistrict=inviteKind?invitationArea(new URLSearchParams(location.search).get('district')):''
function inviteURL(kind,district){
 return location.origin+'/?via='+kind+(invitationArea(district)!==''?'&district='+district:'')
}
function updateInvitation(field){
 const dialog=field.closest('.inviteKit')
 if(!dialog)return
 const kind=dialog.dataset.kind
 const district=invitationArea(field.value)
 const input=dialog.querySelector('input[readonly]')
 const platform=invitePlatform(dialog.querySelector('#invitePlatform').value)
 input.value=inviteURL(kind,district)+(platform?'&channel='+platform:'')
 const msg=dialog.querySelector('textarea')
 if(msg.value===msg.defaultValue){
  const wording=(district!==''?'Tìm bạn ở ghép tại '+fields.area[1][district]+'. ':'')+inviteLine[kind]
  msg.defaultValue=wording
  msg.value=wording
 }
}
function inviteKit(kind='friends'){
 if(!Object.prototype.hasOwnProperty.call(inviteKinds,kind))return
 const url=inviteURL(kind,'')
 open('<section class="inviteKit" data-kind="'+kind+'"><h2>Mời bạn tìm người ở ghép</h2><p>Chọn nơi bạn muốn chia sẻ để soạn lời mời.</p><div class="viaButtons">'+Object.entries(inviteKinds).map(([k,v])=>btn('viaPick',v,k===kind?'primary':'outline',k)).join('')+'</div><label>Nền tảng chia sẻ<select id="invitePlatform"><option value="">Không gắn nhãn</option><option value="facebook">Facebook</option><option value="zalo">Zalo</option><option value="messenger">Messenger</option></select></label><label>Khu vực mời (tùy chọn)<select id="inviteDistrict"><option value="">Toàn Hà Nội</option>'+opts(fields.area[1],-1)+'</select></label><label>Lời mời<textarea maxlength="400" rows="4">'+esc(inviteLine[kind])+'</textarea></label><label>Đường dẫn<input readonly value="'+esc(url)+'"></label><small>Link gồm loại lời mời và các nhãn nền tảng, khu vực bạn chọn. Không kèm tên, ảnh hay địa chỉ cụ thể.</small><div class="viaButtons">'+(navigator.share?btn('sendLink','Chia sẻ','primary'):'')+btn('copyPost','Sao chép cả bài','primary')+btn('copyLink','Chép link','outline')+'</div></section>',false)
}
function mast(){
 const [,,caption]=homeScenes[sceneIndex];
 return `<section class="rmIntro haHero" aria-labelledby="rmHeadline">
 <div class="rmSpread">
 <div class="rmCopy">
 <div class="rmCity">${pin} Hà Nội <span></span> ${!me&&inviteKind?(invitedDistrict!==''?'Ở ghép tại '+esc(fields.area[1][invitedDistrict]):'Lời mời ở ghép'):'Tìm bạn ở ghép'}</div>

 <h1 id="rmHeadline">Tìm bạn ở ghép<br><em>hợp nếp sống<svg viewBox="0 0 310 20" aria-hidden="true" preserveAspectRatio="none"><path d="M4 15 Q142 -4 304 10 Q228 10 196 17" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/></svg></em></h1>
 <p>${me?'Tìm người cùng khu vực, vừa ngân sách và hợp với giờ giấc sinh hoạt của bạn.':campaignIntro|| (inviteKind?inviteLine[inviteKind]:'Cùng tầm giá, liệu có hợp giờ giấc? So sánh khu vực, ngân sách và thói quen trước khi hẹn xem phòng.')}</p>
 <div class="rmActions">${me?btn('exploreNow','Tìm bạn ngay '+icon('M4 12H20M13 5L20 12L13 19'),'primary')+btn('share',glyph.share+' Mời bạn bè','rmAlt'):campaignTag==='vietnext'?btn('previewFit','Thử độ hợp gu','primary')+btn('join','Tạo hồ sơ','rmAlt'):inviteKind||campaignIntro?btn('join','Tạo hồ sơ miễn phí','primary')+btn('previewFit','Thử độ hợp gu','rmAlt'):btn('exploreNow',lens+' Tìm nhanh','primary')+btn('previewFit','Thử độ hợp gu','rmAlt')}</div>
 <button type="button" data-a="market55" style="display:inline-flex;align-items:center;min-height:44px;gap:8px;color:#e1fff4;background:transparent;border:0;font-weight:650;padding:8px 0;font-size:15px">${pin} Tìm phòng tại Hà Nội</button>
 </div>
 <div class="rmDeck" role="group" aria-label="Những góc ở ghép minh họa">
 <div class="rmPicture">${sceneImage(sceneIndex)}</div>
 <svg class="rmSun" viewBox="0 0 90 90" aria-hidden="true"><path d="M43 15V4M65 23L73 13M74 43L86 42M67 64L77 72M45 75L46 86M24 67L15 76M15 46L4 47M22 24L12 16" stroke="#ffac50" stroke-width="6" stroke-linecap="round"/><circle cx="44" cy="45" r="24" fill="#ffbf5a"/><path d="M35 43v-4m17 4v-4m-16 11q8 10 16-1" stroke="#56381a" fill="none" stroke-width="3" stroke-linecap="round"/></svg>
 <div class="rmCaption" aria-live="polite" aria-atomic="true"><small>0${sceneIndex+1} / 0${homeScenes.length}</small> ${caption}</div>
 <div class="rmArrows"><button type="button" data-scene="-1" aria-label="Ảnh trước">${icon('M15 5L8 12L15 19')}</button><button type="button" data-scene="1" aria-label="Ảnh tiếp theo">${icon('M9 5L16 12L9 19')}</button></div>
 </div></div></section>`
}
async function turnScene(deck,step){
 const box=deck.querySelector('.rmPicture');
 const next=(Number(deck.dataset.requested??sceneIndex)+step+homeScenes.length)%homeScenes.length;
 deck.dataset.requested=String(next);
 const seq=deck.dataset.seq=String(Number(deck.dataset.seq||0)+1);
 const img=new Image();
 img.alt=homeScenes[next][1];
 img.draggable=false;
 img.style.objectPosition=homeScenes[next][3];
 if(next===0){img.sizes=moveSizes;img.srcset=moveSources}
 img.src='/'+homeScenes[next][0]+'.webp';
 try{
  if(img.decode)await img.decode();
  else await new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail;if(img.complete&&img.naturalWidth)ok()});
 }catch{
  if(deck.isConnected&&deck.dataset.seq===seq)note('Chưa tải được ảnh này. Bạn có thể chuyển sang ảnh khác.');
  return;
 }
 if(!deck.isConnected||deck.dataset.seq!==seq)return;
 const old=box.lastElementChild;
 sceneIndex=next;
 box.replaceChildren(old,img);
 deck.querySelector('.rmCaption').innerHTML='<small>0'+(next+1)+' / 0'+homeScenes.length+'</small> '+homeScenes[next][2];
 if(!reduceMotion()&&img.animate){
  const fx=img.animate([{opacity:0,transform:'translateX('+step*5+'%) scale(1.05)'},{opacity:1,transform:'none'}],{duration:380,easing:'cubic-bezier(.2,.72,.18,1)'});
  fx.finished.then(()=>old.remove(),()=>old.remove());
 }else old.remove();
}
document.addEventListener('click',e=>{
 const button=e.target.closest('.rmDeck [data-scene]');
 if(button)turnScene(button.closest('.rmDeck'),Number(button.dataset.scene));
});
let swipeStart;
document.addEventListener('pointerdown',e=>{
 const deck=e.target.closest('.rmDeck');
 if(!deck||!e.isPrimary||e.target.closest('button'))return;
 swipeStart={deck,x:e.clientX,y:e.clientY,id:e.pointerId};
 deck.setPointerCapture?.(e.pointerId);
});
document.addEventListener('pointercancel',()=>{swipeStart=null});
document.addEventListener('pointerup',e=>{
 if(!swipeStart||swipeStart.id!==e.pointerId)return;
 const {deck,x,y}=swipeStart;swipeStart=null;
 const dx=e.clientX-x;
 if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(e.clientY-y)*1.5)turnScene(deck,dx<0?1:-1);
});
function moveGuide(){
 const steps=[
 ['Trước khi xem phòng','Hỏi rõ chi phí mỗi tháng','Hai người thuê phòng 4 triệu, chia đều thì mỗi người trả 2 triệu tiền nhà. Hãy cộng thêm điện, nước, mạng và phí gửi xe để biết số tiền thực trả.','bill','Thử chia chi phí'],
 ['Khi gặp nhau','Thử nói về một ngày bình thường','“Mình thường học đến 11 giờ tối. Nếu bạn ngủ sớm, mình dùng đèn bàn và tai nghe thì có ổn không?” Hỏi thêm về lịch dọn phòng, khách ghé chơi và đồ dùng chung.','topics','Xem gợi ý trò chuyện'],
 ['Trước khi chuyển vào','Cùng kiểm tra và ghi lại','Thử khóa cửa, vòi nước, ổ điện và đường thoát hiểm. Chụp lại hiện trạng phòng, chỉ số điện nước và ghi rõ cách chia tiền cọc. Nếu còn điểm chưa rõ, hãy hỏi lại trước khi chuyển tiền.','safety','Xem lưu ý an toàn']
 ];
 return `<section class="rmGuide" aria-labelledby="guideTitle"><div class="rmArt"><small>SỔ TAY Ở GHÉP</small><h2 id="guideTitle">Từ buổi gặp đầu<br>đến ngày dọn vào</h2>
 <svg viewBox="0 0 480 172" fill="none" aria-hidden="true">
 <circle cx="335" cy="79" r="62" fill="#ffb365"/>
 <path fill="#a0d8bf" d="M0 64h30v20h33V33h42v65h33V74h30v36h74V88h46V45h22v56h47V61h48V24h17v63h58v85H0z"/>
 <path fill="#4f9f86" d="M0 114q80-28 206 4t274-14v68H0z"/>
 <g stroke="#123f39" stroke-width="3" stroke-linejoin="round">
 <path fill="#ffdb94" d="M60 162V82h104v80M164 160V44h70v116M234 160v-55h75v55"/>
 <path fill="#fff8df" d="M76 96h24v28H76zM122 96h24v28h-24zM179 58h40v25h-40zM179 104h40v24h-40zM247 116h42v22h-42z"/>
 <path fill="#ef805a" d="M48 82l35-25h64l21 25zM151 44l34-23h33l26 23zM230 105l24-20h44l20 20z"/>
 <path d="M164 88h70m-70 8h70m-53-8v8m18-8v8m18-8v8m-130 38v28m103 0v-20h18v20"/>
 <path fill="#216659" d="M345 129q-44 3-25-33-4-22 15-28 10-37 35-9 23-1 19 29 32 39-8 46z"/>
 <path d="M355 160V90m0 27 17-17m-17 29-18-18M18 160h447M260 26q7-3 14 6 2-10 12-10M300 12q8-2 11 5 4-8 11-7" stroke-linecap="round"/>
 </g></svg></div>
 <div class="rmSteps">${steps.map(([when,title,copy,action,label],i)=>`<details ${i===0?'open':''}><summary><span>0${i+1}</span><div><small>${when}</small><strong>${title}</strong></div></summary><div><p>${copy}</p>${btn(action,label+icon('M5 19L19 5M6 5H19V18'),'rmLink')}</div></details>`).join('')}</div></section>`;
}
function homeTools(){
 const options=[
  ['poster','Tạo poster','Tìm bạn ở ghép','<rect x="6" y="4" width="28" height="32" rx="5" fill="#fee5ca"/><circle cx="15" cy="13" r="3" fill="#ff9569"/><path fill="#8edabf" d="M9 27l7-7 5 4 5-8 5 11z"/><path d="M12 31h14"/>'],
  ['bill','Chia tiền nhà','Ước tính phần mỗi người','<rect x="8" y="3" width="26" height="34" rx="5" fill="#fff3cf"/><rect x="13" y="8" width="16" height="7" rx="1" fill="#ffbf6e"/><path d="M14 21h2m5 0h2m5 0h1m-15 6h2m5 0h2m5 0v4m-15 1h2m5 0h2"/>'],
  ['campusMap','Bản đồ trường','So sánh đường đến lớp','<path fill="#bde8d0" d="M3 10l11-4 12 5 11-4v24l-11 4-12-5-11 4z"/><path d="M14 7v23m12 5V12"/><path fill="#ff966b" d="M19 12a8 8 0 1 1 16 0q0 5-8 14-8-9-8-14z"/><circle fill="white" cx="27" cy="12" r="3"/>'],
  ['guide','Sổ tay ở ghép','Chuẩn bị trước khi dọn vào','<path fill="#fff" d="M3 6q10-2 17 3 7-5 17-3v27q-10-2-17 3-7-5-17-3z"/><path d="M20 9v26M8 14l7 1m-7 5 7 1m-7 5 7 1"/><path fill="#bdaaff" d="M25 7V20l4-3 4 2V5z"/>']
 ];
 return '<div class="rmTools">'+options.map(([key,title,text,svg])=>{
 const label='<svg aria-hidden="true" viewBox="0 0 40 40" stroke="#13463c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none">'+svg+'</svg><span>'+title+'<small>'+text+'</small></span>';
 return key==='guide'?'<a href="#guideTitle">'+label+'</a>':btn(key,label);
 }).join('')+'</div>'+btn('rmMenu',lens+'Tìm nhanh tất cả tiện ích'+icon('M9 5L16 12L9 19'),'rmLaunch');
}
function siteEnd(){
 $('footer').innerHTML=`<div class="wrap footLead"><div><img src="/logo.svg" alt="" width="40" height="40"><strong>RoommateMatch</strong></div>${btn("topPage","Về đầu trang","topPage")}</div><div class="wrap footNav"><div><b>Hà Nội</b><p>Tìm bạn ở ghép tại Hà Nội</p><small>Dành cho người từ 18 tuổi</small>${me?btn('edit','Hồ sơ của tôi')+btn('account','Tài khoản'):''}</div>
 <div><b>Bắt đầu</b>${me?btn('discover','Khám phá')+btn('connections','Kết nối')+btn('inbox','Tin nhắn'):btn('how','Cách ghép đôi')+go}${btn('share','Mời bạn bè')}</div>
 <div><b>Tiện ích</b>${(me?btn('places','Khu vực'):'')+btn("campusMap","Bản đồ trường học")+btn(me?'living':'nest',"Sống chung")+btn('bill','Chia chi phí')+btn('topics','Gợi ý trò chuyện')}</div>
 <div><b>Hỗ trợ</b>${btn('rmMenu','Tìm nhanh tiện ích')+btn('help','Trung tâm trợ giúp')+btn('assistant','Trò chuyện với Homie AI')+btn('safety','An toàn và riêng tư')}</div></div><div class="wrap legalBar">${policyLink('dieu-khoan','Điều khoản sử dụng')+policyLink('rieng-tu','Chính sách quyền riêng tư')+policyLink('cookie','Cookie')+policyLink('an-toan','Khiếu nại')+(analyticsAvailable()?btn("analyticsPrefs","Tùy chọn thống kê"):"")}<small>Dự thảo</small></div>`
}
function mountHomie(){
 const dock=document.createElement('div')
 dock.className='miuDock'
 dock.innerHTML='<div class="miuNote" hidden><span></span><button aria-label="Tắt lời chào trong tab này" type="button">×</button></div><button class="launcher" data-a="assistant" type="button" aria-label="Trò chuyện với Homie AI" title="Trò chuyện với Homie AI"><img draggable="false" src="/muop.svg" alt=""><span>Homie AI</span></button>'
 document.body.append(dock)
 const face=dock.querySelector('.launcher'),bubble=dock.querySelector('.miuNote')
 const hide=()=>{bubble.hidden=true}
 let drag,skip=false,rest,muted=false,shown=0
 try{muted=sessionStorage.getItem('miu:quiet')==='1'}catch{}
 bubble.querySelector('button').onclick=()=>{
  hide();muted=true
  try{sessionStorage.setItem('miu:quiet','1')}catch{}
 }
 face.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  hide();skip=false
  drag={x:e.clientX,y:e.clientY}
  face.setPointerCapture(e.pointerId)
 }
 face.onpointermove=e=>{
  if(!drag||!e.isPrimary||(!skip&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7))return
  skip=true
  dock.style.removeProperty('--avoid')
  dock.classList.toggle('leftSide',e.clientX<innerWidth/2)
  dock.style.setProperty('--lift',Math.max(16,innerHeight-e.clientY-face.offsetHeight/2)+'px')
 }
 face.onlostpointercapture=()=>{drag=null}
 face.onclick=e=>{hide();if(skip&&e.detail){skip=false;e.stopPropagation()}}
 window.addEventListener('scroll',()=>{
  hide()
  if(!rest)dock.classList.add('moving')
  clearTimeout(rest);rest=setTimeout(()=>{dock.classList.remove('moving');rest=0;placeHomie()},220)
 },{passive:true})
 // Keep the floating control clear of page actions at rest.
 
 function placeHomie(){
  if(drag||dock.style.getPropertyValue('--lift'))return
  const page=!$('#market55')&&$('main')
  if(!page){dock.style.removeProperty('--avoid');return}
  if(modal.open||!dock.offsetWidth)return
  const rect=dock.getBoundingClientRect()
  const bottom=rect.bottom+(parseFloat(dock.style.getPropertyValue('--avoid'))||0)
  const targets=Array.from(document.querySelectorAll('main :is(button,a[href],input,summary,select,textarea),footer :is(button,a[href])'),el=>{
   const box=el.getBoundingClientRect()
   // Permit overlap with district artwork only, keeping every caption clear.
   const label=el.matches('[data-a=district]')&&el.querySelector('strong')
   return label?{width:box.width,left:box.left,right:box.right,top:label.getBoundingClientRect().top,bottom:box.bottom}:box
  })
   .filter(r=>r.width&&r.right>rect.left-6&&r.left<rect.right+6&&r.top<bottom+6)
   .sort((a,b)=>b.bottom-a.bottom)
  let y=bottom
  for(const r of targets){
   if(r.bottom<=y-rect.height-6)break
   if(r.top<y+6)y=r.top-16
  }
  dock.style.setProperty('--avoid',bottom-y<=Math.min(360,innerHeight*.48)?(bottom-y)+'px':'0px')
 }
 placeHomie()
 window.addEventListener('resize',placeHomie,{passive:true})
 modal.addEventListener('close',placeHomie)
 if(window.ResizeObserver)new ResizeObserver(placeHomie).observe(document.body)
 function greet(){
  if(muted||shown>=3)return
  if(!document.hidden&&!modal.open&&!rest&&!drag&&dock.offsetWidth&&!$('.mailbox')&&!$('#analyticsConsent')){
   const lines=[greeting,'Chưa gặp ai hợp cũng không sao. Cứ chọn theo nhịp của bạn nhé.','Một câu dễ mở lời hôm nay là “Cuối tuần bạn thích ở nhà hay đi chơi?”']
   bubble.querySelector('span').textContent=lines[shown++]
   bubble.hidden=false
   setTimeout(hide,6200)
  }
  setTimeout(greet,shown?210000:30000)
 }
 setTimeout(greet,10000)
}
function startByNeed(){
 const district=invitedDistrict!==''?' tại '+esc(fields.area[1][invitedDistrict]):' tại Hà Nội'
 return '<section class="rmNeed"><div><small>BẮT ĐẦU TÌM BẠN</small><h2>Bạn cần gì'+district+'?</h2><p>Chọn nhu cầu để bắt đầu hồ sơ. Bạn có thể sửa sau.</p></div><div>'+btn('needJoin',icon('M3 10L12 3L21 10V21H3ZM9 21V14H15V21')+'Có phòng trống','primary','ready')+btn('needJoin',icon('M16 16L22 22M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10')+'Cùng tìm phòng','outline','seeking')+'</div></section>'
}
// Share one observer for offscreen guest artwork, including subsequent filter changes.
let artObserver
function observeLandingArt(){
 artObserver?.disconnect()
 const sections=main.querySelectorAll('[data-art-wait]')
 const reveal=section=>section.removeAttribute('data-art-wait')
 if(!window.IntersectionObserver){sections.forEach(reveal);return}
 artObserver=new IntersectionObserver((entries,observer)=>{
   for(const row of entries)if(row.isIntersecting){
     reveal(row.target)
     observer.unobserve(row.target)
   }
 },{rootMargin:'420px 0px'})
 sections.forEach(el=>artObserver.observe(el))
}
function landing(){
 main.innerHTML=mast()+`<div class="wrap landing">${startByNeed()}${quickPanel()}<form id="try" ${trialMode?'':'hidden'}>${select("area", choice, false, pin) + select("budget", choice, false, wallet) + select("sleep", choice, false, moon)}
 <button class="primary">${icon("M17 17L22 22M19 11A8 8 0 1 1 3 11A8 8 0 1 1 19 11")} Ghép thử</button></form>
 <section id="examples" data-art-wait></section>${districts()}${weekBanner()}${homeTools()}
 ${spotlight()}${moveGuide()}${benefits()}</div>`
 $('.finder').append($('#try'))
 showExamples()
 observeLandingArt()
}
const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d')
function runSearch(criteria){
 signal("search",criteria)
 if(me){
   filter=criteria;filtersOpen=false;page='discover';render()
   scrollTo(0,0)
 }else{
   for(const [k,v] of Object.entries(criteria))choice[k]=+v
   sampleFilter={};trialMode=true;tested=true;landing();$('#examples').scrollIntoView()
 }
}
function assistant(){
 const town=fields.area[1][me?.area??choice.area]
 open(`<section id="muop"><div class="muHead"><img src="/muop.svg" alt=""><div><h2>Homie AI</h2><small>Trợ lý AI giúp bạn tìm người ở ghép phù hợp</small></div></div>
 <div class="thread" role="log" aria-label="Trao đổi với Homie AI"><p>${greeting}</p>
 <div class="quick">${['Tìm bạn ở '+town,'Cách tính điểm','Xem lời mời','Soạn lời chào','Chia chi phí','Gặp mặt an toàn'].map(t=>btn('quick',t)).join('')}</div></div>
 <form id="ask"><input aria-label="Trò chuyện với Homie AI" autocomplete="off" required maxlength="180" name="question" placeholder="Nhắn cho Homie…"><button aria-label="Gửi câu hỏi">${icon('M4 4L22 12L4 20L7 12ZM7 12H21')}</button></form></section>`,false)
}
function respond(text){
 signal("assistant")
 const q=normalize(text),thread=$('.thread')
 const action=(a,t,id='')=>btn('muAction',t,'',a+':'+id)
 let area=fields.area[1].findIndex(v=>q.includes(normalize(v)))
 let price=q.match(/(\d+(?:[.,]\d+)?)\s*(?:trieu|tr|cu)|(?:duoi|<=?|toi da)\s*(\d+(?:[.,]\d+)?)/)
 const units=Number((price?.[1]||price?.[2]||'0').replace(',','.'))*2
 const budget=me&&/duoi|<(?![=])/.test(q)?Math.ceil(units)-2:Math.floor(units)-1
 let answer
 if(/soan|loi chao|mo loi|bat chuyen/.test(q)){
 const draft='Chào bạn! Mình đang tìm bạn ở ghép tại '+fields.area[1][me?.area??choice.area]+'. Bạn dự định chuyển vào khi nào và thường sinh hoạt theo lịch nào nhỉ?'
 answer='<textarea aria-label="Bản nháp lời chào" rows="4">'+draft+'</textarea>'+action('copy','Sao chép lời chào')
 }else if(/an toan|gap mat|lua dao|chuyen tien/.test(q))answer=guides[5][1]
 else if(/diem|tuong thich|cach ghep/.test(q))answer='Điểm càng cao, nếp sống càng gần nhau. Bản ghép thử chỉ dùng khu vực, ngân sách và giờ ngủ. '+guides[1][1]+action('help','Tìm hiểu thêm')
 else if(/chia|chi phi|tinh tien/.test(q))answer='Nhập tiền nhà, điện nước và số người để chia đều chi phí mỗi tháng.'+action('bill','Tính chi phí')
 else if(/loi moi|luot moi|ket noi|da luu|nhan tin/.test(q))answer=me?'Bạn có '+people.filter(p=>p.received&&!p.sent).length+' lời mời mới và '+people.filter(p=>p.saved).length+' hồ sơ đã lưu.'+action('connections','Xem kết nối'):'Đăng nhập để xem lời mời và trò chuyện với người đã kết nối.'+action('login','Đăng nhập')
 else if(/an ho so|rieng tu/.test(q))answer=guides[3][1]+' '+guides[4][1]
 else if(/ho so|dang ky/.test(q))answer=me?'Bạn có thể sửa thông tin, ảnh và thói quen ở đây.'+action('edit','Sửa hồ sơ'):'Tạo hồ sơ để xem thành viên thật và so sánh nếp sống.'+action('join','Tạo hồ sơ')
 else if(price&&(budget<0||budget>23))answer='Bạn có thể chọn từ 0,5 đến 12 triệu đồng mỗi tháng, theo từng mức 500 nghìn.'
 else if(area>=0||price||/tim ban/.test(q)){
 const criteria={}
 if(area>=0)criteria.area=String(area)
 if(price)criteria.budget=String(budget)
 const description=[area>=0?fields.area[1][area]:'',price?(me?'tối đa ':'')+fields.budget[1][budget]:''].filter(Boolean).join(', ')
 answer=me?(!(pageMeta?.all??people.length)?'Chưa có thành viên khác để ghép. Bạn có thể mời bạn bè cùng tham gia.'+action('share','Mời bạn bè'):'Tìm trong '+people.length+' hồ sơ đang hiển thị'+(description?' với lựa chọn '+description:'')+'?'+action('search','Xem kết quả',encodeURIComponent(JSON.stringify(criteria)))):'Ghép thử với 4 hồ sơ minh họa, dùng '+(description||'lựa chọn hiện tại')+'. Các mục còn lại giữ theo trang chủ.'+action('search','Ghép thử',encodeURIComponent(JSON.stringify(criteria)))
 }else answer='Mình hỗ trợ tìm theo khu vực ở Hà Nội và ngân sách, giải thích điểm hoặc soạn lời chào. Bạn thử “Hà Đông 2,5 triệu” nhé!'+action('help','Mở trợ giúp')
 thread.insertAdjacentHTML('beforeend','<p class="mine">'+esc(text)+'</p><div class="reply">'+answer+'</div>')
 thread.scrollTop=thread.scrollHeight
}
let cached56
async function notice56(){
 if(!me||location.hash==='#tim-phong'||!main||main.querySelector('.reminder56'))return
 const user=me,owner=draftKey
 try{
  if(!cached56||cached56.user!==user||Date.now()-cached56.at>120000)cached56={user,at:Date.now(),p:fetch('/api/pilot',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'roomMarket'}),signal:deadline(9000)}).then(r=>r.ok?r.json():null)}
  const d=await cached56.p
  if(!d?.logged||me!==user||draftKey!==owner||main.querySelector('.reminder56')||location.hash==='#tim-phong'||!user.hostOnly&&page!=='discover')return
  const lines=[],n=d.visits.reduce((s,t)=>s+(t.unread||0),0),wait=d.visits.filter(t=>t.state==='waiting'&&t.incoming).length
  const next=d.visits.filter(t=>t.state==='accepted'&&t.when>d.now&&t.when<=d.now+86400000).sort((a,b)=>a.when-b.when)[0]
  if(next)lines.push('Xem phòng lúc '+new Date(next.when).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'}))
  if(n)lines.push(n+' tin mới')
  if(wait)lines.push(wait+' yêu cầu xem phòng')
  const pending=d.visits.filter(t=>t.state==='visited'&&!t.choice).length
  if(pending)lines.push(pending+' lịch chưa cập nhật kết quả thuê')
  if(lines.length)main.insertAdjacentHTML('afterbegin','<div class="reminder56 wrap" style="padding:12px 18px">'+btn('calendar55',lines.join(' · '),'outline')+'</div>')
 }catch{}
}

function render() {
 if(me&&!me.hostOnly&&page==='discover')queueMicrotask(notice56)
 if(location.hash==='#tim-phong')return browse55()
 if(me?.hostOnly){hostHome54();notice56();return}
 analyticsScreen(me?page:"home")
 siteEnd()
  header.innerHTML = `<nav><button data-a="home" class="brand"><img src="/logo.svg" alt="">Roommate<span>Match</span></button>
 ${
   me
     ? `<div class="tabs">${btn("discover", icon(tabPaths.discover)+"Khám phá", page === "discover" ? "active" : "")}${btn("connections", "Kết nối" + (people.some((p) => p.received && !p.sent) ?  " ("+people.filter(p=>p.received&&!p.sent).length+")" : ""), page === "connections" ? "active" : "")}${btn("inbox","Tin nhắn",page==="inbox"?"active":"")}${btn("places",pin+"Khu vực",page==="places"?"active":"")}${btn("living","Sống chung",page==="living"?"active":"")}${btn("edit", portrait(me)+"Hồ sơ", page === "edit" ? "active" : "")}</div><button type="button" class="mobileMe" aria-label="Hồ sơ của tôi" data-a="edit" ${page==='edit'?'aria-current="page"':''}>${portrait(me)}</button><button type="button" data-a="account" aria-label="Tài khoản" class="acct">${icon("M3 6H21M3 12H21M3 18H21")}<span>Tài khoản</span></button>`
     : btn("how", "Cách ghép đôi", "wide") + btn("help","Trợ giúp","wide") + btn("login", "Đăng nhập") + go
 }</nav>`;
  header.querySelector('.tabs .active')?.setAttribute('aria-current','page')
  counters()
  if (me) {
    dashboard()
    const tab=header.querySelector('.tabs .active')
    if(tab)tab.parentElement.scrollLeft=tab.offsetLeft-tab.parentElement.offsetLeft-(tab.parentElement.clientWidth-tab.clientWidth)/2
    return
  }
 stopAreaMap()
 landing()
}
import {connectionIndex,reasonsFor} from './connections.js'
const hubNames={linked:'Đã kết nối',incoming:'Lời mời đến',outgoing:'Đã gửi',new:'Chưa kết nối',saved:'Đã lưu',suggested:'Gợi ý cho bạn'}
const hubEmpty={linked:'Chưa có kết nối hai chiều',incoming:'Không có lời mời đang chờ',outgoing:'Không có lời mời đang chờ',new:'Chưa có hồ sơ mới',saved:'Bạn chưa lưu hồ sơ nào',suggested:'Chưa có gợi ý phù hợp'}
let hubTab='', hubQuery='', hubLimit=8, hubOwner, hubIndex
function pendingStay(n){
 const s=n?.stay
 return s?.day&&!s.mine.some(x=>x.day===s.day)?s.day:0
}
function stepHint(p){
 const n=p.note||{},day=pendingStay(n)
 if(day)return btn('nest','Chia sẻ sau '+day+' ngày','stepHint',p.id)
 if(n.livingTogether||n.moved)return btn('nest',n.livingTogether?'Mở sổ chung':'Xem xác nhận ở chung','stepHint',p.id)
 const draft=unsent.get(p.id)?.trim()
 const [title]=nextTogether(p)
 return btn('goStep',esc(draft?'Tiếp tục bản nháp':title)+'','stepHint',p.id)
}
function stayPanel(n){
 const s=n.stay
 if(!s)return ''
 const current=s.mine.find(r=>r.day===s.day)
 const opt=(x,i)=>'<option value="'+i+'">'+x+'</option>'
 const reasons=['Không gian hoặc tiện nghi','Chi phí','Thói quen sinh hoạt','Thay đổi kế hoạch','Khác hoặc không muốn nêu']
 const history=s.mine.map(r=>'<p>Ngày '+r.day+' · '+(r.still?'Còn ở cùng':'Đã dừng')+' · '+r.score+'/5 '+btn('nestErase','Xóa phản hồi','outline',r.day)+'</p>').join('')
 return '<section class="stayBox"><small>CHỈ BẠN XEM CÂU TRẢ LỜI CỦA MÌNH</small>'+history+
 (s.day?'<details '+(current?'':'open')+'><summary>'+(current?'Sửa phản hồi':'Ở cùng nhau thế nào')+' sau '+s.day+' ngày'+(current?'':'?')+'</summary>'+
 '<p>Tính từ khi cả hai xác nhận. Bạn có thể bỏ qua. Quản trị viên xem số lượt và kết quả tổng hợp khi đủ mẫu.</p>'+
 '<label>Hai bạn còn ở chung không?<select id="stillHere"><option value="">Chọn tình trạng</option><option value="yes" '+(current?'selected':'')+'>Vẫn ở chung</option><option value="no">Đã ngừng ở chung</option></select></label>'+
 '<div id="stayWhy" hidden><label>Lý do chính<select id="whyEnd">'+reasons.map(opt).join('')+'</select></label><p>Khi lưu, bạn sẽ rút xác nhận ở chung. Người kia thấy trạng thái thay đổi. Xóa phản hồi sau đó sẽ không tự xác nhận lại.</p></div>'+
 '<label>Mức độ hài lòng<select id="stayRate"><option value="">Chọn điểm</option>'+['Rất không hài lòng','Không hài lòng','Bình thường','Hài lòng','Rất hài lòng'].map((x,i)=>'<option value="'+(i+1)+'" '+(current?.score===i+1?'selected':'')+'>'+(i+1)+' · '+x+'</option>').join('')+'</select></label>'+
 btn('nestStay','Lưu phản hồi','primary',s.day)+'</details>':'')+'</section>'
}


function hubRow(p){
 const m=hubIndex.scores.get(p.id),linked=paired(p),pending=p.sent||p.received
 const status=linked?'Đã kết nối':p.received?'Đã gửi lời mời cho bạn':p.sent?'Đang chờ phản hồi':'Chưa kết nối'
 const action=linked?btn('talk','Nhắn tin'+countBadge(unread(p)),'primary',p.id):
  pending?'':limitedFor(p)||!m.canInvite||me.extra?.hidden?btn('inviteWhy','Vì sao chưa thể mời?','inviteWhy',p.id):btn('cardInvite',m.eligible?'Gửi lời mời':'Xem và kết nối','primary',p.id)
 const why=hubTab==='suggested'?'<p class="whyMatch">'+esc(reasonsFor(me,p,m))+'</p>':''
 return '<article class="hubRow">'+btn('detail',portrait(p),'hubPhoto',p.id).replace('<button ','<button aria-label="Xem '+esc(p.name)+'" ')+
 '<div class="hubInfo"><h3>'+esc(p.name)+', '+p.age+'</h3><div class="hubMeta">'+zoneLabel(p)+fields.area[1][p.area]+'</div><strong>'+moneyRange(p)+'</strong>'+roomLine(p)+why+(linked?stepHint(p):"")+
 (m.reasons.length&&!linked?'<small>'+esc(m.reasons[0])+'</small>':'')+'</div>'+
 '<div class="hubScore" style="--fit:'+Math.min(100,Math.max(0,m.score))+'%" data-band="'+scoreBand(m.score)+'"><b>'+m.score+'%</b><span>tương thích</span></div>'+
 '<div class="hubFoot"><span>'+status+'</span>'+btn('detail','Xem hồ sơ','outline hubDetail',p.id)+action+'</div></article>'
}
function hubResults(){
 const list=hubIndex.groups[hubTab],q=normalize(hubQuery.trim())
 const terms=q.split(/\s+/)
 const rows=q?list.filter(p=>{
   const searchable=normalize([p.name,fields.area[1][p.area],p.extra?.zone,schoolName(p.extra?.school)].join(' '))
   return terms.every(word=>searchable.includes(word))
 }):list
 const intro=hubTab==='suggested'?'<p class="hubIntro">'+(hubIndex.model?'AI trên thiết bị xếp hạng theo điểm ghép và phản hồi của bạn trong phiên này.':'Xếp theo mức phù hợp hai chiều. AI cá nhân hóa khi đủ phản hồi thích và không thích trong phiên này.')+'</p>':''
 const resultCount=q?'<p class="hubIntro" role="status">'+rows.length+' trong '+list.length+' hồ sơ phù hợp với tìm kiếm</p>':''
 return intro+resultCount+(rows.length?rows.slice(0,hubLimit).map(hubRow).join('')+(rows.length>hubLimit?btn('hubMore','Xem thêm ('+(rows.length-hubLimit)+')','outline hubMore'):''):
 '<div class="hubBlank"><h3>'+(q?'Không tìm thấy hồ sơ':hubEmpty[hubTab])+'</h3>'+(q?'<p>Thử rút gọn tên hoặc chỉ nhập khu vực và tên trường.</p>'+btn('hubClear','Xóa tìm kiếm','outline'):btn('browse','Khám phá hồ sơ','outline'))+'</div>')
}
function hubPanel(){
 const {groups,model,scores}=hubIndex
 const preview=hubTab==='new'?[]:groups.suggested.filter(p=>hubTab!=='saved'||!p.saved).slice(0,3)
 const sidebar=hubTab==='suggested'||!preview.length?'':'<aside class="hubSide"><h2>Gợi ý cho bạn</h2><p>'+(model?'AI học từ phản hồi trong phiên này':'Dựa trên tiêu chí của hai bạn')+'</p>'+
 preview.map(p=>btn('detail',portrait(p)+'<span>'+esc(p.name)+'<small>'+esc(reasonsFor(me,p,scores.get(p.id)))+'</small><span class="pickDetail">Xem hồ sơ</span></span><b data-band="'+scoreBand(scores.get(p.id).score)+'">'+scores.get(p.id).score+'%</b>','hubPick',p.id)).join('')+btn('hubTab','Xem gợi ý','outline','suggested')+'</aside>'
 return memberTitle('people','Kết nối',groups.linked.length+' bạn đã kết nối, '+groups.incoming.length+' lời mời đến',btn('browse','Khám phá hồ sơ','primary'))+'<div class="hubNav" role="group" aria-label="Nhóm hồ sơ">'+
 Object.keys(hubNames).map(k=>'<button type="button" data-a="hubTab" data-id="'+k+'" aria-pressed="'+(hubTab===k)+'">'+hubNames[k]+' <b>'+groups[k].length+'</b></button>').join('')+'</div>'+
 '<div class="hubLayout'+(sidebar?' hasSide':'')+'"><section class="hubMain"><div class="hubSearch">'+lens+'<input id="hubSearch" type="search" aria-label="Tìm trong nhóm" maxlength="90" placeholder="Tìm tên, khu vực, trường" value="'+esc(hubQuery)+'"></div>'+
 (hubTab==='saved'&&groups.saved.length>=2?btn('versus','So sánh hồ sơ đã lưu','outline'):'')+'<div id="hubResults">'+hubResults()+'</div></section>'+sidebar+'</div>'
}
function connectionsPage(){
 if(hubOwner!==draftKey){hubOwner=draftKey;hubTab='';hubQuery='';hubLimit=8}
 hubIndex=connectionIndex(people,match,votes,me.extra?.hidden)
 hubIndex.source=people
 const g=hubIndex.groups
 if(!hubTab)hubTab=g.incoming.length?'incoming':g.linked.length?'linked':g.saved.length?'saved':g.outgoing.length?'outgoing':g.suggested.length?'suggested':'new'
 const focused=document.activeElement?.id==='hubSearch'
 const cursor=focused?document.activeElement.selectionStart:0
 main.innerHTML='<div class="wrap hub">'+hubPanel()+'</div>'
 if(focused){$('#hubSearch').focus({preventScroll:true});$('#hubSearch').setSelectionRange(cursor,cursor)}
}

function dashboard() {
 if(location.hash==='#tim-phong')return
 stopAreaMap()
 if(hiddenByAdmin&&page!=='edit'){
 main.innerHTML='<div class="wrap panel"><h2>Hồ sơ đang được quản trị viên ẩn</h2><p>Tạm dừng kết nối và trò chuyện. Bạn vẫn có thể sửa hồ sơ hoặc yêu cầu xem xét.</p>'+btn('edit','Sửa hồ sơ','primary')+policyLink('an-toan','Yêu cầu xem xét')+'</div>'
 return
 }
 if(page==="inbox"&&!paused)return inbox()
 pageBusy++;main.removeAttribute('aria-busy')
 fullView=false
 if(pagedAvailable&&!paused&&['discover','connections','places'].includes(page)&&loadedKey!==JSON.stringify(pageSpec()))return loadPage()
 if(page==='places'){main.innerHTML='<div class="wrap panel rmPlaces">'+districts()+'</div>';return}
 if(page==='living'){main.innerHTML='<div class="wrap panel rmLiving">'+livingTools()+weekBanner()+labCard()+toolbox()+stories()+'</div>';return}
  if (page === "edit") {
    main.innerHTML =
      '<div class="wrap rmProfile">'+memberTitle('profile','Hồ sơ của bạn',paused?'Bạn đang tạm dừng ghép đôi.':'Đã trả lời '+countAnswers(me)+' / '+prompts.length+' tình huống sống chung.',btn('jumpProfile','Chỉnh sửa','primary','edit')+btn('jumpProfile','Bảo mật','outline','security'))+profileProgress(true)+'<div class="profilePage"><aside>'+ownerSummary()+'</aside><div><h2>Chỉnh sửa hồ sơ</h2>'+ form("edit") + settings() + "</div></div></div>";
    $("#edit").dataset.version=String(profileVersion);
    bindDraft($("#edit"),draftKey,changePhoto);setupPocket($("#edit"));
    return;
  }
  if(paused){
    main.innerHTML='<div class="wrap panel discovery"><div class="noResults">'+shield+'<h2>Bạn đã dừng ghép đôi</h2><p>Hồ sơ và tin nhắn đang được ẩn với mọi thành viên.</p>'+btn('privacy','Quản lý quyền riêng tư','primary')+'</div>'+mySummary()+toolbox()+'</div>'
    return
  }
  if(page==="connections")return connectionsPage()
  if(pageMeta){
   const byId=new Map(people.map(p=>[p.id,p]))
   return discover(pageMeta.ids.map(id=>byId.get(id)).filter(Boolean),match,null)
  }
  const {list,score,model}=rankedProfiles(people,filter,sortBy)
  discover(list,score,model)
}
const glyph={
  sleep:moon,clean:icon('M10 3Q10 11 2 12Q10 13 10 21Q11 13 19 12Q11 11 10 3ZM19 2V8M16 5H22'),
  guests:icon('M15 21V18Q15 14 9 14T3 18V21M13 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0M17 4Q22 7 17 10M18 14Q22 15 22 20'),
  pets:icon('M5 17Q12 3 19 17Q21 23 12 20Q3 23 5 17ZM4 9v1M9 4v2M15 4v2M20 9v1'),
  calendar:icon('M4 5H20V21H4ZM4 10H20M8 3V7M16 3V7'),
  share:icon('M12 15V2M7 7L12 2L17 7M5 11H3V21H21V11H19'),
  chat:icon('M3 5Q3 3 5 3H19Q21 3 21 5V15Q21 17 19 17H10L4 21V17H3ZM8 8H16M8 12H13'),
  book:icon('M12 6Q8 3 2 5V19Q8 17 12 20Q16 17 22 19V5Q16 3 12 6V20'),
  adjust:icon('M3 7H7M11 7H21M3 17H13M17 17H21M11 7A2 2 0 1 1 7 7A2 2 0 0 1 11 7M17 17A2 2 0 1 1 13 17A2 2 0 0 1 17 17')
}
const moneyRange=p=> {
 const min=p.extra?.min, price=fields.budget[1][p.budget]
 return min==null?'Tối đa '+price:min===p.budget?price:fields.budget[1][min].split(' ')[0]+' đến '+price
}
const countAnswers=p=>Object.keys(p.extra?.answers||{}).length
function passport(p,own=false){
 const x=defaults(p)
 return `<article class="passport">
 <div class="identity">${portrait(p)}<div class="identityDetails"><h3>${esc(p.name)}, ${p.age}</h3><div class="identityMeta"><span>${pin}${zoneLabel(p)}${fields.area[1][p.area]}, Hà Nội</span>${genders[p.gender]?'<span class="identityGender">'+genders[p.gender]+'</span>':''}</div></div></div>
 <div class="passBody">${posted(p,true)}
 ${p.bio?'<p class="about">'+esc(p.bio)+'</p>':''}
 <div class="facts"><span>${wallet}${moneyRange(p)}</span><span>${glyph.calendar}${x.move?'Từ '+esc(x.move.split('-').reverse().join('/')):'Ngày chuyển linh hoạt'}</span></div>
 ${[schoolName(x.school),x.hometown?'Quê ở '+x.hometown:''].filter(Boolean).map(v=>'<span class="tag">'+esc(v)+'</span>').join('')}
 ${own&&p.room?roomSummary(p,true):roomLine(p,own)}${own?'':'<h4 class="rmHabits">Nếp sống hằng ngày</h4>'}<div class="traits">${Object.entries(habits).map(([k,[title,labels]])=>`<div>${glyph[k]}<div><small>${title}</small><strong>${labels[x.habits[k]-1]}</strong></div></div>`).join('')}</div>
 ${own?`<div class="answerCount">Đã trả lời ${countAnswers(p)} trên ${prompts.length} tình huống<progress max="${prompts.length}" value="${countAnswers(p)}"></progress></div>`:''}
 </div></article>`
}
function mySummary(){
 return `<section class="summary">${portrait(me)}<div><small>Hồ sơ của bạn</small><h3>${esc(me.name)}, ${me.age}</h3><div class="facts"><span>${pin}${fields.area[1][me.area]}</span><span>${wallet}${moneyRange(me)}</span></div></div>${btn('preview','Xem hồ sơ','outline')}</section>`
}
const guides=[
 ['Tìm nhanh hiểu những từ nào?', 'Bạn có thể nhập không dấu, kết hợp khu vực, giới tính, tuổi, ngân sách, giờ ngủ và thói quen. Ví dụ “nữ Cầu Giấy dưới 3 triệu không hút thuốc”. Dùng “tên Nam” để tìm theo từ khóa. Với thành viên, thử thêm tên trường, quê quán, thú cưng hoặc 70%, 80%, 90% để lọc theo điểm tối thiểu. Bộ lọc trường và quê chỉ khớp với thông tin thành viên đã chọn.'],
 ['Ngân sách trong Tìm nhanh được hiểu thế nào?', 'Tìm nhanh so sánh mức tối đa ghi trên hồ sơ. “3tr” có nghĩa là đến 3 triệu, “dưới 3tr” loại mức 3 triệu. Các mức cách nhau 500 nghìn đồng. Điều kiện ghép đôi được xem xét riêng theo khoảng ngân sách hai bên.'],
 ['Làm sao để có thêm gợi ý?', 'Chọn Xóa bộ lọc để xem tất cả thành viên đang hiển thị. Nếu chưa có ai, bạn có thể gửi đường dẫn trang chủ cho bạn bè.'],
 ['Vì sao điểm cao nhưng chưa thể gửi lời mời?', 'Điểm tổng thể hiện mức tương đồng. Lựa chọn người ở cùng, hút thuốc và thú cưng có thể giới hạn lời mời. Khác khu vực, ngày chuyển hoặc ngân sách vẫn có thể trao đổi. Xem lý do trong hồ sơ của người đó.'],
 ['Khi nào có thể nhắn tin?', 'Gửi lời mời từ hồ sơ bạn quan tâm. Khi đối phương đồng ý, mở Kết nối và chọn người đó để nhắn tin. Dùng Tải tin mới để xem phản hồi.'],
 ['Tôi có thể tạm ẩn hồ sơ không?', 'Vào Hồ sơ, chọn Chỉnh sửa hồ sơ. Ở bước Xem lại, mở Quyền hiển thị hồ sơ, bật Tạm ẩn rồi lưu thay đổi. Những người đã kết nối vẫn có thể trò chuyện với bạn.'],
 ['Ai nhìn thấy thông tin của tôi?', 'Thành viên đăng nhập có thể xem hồ sơ đang hiển thị và lựa chọn sinh hoạt. Tránh đăng địa chỉ cụ thể, giấy tờ tùy thân và số điện thoại lên hồ sơ.'],
 ['Gặp mặt lần đầu cần lưu ý gì?', 'Hẹn ở nơi công cộng, báo cho người thân và tự xác minh thông tin trước khi quyết định ở chung. Không chuyển tiền chỉ vì điểm tương thích cao. Bạn có thể chặn từ hồ sơ.']
]
const storyData=[
 ['Trước khi dọn vào','Hai người, một ngân sách','Ngoài tiền nhà, hãy tính cả điện, nước và những khoản dùng chung. Thử chia tiền theo số người để biết mỗi tháng bạn cần dành bao nhiêu.','bill','Thử chia chi phí','/editorial-budget.webp'],
 ['Lần đầu trò chuyện','Buổi tối của bạn thế nào?','Một người cần yên tĩnh từ 22 giờ, người kia thường gọi điện muộn. Hãy hỏi nhau về một ngày điển hình rồi thống nhất khung giờ nghỉ.','topics','Chọn câu hỏi mở lời','/editorial-evening.webp'],
 ['Hẹn gặp lần đầu','Chọn một nơi đông người','Hẹn gặp vào ban ngày và báo lịch cho người thân. Điểm tương thích không xác nhận danh tính, đừng gửi giấy tờ hoặc đặt cọc chỉ qua tin nhắn.','safety','Xem hướng dẫn an toàn','/editorial-meet.webp']
]
let storyIndex=0
function storyContent(){
 const [topic,title,description,task,link,img]=storyData[storyIndex]
 return `<div class="storyText"><small>${topic}</small><h2>${title}</h2><p>${description}</p>${btn(task,link)}</div><div class="storyPhoto s${storyIndex}"><img src="${img}" alt="" loading="lazy"></div>`
}
function stories(){
 return `<section class="stories" aria-label="Kinh nghiệm sống chung"><div aria-live="polite" class="editorial">${storyContent()}</div><div class="turn"><button type="button" aria-label="Bài trước" data-a="story" data-id="-1">Trước</button><span>${storyIndex+1} / 3</span><button type="button" aria-label="Bài sau" data-a="story" data-id="1">Sau</button></div></section>`
}
function turnStory(step){
 storyIndex=(storyIndex+step+storyData.length)%storyData.length
 $('.editorial').innerHTML=storyContent()
 $('.turn span').textContent=(storyIndex+1)+' / '+storyData.length
}
function labCard(){
 return '<section class="labCard"><div><small>THỬ SỨC VỚI 4 TÌNH HUỐNG</small><h3>Nếu mình ở cùng nhau?</h3><p>Thử đổi ưu tiên khi chấm điểm, nhập vai hai người và soạn thỏa thuận từ lựa chọn của bạn.</p>'+'<div class="duoActions">'+btn('livingDuo','Chơi trên hai máy'+countBadge(duoCount()))+btn('livingLab','Thử trên một máy')+'</div>'+'</div><div class="llWindow" aria-hidden="true"><i></i><i></i><i></i></div></section>'
}
function duoCount(){return people.filter(p=>paired(p)&&p.duo&&!p.duo.done&&p.duo.until>Date.now()+clockOffset).length}
async function launchLab(id,remote=false){
 if(!me||paused)return note('Cần hồ sơ đang hoạt động để thử sống chung.')
 const owner=me.id
 open('<section class="livingLab"><p>Đang mở mô phỏng…</p></section>',false)
 const root=modal.querySelector('.livingLab')
 modal.addEventListener('close',()=>root.remove(),{once:true})
 try{
  const mode=remote?await import('./living-duo.js'):await import('./living-lab.js')
  if(!modal.open||!root.isConnected||me?.id!==owner)return
  const peers=people.filter(paired).sort((a,b)=>Number(b.id===id)-Number(a.id===id))
  function save(person,lines){
   const p=people.find(x=>x.id===person.id&&paired(x))
   if(!p||me?.id!==owner||paused)return 'Kết nối đã thay đổi. Hãy kiểm tra lại trước khi thêm nháp.'
   if((p.note?.version||0)!==(person.note?.version||0))return 'Có thỏa thuận mới. Hãy xem lại trước khi thêm nội dung.'
   const key=p.id+':'+(p.note?.version||0)
   const old=drafts.get(key)??p.note?.text??''
   const next=[old,...lines.filter(s=>!old.includes(s))].filter(Boolean).join('\n')
   if(next.length>1800)return 'Nháp vượt 1.800 ký tự. Bản cũ vẫn được giữ nguyên.'
   drafts.set(key,next)
   room(p.id,true)
   $('#agreement textarea')?.focus()
  }
  if(remote){
   const send=async payload=>{
    if(!me||me.id!==owner||paused)throw Error('Phiên đăng nhập đã đổi.')
    await request('duo',payload)
    counters()
   }
   mode.duoPanel({root,peers:()=>people.filter(paired),escape:esc,stamp,now:()=>Date.now()+clockOffset,send,draft:save,refresh:async()=>{
    if(!await pollMail(false,true))throw Error('Chưa cập nhật được.')
   }})
  }else mode.startLab({root,peers,score:match,escape:esc,save})

 }catch{if(root.isConnected)root.textContent='Chưa mở được mô phỏng. Hãy đóng và thử lại khi mạng ổn định.'}
}
function livingTools(){
 const peers=people.filter(paired)
 const tasks=peers.flatMap(p=>p.note?.tasks||[])
 const done=tasks.filter(t=>t.done).length
 const review=peers.filter(p=>p.note?.version&&!p.note.mine&&!p.note.both).length
 const dues=peers.reduce((n,p)=>n+(p.note?.ledger||[]).filter(e=>!e.confirmed&&e.by===p.id).length,0)
 const tools=[
  ['nest',glyph.clean,'Việc nhà',tasks.length?'Đã xong '+done+' / '+tasks.length+' việc':'Phân công và hẹn ngày hoàn thành'],
  ['nestRules',glyph.book,'Thỏa thuận',review?review+' bản chờ bạn xác nhận':'Thống nhất giờ nghỉ và việc chung'],
  ['nestLedger',wallet,'Sổ chi chung',dues?dues+' khoản chờ bạn xác nhận':'Ghi chi phí và theo dõi số dư']
 ]
 return livingBanner()+'<div class="livingTools">'+tools.map(([a,g,t,d],i)=>btn(a,g+'<b>'+t+'</b><small>'+d+'</small>'+(i===0&&tasks.length?'<progress aria-label="Việc đã xong" value="'+done+'" max="'+tasks.length+'"></progress>':''))).join('')+'</div>'
}
function toolbox(){
 return `<section class="toolbox"><h2>Cẩm nang ở ghép</h2><div>${[['topics',glyph.chat,'Gợi ý trò chuyện','Chọn câu hỏi để hiểu nhau hơn'],['help',glyph.book,'Trung tâm trợ giúp','Tìm hiểu cách ghép và kết nối']].map(([key,image,title,desc])=>btn(key,'<i>'+image+'</i><span><strong>'+title+'</strong><small>'+desc+'</small></span><b aria-hidden="true"></b>')).join('')}</div></section>`
}
function prettyMoney(el){
 const digits=v=>v.replace(/[^0-9]/g,"")
 const before=digits(el.value.slice(0,el.selectionStart)).length
 const raw=digits(el.value)
 el.value=raw?Number(raw).toLocaleString("vi-VN"):""
 let pos=0
 while(pos<el.value.length&&digits(el.value.slice(0,pos)).length<before)pos++
 el.setSelectionRange(pos,pos)
 el.setCustomValidity(Number(raw)>100000000?"Tối đa 100.000.000 ₫":"")
}
function split(){
 const money=n=>Math.round(n).toLocaleString('vi-VN')+' ₫'
 const inputs=[...document.querySelectorAll('#costs input')],out=$('#estimate')
 if(!inputs.every(i=>i.value!==''&&i.checkValidity())){out.textContent='Kiểm tra số tiền và số người ở (2 đến 10).';return}
 const [rent,power,water,wifi,parking,other,deposit,n]=inputs.map(i=>Number(i.value.replaceAll('.','')))
 const total=rent+power+water+wifi+parking+other,each=total/n,delta=((me||choice).budget+1)*500000-each
 out.innerHTML=`<small>Mỗi người mỗi tháng</small><h3>${money(each)}</h3><p>${delta>=0?'Còn lại ':'Vượt '}${money(Math.abs(delta))} so với ngân sách</p>`+
 [['Tiền thuê',rent],['Điện, nước và mạng',power+water+wifi],['Gửi xe và khoản khác',parking+other],['Tổng cả phòng mỗi tháng',total],['Tiền cọc mỗi người',deposit/n],['Mỗi người cần khi dọn vào',(deposit+total)/n]].map(([l,v])=>'<div class="spread"><span>'+l+'</span><b>'+money(v)+'</b></div>').join('')
}
let topicIndex=0
function topic(){
 const q=prompts[topicIndex]
 $('#conversation').innerHTML='<small>'+esc(q.topic)+'</small><h3>'+esc(q.discussion)+'</h3>'
}
function showGuide(term=''){
 const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replaceAll('đ','d')
 $('#guide').innerHTML=guides.filter(g=>norm(g.join(' ')).includes(norm(term.trim()))).map(([title,answer])=>'<details><summary>'+title+'</summary><p>'+answer+'</p></details>').join('')||'Thử tìm “kết nối”, “điểm” hoặc “tạm ẩn”'
}
function openUtility(a){
 if(a==='preview')open(passport(me,true)+btn('edit','Chỉnh sửa hồ sơ','primary'))
 if(a==='help'){
 open('<h2>Trung tâm trợ giúp</h2><label>Tìm câu trả lời<input id="lookup" type="search" placeholder="Nhập từ khóa"></label><section id="guide"></section>')
 showGuide()
 }
 if(a==='topics'){
 open('<h2>Gợi ý trò chuyện</h2><section id="conversation"></section>'+btn('nextTopic','Câu tiếp theo','primary')+btn('copyTopic','Sao chép câu hỏi'))
 topicIndex=Math.floor(Date.now()/86400000)%prompts.length;topic()
 }
 if(a==='nextTopic'){topicIndex=(topicIndex+1)%prompts.length;topic()}
 if(a==='bill'){
 const peer=$('.nest')?.dataset.peer
 const back=peer?btn($('#expense')?'nestLedger':$('#agreement')?'nestRules':'nest','Trở về không gian chung','outline',peer):''
 open(`<section class="ledger">${back}<h2>Chia chi phí</h2><p>Nhập số tiền của cả phòng bằng đồng. Tiền cọc chỉ tính một lần khi dọn vào.</p><div id="costs" class="pairs">${['Tiền thuê','Tiền điện','Tiền nước','Internet','Gửi xe','Chi phí khác','Tiền cọc','Số người ở'].map((t,i)=>`<label>${t} ${i===7?"(người)":"(₫)"}<input required type="${i===7?'number':'text'}" inputmode="numeric" maxlength="15" min="${i===7?2:0}" max="${i===7?10:100000000}" value="${[4000000,350000,150000,100000,0,0,4000000,2][i].toLocaleString("vi-VN")}"></label>`).join('')}</div><div id="estimate" aria-live="polite"></div><small>Số liệu mẫu, chia đều và làm tròn đến đồng.</small>${btn('copyBill','Sao chép bảng tính','primary')}</section>`)
 split()
 }
 if(a==='share'){
 return inviteKit()
 }
}
let sortBy='match',filtersOpen=false,mapMode=false
function showAreaMembers(id){
 if(!me||paused||page!=='discover')return
 const {list:group,score}=rankedProfiles(people.filter(p=>(filter.room?p.room?.area:p.area)===id),filter,sortBy)
 const name=fields.area[1][id]
 open('<section class="mapGroup"><h2>'+name+'</h2><p>'+group.length+' hồ sơ theo bộ lọc hiện tại</p>'+
 group.map(p=>btn('detail',portrait(p)+'<span>'+esc(p.name)+', '+p.age+'<small>'+esc(moneyRange(p))+'</small></span><b data-band="'+scoreBand(score(p).score)+'">'+score(p).score+'%</b>','contactRow',p.id)).join('')+
 '<div class="mapLinks">'+btn('onlyArea','Chỉ xem '+name,'primary',id)+mapLink(name,'Mở Google Maps')+'</div>'+embeddedArea(name)+'</section>',false)
}
// Cache only during one render so a profile change cannot leave stale scores.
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

function rankedProfiles(rows,criteria,mode){
 const cache=new Map()
 const score=p=>{
   if(!cache.has(p))cache.set(p,match(p))
   return cache.get(p)
 }
 const list=rows.filter(p=>fits(p,criteria,score))
 const model=mode==='fit'?train([...votes.values()]):null
 const recent=(a,b)=>(b.postedAt||0)-(a.postedAt||0)
 const cost=p=>criteria.room?(p.room?.price||(p.budget+1)*500000):p.budget
 const compare={
   connect:mode==='connect'?connectOrder(score):null,recent,points:(a,b)=>score(b).score-score(a).score,
   budget:(a,b)=>cost(a)-cost(b),
   move:(a,b)=>(a.extra?.move||'z').localeCompare(b.extra?.move||'z')
 }[mode]
 list.sort((a,b)=>compare?.(a,b)||compareFit(score(a),score(b),model)||recent(a,b))
 return {list,score,model}
}
const narrowResults=window.matchMedia('(max-width: 650px)')
let resultPage=0, resultKey=''
let pageMeta=null, pagedAvailable=false, loadedKey='', pageBusy=0, fullView=false
// Resume only explicitly applied, public criteria. Never forward guest free text.
function appliedGuestCriteria(){
 const out={}
 if(trialMode||tested)return out
 for(const key of ['area','budget','sleep','noise','clean','smoke','gender','guest']){
   const value=sampleFilter[key]
   if(value!=null&&/^\d{1,2}$/.test(String(value))&&fields[key]?.[1]?.[Number(value)]!=null)out[key]=String(value)
 }
 return out
}
function finishLogin(){
 modal.close()
 page='discover'
 render()
 const results=Object.keys(filter).length&&document.querySelector('.resultsList')
 if(results){
   const title=results.querySelector('h2')||results
   title.tabIndex=-1
   title.focus({preventScroll:true})
   title.scrollIntoView({block:'start',behavior:'instant'})
 }else scrollTo(0,0)
}
function pageSpec(){
 if(fullView||page==='connections'||page==='places'||mapMode||sortBy==='fit')return
 const size=narrowResults.matches?4:12
 const key=JSON.stringify([filter,sortBy,size])
 if(key!==resultKey){resultKey=key;resultPage=0}
 return {size,index:resultPage,sort:sortBy,filter:{...filter}}
}
function rememberPage(data,spec){
 pageMeta=data.discovery||null
 if(!data.me){pagedAvailable=false;fullView=false;resultPage=0;resultKey=''}
 else if(spec)pagedAvailable=!!pageMeta
 if(pageMeta){
  resultPage=pageMeta.index
  loadedKey=JSON.stringify({...spec,index:resultPage})
 }else loadedKey=undefined
}
async function loadPage(all=false,openFull){
 const ticket=++pageBusy, owner=draftKey, origin=page
 const spec=all?undefined:pageSpec()
 const focused=document.activeElement?.closest('#filters')?document.activeElement.name:null
 const y=window.scrollY
 if(!openFull){
  if(!$('.matches')||page!=='discover')main.innerHTML='<div class="wrap panel matches" role="status">Đang tải hồ sơ…</div>'
  main.setAttribute('aria-busy','true')
 }
 try{
  const data=await request('read',{}, {ticket,spec,owner,origin})
  if(data&&owner!==draftKey){location.reload();return}
  if(!data||owner!==draftKey||origin!==page||ticket!==pageBusy)return
  if(openFull&&!paused&&!hiddenByAdmin){fullView=true;openFull();return}
  dashboard()
  if(focused){window.scrollTo(0,y);$('#filters')?.elements.namedItem(focused)?.focus({preventScroll:true})}
  else if(page==='discover'){
   const title=$('.resultsList h2')
   title?.focus({preventScroll:true});title?.scrollIntoView({block:'start',behavior:reduceMotion()?'instant':'smooth'})
  }
 }catch(e){
  if(ticket!==pageBusy||!me||origin!==page)return
  if(openFull)return note('Chưa tải được danh sách. Vui lòng thử lại.')
  main.innerHTML='<div class="wrap panel matches" role="alert">Chưa tải được hồ sơ. '+btn('retryResults','Thử lại','primary')+'</div>'
 }finally{
  if(ticket===pageBusy)main.removeAttribute('aria-busy')
 }
}

narrowResults.addEventListener?.('change',()=>{
 if(me&&page==='discover'&&$('.resultsList'))dashboard()
})
document.addEventListener('change',e=>{
 const el=e.target
 if(!el.matches('.pagePick select'))return
 const bar=el.closest('.pageSteps'),delta=Number(el.value)-Number(bar.dataset.current)
 if(!delta)return
 el.value=bar.dataset.current
 if(main.hasAttribute('aria-busy'))return
 const b=document.createElement('button')
 b.type='button';b.hidden=true;b.dataset.a='resultPage';b.dataset.id=String(delta)
 bar.append(b);b.click();b.remove()
})
function pageSlice(list,pageIndex,action,small=narrowResults.matches){
 const size=small?4:12, pages=Math.max(1,Math.ceil(list.length/size));
 const index=Math.min(pages-1,Math.max(0,pageIndex));
 const start=index*size, end=Math.min(start+size,list.length);
 const step=(label,offset,disabled)=>`<button type="button" data-a="${action}" data-id="${offset}" ${disabled?'disabled':''}>${label}</button>`;
 const picker=action==='resultPage'?'<label class="pagePick">Trang <select aria-label="Chọn trang">'+Array.from({length:pages},(_,i)=>'<option value="'+i+'" '+(i===index?'selected':'')+'>'+(i+1)+'</option>').join('')+'</select> / '+pages+'</label>':'<strong>Trang '+(index+1)+' / '+pages+'</strong>'
 const controls=pages<2?'':'<div class="pageSteps" data-current="'+index+'">'+step('Trước',-1,index===0)+picker+step('Sau',1,index===pages-1)+'</div>'
 return {index,visible:list.slice(start,end),controls};
}
function resultWindow(list){
 if(pageMeta){
  const section=pageSlice({length:pageMeta.total,slice:()=>list},pageMeta.index,'resultPage',pageMeta.size===4)
  return section
 }
 const key=JSON.stringify([draftKey,filter,sortBy,mapMode,narrowResults.matches])
 if(resultKey!==key){resultKey=key;resultPage=0}
 const slice=pageSlice(list,resultPage,'resultPage');
 resultPage=slice.index;
 return slice;
}
let browsePage=0;
function showBrowse(index){
 if(pageMeta)return loadPage(true,()=>showBrowse(index))
 const {list,score}=rankedProfiles(people,{},'match');
 const {visible,controls,index:current}=pageSlice(list,index,'browsePage');
 browsePage=current;
 open('<h2 tabindex="-1" id="browseTitle">Khám phá hồ sơ</h2>'+(list.length?controls+'<div class="grid browse">'+visible.map(p=>card(p,score(p))).join('')+'</div>'+controls:'<p>Chưa có hồ sơ mới để mời. Bạn có thể mời một người quen tham gia.</p>'+btn('share','Mời bạn bè','primary')),false);
 $('#browseTitle')?.focus({preventScroll:true});
}
function shareReach(){
 return '<section class="shareReach"><div><small>ROOMMATEMATCH · HÀ NỘI</small><h3>Tìm thêm bạn cùng khu vực</h3><p>Tạo thẻ kèm câu hỏi để người cùng nhu cầu dễ bắt chuyện. Liên kết mở trang tìm bạn, không dẫn tới hồ sơ cá nhân.</p></div><div>'+btn('poster','Tạo thẻ từ hồ sơ','primary')+btn('share','Mời bạn bè')+'</div></section>'
}
function discover(list,score,model){
 rcSync()
 const {visible,controls}=resultWindow(list), total=pageMeta?.total??list.length
 const active=Object.keys(cleanCriteria(filter)).length
 const filterFields=keys=>keys.map(k=>select(k,filter,true)).join('').replace('Ngân sách mỗi người','Ngân sách tối đa')
 const warning=me.extra?.hidden?'<div class="warn">Bạn đã tạm ẩn hồ sơ '+btn('edit','Bật lại trong Hồ sơ')+'</div>':profileProgress()
 const mapList=filter.room?list.map(p=>({area:p.room?.area})):list
 const filters=`<details class="filterBox" ${filtersOpen?'open':''}><summary>${glyph.adjust} Bộ lọc ${active?'('+active+')':''}</summary>
 <form id="filters">
 <fieldset><legend>${pin} Khu vực và ngân sách</legend><div>${filterFields(['area'])}
 <label>Phố hoặc khu muốn ở<select name="zone" ${filter.area==null?'disabled':''}>${filter.area==null?'<option value="">Chọn quận trước</option>':zoneOptions(filter.area,filter.zone,true)}</select></label>
 ${filterFields(['budget'])}</div></fieldset>
 <fieldset><legend>${moon} Người ở cùng và nếp sống</legend><div>${filterFields(['gender','sleep','smoke','noise','clean','guest'])}</div></fieldset>
 <fieldset><legend>${glyph.adjust} Ưu tiên khác</legend><div class="rmChecks">
 <label><input type="checkbox" name="room" ${filter.room?'checked':''}> Đã đăng phòng</label><label><input type="checkbox" name="eligible" ${filter.eligible?'checked':''}> Khớp mọi tiêu chí ghép</label><label><input type="checkbox" name="photo" ${filter.photo?'checked':''}> Có ảnh</label></div></fieldset>
 <div class="rmFilterEnd">${btn('reset','Xóa bộ lọc')}<div aria-live="polite">${btn('goMatches',total?'Xem '+total+' hồ sơ':'Xem gợi ý','primary')}</div></div></form></details>`
 const results=`<section class="matches"><div class="toolsRow">${filters}<div class="viewSwitch" aria-label="Chế độ xem"><button type="button" data-a="resultView" data-id="list" aria-pressed="${!mapMode}">${icon('M4 6H5M9 6H20M4 12H5M9 12H20M4 18H5M9 18H20')}Danh sách</button><button type="button" data-a="resultView" data-id="map" aria-pressed="${mapMode}">${pin}Bản đồ</button></div><label><select aria-label="Sắp xếp hồ sơ" id="sortBy">${[['match','Ưu tiên phù hợp'],['connect','Ưu tiên kết nối'],['points','Điểm cao nhất'],['recent','Mới đăng'],['fit','Gợi ý riêng'],['budget','Ngân sách thấp nhất'],['move','Chuyển sớm nhất']].map(([k,t])=>'<option value="'+k+'" '+(sortBy===k?'selected':'')+'>'+t+'</option>').join('')}</select></label></div>
 ${sortBy==='fit'?'<div class="fitBox">'+fitStatus(model)+' Điểm gốc và giới hạn cá nhân được giữ nguyên.'+(votes.size?btn('fitClear','Xóa phản hồi'):'')+'</div>':''}
 <div class="searchActions">${(pageMeta?Object.keys(pageMeta.rooms).length:people.some(p=>p.room))?btn('rcOpen',rcCaption(),'outline'):''}${tags(filter)}${active?(filter.word?'<small>Bỏ từ khóa tự do để lưu bộ lọc</small>':btn('saveSearch','Lưu tìm kiếm','outline')):''}</div>
 <div class="resultsLayout ${mapMode?'withMap':''}"><div class="resultsList">${list.length?'<h2 tabindex="-1"><span class="rmTotal">'+total+'</span> '+(active?'hồ sơ khớp bộ lọc':'người đang tìm bạn ở ghép')+'</h2>'+(controls&&narrowResults.matches?btn('jumpAreas','Đến khu vực Hà Nội','jumpAreas'):'')+(sortBy==='connect'?'<p class="rankNote">Trong nhóm phù hợp, ưu tiên người đã mời bạn, rồi đến hồ sơ chưa gửi lời mời. '+(pageMeta?'Hoạt động hoặc cập nhật gần đây':'Hồ sơ mới hoặc vừa cập nhật')+' được ưu tiên khi điểm gần nhau.</p>':'')+(sortBy==='match'&&total>1?'<p class="rankNote">Hồ sơ đáp ứng tiêu chí của cả hai bên được ưu tiên trước.</p>':'')+controls+'<div class="grid">'+visible.map(p=>card(p,score(p))).join('')+'</div>'+controls:(pageMeta?.all??people.length)?'<div class="noResults"><h2>Chưa có ai khớp với bộ lọc</h2>'+fallback(cleanCriteria(filter))+'</div>':active?'<div class="noResults"><h2>Chưa có thành viên khác</h2><p>Bạn có thể lưu bộ lọc và mở lại khi có thêm người tham gia.</p>'+btn('share','Mời bạn bè','primary')+'</div>':'<div class="noResults"><h2>Chưa có thành viên khác</h2>'+btn('share','Mời bạn bè','primary')+'</div>'}</div>${mapMode?'<aside class="districtMap"><h3>Hồ sơ theo khu vực</h3><p>'+ (filter.room?'Khu vực có phòng.':'Khu vực tìm bạn ở ghép.')+' Chọn số để xem hồ sơ. Ghim chỉ đại diện cho khu vực.</p><div class="areaMapCanvas" aria-label="Bản đồ số hồ sơ theo khu vực"></div><small class="mapNote" role="status"></small><div class="mapAreas">'+areaCounts(mapList).map(([id,n])=>btn('mapArea',esc(fields.area[1][id])+' ('+n+')','outline',id)).join('')+'</div></aside>':''}</div></section>`
 main.innerHTML=mast()+'<div class="wrap panel discovery emptyPool discoveryWorkspace">'+quickPanel()+warning+results+(!me.extra?.hidden&&!hiddenByAdmin&&!paused?shareReach():'')+(!(pageMeta?.all??people.length)?mySummary():'')+districts()+spotlight()+moveGuide()+benefits()+'</div>'
 updateReturnPanel()
 watchProfileTip()
 main.querySelectorAll('#sortBy,#filters select').forEach(wrapChoice);
 if(mapMode)drawAreaMap($('.districtMap'),mapList,showAreaMembers)
}

let googleReady = false,
  googleLinked = false,
  googleScript;
const embedded=/Zalo|FBAN|FBAV|Instagram|Line\//i.test(navigator.userAgent);
const appleTouch=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function googleArea() {
  return '<div class="googleArea"><div class="googleButton"></div><div class="googleHelp" role="status">Đang tải Google…</div><div class="divider">hoặc</div></div>';
}
function loadGIS() {
  if (window.google?.accounts?.id) return Promise.resolve();
  return (googleScript ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    const timer=setTimeout(()=>script.onerror(),12000);
    script.onload = () => {clearTimeout(timer);if(window.google?.accounts?.id)resolve();else script.onerror()};
    script.onerror = () => {
      clearTimeout(timer);script.remove();googleScript = null;
      reject(Error("Không tải được Google."));
    };
    document.head.append(script);
  }));
}
// Returning from a suspended tab must never submit a previous credential.
function visibleGoogleButton(target){
 return Array.from(target.querySelectorAll('iframe')).some(frame=>{
   const rect=frame.getBoundingClientRect()
   const style=getComputedStyle(frame)
   return rect.width>20&&rect.height>15&&style.visibility!=='hidden'&&style.opacity!=='0'
 })
}
// Report only in-page state. No account identifiers, cookies or credentials are logged.
function googleHelpState(box){
 const label=box.querySelector('.gisState')
 if(!label)return
 const stage=box.dataset.flow
 label.textContent=navigator.onLine===false?'Thiết bị đang ngoại tuyến.':
   navigator.cookieEnabled===false?'Trình duyệt đang chặn cookie.':
   !visibleGoogleButton(box.querySelector('.googleButton'))?'Khung Google chưa hiển thị. Hãy tải lại nút.':
   stage==='waiting'?'Đã bấm nút Google. Trang chưa nhận được phản hồi chọn tài khoản.':
   'Đã tải cấu hình và khung Google. Chưa xác nhận đăng nhập.'
}
let googleAttempt=0
let checkGoogleFrame,googleExpiryTimer
function scheduleGoogleExpiry(at){
 clearTimeout(googleExpiryTimer)
 googleExpiryTimer=setTimeout(()=>checkGoogleFrame?.(),Math.max(0,at-Date.now()))
}
window.addEventListener('pageshow',event=>{
 if(!event.persisted)return
 const box=modal.querySelector('.googleArea')
 if(!modal.open||!box||box.dataset.busy||!box.querySelector('.googleButton')||embedded)return
 // A returning account picker can still deliver the active callback.
 // Issuing another nonce here would invalidate that pending response.
 if(box.dataset.flow==='waiting'&&checkGoogleFrame){checkGoogleFrame();return}
 if(box.dataset.flow!=='retry')mountGoogle()
})
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden){
   checkGoogleFrame?.()
   const box=modal.querySelector('.googleArea')
   if(box?.querySelector('.gisSupport[open]'))googleHelpState(box)
 }
})
modal.addEventListener('close',()=>{if(!modal.open){checkGoogleFrame=null;clearTimeout(googleExpiryTimer)}})
let configRequest
async function mountGoogle() {
  const box = modal.querySelector(".googleArea");
  if (!box) return;
  const f = box.closest("form"), help=box.querySelector(".googleHelp"), target=box.querySelector(".googleButton");
  checkGoogleFrame=null
  clearTimeout(googleExpiryTimer)
  box.dataset.flow='loading'
  const attempt=++googleAttempt
  const active=()=>attempt===googleAttempt&&box.isConnected&&modal.open
  if(embedded){
    target.hidden=true;
    help.innerHTML=(appleTouch?'Mở trang trong Safari để dùng Google. Trong menu của ứng dụng, chọn “Mở bằng trình duyệt” hoặc dán liên kết vào Safari. ':'Mở trang bằng trình duyệt để dùng Google. ')+btn("copySite","Sao chép liên kết");
    return
  }
  const retry=(message='Chưa tải được nút Google.')=>{
    if(!active()||box.dataset.busy)return
    checkGoogleFrame=null
    box.dataset.flow='retry'
    target.replaceChildren()
    help.textContent=navigator.onLine===false?'Bạn đang ngoại tuyến. Hãy kết nối mạng rồi thử lại.':message
    help.insertAdjacentHTML('beforeend','<div class="recoveryActions">'+btn('retryGIS','Thử lại')+(f.id==='linkGoogle'?'':btn('passwordFocus','Dùng mật khẩu'))+'</div>')
  }
  if(navigator.onLine===false)return retry()
  if(navigator.cookieEnabled===false)return retry('Trình duyệt đang chặn cookie. Hãy cho phép cookie của RoommateMatch để duy trì phiên đăng nhập.')
  help.textContent="Đang tải Google…";
  target.replaceChildren();
  try {
    // Share only an in-flight nonce request across rapidly reopened dialogs.
    if(!configRequest){
      const ctrl=new AbortController()
      const timer=setTimeout(()=>ctrl.abort(),10000)
      configRequest=fetch('/api/pilot?google=1',{cache:'no-store',credentials:'same-origin',signal:ctrl.signal})
        .then(r=>r.ok?r.json():null)
        .finally(()=>{clearTimeout(timer);configRequest=null})
    }
    // Start both downloads only after the sign-in form has opened.
    const scriptReady=loadGIS().then(()=>true,()=>false)
    const issuedAt=Date.now()
    const expired=()=>Date.now()-issuedAt>=30*60*1000
    const renew=()=>retry('Phiên Google đã hết hạn. Bấm Thử lại để chọn lại tài khoản.')
    const config=await configRequest
    if(!active())return
    if(!config?.clientId||!config.nonce)return retry()
    if(!await scriptReady)return retry('Google chưa tải được. Kiểm tra mạng hoặc trình chặn nội dung cho trang này.')
    if (!active()) return;
    const gis = window.google.accounts.id;
    gis.initialize({
      client_id: config.clientId,
      nonce: config.nonce,
      auto_select: false,
      itp_support:true,

      callback: async ({ credential }={}) => {
        if(!active()||box.dataset.busy||box.dataset.flow==='retry')return
        if(expired())return renew()
        if(!credential)return retry('Google chưa trả về thông tin đăng nhập.')
        checkGoogleFrame=null
        box.dataset.flow='checking'
        box.dataset.busy='1'
        help.textContent='Đang xác nhận tài khoản…'
        try {
          if (f.id === "linkGoogle") {
            f.googleToken = credential;
            box.innerHTML = "<strong>Đã chọn tài khoản Google</strong>";
            f.querySelector("[type=submit]").disabled = false;
            return;
          }
          const result = await request("google", { credential });
          if(!result?.me&&!result?.signup&&!result?.operatorOnly)throw Error('Chưa xác nhận được tài khoản. Hãy thử lại.')
          if(!active()){if(me&&!modal.open)render();return}
          if (result.operatorOnly) {location.assign("/admin");return;}
          if (result.signup) {
            if (f.id !== "join") open(form("join",guestPlan(sampleFilter,joinSeed("join"))), false);
            const formEl = $("#join");
            formEl.googleToken = credential;
            formEl.googleUntil = issuedAt+1800000;
            formEl.querySelector('.renewJoin')?.remove();
            const el = formEl.elements;
            el.login.value = result.signup.email;
            el.login.readOnly = true;
            if (!el.name.value) {
              el.name.value = result.signup.name||''
              el.name.dispatchEvent(new Event('input',{bubbles:true}))
            }
            formEl.querySelector(".googleArea").remove();
            formEl.querySelector(".loginHint").textContent =
              "Đã chọn Google. Đặt mật khẩu dự phòng.";
            return;
          }
          finishLogin()
        } catch (e) {
          if(active()){
            delete box.dataset.busy
            help.textContent=e.name==='AbortError'||e.name==='TimeoutError'?'Phản hồi từ máy chủ quá lâu. Kiểm tra kết nối trước khi thử lại.':e instanceof TypeError?'Kết nối bị gián đoạn. Vui lòng thử lại.':e.message||'Chưa đăng nhập được.'
            retry(help.textContent)
          }else if(!modal.open)note(e.message)
        }
      },
    });
    box.dataset.flow='ready'
    help.innerHTML='<details class="gisSupport"><summary>Không mở được Google?</summary><div class="gisBody"><strong class="gisState"></strong><p>'+(appleTouch?'Nếu đã chọn tài khoản, hãy quay lại tab Safari này. Nếu vẫn chưa đăng nhập được, hãy tải lại nút rồi thử lại.':'Nếu cửa sổ chọn tài khoản bị chặn, hãy kiểm tra quyền mở cửa sổ cho trang này.')+'</p><div>'+btn('retryGIS','Tải lại nút Google')+btn('copySite','Sao chép liên kết')+'</div></div></details>'
    const panel=help.querySelector('details')
    panel.addEventListener('toggle',()=>{if(panel.open)googleHelpState(box)})
    let hintTimer,waitingSince=0
    function offerHelp(){
      if(!active()||box.dataset.busy||box.dataset.flow!=='waiting'||document.hidden||!appleTouch||!waitingSince)return
      if(Date.now()-waitingSince<18000||f.querySelector('input:focus,textarea:focus'))return
      waitingSince=0
      panel.open=true
      googleHelpState(box)
    }
    function remind(){
      if(!active()||box.dataset.busy||box.dataset.flow==='retry')return
      box.dataset.flow='waiting'
      googleHelpState(box)
      clearTimeout(hintTimer)
      waitingSince=Date.now()
      hintTimer=setTimeout(offerHelp,18000)
    }
    const since=Date.now()
    const inspect=()=>{
      if(checkGoogleFrame!==inspect||!active()||box.dataset.busy||document.hidden||Date.now()-since<8400)return
      if(expired())return renew()
      if(!box.getClientRects().length)return
      offerHelp()
      if(panel.open)googleHelpState(box)
      if(!visibleGoogleButton(target))retry('Nút Google chưa hiển thị. Bạn có thể thử lại hoặc đăng nhập bằng mật khẩu.')
    }
    checkGoogleFrame=inspect
    setTimeout(inspect,8500)
    scheduleGoogleExpiry(issuedAt+1800000)
    gis.renderButton(target, {
      click_listener:remind,
      type: "standard",
      theme: "outline",
      size: "large",
      text: "continue_with",
      locale: "vi",
      width: Math.max(200,Math.min(380, box.clientWidth-4)),
    });
  } catch {
    retry();
  }
}

// Only fetch the local WebAuthn library when the visitor opens a passkey form.
let keyLibrary
function prepareKeys(){
 if(window.SimpleWebAuthnBrowser)return Promise.resolve(window.SimpleWebAuthnBrowser)
 if(!keyLibrary)keyLibrary=new Promise((resolve,reject)=>{
   const tag=document.createElement('script')
   const fail=()=>{
     clearTimeout(timer)
     tag.onload=tag.onerror=null
     tag.remove()
     keyLibrary=null
     reject(Error('Chưa tải được tính năng khóa truy cập. Hãy thử lại hoặc dùng mật khẩu.'))
   }
   const timer=setTimeout(fail,12000)
   tag.src='/passkeys.js'
   tag.onload=()=>{
     if(!window.SimpleWebAuthnBrowser)return fail()
     clearTimeout(timer)
     resolve(window.SimpleWebAuthnBrowser)
   }
   tag.onerror=fail
   document.head.append(tag)
 })
 return keyLibrary
}
let hasKey = false;
const supportKey = () => window.PublicKeyCredential && window.isSecureContext;
const account =
  '<label>Email hoặc tên đăng nhập<input name="login" autocorrect="off" enterkeyhint="next" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="ban@example.com hoặc minh_anh24" required minlength="4" maxlength="120"></label>';
function password(fresh = false) {
  return `<label>Mật khẩu${fresh ? " mới" : ""}<span class="secret"><input name="pass" type="password" ${fresh?'enterkeyhint="next"':'enterkeyhint="go"'} autocomplete="${fresh ? "new" : "current"}-password" minlength="10" maxlength="120" required placeholder="Ít nhất 10 ký tự">${btn("eye", "Hiện")}</span></label>`;
}
// Safari can resize and pan the visual viewport without resizing the layout viewport.
let loginFrame=0
function fitLogin(){
 if(loginFrame)return
 loginFrame=requestAnimationFrame(()=>{
  loginFrame=0
  const v=window.visualViewport
  const keyboard=v&&v.scale<=1.01&&innerWidth<=700&&innerHeight-v.height>110
  if(!keyboard||!modal.open||!modal.querySelector('#login')){
    modal.classList.remove('shortLogin')
    modal.style.removeProperty('--login-top')
    modal.style.removeProperty('--login-height')
    return
  }
  modal.classList.add('shortLogin')
  modal.style.setProperty('--login-top',Math.round(v.offsetTop+6)+'px')
  modal.style.setProperty('--login-height',Math.floor(v.height-12)+'px')
  const field=document.activeElement
  if(!field?.matches('#login input'))return
  const r=field.getBoundingClientRect(),bar=modal.querySelector('.dialogBar')
  const low=Math.min(modal.getBoundingClientRect().bottom,v.height+v.offsetTop)-10
  const high=(bar?.getBoundingClientRect().bottom||v.offsetTop)+8
  const submit=field.name==='pass'&&modal.querySelector('#login button[type=submit]')
  const end=submit?submit.getBoundingClientRect().bottom:r.bottom
  const ensure=end-r.top+24<=low-high?end:r.bottom
  if(ensure>low)modal.scrollTop+=Math.ceil(ensure-low)
  else if(r.top<high)modal.scrollTop-=Math.ceil(high-r.top)
 })
}
window.visualViewport?.addEventListener('resize',fitLogin)
window.visualViewport?.addEventListener('scroll',()=>{if(modal.open)fitLogin()})
document.addEventListener('focusin',e=>{if(e.target.matches('#login input'))fitLogin()})
modal.addEventListener('close',fitLogin)
function loginForm() {
  return `<form id="login"><div class="welcome"><div><h2>Đăng nhập</h2><p>Chào mừng bạn trở lại!</p></div>${memberDrawing("profile")}</div>${googleArea()}${account}${password()}<button type="submit" class="primary">Đăng nhập</button>
${supportKey() ? btn("keyLogin", "Đăng nhập bằng khóa truy cập", "alt") : ""}
<div class="spread">${btn("recover", "Quên mật khẩu?")}${btn("join", "Tạo tài khoản")}</div>${btn("hostJoin","Đăng ký dành cho chủ trọ","outline")}</form>`;
}
function settings() {
  return `<section class="settings"><h3>Đăng nhập & bảo mật</h3><p>${googleLinked?'Đã liên kết Google':'Chưa liên kết Google'}. Liên kết Google không xác minh danh tính.</p>${me?.hostOnly?"":btn("privacy","Quyền riêng tư","outline")}<p>Khóa truy cập cho phép dùng mã PIN, vân tay hoặc nhận diện khuôn mặt của thiết bị. Mỗi tài khoản có một khóa.</p>
${googleLinked ? btn("unlinkGoogle", "Gỡ liên kết Google") : googleReady ? btn("linkGoogle", "Liên kết Google") : ""}${hasKey ? btn("removeKey", "Gỡ khóa truy cập") : supportKey() ? btn("enroll", "Thêm khóa truy cập") : ""}${btn("rotate", "Tạo lại mã khôi phục")}${btn("delete", "Xóa tài khoản", "danger")}</section>`;
}
function backup(code) {
  open(
    `<h2>Lưu mã khôi phục</h2><p>Mã chỉ hiển thị lần này. Lưu vào trình quản lý mật khẩu và không chia sẻ với ai. Khi quên mật khẩu, bạn cần mã này cùng email hoặc tên đăng nhập.</p><code>${esc(code)}</code>${btn("copyCode", "Sao chép mã", "alt")}${btn("close", "Tiếp tục", "primary")}`,
  );
}
function pick(label, name, values, current, offset = 0) {
  return `<label>${label}<select name="${name}">${values.map((v, i) => `<option value="${i + offset}" ${current === i + offset ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>`;
}
function catalog(label,name,items,current){
 return `<div class="lookupField"><label>${label}<input autocomplete="off" name="${name}" value="${esc(name==="school"?schoolName(current):current)}" placeholder="${name==='school'?'Gõ tên trường hoặc HUST, PTIT…':'Tìm tỉnh, thành phố…'}" role="combobox" aria-autocomplete="list" aria-controls="list-${name}" aria-expanded="false"></label><div role="listbox" id="list-${name}" hidden></div></div>`
}
function candidates(el){
 const q=normalize(el.value).trim().replace(/^dh /,'dai hoc ')
 const rows=el.name==='school'?SCHOOL_CAMPUSES:HOMETOWNS.map(value=>({value,label:value,aliases:value.includes('Chí Minh')?['hcm','tphcm','sai gon']:[]}))
 return rows.map(r=>{
 const keys=[r.value,r.label,...r.aliases].map(normalize)
 return {...r,rank:keys.includes(q)?0:keys.some(v=>v.startsWith(q))?1:keys.some(v=>v.includes(q))?2:3}
 }).filter(r=>r.rank<3).sort((a,b)=>a.rank-b.rank)
}
function lookup(e){
 const el=e.target;if(!el.matches('.lookupField input'))return
 const list=el.closest('.lookupField').lastElementChild
 const rows=candidates(el)
 list.scrollTop=0
 list.innerHTML=rows.map((r,i)=>`<button type="button" role="option" tabindex="-1" id="opt-${el.name}-${i}" data-value="${esc(r.value)}">${esc(r.label)}</button>`).join('')||'<p>Chưa có kết quả. Thử từ khóa ngắn hơn hoặc xóa để bỏ qua.</p>'
 el.removeAttribute('aria-activedescendant');el.setCustomValidity('');el.setAttribute('aria-expanded','true');list.hidden=false
}
function pickOption(b){
 const el=b.closest('.lookupField').querySelector('input')
 el.value=el.name==="school"?b.textContent:b.dataset.value;el.dispatchEvent(new Event('input',{bubbles:true}));el.blur();el.closest(".lookupField").lastElementChild.hidden=true
}
function fitCatalog(){
 const el=document.activeElement
 if(!el?.matches('.lookupField input')||!el.closest('.wizard'))return
 const box=el.closest('.lookupField'),list=box.lastElementChild
 if(list.hidden)return
 const viewport=window.visualViewport,modal=el.closest('dialog')
 const top=Math.max(viewport?.offsetTop||0,modal?.getBoundingClientRect().top||0,modal?.querySelector('.dialogBar')?.getBoundingClientRect().bottom||0)
 const bottom=Math.min((viewport?.offsetTop||0)+(viewport?.height||innerHeight),modal?.getBoundingClientRect().bottom||Infinity)
 list.style.maxHeight=Math.max(96,Math.min(270,bottom-top-108))+'px'
 if(innerWidth<=760||list.getBoundingClientRect().bottom>bottom){
  box.style.scrollMarginTop=Math.ceil(top-(modal?.getBoundingClientRect().top||0)+8)+'px'
  box.scrollIntoView({block:'start',behavior:'instant'})
  const diff=box.getBoundingClientRect().top-top-8
  if(modal&&diff>1)modal.scrollTop+=diff
 }
}
document.addEventListener('focusin',e=>{
 lookup(e)
 if(e.target.matches('.lookupField input'))requestAnimationFrame(fitCatalog)
})
window.visualViewport?.addEventListener('resize',()=>requestAnimationFrame(fitCatalog))

document.addEventListener('input',lookup)
document.addEventListener('focusout',e=>{
 const el=e.target;if(!el.matches('.lookupField input'))return
 setTimeout(()=>{if(document.activeElement!==el){el.closest('.lookupField').lastElementChild.hidden=true;el.setAttribute('aria-expanded','false')}},160)
})
document.addEventListener('mousedown',e=>{if(e.target.closest('.lookupField button'))e.preventDefault()})
document.addEventListener('click',e=>{const b=e.target.closest('.lookupField button');if(b)pickOption(b)})
document.addEventListener('keydown',e=>{
 const el=e.target;if(!el.matches('.lookupField input')||e.isComposing)return
 const list=el.closest('.lookupField').lastElementChild
 if(e.key==='Escape'){e.preventDefault();el.blur();return}
 if(!['Enter','ArrowUp','ArrowDown'].includes(e.key))return
 const opts=[...list.children].filter(x=>x.dataset.value)
 if(!opts.length)return
 e.preventDefault()
 const i=opts.findIndex(b=>b.getAttribute('aria-selected')==='true')
 if(e.key==='Enter')return pickOption(opts[Math.max(i,0)])
 const next=opts[(i+(e.key==='ArrowUp'?-1:1)+opts.length)%opts.length]
 opts.forEach(b=>b.setAttribute('aria-selected',String(b===next)))
 el.setAttribute('aria-activedescendant',next.id);next.scrollIntoView({block:'nearest'})
})
function habitForm(x) {
  return Object.entries(habits)
    .map(
      ([k, [label, values]]) => `<section class="habit"><h3>${glyph[k]}${label}</h3>
<div class="pairs">${pick("Thói quen của bạn", "h_" + k, values, x.habits[k], 1)}${pick("Mức quan trọng", "w_" + k, ["Rất thấp", "Thấp", "Vừa", "Cao", "Rất cao"], x.weights[k], 1)}</div>
<div class="pairs">${pick("Chấp nhận từ", "lo_" + k, values, x.tolerances[k][0], 1)}${pick("Đến mức", "hi_" + k, values, x.tolerances[k][1], 1)}</div></section>`,
    )
    .join("");
}
function questions(x,join) {
  const quick = ['quiet','chores','expenses'];
  const q = s => {
    const required=join&&quick.includes(s.id)
    const html=pick(s.prompt,'q_'+s.id,[required?'Chọn câu trả lời':'Để sau',...s.options],x.answers[s.id]||0)
    return required?html.replace('<select ','<select required ').replace('value="0"','value=""'):html
  }
  return (
    quick.map((k) => q(prompts.find((s) => s.id === k))).join("") +
    scenarioGroups
      .map(
        (g) =>
          `<details class="more"><summary>${g.title}</summary>${prompts
            .filter((s) => s.group === g.id && !quick.includes(s.id))
            .map(q)
            .join("")}</details>`,
      )
      .join("")
  );
}
function readExtra(b) {
  const x = {
    min: +b.min,
    zone:b.zone||'',
    move: b.move,
    preferred: +b.preferred,
    school: schoolCampus(b.school||"")?.value||b.school,
    hometown: b.hometown,
    housing: me?.room?'ready':b.housing||'',
    hidden: !!b.hidden,
    noSmoking: !!b.noSmoking,
    noPets: !!b.noPets,
    habits: {},
    weights: {},
    tolerances: {},
    answers: {},
  };
  for (const k in habits) {
    x.habits[k] = +b["h_" + k];
    x.weights[k] = +b["w_" + k];
    x.tolerances[k] = [+b["lo_" + k], +b["hi_" + k]];
  }
  for (const q of prompts)
    if (+b["q_" + q.id]) x.answers[q.id] = +b["q_" + q.id];
  return x;
}
function zoneOptions(area,value,all=false){
 return '<option value="">'+(all?'Tất cả':'Chưa chọn')+'</option>'+(zones[area]||[]).map(z=>'<option '+(value===z?'selected':'')+'>'+z+'</option>').join('')
}
function zoneLabel(p){return p.extra?.zone&&zoneOf(p.extra.zone)===p.area?esc(p.extra.zone)+', ':''}
function joinSeed(type){
 return type==='join'&&invitedDistrict!==''&&!tested?guestPlan({area:invitedDistrict},choice):choice
}
function form(type,seed) {
  if (type === "login") return loginForm();
  const p = me || seed || (joinSeed(type)),
    x = defaults(p),
    join = type === "join";
  const checkBox = (name, text) =>
    `<label><input name="${name}" type="checkbox" ${x[name] ? "checked" : ""}> ${text}</label>`;
  const steps = [
    [
      "Thông tin cá nhân",
      `${join ? googleArea() + account + password(true) + "<small class=loginHint></small>" : ""}
 <div class="pairs"><label>Tên hiển thị<input name="name" autocomplete="nickname" enterkeyhint="next" required value="${esc(p.name)}" minlength="2" maxlength="35"></label><label>Tuổi<input name="age" inputmode="numeric" type="number" required min="18" max="99" value="${p.age || ""}"></label></div>
 <div class="pairs">${join?select("gender",p).replace('<select name="gender">','<select name="gender" required><option value="" selected>Chọn giới tính</option>'):select("gender",p)}${pick("Muốn ở cùng", "preferred", ["Không quan trọng", ...genders], x.preferred)}</div>
 ${avatarEditor(p.photo, p.photo)}
 <label>Giới thiệu ngắn<textarea name="bio" maxlength="250" placeholder="Bạn thích làm gì khi ở nhà?">${esc(p.bio)}</textarea></label>
 <details class="introGuide"><summary>Gợi ý viết giới thiệu</summary><p>Chọn ý đúng với bạn để thêm vào phần giới thiệu. Bạn có thể sửa trước khi lưu.</p>
 <div>${['Mình thích phòng yên tĩnh sau 23 giờ.','Mình thường nấu ăn ở nhà.','Mình muốn chia lịch dọn dẹp theo tuần.','Mình thích trao đổi rõ các khoản chi ngay từ đầu.','Mình muốn cùng đi xem phòng trước khi quyết định.'].map(line=>btn('introLine',line)).join('')}</div>
 <small role="status"></small></details>
 <div class="pkPreview"><b aria-hidden="true"></b><div><small></small><span>Xem trước giới thiệu</span><strong></strong><p></p></div></div>
 <details><summary>Trường học và quê quán (tùy chọn)</summary>${catalog(
   "Trường học",
   "school",
   SCHOOL_CAMPUSES.map((v) => v.value),
   x.school,
 )}${catalog("Quê quán", "hometown", HOMETOWNS, x.hometown)}</details>`,
    ],
    [
      "Kế hoạch ở ghép",
      `${join?'<fieldset class="housingChoice"><legend>Tình trạng phòng <sup class="requiredMark" aria-hidden="true">*</sup></legend><div><label><input type="radio" required name="housing" value="ready" '+(p.initialHousing==="ready"?"checked":"")+'>Đã có phòng</label><label><input type="radio" required name="housing" value="seeking" '+(p.initialHousing==="seeking"?"checked":"")+'>Chưa có phòng</label></div></fieldset>':`<label>Tình trạng phòng<select name="housing" ${me?.room?'disabled':''}><option value="">Bổ sung sau</option><option value="seeking" ${!me?.room&&x.housing==='seeking'?'selected':''}>Chưa có phòng</option><option value="ready" ${me?.room||x.housing==='ready'?'selected':''}>Đã có phòng</option></select></label>`}
 <div class="pairs">${select("area", p)}<label>Phố hoặc khu muốn ở (tùy chọn)<select name="zone">${zoneOptions(p.area,x.zone)}</select></label></div><div><label>Ngày chuyển (nếu biết)<input type="date" name="move" value="${esc(x.move)}"></label></div>
 <div class="pairs">${pick("Mỗi người từ", "min", fields.budget[1], x.min)}${pick("Đến", "budget", fields.budget[1], p.budget)}</div>
 <div class="pairs">${select("smoke", p)}${select("noise", p)}</div>
 <h3>Điều kiện bắt buộc</h3>${checkBox("noSmoking", "Bạn ở cùng không hút thuốc")}${checkBox("noPets", "Bạn ở cùng không nuôi thú cưng")}`,
    ],
    [
      "Nếp sống của bạn",
      "<p>Chọn thói quen của bạn và khoảng bạn thấy thoải mái ở người kia. Mức quan trọng càng cao, tiêu chí càng ảnh hưởng đến điểm.</p>" +
        habitForm(x),
    ],
    [
      "Tình huống sống chung",
      (join?'<p>Chỉ cần 3 câu. Các chủ đề khác có thể bổ sung sau.</p>':'<p>Bạn có thể bổ sung câu trả lời bất cứ lúc nào.</p>') +
        questions(x,join),
    ],
    [
      "Xem lại hồ sơ",
      `<div id="review"></div><p>Chỉ thành viên đã đăng nhập thấy hồ sơ và các lựa chọn sống chung. Bản thử tối đa 100 người, giữ 40 tin nhắn bạn gửi gần nhất. Bạn có thể xóa tài khoản trong Hồ sơ.</p>
 ${join?'':'<details class="visibilityOptions" '+(x.hidden?'open':'')+'><summary>Quyền hiển thị hồ sơ</summary>'+checkBox("hidden", "Tạm ẩn khỏi Khám phá và dừng nhận lời mời")+'</details>'}
 ${join ? '<div class="notice">Bản thử nghiệm. '+policyLink('dieu-khoan','Điều khoản sử dụng')+' và '+policyLink('rieng-tu','Chính sách quyền riêng tư')+'</div><label><input name="terms" type="checkbox" required> Tôi đủ 18 tuổi và đã đọc điều khoản thử nghiệm.</label><label><input name="consent" type="checkbox" required> Tôi đồng ý để RoommateMatch lưu và xử lý thông tin đăng nhập nhằm tạo và bảo vệ tài khoản.</label><label><input type="checkbox" name="matchConsent" required> Tôi đồng ý dùng hồ sơ và lựa chọn sinh hoạt để tính điểm và chia sẻ với thành viên theo cài đặt hiển thị. Tôi có thể rút lại trong Tài khoản.</label>' : ""}`,
    ],
  ];
  return `<form class="wizard" novalidate id="${type}" data-step="0"><div class="progress">${steps.map(([t], i) => join ? `<button type="button" data-a="step" data-id="${i}" aria-label="Bước ${i+1}, ${esc(t)}" ${i?'disabled':'class="current" aria-current="step"'}>${i+1}</button>` : btn("step", String(i + 1), i ? "" : "current", i)).join("")}</div>
 ${steps.map(([title, html], i) => `<section class="stage" ${i ? "hidden" : ""}><small>Bước ${i + 1} / 5</small>${join&&!i?btn("hostJoin","Bạn là chủ trọ? Đăng ký tại đây","outline"):""}<h2>${title}</h2><div class="pkTips"><span>${['','Chọn mức chi cho một người mỗi tháng.','Phân biệt thói quen của bạn và điều bạn chấp nhận.','Bạn có thể bổ sung các chủ đề khác sau.','Kiểm tra lại trước khi lưu hồ sơ.'][i]}</span>${i===3?'<strong class="pkCount"></strong>':''}</div>${html}</section>`).join("")}
 <div class="controls">${btn("prev", "Quay lại")}<button type="submit" class="primary">Tiếp tục</button></div>${join ? btn("login", "Đã có tài khoản? Đăng nhập") : ""}</form>`;
}
// Preserve native selection, validation, keyboard and form serialization.
function wrapChoice(select){
  let box=select.closest('.rmChoice');
  if(!box){
    box=document.createElement('span');
    box.className='rmChoice';
    const caption=document.createElement('span');
    caption.setAttribute('aria-hidden','true');
    select.before(box);
    box.append(caption,select);
    select.addEventListener('change',()=>wrapChoice(select));
  }
  box.firstElementChild.textContent=select.selectedOptions[0]?.textContent||'Chọn mục';
  box.classList.toggle('isDisabled',select.disabled);
}
function renewJoin(f){
 if(!f.isConnected||!modal.open||f.id!=='join'||!f.googleToken)return
 delete f.googleToken
 delete f.googleUntil
 f.elements.login.readOnly=false
 const hint=f.querySelector('.loginHint')
 hint.textContent=''
 const stage=f.querySelector('.stage')
 stage.insertAdjacentHTML('afterbegin','<div class="renewJoin" role="status" tabindex="-1"><strong>Xác nhận lại Google</strong><p>Thông tin bạn vừa điền vẫn còn. Chọn lại tài khoản Google hoặc dùng email và mật khẩu để tiếp tục.</p></div>'+googleArea())
 advance(f,0)
 const banner=f.querySelector('.renewJoin')
 banner.focus({preventScroll:true})
 modal.scrollTop=0
 mountGoogle()
}
function advance(f, next) {
 if(next===1 && f.dataset.step==='0'){
 for(const el of f.querySelectorAll('.lookupField input')){
 if(!el.value.trim()){el.value='';continue}
 const rows=candidates(el)
 if(rows.length===1||rows[0]?.rank===0)el.value=el.name==='school'?rows[0].label:rows[0].value
 else{el.closest('details').open=true;el.focus();note("Chọn một gợi ý hoặc xóa để bỏ qua.");return false}
 }
 }
  if (f.processing) {
    note("Đợi ảnh xử lý xong nhé.");
    return false;
  }
  const i = +f.dataset.step,
    stages = f.querySelectorAll(".stage"),
    b = Object.fromEntries(new FormData(f)),
    x = readExtra(b);
  if (next > i) {
    if(i===1&&f.id==='join'&&!b.housing){
      f.querySelector('[name="housing"]').focus()
      note('Chọn Đã có phòng hoặc Chưa có phòng để tiếp tục.')
      return false
    }
    const bad = Array.from(
      stages[i].querySelectorAll("input,select,textarea"),
    ).find((el) => !el.checkValidity());
    if (bad) {
      bad.reportValidity();
      return false;
    }
    if (
      i === 0 &&
      b.login &&
      !/^[a-zA-Z0-9._-]{4,30}$|^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.login.trim())
    ) {
      note("Nhập email hoặc tên không dấu từ 4 đến 30 ký tự.");
      return false;
    }
    if (i === 1 && x.min > +b.budget) {
      note("Ngân sách tối thiểu cần nhỏ hơn hoặc bằng mức tối đa.");
      return false;
    }
    if (i === 2)
      for (const [k, [lo, hi]] of Object.entries(x.tolerances))
        if (lo > hi) {
          note(
            habits[k][0] + ": mức bắt đầu phải nhỏ hơn hoặc bằng mức kết thúc.",
          );
          return false;
        }
    if(i===4&&f.id==='join'&&f.googleToken&&Date.now()>=f.googleUntil){
      renewJoin(f)
      return false
    }
    if (i === 4) return true;
  }
  if (next < 0) {
    if (f.id === "join") open(loginForm());
    else {
      page = "discover";
      render();scrollTo(0,0)
    }
    return false;
  }
  if (next > i + 1) return false;
  if (next === 4) {
    const warnings = checkProfileConsistency(
      { ...x, bio: b.bio, budget_max: (+b.budget + 1) * 500 },
      x.answers,
    ).filter((v) => v.field !== "lifestyle.ac_temp");
    const avatar = f.avatar ?? me?.photo;
    $("#review").innerHTML = reviewSteps({bio:b.bio,extra:x,room:me?.room})+passport({name:b.name,age:+b.age,area:+b.area,budget:+b.budget,bio:b.bio,photo:avatar,extra:x,room:me?.room},true)+
      warnings
        .map((w) => '<p class="warn">' + esc(w.message) + "</p>")
        .join("");
  }
  f.dataset.step = next;
  if(f.id==='join')guestStep(8+Number(next));
  stages[i].hidden = true;
  stages[next].hidden = false;
  stages[next].querySelectorAll('select[name^="q_"]').forEach(wrapChoice);
  if (f.id === "join" && (i === 4 || next === 4)) mountChallenge(next === 4 && !f.googleToken ? f : null);
  f.querySelectorAll(".progress button").forEach((el, j) => {
    el.classList.toggle("current", j <= next);
    el.disabled = j > next;
    if(f.id==="join"){
      if(j===next) el.setAttribute("aria-current","step");
      else el.removeAttribute("aria-current");
    }
  });
  f.querySelector("[type=submit]").textContent =
    next === 4 ? (me ? "Lưu thay đổi" : "Tạo hồ sơ và tìm bạn") : "Tiếp tục";
  if (modal.open) modal.scrollTop = 0;
  else scrollTo(0, 0);
  const heading=stages[next].querySelector('h2')
  if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}
  return false;
}
import {SCORE_WEIGHTS} from './match-score.js'
function scoreBrief(m){
 const parts=[['Hai chiều',m.acceptance],['Thói quen',m.parts.habits],['Ngân sách',m.parts.budget]]
 return '<details class="scoreBrief"><summary>Chi tiết điểm ghép</summary><div>'+parts.map(([k,v])=>'<span>'+k+'<b>'+v+'%</b><meter min="0" max="100" value="'+v+'"></meter></span>').join('')+'</div><small>'+(!m.canInvite?'Vướng điều kiện bắt buộc. ':m.eligible?'Đạt tiêu chí hai chiều. ':'Cần trao đổi thêm. ')+(m.lifestyle.compared?'Hai bạn cùng trả lời '+m.lifestyle.compared+' tình huống.':'Chưa có câu trả lời chung.')+'</small></details>'
}
function breakdown(m, p) {
  const { parts: t, lifestyle: l } = m;
  const labels={acceptance:'Chấp nhận hai chiều',habits:'Thói quen',budget:'Ngân sách',move:'Ngày chuyển',lifestyle:'Tình huống'}
  const bars=Object.entries(SCORE_WEIGHTS).map(([key,w])=>{
    const value=t[key]??50
    const points=Number((value*w/100).toFixed(1)).toLocaleString('vi-VN')
    return `<div class="matchLine"><span>${labels[key]}${t[key]==null?' (chưa đủ dữ liệu)':''}</span><b>${points} / ${w}</b><meter aria-label="${labels[key]}" min="0" max="100" value="${value}"></meter></div>`
  }).join('')
  return `<section class="matchReport">
  <div class="matchHead" data-band="${scoreBand(m.score)}"><b style="--fit:${m.score}%">${m.score}%</b><div><strong>Độ tương thích</strong><div>${m.raw} trên ${m.max} điểm</div></div></div>
  <p>Chấp nhận nếp sống của nhau</p>
  <div class="mutualFit"><span>Bạn <b>${m.you_accept}%</b></span><span>Đối phương <b>${m.other_accept}%</b></span></div>
  ${bars}
  <p>${m.you_accept===m.other_accept?'Hai bên có cùng mức chấp nhận.':'Chênh '+Math.abs(m.you_accept-m.other_accept)+' điểm phần trăm. Hãy trao đổi về nhu cầu của bên có mức chấp nhận thấp hơn.'}</p>
  <p>Đã có dữ liệu cho ${Object.keys(SCORE_WEIGHTS).filter(k=>t[k]!=null).length}/5 tiêu chí chính. ${l.compared?'':'Chưa thể so sánh tình huống.'}</p>
  ${paired(p)?btn('livingLab','Thử đổi ưu tiên và nhập vai','outline',p.id):''}
  ${l.compared?'<p>Cùng quan điểm trong '+l.aligned+'/'+l.compared+' tình huống.</p>':''}
  ${t.school!=null?'<p>Trường học '+t.school+' / 4 điểm</p>':''}
  ${t.hometown!=null?'<p>Quê quán '+t.hometown+' / 2 điểm</p>':''}
  ${m.reasons.filter(r=>!m.limits?.includes(r)).map(r=>'<p class="difference">'+esc(r)+'</p>').join('')}
  <details><summary>Cách tính điểm</summary><p>Cộng điểm từng mục rồi làm tròn và quy về 100%. Mục thiếu dữ liệu được tính 50% trọng số. Trường và quê chỉ được tính khi đủ dữ liệu.</p><p>Ưu tiên khi mỗi bên đạt ít nhất 65% và trung bình nhân đạt 70% về mức chấp nhận, đồng thời khớp khu vực, ngân sách, lịch chuyển và điều kiện bắt buộc.</p></details>
  </section>
 ${
   l.discuss.length
     ? "<h3>Câu hỏi nên trao đổi</h3>" +
       prompts
         .filter((q) => l.discuss.includes(q.id))
         .map(
           (q) =>
             `<details class="discussion"><summary>${esc(q.topic)}</summary><p>${esc(q.discussion)}</p><div><b>Bạn</b>${esc(q.options[me.extra.answers[q.id] - 1])}</div><div><b>${esc(p.name)}</b>${esc(q.options[p.extra.answers[q.id] - 1])}</div></details>`,
         )
         .join("")
     : ""
 }
`;
}
function outside(e,el){
 const box=el.getBoundingClientRect()
 return e.target===el&&(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)
}
let startedOutside=false
modal.addEventListener('pointerdown',e=>{startedOutside=outside(e,modal)})
modal.addEventListener('click',e=>{
 if(startedOutside&&outside(e,modal)&&!modal.querySelector('code')&&!modal.querySelector('#roomForm')?.processing)modal.close()
 startedOutside=false
})
function stashInputs(){
 const el=modal.querySelector('#house,#expense,#costs')
 if(!el)return
 const k=el.id+':'+(el.closest('.nest')?.dataset.peer||'')
 const fields=[...el.querySelectorAll('input,select')]
 const keep=temporary.get(k)
 if(keep)fields.forEach((v,i)=>v.value=keep[i])
 el.addEventListener('input',()=>temporary.set(k,fields.map(v=>v.value)))
}
async function gemini(b){
 const result=b.parentElement.querySelector('output')
 b.disabled=true;result.textContent='Gemini đang soạn gợi ý…'
 try{
  const r=await fetch('/api/pilot',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'flash',to:b.dataset.id,consent:true})})
  const data=await r.json()
  if(r.ok&&data.source==='gemini'&&data.advice){result.textContent=data.advice;analyticsEvent('flash');b.textContent='Đã tạo với Gemini'}
  else {result.textContent=data.reason==='quota'?'Đã hết lượt Gemini hôm nay. Gợi ý theo hồ sơ vẫn dùng được.':'Chưa nhận được phản hồi từ Gemini. Gợi ý theo hồ sơ vẫn dùng được.';b.disabled=false}
 }catch{result.textContent='Không kết nối được. Gợi ý theo hồ sơ vẫn dùng được.';b.disabled=false}
}
let opener
modal.addEventListener("close", () => {
  if (modal.open) return;
  if(page==='connections'&&me&&hubIndex?.source!==people)dashboard()
  if($("#googlePrompt"))window.google?.accounts?.id?.cancel();
  const alert = modal.querySelector("[role=alert]");
  if (alert) {
    alert.hidden = true;
    document.body.append(alert);
  }
  clearChallenge();
  modal.replaceChildren();
  const back=opener
  opener=null
  if(back?.isConnected&&document.activeElement===document.body)back.focus({preventScroll:true})
});
function open(html, withGoogle = true) {
  if(!modal.open)opener=document.activeElement
  if (modal.querySelector("[role=alert]"))
    document.body.append(modal.querySelector("[role=alert]"));
  if($("#googlePrompt"))window.google?.accounts?.id?.cancel();
  clearChallenge();
  const closeButton=btn("close", "Đóng ×", "close")
  modal.innerHTML = (html.includes('id="muop"')?closeButton:'<div class="dialogBar">'+closeButton+'</div>') + html;
  const auth = modal.querySelector('#login,#join,#recover');
  if(auth){
    const brand=document.createElement('span');
    brand.className='authBrand';
    brand.textContent=auth.id==='join'?'Tạo tài khoản':'RoommateMatch';
    modal.querySelector('.dialogBar').prepend(brand);
    modal.setAttribute('aria-label',auth.id==='join'?'Tạo tài khoản':auth.querySelector('h2').textContent);
    modal.scrollTop=0;
  }else modal.removeAttribute('aria-label');
  if (!modal.open) modal.showModal();
  if(auth?.id==="login")guestStep(7)
  if(auth||modal.classList.contains("shortLogin"))fitLogin()
  stashInputs();
  if ($("#join")?.dataset.host)mountChallenge($("#join"))
  else if ($("#join")) {registrationOpened();bindDraft($("#join"),"join",changePhoto);setupPocket($("#join"))}
  if (withGoogle) mountGoogle();
  if(modal.querySelector('[data-a=keyLogin],#enroll'))prepareKeys().catch(()=>{})
  if ($("#recover")) mountChallenge($("#recover"));
  modal
    .querySelectorAll(".progress button:not(.current)")
    .forEach((b) => (b.disabled = true));
  modal.scrollTop = 0;
}
function versus() {
  const saved = people.filter((p) => p.saved);
  if(saved.length<2)return note('Bạn cần lưu ít nhất hai hồ sơ để so sánh.')
  const selectors = ["Bên trái", "Bên phải"].map((t, i) =>
    pick(
      t,
      "side" + i,
      saved.map((v) => v.name + ", " + v.age),
      i,
    ),
  );
  open(
    '<h2>So sánh với bạn</h2><div class="pairs" id="sides">' +
      selectors.join("") +
      '</div><label class="diffSwitch"><input type="checkbox" id="onlyDiff"> Chỉ xem điểm khác nhau</label><div id="compare"></div>',
  );
  sides();
}
function sides() {
  const saved = people.filter((p) => p.saved);
  const [a, b] = [...$("#sides").querySelectorAll("select")].map(
    (s) => saved[s.value],
  );
  if (!a || !b || a === b) {
    $("#compare").textContent = "Hãy chọn hai người khác nhau.";
    return;
  }
  const x = match(a),
    y = match(b);
  const row = (label, l, r) =>
    (String(l)===String(r)?'<tr class="samePair"><td>':'<tr><td>') +
    label +
    "</td><td>" +
    esc(l) +
    "</td><td>" +
    esc(r) +
    "</td></tr>";
  $("#compare").innerHTML =
    "<table><thead><tr><th>Tiêu chí</th><th>" +
    esc(a.name) +
    "</th><th>" +
    esc(b.name) +
    "</th></tr></thead><tbody>" +
    row("Tương thích", x.score + "%", y.score + "%") +
    row(
      "Ghép đôi",
      x.eligible ? "Đạt" : "Cần trao đổi",
      y.eligible ? "Đạt" : "Cần trao đổi",
    ) +
    row("Bạn chấp nhận", x.you_accept + "%", y.you_accept + "%") +
    row("Họ chấp nhận", x.other_accept + "%", y.other_accept + "%") +
    x.rows.map((r, i) => row(r.label, r.them, y.rows[i].them)).join("") +
    '</tbody></table><div class="spread">' +
    [a, b].map((p) => btn("detail", "Xem " + esc(p.name), "", p.id)).join("") +
    "</div>";
  const table=$("#compare table")
  const different=table.querySelectorAll('tbody tr:not(.samePair)').length
  const status=document.createElement('p')
  status.className='pairStatus'
  status.setAttribute('role','status')
  status.textContent=different?different+' tiêu chí khác nhau':'Các tiêu chí hiển thị đều giống nhau.'
  table.before(status)
  table.classList.toggle('justDiff',$('#onlyDiff').checked)
}
const themes=[
 ["Giờ nghỉ","Từ 23h đến 7h, dùng tai nghe và ra ngoài phòng khi gọi điện."],
 ["Việc nhà","Rửa bát sau khi ăn. Hai đứa đổi lượt dọn bếp và nhà tắm mỗi Chủ nhật."],
 ["Chi phí","Chia đôi tiền nhà và điện nước. Gửi ảnh hóa đơn trước khi thanh toán vào ngày 5."],
 ["Khách đến chơi","Nhắn trước khi dẫn khách về. Khách ngủ lại khi cả hai cùng đồng ý."],
 ["Đồ cá nhân","Hỏi trước khi mượn đồ. Mỗi người dùng một ngăn tủ lạnh riêng."],
 ["Chuyển đi","Báo nhau trước 30 ngày, cùng kiểm tra đồ đạc và đối chiếu tiền cọc với chủ nhà."]
];
function livingBanner(){
 const peers=people.filter(paired)
 const intro=peers.length===1?'Bạn và '+esc(peers[0].name):'Không gian của bạn'
 return '<section class="homeWelcome"><div><small>'+intro+'</small><h2>Sống chung</h2><p>Chia việc nhà, ghi khoản đã chi và cùng thống nhất nếp sống.</p>'+btn('nest','Mở không gian','primary')+'</div><img src="/living.webp" alt="" decoding="async"></section>'
}
function agreement(p){
 return '<div id="shared">'+btn("nest","Sống chung","primary",p.id)+btn("nestRules","Thỏa thuận sống chung","",p.id)+'</div>'
}
const paired=p=>p.sent&&p.received;
const needsAnswer=p=>p.messages.length>0&&p.messages.at(-1).to!==p.id
function viewSteps(p,n,action){
 const step=(k,both,label,yes,no)=>'<div class="visitStep"><div><b>'+label+'</b><small>'+(both?'Cả hai đã xác nhận':n[k]?'Bạn đã xác nhận':'Chưa xác nhận')+'</small></div>'+action(n[k]?no:yes,n[k]?'Rút xác nhận':'Xác nhận','outline')+'</div>'
 return '<section class="viewSteps"><small>TỪ TRÒ CHUYỆN ĐẾN Ở CÙNG</small><h3>Hẹn xem phòng cùng '+esc(p.name)+'</h3><p>Hẹn ở nơi công cộng, rủ thêm bạn đi cùng. Chỉ đặt cọc sau khi đã kiểm tra phòng và người cho thuê.</p>'+action('draftVisit',unsent.get(p.id)?.trim()?'Mở bản nháp tin nhắn':'Soạn lời hẹn xem phòng','primary')+step('planned',n.bothPlanned,'Đã thống nhất lịch hẹn','nestPlan','nestUnplan')+step('visited',n.bothVisited,'Đã cùng đi xem phòng','nestVisit','nestUnvisit')+'<small>Các mốc là tùy chọn. Chỉ khi cả hai xác nhận, mốc mới được tính cho cặp. Không cần nhập địa chỉ hay lịch hẹn.</small></section>'
}
const statusOf=n=>!n?.version?'Chưa có đề xuất':n.both?'Cả hai đã đồng ý':n.mine?'Đang chờ phản hồi':'Chờ bạn xác nhận';
const drafts=new Map();
function room(id,rules=false){
 const pairs=people.filter(paired), p=pairs.find(x=>x.id===id)
 if(!p){
  open('<section class="nest"><div class="nestCover"><h2>Sống chung</h2></div><article><h3>'+(pairs.length?'Bạn muốn mở cùng ai?':'Bắt đầu từ một kết nối')+'</h3>'+
  (pairs.length?pairs.map(x=>btn(rules==='ledger'?'nestLedger':rules?'nestRules':'nest',esc(x.name)+'<small>'+statusOf(x.note)+'</small>','nestPeer',x.id)).join(''):'<p>Khi cả hai nhận lời kết nối, bạn có thể phân việc, đánh dấu việc đã làm và cùng duyệt thỏa thuận.</p>'+btn(me?'browse':'login',me?'Khám phá hồ sơ':'Đăng nhập','primary'))+
  '<h3>Hai bạn có thể bàn gì trước?</h3>'+themes.map(([label,v])=>'<details><summary>'+label+'</summary><p>'+v+'</p></details>').join('')+btn('bill','Thử chia chi phí')+'</article></section>',false)
  return
 }
 const n=p.note||{}, tasks=n.tasks||[], completed=tasks.filter(t=>t.done).length
 const key=p.id+':'+(n.version||0)
 const action=(a,label,c='')=>btn(a,label,c,p.id)
 const head='<section class="nest" data-peer="'+p.id+'" data-version="'+(n.version||0)+'" data-rev="'+(n.rev||0)+'"><div class="nestCover"><h2>Sống chung</h2><b>Bạn và '+esc(p.name)+'</b></div><div class="nestTabs">'+action('nest',n.livingTogether?'Việc nhà':'Kế hoạch',rules?'':'chosen')+action('nestRules','Thỏa thuận',rules===true?'chosen':'')+action('nestLedger','Sổ chi',rules==='ledger'?'chosen':'')+'</div><article>'
 const tail='<div class="nestEnd">'+action("nestSync","Tải lại")+btn("nest","Đổi người")+'</div><small>Chỉ hai người cùng xem. Ngắt kết nối sẽ xóa các xác nhận, bảng việc, sổ chi và thỏa thuận. Tránh ghi mật khẩu, giấy tờ hoặc thông tin ngân hàng.</small></article></section>'
 const statusPanel=stayPanel(n)+'<div class="fitBox moveStatus"><b>'+(n.livingTogether?'Cả hai xác nhận đang ở cùng':n.moved?'Bạn đã xác nhận đang ở cùng':'Hai bạn đã dọn vào ở cùng chưa?')+'</b><p>'+(n.livingTogether&&n.togetherAt?'Hai bạn cùng xác nhận ngày '+new Date(n.togetherAt).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+'. ':'')+'Chỉ xác nhận khi đã thực sự ở cùng. Khi cả hai xác nhận, hệ thống lưu thời điểm để thống kê số cặp. Bạn có thể rút bất cứ lúc nào.</p>'+action(n.moved?'nestLeave':'nestMove',n.moved?'Rút xác nhận':'Tôi đã dọn vào ở cùng','outline')+'</div>'
 const board='<small>ĐÃ XONG '+completed+' / '+tasks.length+'</small><progress max="'+(tasks.length||1)+'" value="'+completed+'"></progress><h3>Việc nhà</h3>'+
 (tasks.length?tasks.map((t,i)=>'<div class="nestRow">'+btn('nestTick','<span>'+(t.done?'✓':'')+'</span><div>'+(t.done?'<s>'+esc(t.title)+'</s>':esc(t.title))+'<small>'+(t.who===null?'Cả hai':t.who===p.id?esc(p.name):'Bạn')+(t.due?'<br>'+(!t.done&&t.due<todayVN()?'<b class="pastDue">Quá hạn</b> ':'Hạn ')+t.due.split('-').reverse().join('/'):'')+'</small></div>','',i)+btn('nestRemove','Xóa','',i)+'</div>').join(''):'<p>Chưa có việc nào. Thử bắt đầu với một việc nhỏ hôm nay.</p>')+
 '<form id="house"><label>Việc cần làm<input name="title" placeholder="Ví dụ, lau bếp tối thứ Sáu" required maxlength="80"></label><label>Hạn hoàn thành (tùy chọn)<input name="due" type="date" min="2000-01-01" max="2099-12-31"></label><div class="nestPick"><label>Phụ trách<select aria-label="Người phụ trách" name="who"><option value="both">Cả hai</option><option value="self">Bạn</option><option value="other">'+esc(p.name)+'</option></select></label><button class="primary">Thêm việc</button></div></form>'+
 action('nestRules','Thỏa thuận sống chung<small>'+statusOf(n)+'</small>','nestPeer')
 const topics=match(p).lifestyle.discuss
 const suggestions=prompts.filter(q=>topics.includes(q.id)).slice(0,3)
 const terms='<h3>Thỏa thuận sống chung</h3><b>'+statusOf(n)+'</b>'+
 (n.version?'<small>Phiên bản '+n.version+(n.at?' ngày '+new Date(n.at).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'')+'</small><p class="paper">'+esc(n.text)+'</p>'+(!n.mine?action('nestAgree','Đồng ý với bản '+n.version,'primary'):''):'')+
 (suggestions.length?'<div class="fitBox"><b>Hai bạn có lựa chọn khác nhau</b><p>Thêm câu hỏi vào bản nháp để cùng thống nhất trước khi gửi.</p>'+suggestions.map(q=>btn('nestQuestion','+ '+esc(q.topic),'outline',q.id)).join('')+'</div>':'')+
 '<form id="agreement"><h3>'+(n.version?'Đề xuất thay đổi':'Cùng viết bản đầu tiên')+'</h3><p>Chọn chủ đề để thêm câu gợi ý rồi sửa theo cách của hai bạn.</p><div class="nestTopics">'+themes.map(([t],i)=>btn("nestInsert","+ "+t,"",i)).join('')+'</div><label>Nội dung<textarea name="text" rows="7" required maxlength="1800" placeholder="Hai đứa mình thống nhất…">'+esc(drafts.get(key)??n.text??'')+'</textarea></label><small>Nháp giữ khi chuyển mục trong trang này. Gửi sẽ thay bản hiện tại và tính là bạn đồng ý. Người kia cần xác nhận lại.</small><button class="primary">Gửi đề xuất</button></form>'
 open(head+(rules==='ledger'?ledgerView(p):rules?terms:(n.livingTogether?statusPanel+board:pairSearchButton(p)+action('movePlan49','So sánh chi phí và ngày dọn vào','outline')+viewSteps(p,n,action)+statusPanel+board))+tail,false)
 const sel=modal.querySelector('#stillHere')
 if(sel){
  modal.querySelector('#whyEnd').value='4'
  sel.onchange=()=>{modal.querySelector('#stayWhy').hidden=sel.value!=='no'}
 }
 if(rules===true)$('#agreement textarea').oninput=e=>drafts.set(key,e.target.value)
}
async function roomAction(a,b,data={}){
 const el=$('.nest'), id=el?.dataset.peer, rules=$('#expense')?'ledger':!!$('#agreement')
 if(a==='nestQuestion'){
  const q=prompts.find(q=>String(q.id)===b.dataset.id),ta=$('#agreement textarea')
  const next=(ta.value.trim()+'\n\n'+q.topic+', '+q.discussion).trim()
  if(next.length>1800)return note('Tối đa 1.800 ký tự.')
  ta.value=next;ta.dispatchEvent(new Event('input'));ta.focus();return
 }
 if(a==='nestInsert'){
  const ta=$('#agreement textarea'), [title,body]=themes[+b.dataset.id], value=(ta.value.trim()+'\n\n'+title+': '+body).trim()
  if(value.length>1800)return note("Tối đa 1.800 ký tự.")
  ta.value=value;ta.dispatchEvent(new Event('input'));ta.focus();return
 }
 if(['nest','nestRules','nestLedger'].includes(a))return room(b.dataset.id||(!el&&threads().length===1?threads()[0].id:''),a==='nestLedger'?'ledger':a==='nestRules')
 const version=+el.dataset.version, rev=+el.dataset.rev
 if(a==='nestRemove'&&!confirm('Xóa việc này khỏi bảng của cả hai?'))return
 if(a==='agreement'&&version&&!confirm('Thay bản hiện tại và yêu cầu xác nhận lại?'))return
 if(a==='expense')data.amount=Number(data.amount.replaceAll('.',''))
 if(a==='nestCancel'&&!confirm('Bỏ khoản đang chờ khỏi sổ chung?'))return
 if(a==='nestConfirm'&&!confirm('Xác nhận khoản đã trả và cập nhật số dư của hai người?'))return
 if(a==='nestMove'||a==='nestLeave')data.value=a==='nestMove'
 const steps={nestPlan:['planned',true],nestUnplan:['planned',false],nestVisit:['visited',true],nestUnvisit:['visited',false]}
 if(steps[a]){data.stage=steps[a][0];data.value=steps[a][1]}
 const survey=a==='nestStay'||a==='nestErase'
  if(survey){
   data.day=Number(b.dataset.id)
   if(a==='nestErase'){
    if(!confirm('Xóa câu trả lời này? Trạng thái ở chung sẽ được giữ nguyên.'))return
    data.erase=true
   }else{
    if(!$('#stillHere').value||!$('#stayRate').value)return note('Chọn tình trạng và mức hài lòng trước khi lưu.')
    data.still=$('#stillHere').value==='yes'
    data.score=+$('#stayRate').value
    data.reason=data.still?null:+$('#whyEnd').value
    if(!data.still&&!confirm('Lưu phản hồi và rút xác nhận ở chung của bạn?'))return
   }
  }
  const op=survey?'stay':steps[a]?'viewing':{nestMove:'moveIn',nestLeave:'moveIn',expense:'expense',nestCancel:'cancelCost',nestConfirm:'confirmCost',house:'add',nestRemove:'remove',nestTick:'toggle'}[a]
 b.disabled=true
 try{
  await request(op?'house':a==='nestSync'?'read':a==='nestAgree'?'agree':'agreement',{...data,to:id,version,rev,op,index:+b.dataset.id})
  if(survey)note(data.erase?'Đã xóa phản hồi.':'Đã ghi nhận phản hồi của bạn.')
  if(['house','expense'].includes(a))temporary.delete(a+':'+id)
  if(a==='agreement')drafts.delete(id+':'+version)
  if(el.isConnected&&modal.open){room(id,rules);if(steps[a]){const step=modal.querySelectorAll('.visitStep')[data.stage==='visited'?1:0];step?.querySelector('button')?.focus({preventScroll:true});step?.scrollIntoView({block:'nearest'})}}
 }catch(err){note(err.message)}finally{b.disabled=false}
}
const openingLines=[
 'Mình muốn tìm hiểu thêm về nếp sống của bạn. Bạn thường nghỉ ngơi lúc mấy giờ?',
 'Bạn đang ưu tiên khu nào để tiện đi học hoặc đi làm?',
 'Mình muốn tính cả điện nước và phí dịch vụ. Bạn dự tính tổng chi mỗi tháng khoảng bao nhiêu?',
 'Bạn dự định chuyển vào khi nào? Mình cùng xem lịch có khớp không nhé.',
 'Mình muốn trao đổi trước về cách chia việc nhà. Bạn thích sắp xếp thế nào?'
]
function openingText(key,to){
 return Number.isInteger(key)&&openingLines[key]?'Chào '+to+'! '+openingLines[key]:''
}
function inviteComposer(p){
 if(!p||p.sent||p.received||limitedFor(p)||me.extra?.hidden||!match(p).canInvite)return p&&detail(p.id,false)
 const order=[...new Set([p.area===me.area?2:1,p.extra?.move?3:0,0,1,2,3,4])]
 open('<section class="homieIdeas" id="intro49"><h2>Mời '+esc(p.name)+' kết nối</h2><p>Chọn một câu để bạn ấy dễ trả lời.</p><label>Chủ đề<select>'+order.map(i=>'<option value="'+i+'">'+['Giờ giấc','Khu vực','Chi phí','Ngày chuyển vào','Việc nhà'][i]+'</option>').join('')+'<option value="">Không kèm lời nhắn</option></select></label><p class="fitBox" aria-live="polite"></p>'+btn('sendIntro','Gửi lời mời','primary',p.id)+btn('detail','Xem lại hồ sơ','',p.id)+'</section>',false)
 const field=$('#intro49 select')
 field.onchange=()=>{$('#intro49 p.fitBox').textContent=field.value===''?'Chỉ gửi lời mời kết nối.':openingText(+field.value,p.name)}
 field.onchange()
}
async function sendIntro(b){
 const field=$('#intro49 select'),p=people.find(p=>p.id===b.dataset.id)
 if(!field||b.disabled||!p)return
 if(p.received||p.sent)return detail(p.id,false)
 b.disabled=true
 try{
  await request('invite',{to:p.id,opening:field.value===''?null:+field.value})
  if(b.isConnected)modal.close()
  render();note('Đã gửi lời mời cho '+p.name)
 }catch(e){note(e.message)}finally{b.disabled=false}
}
function pendingOpening(p){
 if(!me||p.sent===p.received)return ''
 const t=openingText(p.opening,p.received?me.name:p.name)
 return t?'<div class="fitBox"><b>'+(p.received?'Lời nhắn từ '+esc(p.name):'Lời nhắn của bạn')+'</b><p>'+esc(t)+'</p></div>':''
}
function inviteLabel(p){
 const waiting=p.invitedAt>0&&Date.now()+clockOffset-p.invitedAt>=86400000
 return (waiting?'Đang chờ bạn phản hồi':'Lời mời kết nối')+(Number.isInteger(p.opening)?' · Có lời nhắn':'')
}

function movePlan(id){
 const p=threads().find(x=>x.id===id)
 if(!p||!me||paused||hiddenByAdmin)return
 const cash=(key,label,value='')=>'<label>'+label+'<input inputmode="numeric" maxlength="9" data-fund="'+key+'" placeholder="Nhập số tiền" value="'+value+'"></label>'
 const today=new Date(Date.now()+clockOffset+25200000).toISOString().slice(0,10)
 const dates=[me,p].map(x=>x.extra?.move).filter(x=>/^20\d\d-\d\d-\d\d$/.test(x||'')&&x>=today).sort()
 open('<section class="nest" id="movePlan49"><div class="nestCover"><h2>Trước khi ở chung</h2><b>Bạn và '+esc(p.name)+'</b></div><article><small>Chi phí cả phòng · Đồng</small>'+
 cash('rent','Tiền thuê mỗi tháng')+cash('fees','Điện nước và phí mỗi tháng','0')+cash('deposit','Tổng tiền cọc một lần','0')+
 '<label>Phần bạn trả<select>'+[50,40,60,30,70].map(n=>'<option value="'+n+'">'+n+'% · '+esc(p.name)+' trả '+(100-n)+'%</option>').join('')+'</select></label>'+
 '<label>Ngày dự kiến dọn vào<input type="date" min="'+today+'" value="'+(dates.at(-1)||'')+'"></label><p class="fitBox" aria-live="polite"></p>'+
 '<small>Tỷ lệ áp dụng cho cả tiền thuê, phí và cọc. Tháng đầu gồm một tháng đủ và tiền cọc. Chưa tính các khoản khác.</small>'+
 '<div>'+btn('planTerms','Thêm vào nháp thỏa thuận','primary',id)+'</div>'+btn('nest','Quay lại','',id)+'</article></section>',false)
 const box=$('#movePlan49'),result=box.querySelector('.fitBox'),apply=box.querySelector('[data-a=planTerms]')
 let summary=''
 function calculate(){
  apply.disabled=true;summary=''
  const [rent,fees,deposit]=Array.from(box.querySelectorAll('[data-fund]'),el=>/^\d{1,9}$/.test(el.value.trim())?Number(el.value):NaN)
  const share=Number(box.querySelector('select').value),day=box.querySelector('[type=date]')
  if(!Number.isSafeInteger(rent+fees+deposit)||rent<=0){result.textContent='Nhập tiền thuê và các khoản bằng số nguyên. Ghi 0 nếu không có.';return}
  const all=rent+fees,mine=Math.round(all*share/100),hold=Math.round(deposit*share/100)
  const lines=[me,p].map((x,i)=>{
   const monthly=i?all-mine:mine,paid=i?deposit-hold:hold,delta=monthly-(x.budget+1)*500000
   const status=Number.isFinite(delta)?delta>0?'Vượt ngân sách '+vnd(delta):'Trong ngân sách':'Chưa có ngân sách'
   return {monthly,paid,pct:i?100-share:share,name:x.name,text:x.name+' ('+(i?100-share:share)+'%): '+vnd(monthly)+'/tháng, cọc '+vnd(paid)+', tháng đầu '+vnd(monthly+paid),status}
  })
  result.innerHTML=lines.map(l=>'<strong>'+esc(l.name)+' · '+l.pct+'%</strong><br>Hằng tháng '+vnd(l.monthly)+' · Cọc '+vnd(l.paid)+'<br><b>Tháng đầu '+vnd(l.monthly+l.paid)+'</b><br><small>'+esc(l.status)+'</small>').join('<br><br>')
  if(!day.value||!day.validity.valid||day.value<today){result.innerHTML+='<br>Chọn ngày dọn vào từ hôm nay.';return}
  summary='Dự kiến dọn vào '+day.value.split('-').reverse().join('/')+'. Tiền thuê '+vnd(rent)+', phí dự tính '+vnd(fees)+'/tháng.\n'+lines.map(x=>x.text).join('\n')+'\nCùng thống nhất ngày đóng tiền và cách hoàn cọc.'
  apply.disabled=false
 }
 box.oninput=box.onchange=calculate
 calculate()
 apply.onclick=e=>{
  e.stopPropagation();calculate()
  if(!summary)return
  const current=threads().find(x=>x.id===id)
  if(!current||current.note?.version!==p.note?.version)return note('Thỏa thuận đã thay đổi. Hãy mở lại bảng chi phí.')
  const key=id+':'+(p.note?.version||0),old=drafts.get(key)??p.note?.text??''
  const next=old.includes(summary)?old:[old,summary].filter(Boolean).join('\n\n')
  if(next.length>1800)return note('Bản nháp dài quá 1.800 ký tự. Hãy rút gọn trước.')
  drafts.set(key,next);room(id,true);$('#agreement textarea')?.focus()
 }
}

function invitationNotice(p,m){
 if(!me||p.sent&&p.received)return ''
 if(p.sent)return '<p class="inviteNotice">Đã gửi lời mời. Bạn có thể nhắn tin khi người ấy đồng ý.</p>'
 if(limitedFor(p))return '<p class="inviteNotice" tabindex="-1">Quản trị viên đã tạm giới hạn gửi lời mời mới. Bạn vẫn có thể nhận và trả lời lời mời.</p>'
 if(!me.extra?.hidden&&m.canInvite)return ''
 const why=me.extra?.hidden?'Hồ sơ của bạn đang ẩn. Bạn có thể bật lại trong mục Hồ sơ.':(m.limits||m.reasons).join('. ')+'.'
 return '<section class="inviteNotice" tabindex="-1"><strong>Chưa thể gửi lời mời</strong><p>'+esc(why)+'</p>'+(me.extra?.hidden?'':'Hai bạn có thể kết nối khi đáp ứng điều kiện của nhau.')+'</section>'
}
function detail(id,trackView=true) {
  const p = (me ? people : examples).find((x) => x.id === id);
  if (!p) return modal.close();
  if(!me&&trackView)guestStep(3)
  if(trackView)signal('profile');focusId = id;
  const m = match(p),
    { score, rows } = m;
  const connected = p.sent && p.received;
  const missing=!me&&score==null?['area','budget','sleep'].filter(k=>sampleFilter[k]==null||sampleFilter[k]===''):[]
  open(`<div class="profileSheet">${pendingOpening(p)}${me?passport(p):`<small class="demoName">Hồ sơ mẫu</small><div class="person rmDemo">${portrait(p)}<div><h3>${esc(p.name)}, ${p.age}</h3>${genders[p.gender]} tại ${fields.area[1][p.area]}</div></div>
 <p>${[p.extra?.school, p.extra?.hometown].filter(Boolean).map(esc).join(", ")}</p><p>${esc(p.bio)}</p>`}<div class="sheetActions">${me ? btn("save", heart+(p.saved ? " Đã lưu" : " Lưu hồ sơ"), "bookmark") : ""}
 ${connected?btn("talk","Nhắn tin","primary",p.id):""}
 ${me&&!p.sent&&!limitedFor(p)&&m.canInvite&&!me.extra?.hidden?btn("invite",p.received?"Chấp nhận lời mời":"Gửi lời mời","primary"):""}
 </div>${connected?agreement(p):invitationNotice(p,m)}
 ${connected?'<div class="moveLink">'+btn('moveStatus','Tình trạng ở cùng','',p.id)+'</div>':''}
 ${me?'<div id="pairPanel">'+btn('analyzePair','So sánh nếp sống của hai bạn','pairButton',p.id)+'</div>':''}
 ${me?'':'<h2 class="scoreTitle">'+(score==null?'Đã chọn '+m.selected+' trong 3 tiêu chí':score+'% tương thích')+'</h2><p>Hồ sơ mẫu'+(rows[0].same?' · Cùng khu vực '+rows[0].them:'')+'</p>'}
 ${me ? breakdown(m,p)+feedback(p) : ""}
 ${missing.length?'<div class="moreCriteria">'+missing.map(k=>btn('fillCriterion',({area:'Chọn khu vực',budget:'Chọn ngân sách',sleep:'Chọn giờ ngủ'})[k],'',k)).join('')+'</div>':''}
 <h3 class="rmCompare">So sánh từng tiêu chí</h3>
 <table aria-label="So sánh từng tiêu chí"><thead><tr><th>Tiêu chí</th><th>Bạn</th><th>${esc(p.name)}</th></tr></thead><tbody>
 ${rows.map((r) => `<tr class="${r.same ? "yes" : ""}"><td>${r.label}</td><td data-owner="Bạn">${r.you}</td><td data-owner="${esc(p.name)}">${r.them}</td></tr>`).join("")}</tbody></table>
 <p>${
   !me&&score==null ? "Chọn đủ khu vực, ngân sách và giờ ngủ để xem điểm tương thích." : rows.some((r) => !r.same)
     ? "Nên trao đổi thêm về " +
       rows
         .filter((r) => !r.same)
         .map((r) => r.label.toLowerCase())
         .join(", ") +
       "."
     : "Hãy trao đổi thêm về chi phí chung và ngày chuyển đến."
 }</p>
 ${me || score==null ? "" : `<details><summary>Cách tính điểm</summary><p>Trọng số ${rows.map((r) => r.label.toLowerCase() + " " + r.w).join(", ")}. Khu vực cần trùng, ngân sách tính theo mức thấp chia mức cao. Thói quen lệch một mức được nửa điểm, hai mức được 0. Tổng quy về 100%. Điểm này không xác minh danh tính.</p></details>`}
 ${me ? (p.sent ? btn("withdraw", connected ? "Ngắt kết nối" : "Rút lời mời") : (p.received ? btn("decline", "Từ chối") : "")) + btn("flagMenu","Báo cáo") + btn("block", "Chặn", "danger") : go}</div>`);
 const bar=modal.querySelector('.dialogBar');
 bar.classList.add('rmSheetBar');
 bar.insertAdjacentHTML('afterbegin','<div role="group" aria-label="Đến phần hồ sơ">'+btn('sheetJump','Hồ sơ','','start')+btn('sheetJump','Phù hợp','','fit')+btn('sheetJump','So sánh','','compare')+'</div>');
 modal.setAttribute('aria-label','Hồ sơ '+p.name);
}
let activePeer="",latestRequest=0,pollBusy=false,checking=false;
const unsent=new Map()
const threads=()=>people.filter(p=>p.sent&&p.received).sort((a,b)=>(b.messages.at(-1)?.at||0)-(a.messages.at(-1)?.at||0))
function unread(p,mark=false){
 const key='rm:seen:'+draftKey+':'+p.id
 const received=p.messages.filter(m=>m.to!==p.id)
 try{
   if(mark)localStorage.setItem(key,String(received.at(-1)?.at||0))
   return received.filter(m=>m.at>Number(localStorage.getItem(key)||0)).length
 }catch{return 0}
}
const countBadge=n=>n?'<b class="counter">'+n+'</b>':''
const tabPaths={
 discover:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M16 8l-2.6 5.4L8 16l2.6-5.4Z',
 connections:'M15 21v-2a6 5 0 0 0-12 0v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M17 4q6 4 0 7 M18 15q4 1 4 6',
 inbox:'M6 4h12q3 0 3 3v9q0 3-3 3H9l-6 3V7q0-3 3-3 M8 10h8 M8 14h5',
 living:'M2 11l10-8 10 8 M5 9v12h14V9 M10 21v-7h4v7'
}
const needLabels={looking:'Vẫn đang tìm bạn',found:'Đã tìm được bạn',rest:'Tạm ngừng tìm'}
const meetingPlaces=['Quán cà phê gần phòng','Sảnh tòa nhà','Cổng trường']
const visitOptions=['Muốn bàn tiếp chuyện ở chung','Cần thêm thời gian','Chi phí chưa phù hợp','Vị trí chưa thuận tiện','Nếp sống khác nhau','Lý do khác']
function reviewCards(){
 const rows=threads().filter(p=>p.note?.visited&&(!p.note.livingTogether||p.note.visitAnswer!=null))
 if(!rows.length)return ''
 return rows.map(p=>{
  const choice=p.note.visitAnswer
  return '<details data-review="'+p.id+'" data-version="'+p.note.rev+'" '+(choice==null?'open':'')+'><summary>Sau khi xem phòng · '+esc(p.name)+'</summary>'+
   '<p>Điều gì ảnh hưởng đến quyết định của bạn?</p><small>Trả lời tùy chọn. Người kia không thấy lựa chọn của bạn. Nhóm dùng phản hồi để thống kê và cải thiện dịch vụ.</small>'+
   '<label>Ý kiến của bạn<select aria-label="Ý kiến sau buổi xem phòng"><option value="">Chọn câu trả lời</option>'+visitOptions.map((t,i)=>'<option value="'+i+'" '+(choice===i?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'+
   btn('answerVisit',choice==null?'Lưu phản hồi':'Cập nhật phản hồi','',p.id)+(choice!=null?btn('eraseVisit','Xóa phản hồi','',p.id):'')+
   (choice===0?btn('talk','Trao đổi bước tiếp theo','',p.id):'')+'</details>'
 }).join('')
}
async function sendReview(b){
 if(!me||paused||hiddenByAdmin||b.disabled)return
 if(page==='edit')return note('Hãy lưu hồ sơ trước khi cập nhật.')
 const box=b.closest('[data-review]'),choice=box.querySelector('select').value
 const erase=b.dataset.a==='eraseVisit'
 if(!erase&&!choice)return note('Bạn chưa chọn câu trả lời.')
 if(erase&&!confirm('Xóa phản hồi của bạn và giữ xác nhận xem phòng?'))return
 b.disabled=true
 try{
  await request('house',{op:'visitAnswer',rev:Number(box.dataset.version),to:box.dataset.review,choice:erase?null:Number(choice)})
  render()
  if(modal.open&&b.isConnected)showNotices()
  note(erase?'Đã xóa phản hồi.':'Đã lưu phản hồi của bạn.')
 }catch(e){note(e.message)}finally{b.disabled=false}
}
function mutualPicks(){
 if(!me||me.extra?.hidden||needDue()||me.demand?.state!=='looking'||limited||paused||hiddenByAdmin)return []
 return people.filter(p=>p.mutualFit>=80&&!p.sent&&!p.received&&!p.extra?.hidden).sort((a,b)=>b.mutualFit-a.mutualFit).slice(0,3)
}
function mutualCards(){
 const picks=mutualPicks()
 if(!picks.length)return ''
 return '<details open><summary>Hợp nhau từ cả hai phía</summary><p>Cả hai đều đạt từ 80% theo tiêu chí của nhau. Bạn quyết định có gửi lời mời hay không.</p>'+
 picks.map(p=>{
  const reasons=[p.room?.area===me.area?'Có phòng trong khu bạn tìm':p.area===me.area?'Cùng khu vực':'',p.sleep!=null&&p.sleep===me.sleep?'Cùng giờ ngủ':'',p.budget===me.budget?'Cùng mức ngân sách':''].filter(Boolean)
  return btn('detail','<span><strong>'+esc(p.name)+' · Từ '+p.mutualFit+'%</strong><br><small>'+esc(reasons.slice(0,2).join(' · ')||fields.area[1][p.area])+'</small></span>','',p.id)
 }).join('')+'<small>Đây là mức chấp nhận thấp hơn giữa hai bên, khác với điểm tổng hợp. Gợi ý độc lập với bộ lọc đang mở.</small></details>'
}

function freshPicks(){
 if(!me||me.extra?.hidden||me.demand?.state!=='looking'||needDue()||paused||hiddenByAdmin)return ''
 const now=Date.now()+clockOffset,week=604800000
 const picks=[]
 for(const p of people){
  if(p.mutualFit>=80||p.id===me.id||p.sent||p.received||p.blocked||p.extra?.hidden||limitedFor(p))continue
  const stamp=Math.max(p.postedAt||0,p.editedAt||0)
  if(!stamp||stamp>now||now-stamp>=week)continue
  const m=match(p)
  if(!m.eligible||!m.canInvite||!Number.isFinite(m.score)||m.score<80)continue
  const same=(p.room?.area??p.area)===me.area
  const room=same&&me.extra?.housing==='seeking'&&!!p.room
  const reasons=[room?'Có phòng trong khu bạn tìm':same?'Cùng khu vực':'',p.sleep!=null&&p.sleep===me.sleep?'Cùng giờ ngủ':'',p.noise!=null&&p.noise===me.noise?'Cùng mức ồn mong muốn':''].filter(Boolean)
  picks.push({p,stamp,score:m.score,rank:m.score+(room?6:same?3:0),why:reasons.slice(0,2).join(' · ')||'Khớp tiêu chí hai bên'})
 }
 if(!picks.length)return ''
 return '<details open><summary>Gợi ý cho bạn</summary><p>Hồ sơ trong danh sách đã tải, đăng hoặc cập nhật trong 7 ngày qua.</p>'+
 picks.sort((a,b)=>b.rank-a.rank||b.stamp-a.stamp).slice(0,3).map(({p,score,why})=>btn('detail','<span><strong>'+esc(p.name)+' · '+score+'%</strong><br><small>'+(p.postedAt&&now-p.postedAt<week?'Mới đăng':'Vừa cập nhật')+' · '+esc(why)+'</small></span>','',p.id)).join('')+'</details>'
}
function viewingAlarm(when){
 const left=when-Date.now()-clockOffset
 return left>3660000?60:left>660000?10:0
}
function calendarSlot(id,rev){
 const p=threads().find(p=>p.id===id),s=p?.note?.appointment
 if(!s?.accepted||p.note.rev!==rev||s.when<=Date.now()+clockOffset)return note('Lịch đã thay đổi. Hãy mở lại Thông báo.')
 const stamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d+Z/,'Z')
 const uid=Array.from(crypto.getRandomValues(new Uint32Array(4)),v=>v.toString(16)).join('')
 const alarm=viewingAlarm(s.when)
 const data=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//RoommateMatch//Viewing//VI','BEGIN:VEVENT','UID:'+uid+'@roommatematch-hanoi.vercel.app','DTSTAMP:'+stamp(Date.now()),'DTSTART:'+stamp(s.when),'DURATION:PT1H','SUMMARY:Xem phòng cùng bạn ở ghép','LOCATION:'+meetingPlaces[s.place],'BEGIN:VALARM','TRIGGER:-PT'+alarm+'M','ACTION:DISPLAY','DESCRIPTION:Sắp đến giờ xem phòng','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data],{type:'text/calendar;charset=utf-8'}))
 a.download='Hen-xem-phong.ics';document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 note('Mở tệp để thêm vào lịch. Nếu đổi hẹn, hãy sửa lịch đã lưu.')
}
function followViewing(b){
 if(!me||paused||hiddenByAdmin||b.disabled)return
 if(page==='edit')return note('Hãy lưu hồ sơ và quay lại Khám phá trước khi cập nhật.')
 const {a,id,rev}=b.dataset
 if(a==='saveViewing')return calendarSlot(id,Number(rev))
 const seen=a==='seenViewing'
 if(!confirm(seen?'Xác nhận bạn đã xem phòng với người này?':'Gỡ lịch cũ cho cả hai để có thể hẹn lại?'))return
 b.disabled=true
 request('house',{to:id,rev:Number(rev),...(seen?{op:'viewing',stage:'visited',value:true}:{op:'appointment',choice:'cancel'})}).then(()=>{
  if(page!=='edit')render()
  if(modal.open&&b.isConnected)showNotices()
  note(seen?'Đã ghi nhận bạn xem phòng.':'Đã gỡ lịch. Bạn có thể trao đổi giờ mới trong tin nhắn.')
 }).catch(e=>note(e.message)).finally(()=>{b.disabled=false})
}


function noticeItems(){
 const items=[],now=Date.now()+clockOffset
 for(const p of threads()){
  const slot=p.note?.appointment
  const past=slot?.accepted&&slot.when+3600000<=now&&now-slot.when<7*86400000
  if(slot&&(slot.when>now||past)&&!p.note.moved&&!p.note.visited&&!p.note.bothVisited&&!p.note.livingTogether){
    const title=past?'Bạn đã xem phòng chưa?':slot.accepted&&slot.when-now<=3600000?'Trong giờ tới':slot.accepted?(slot.when-now<=86400000?'Trong 24 giờ tới':'Đã thống nhất'):slot.mine?'Chờ phản hồi':'Mời bạn xem phòng'
    const date=new Date(slot.when).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'})
    const count=unread(p)
   items.push({past,at:past?now+86400001:slot.when,name:p.name,label:title+' · '+date+' · '+meetingPlaces[slot.place],slot,id:p.id,rev:p.note.rev,chat:count?count+' tin chưa đọc':needsAnswer(p)?'Trả lời tin nhắn':'Nhắn tin'})
   continue
  }
  const n=unread(p)
  const label=n?n+' tin chưa đọc':needsAnswer(p)?'Chờ bạn trả lời':!p.messages.length?'Kết nối mới · Gửi lời chào':''
  if(label)items.push({name:p.name,label,id:p.id,action:'talk'})
 }
 for(const p of people)if(p.received&&!p.sent)items.push({name:p.name,label:inviteLabel(p),id:p.id,action:'detail'})
 return items.sort((a,b)=>(a.at||Infinity)-(b.at||Infinity))
}
function needDue(){
 return !me.extra?.hidden&&(!me.demand?.at||Date.now()+clockOffset-me.demand.at>=14*86400000)
}
function showNotices(){
 if(!me||paused||hiddenByAdmin)return
 const items=noticeItems(),d=me.demand,picks=reviewCards()+mutualCards()+freshPicks()
 const list=items.map(x=>x.slot?'<details open><summary>'+esc(x.name)+'</summary><p>'+esc(x.label)+'</p>'+
 (!x.slot.mine&&!x.slot.accepted?btn('slotAccept','Đồng ý lịch hẹn','primary',x.id):'')+
 (x.past?btn('seenViewing','Mình đã xem phòng','',x.id)+btn('missedViewing','Chưa gặp · Gỡ lịch cũ','',x.id):
 (x.slot.accepted?btn('saveViewing','Lưu vào lịch','',x.id)+'<small>Nhập tệp để lưu lịch 1 giờ, nhắc '+(viewingAlarm(x.slot.when)?'trước '+viewingAlarm(x.slot.when)+' phút':'đúng giờ')+'. Nếu đổi hẹn, hãy sửa lịch đã lưu.</small>':'')+btn('slotCancel',x.slot.mine||x.slot.accepted?'Hủy lịch':'Từ chối','',x.id))+btn('talk',x.chat,'',x.id)+'</details>':
 btn(x.action,esc(x.name)+' · '+esc(x.label),'',x.id)).join('')
 open('<section class="homieIdeas rmAlerts"><h2>Thông báo</h2>'+
 (list||(picks?'':'<p>Bạn đã xem hết thông báo.</p>'))+picks+
 '<details '+(needDue()||!items.length?'open':'')+'><summary>'+(needDue()?'Bạn còn tìm người ở ghép?':'Nhu cầu ở ghép')+'</summary>'+
 '<p>'+(d?needLabels[d.state]+' · '+new Date(d.at).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'Chưa xác nhận')+'</p>'+
 '<p>Nhắc lại sau 14 ngày khi bạn đang tìm. Chọn đã tìm được hoặc tạm ngừng sẽ ẩn hồ sơ khỏi người mới và giữ các kết nối hiện có.</p>'+
 btn('setNeed',me.extra?.hidden?'Hiển thị lại và tìm bạn':'Mình vẫn đang tìm','','looking')+btn('setNeed','Đã tìm được bạn','','found')+btn('setNeed','Tạm ngừng tìm','','rest')+'</details></section>',false)
 for(const el of modal.querySelectorAll('[data-a=slotAccept],[data-a=slotCancel],[data-a=seenViewing],[data-a=missedViewing],[data-a=saveViewing]'))el.dataset.rev=items.find(x=>x.slot&&x.id===el.dataset.id).rev
}
async function changeNotice(b){
 const {a,id}=b.dataset
 if(!me||paused||hiddenByAdmin||b.disabled)return
 if(page==='edit')return note('Hãy lưu hồ sơ và quay lại Khám phá trước khi cập nhật.')
 if(a==='setNeed'){

  if(id==='looking'&&me.extra?.hidden&&!confirm('Hiển thị lại hồ sơ để thành viên khác có thể tìm thấy bạn?'))return
  if(id!=='looking'&&!confirm('Ẩn hồ sơ khỏi người mới và giữ các cuộc trò chuyện hiện có?'))return
 }else if(a==='slotCancel'&&!confirm('Rút lịch hẹn này cho cả hai người?'))return
 b.disabled=true
 try{
  if(a==='setNeed')await request('needStatus',{state:id,publish:id==='looking'&&!!me.extra?.hidden,profileVersion})
  else await request('house',{op:'appointment',choice:a==='slotAccept'?'accept':'cancel',to:id,rev:Number(b.dataset.rev)})
  if(page!=='edit')render()
  if(modal.open&&b.isConnected)showNotices()
  note(a==='setNeed'?'Đã cập nhật nhu cầu.':a==='slotAccept'?'Đã xác nhận lịch hẹn.':'Đã rút lịch hẹn.')
 }catch(e){note(e.message)}finally{b.disabled=false}
}
setInterval(()=>{if(!document.hidden&&me&&page==='discover')updateReturnPanel()},60000)
function updateReturnPanel(){
 const el=$('.rmReturn')
 if(!el||!me||paused||hiddenByAdmin)return
 const items=noticeItems(),due=needDue(),saved=people.filter(p=>p.saved).length
 const label=items.length?'Thông báo ('+items.length+') · '+(items[0].slot?items[0].label.split(' · ').slice(0,2).join(' · '):items[0].label):due?'Xác nhận nhu cầu ở ghép':mutualPicks().length?mutualPicks().length+' gợi ý hợp nhau từ hai phía':'Thông báo và gợi ý'
 const state=JSON.stringify([label,saved,due])
 if(el.dataset.state===state)return
 el.dataset.state=state;el.hidden=false
 el.innerHTML=btn('notices',glyph.calendar+'<span>'+esc(label)+'</span>','mailNotice')+(saved>=2?btn('versus','So sánh hồ sơ đã lưu ('+saved+')'):'')
}

function counters(){
 updateReturnPanel()
 const duo=$('.duoActions [data-a=livingDuo]')
 if(duo)duo.innerHTML='Chơi trên hai máy'+countBadge(duoCount())
 $('.livingLab')?.dispatchEvent(new Event('pairupdate'))
 const n=threads().reduce((n,p)=>n+unread(p),0), invites=people.filter(p=>p.received&&!p.sent).length
 for(const [a,t,count] of [['inbox','Tin nhắn',n],['connections','Kết nối',invites],['living','Sống chung',duoCount()]]){
 const button=header.querySelector('[data-a="'+a+'"]')
 if(button)button.innerHTML=icon(tabPaths[a])+t+countBadge(count)
 }
 document.title=(n+invites?'('+ (n+invites)+') ':'')+'Tìm bạn ở ghép tại Hà Nội cùng RoommateMatch'
}
const stamp=at=>new Date(at).toLocaleString('vi-VN',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})
function sizeChat(field){
 if(!field||!field.isConnected)return
 const log=$('#msgs'),bottom=log&&log.scrollHeight-log.scrollTop-log.clientHeight<60
 field.style.height='auto'
 field.style.height=(field.scrollHeight+2)+'px'
 if(bottom)log.scrollTop=log.scrollHeight
}
function setChatDraft(id,text){
 const field=$('#chat textarea')
 if(field?.form.dataset.peer===String(id)&&field.value)sizeChat(field)
 const changed=!!unsent.get(id)?.trim()!==!!text.trim()
 unsent.set(id,text)
 if(changed&&$('#mailList'))$('#mailList').innerHTML=threadList()
}
function threadList(value=$('#rmThreadFind')?.value||''){
 const query=normalize(value.trim());
 const list=threads().filter(p=>!query||normalize(p.name).includes(query));
 if(!list.length&&query)return '<p class="rmNoThread" role="status">Không tìm thấy tên này.</p>';
 return list.map(p=>{
  const last=p.messages.at(-1)
  return btn('talk',portrait(p)+'<span><strong>'+esc(p.name)+'</strong><small>'+ (unsent.get(p.id)?.trim()?'<b class="draftFlag" data-fresh="'+(!last)+'">Bản nháp chưa gửi</b>':last?(last.to===p.id?'Bạn: ':'')+esc(last.text):'Bắt đầu trò chuyện')+'</small>'+pairReminder(p)+'</span>'+countBadge(unread(p)),p.id===activePeer?'chosen':'',p.id)
 }).join('')
}
function inbox(){
 scheduleMail()
 const p=threads().find(x=>x.id===activePeer)
 if(!p)activePeer=''
 main.innerHTML='<section class="wrap mailbox">'+memberTitle('chat','Tin nhắn',threads().length?threads().length+' cuộc trò chuyện':'Nhắn tin sau khi cả hai cùng kết nối.',btn("checkMail","Làm mới","outline"))+'<div class="mailGrid '+(p?'reading':'')+'"><aside><h3>Cuộc trò chuyện</h3>'+(threads().length?'<label class="rmThreadSearch">'+lens+'<input type="search" maxlength="60" id="rmThreadFind" autocomplete="off" placeholder="Tìm theo tên" aria-label="Tìm cuộc trò chuyện theo tên"></label>':'')+'<div id="mailList">'+threadList('')+'</div></aside>'+
 (p?'<article><div class="mailTop">'+'<button type="button" data-a="talk" class="backList" aria-label="Danh sách cuộc trò chuyện">'+icon('M15 5L8 12L15 19')+'</button>'+btn('detail',portrait(p)+'<span>'+esc(p.name)+'</span>','peerName',p.id)+btn('nest',p.note?.livingTogether?'Sống chung':'Hẹn xem','',p.id)+'</div><div id="msgs" role="log" aria-label="Tin nhắn với '+esc(p.name)+'"></div><div class="mailTools">'+btn("suggest","Homie gợi ý")+btn('nextTogether','Hành trình','routeBtn',p.id)+'<div class="quickFaces">'+['👋','😊','👍'].map(face=>btn('addEmoji',face,'',face)).join('')+'</div><small id="mailStatus">Tự cập nhật khi mở trang</small></div><form id="chat" data-peer="'+p.id+'"><textarea rows="1" autocomplete="off" name="text" aria-label="Nhắn cho '+esc(p.name)+'" enterkeyhint="enter" placeholder="Nhập tin nhắn…" maxlength="350" required></textarea><button class="primary">Gửi</button></form></article>':
 '<article class="mailEmpty">'+memberDrawing('chat')+'<h2>'+(threads().length?'Chọn một cuộc trò chuyện':'Chưa có cuộc trò chuyện')+'</h2><p>Chỉ hai người đã kết nối mới có thể nhắn tin cho nhau.</p>'+btn('connections','Xem kết nối','primary')+'</article>')+'</div></section>'
 if(p){
   messages(p)
   const input=$('#chat textarea')
   input.value=unsent.get(p.id)||''
   input.addEventListener('input',()=>{if(!input.value)sizeChat(input)})
   input.addEventListener('keydown',event=>{
     if(event.key!=='Enter'||event.isComposing||event.keyCode===229||event.shiftKey||event.altKey)return
     if(!event.ctrlKey&&!event.metaKey&&matchMedia('(pointer:coarse)').matches)return
     event.preventDefault()
     if(!event.repeat&&input.value.trim())input.form.requestSubmit()
   })
   sizeChat(input)
   input.addEventListener('focus',()=>{sizeChat(input);queueComposerCheck();if(quietPolls>=3){quietPolls=0;scheduleMail()}})
   queueComposerCheck()
 }
 counters()
}
// Nudge only an obscured wizard field when a mobile keyboard changes the visible area.
let wizardFrame=0
function checkWizardField(){
 if(wizardFrame)return
 wizardFrame=requestAnimationFrame(()=>{
  wizardFrame=0
  const field=document.activeElement, viewport=window.visualViewport
  if(!field?.matches('.wizard .stage :is(input,select,textarea)')||field.matches('[aria-expanded=true]')||viewport?.scale>1.01)return
  const form=field.closest('.wizard'), panel=field.closest('dialog')
  const box=panel?.getBoundingClientRect(), bar=panel?.querySelector('.dialogBar')
  const actions=form.querySelector(':scope > .controls')
  const y=viewport?.offsetTop||0
  let top=Math.max(y,box?.top||0)+12
  let bottom=Math.min(y+(viewport?.height||innerHeight),box?.bottom??Infinity)-14
  if(bar&&getComputedStyle(bar).position==='sticky')top=Math.max(top,bar.getBoundingClientRect().bottom+10)
  if(actions&&getComputedStyle(actions).position==='sticky')bottom=Math.min(bottom,actions.getBoundingClientRect().top-12)
  const rect=field.getBoundingClientRect()
  if(!rect.height||bottom-top<rect.height)return
  const delta=rect.bottom>bottom?Math.ceil(rect.bottom-bottom):rect.top<top?Math.floor(rect.top-top):0
  if(delta)(panel||window).scrollBy({top:delta,behavior:'instant'})
 })
}
document.addEventListener('focusin',e=>{if(e.target.closest('.wizard'))checkWizardField()})
window.visualViewport?.addEventListener('resize',checkWizardField)
window.addEventListener('resize',checkWizardField)

// Keep the composer visible on short webviews, including the iOS keyboard resize.
let composerFrame=0
function queueComposerCheck(){
 if(composerFrame)return
 composerFrame=requestAnimationFrame(()=>{
   composerFrame=0
   const form=$('#chat'), viewport=window.visualViewport
   if(!form||modal.open||(viewport&&viewport.scale>1.01))return
   const bottom=viewport?viewport.height+viewport.offsetTop:innerHeight
   const grid=form.closest('.mailGrid')
   if(grid){
     if(innerWidth<=700){
       const y=grid.getBoundingClientRect().top+scrollY
       const height=viewport?.height||innerHeight
       const top=height<530?8:Math.min(y,height*0.33)
       const pane=Math.max(265,Math.floor(height-top-12))
       const log=grid.querySelector('#msgs')
       const atBottom=log&&log.scrollHeight-log.scrollTop-log.clientHeight<72
       grid.style.height=pane+'px'
       grid.style.minHeight='0'
       // Keep the last typed line visible after the keyboard changes height.
       const input=form.querySelector('textarea')
       if(input&&input===document.activeElement&&input.selectionStart===input.value.length&&input.scrollHeight>input.clientHeight)
         input.scrollTop=input.scrollHeight
       if(atBottom)log.scrollTop=log.scrollHeight
     }else{
       grid.style.removeProperty('height')
       grid.style.removeProperty('min-height')
     }
   }
   if(!form.contains(document.activeElement)&&innerHeight>600)return
   const delta=form.getBoundingClientRect().bottom-bottom+4
   if(delta>1)window.scrollBy({top:Math.ceil(delta),behavior:'instant'})
 })
}
window.visualViewport?.addEventListener('resize',queueComposerCheck)
window.addEventListener('resize',queueComposerCheck)
function pairSearchButton(p,compact=false){
 return p.note?.livingTogether||p.note?.moved?'':btn('findPairRooms',compact?'Tìm phòng':'Tìm phòng cho hai người','outline',p.id)
}
async function findPairRooms(id,start=0,showSaved=false,focusRoom=null){
 const peer=threads().find(x=>x.id===id)
 if(!peer||!me||paused||hiddenByAdmin)return
 const owner=draftKey
 open('<section class="pkPlan" id="pairBrowse"><h2>Phòng cho hai người</h2><p role="status">Đang kiểm tra chỗ trống…</p></section>',false)
 const root=modal.querySelector('#pairBrowse')
 try{
  const res=await fetch('/api/pilot',{method:'POST',headers:{'Content-Type':'application/json'},signal:deadline(12000),body:JSON.stringify({action:'read',pairRooms:id,start})})
  const d=await res.json()
  if(!root.isConnected||!modal.open||owner!==draftKey)return
  if(!res.ok||!Array.isArray(d.choices))throw Error(d.error||'Không tải được danh sách phòng.')
  const saved=d.board||[],rows=[...d.choices,...saved]
  const labels={yes:'Ưu tiên',maybe:'Cân nhắc',no:'Bỏ qua'}
  const sources={host:'Chủ trọ',facebook:'Facebook',zalo:'Zalo'}
    const review54=(r,i)=>{
   if(!r.source)return ''
   const prior=r.feedback||{},seen=r.mySteps?.includes('visited')
   return '<details style="padding:10px 0"><summary style="font-weight:700;cursor:pointer">Đánh giá và báo tin'+(prior.rating?' · '+prior.rating+'/5':'')+'</summary>'+
    '<p>Việc đối chiếu tin dựa trên thông tin chủ trọ cung cấp. Hãy xem phòng trước khi đặt cọc.</p>'+
    (seen?'<label>Trải nghiệm xem phòng<select data-rating><option value="0">Chưa chấm điểm</option>'+[5,4,3,2,1].map(n=>'<option value="'+n+'" '+(prior.rating===n?'selected':'')+'>'+n+' sao</option>').join('')+'</select></label>':'<p>Xác nhận đã xem phòng để chấm sao.</p>')+
    '<label>Báo cho quản trị viên<select data-issue>'+[['','Không báo lỗi'],['price','Giá thực tế khác tin'],['full','Đã hết chỗ'],['wrong','Sai mô tả']].map(([k,t])=>'<option value="'+k+'" '+(prior.issue===k?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'+
    '<small>Điểm tổng hợp hiện cho chủ trọ từ 3 người. Phản hồi gắn với phiên bản tin đang lưu. Gỡ phòng sẽ xóa phản hồi của cả hai.</small><div class="rmActions">'+btn('review54',r.feedback?'Cập nhật':'Gửi phản hồi','primary',i)+(r.feedback?btn('clear54','Rút phản hồi','outline',i):'')+'</div></details>'
  }

  const marks=(r,i)=>{
   const mine=r.mySteps||[],theirs=r.peerSteps||[]
   return '<details><summary style="padding:12px 0;font-weight:700">Xác nhận theo phòng '+esc(r.ref||'')+'</summary><small>Chỉ chọn việc đã xảy ra tại phòng này. Các mốc đã đạt được giữ trong thống kê của kết nối kể cả khi gỡ tin. Cả hai đều thấy xác nhận. Nếu tin hết hạn, đối chiếu mã phòng trước khi chọn.</small>'+
    [['planned','Đã hẹn'],['visited','Đã xem'],['residents','Đã vào ở']].map(([k,t])=>{
     const on=mine.includes(k)
     return '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin:8px 0;flex-wrap:wrap"><button type="button" data-a="mark" data-id="'+i+'" data-stage="'+k+'" data-set="'+Number(!on)+'" aria-pressed="'+on+'" class="'+(on?'primary':'outline')+'">'+(on?'✓ ':'')+t+'</button><small>'+esc(peer.name)+(theirs.includes(k)?' đã xác nhận':' chưa xác nhận')+'</small></div>'
    }).join('')+'<small>Để ghi nhận đã vào ở, xác nhận ở chung trước. Chạm lại để rút xác nhận.</small></details>'
  }
  const estimates=new Map()
  function compare(){
   const entries=saved.filter(x=>!x.unavailable).map(r=>{
    const temp=estimates.get(r.index)
    if(temp)r={...r,...temp}
    const monthly=r.price>0&&Number.isInteger(r.utilities)&&Number.isInteger(r.fees)?r.price+r.utilities+r.fees:null
    return {...r,monthly,initial:monthly!==null&&Number.isInteger(r.deposit)?monthly+r.deposit:null}
   })
   if(!entries.length)return ''
   const money=x=>x==null?'Chưa rõ':vnd(x)
   const lines=[['Thuê',r=>money(r.price||null)],['Điện nước',r=>money(r.utilities)],['Phí khác',r=>money(r.fees)],['Cọc',r=>money(r.deposit)],['Tháng đầu gồm cọc',r=>money(r.initial)],['PTIT Hà Đông',r=>r.distance==null?'Chưa rõ':r.distance.toLocaleString('vi-VN')+' m']]
   entries.sort((a,b)=>(a.monthly??Infinity)-(b.monthly??Infinity)||b.areaMatches-a.areaMatches)
   return '<details style="margin:16px 0;padding:14px;background:#edf6f2;border-radius:18px"><summary style="font-weight:750;cursor:pointer">So sánh chi phí · '+entries.length+' phòng</summary><p style="font-size:14px">Ước tính mỗi người. Xếp theo tổng tháng tăng dần, tin thiếu giá hoặc phí ở cuối.</p>'+
    entries.map(r=>'<section style="background:white;border-radius:14px;padding:12px;margin:10px 0;overflow-wrap:anywhere"><b>'+esc(r.name)+'</b><br><small>'+esc(fields.area[1][r.area])+' · '+(r.areaMatches===2?'Đúng khu cả hai':'Đúng khu một người')+'</small><h3 style="margin:8px 0 4px">'+(r.monthly===null?'Chưa đủ chi phí':money(r.monthly)+' / tháng')+'</h3>'+
    (estimates.has(r.index)?'<small>Ước tính riêng của bạn</small><br>':'')+(r.monthly!==null?'<small style="color:'+(r.monthly>d.limit?'#9a4619':'#076557')+'">'+(r.monthly===d.limit?'Vừa đủ ngân sách':(r.monthly>d.limit?'Vượt ':'Còn ')+money(Math.abs(d.limit-r.monthly))+' so với hạn mức')+'</small>':'')+
    lines.map(([label,get])=>'<div style="display:flex;justify-content:space-between;gap:4px;flex-wrap:wrap;font-size:14px;padding:6px 0;border-bottom:1px solid #e6eeeb"><span>'+label+'</span><b>'+get(r)+'</b></div>').join('')+'<button type="button" class="outline" data-estimate="'+r.index+'">Thử mức phí khác</button></section>').join('')+'</details>'
  }

  const card=(r,i)=>{
   if(r.unavailable)return '<article class="fitBox"><p>Tin đã thay đổi hoặc không còn phù hợp.</p>'+(r.ref?marks(r,i):'')+btn('remove','Gỡ khỏi danh sách','',i)+'</article>'
   const shared=Number.isInteger(r.index)
   const known=saved.some(x=>x.id===r.id&&x.version===r.version)
   const link=r.source?'<a href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">Xem tin gốc</a>':btn('pairListing','Xem phòng','outline',i)
   return '<article class="fitBox">'+(r.agreed?'<b>Hai bạn cùng chọn</b><br>':'')+
    '<small>'+esc(fields.area[1][r.area])+' · '+r.slots+' chỗ'+(r.size?' · '+Number(r.size)+' m²':'')+'</small><h3>'+(r.price?vnd(r.price)+' / người':'Cần hỏi giá')+'</h3><p>'+esc(r.name)+(r.source?' · '+sources[r.source]+(r.checkedAt?' · Đã đối chiếu giá, khu vực và chỗ trống với chủ trọ ngày '+new Date(r.checkedAt).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):r.approvedAt?' · Duyệt tin '+new Date(r.approvedAt).toLocaleDateString('vi-VN'):''):'')+' · '+(r.areaMatches===2?'Đúng khu cả hai chọn':'Đúng khu một người chọn')+'</p>'+
    (r.price?'<p>Hai người <b>'+vnd(r.price*2)+'/tháng</b></p>':'')+
    (shared?'<small>Bạn · '+(labels[r.mine]||'Chưa chọn')+'<br>'+esc(peer.name)+' · '+(labels[r.other]||'Chưa chọn')+'</small><div class="rmActions">'+Object.entries(labels).map(([k,v])=>btn(k,v,k===r.mine?'primary':'outline',i)).join('')+'</div>':'')+
    '<div class="rmActions">'+link+btn('pairDate','Soạn lời hẹn','primary',i)+'</div>'+
    (shared?marks(r,i)+review54(r,i)+btn('remove','Gỡ khỏi danh sách','',i):known?'<small>Đã lưu chung</small>':btn('pairKeep','Lưu cho cả hai','outline',i))+'</article>'
  }
  const sharedTab=showSaved&&saved.length>0
  root.innerHTML='<h2>Bạn và '+esc(peer.name)+'</h2><p>Tối đa '+vnd(d.limit)+'/người mỗi tháng · Chưa tính phí và cọc.</p>'+
    '<div class="rmActions">'+btn('pool','Tìm phòng',sharedTab?'outline':'primary')+btn('shortlist','Đã lưu ('+saved.length+')',sharedTab?'primary':'outline')+'</div>'+
    (d.unavailable?'<p>Chưa tải được nguồn đối tác. Hãy kiểm tra lại sau.</p>':'')+
    (sharedTab?'<small>Mỗi người ưu tiên một phòng. Cả hai đều thấy lựa chọn của nhau. Chọn phòng không đồng nghĩa với đặt chỗ.</small>'+'<div id="cost52" style="display:block;width:100%;min-width:0">'+compare()+'</div>'+saved.map((r,i)=>card(r,i+d.choices.length)).join(''):
     '<small>Kiểm tra lại giá và chỗ trống với người đăng. Tin đối tác mở ngoài website.</small>'+
     (d.choices.length?'<h3>'+d.total+' tin còn từ hai chỗ</h3>'+d.choices.map(card).join(''):'<p>'+(start?'Danh sách đã thay đổi.':'Chưa có tin phù hợp. Hãy cùng xem lại khu vực và ngân sách.')+'</p>'))+
    '<div class="rmActions">'+(!sharedTab&&start?btn('pairPrev','Trang trước'):'')+(!sharedTab&&start+d.choices.length<d.total?btn('pairNext','Trang sau'):'')+btn('movePlan49','Tính chi phí','outline',id)+'</div>'

  root.querySelectorAll('article.fitBox').forEach(el=>{el.style.margin='4px 0';el.style.padding='16px'})
  if(focusRoom!==null){
   const el=root.querySelector('[data-stage="planned"][data-id="'+(focusRoom+d.choices.length)+'"]')?.closest('details')
   if(el){el.open=true;el.scrollIntoView({block:'center',behavior:'instant'})}
  }
  root.onclick=async e=>{
   const estimate=e.target.closest('[data-estimate]')
   if(estimate){
    e.stopPropagation()
    const index=Number(estimate.dataset.estimate),r=saved.find(x=>x.index===index&&!x.unavailable)
    if(!r)return
    const costs=root.querySelector('#cost52')
    const data={...r,...estimates.get(index)}
    costs.innerHTML='<section style="padding:16px;background:#eef7f4;border-radius:16px"><h3>'+esc(r.name)+'</h3><p>Nhập đồng mỗi người. Ghi 0 nếu miễn phí. Ước tính chỉ hiện cho bạn và mất khi tải lại danh sách.</p>'+
     [['price','Tiền thuê mỗi tháng'],['utilities','Điện nước mỗi tháng'],['fees','Phí khác mỗi tháng'],['deposit','Tiền cọc']].map(([k,t])=>'<label>'+t+'<input type="number" inputmode="numeric" min="'+(k==='price'?1:0)+'" max="100000000" name="'+k+'" value="'+(k==='price'&&!data.price?'':data[k]??'')+'" placeholder="Chưa rõ"></label>').join('')+
     '<div class="rmActions"><button type="button" class="primary" data-cost="use">Tính lại</button><button type="button" data-cost="reset">Dùng giá gốc</button><button type="button" data-cost="cancel">Hủy</button></div></section>'
    costs.scrollIntoView({block:'start'})
    costs.onclick=event=>{
     const action=event.target.closest('[data-cost]')?.dataset.cost
     if(!action)return
     event.stopPropagation()
     if(action==='use'){
      const values={}
      for(const input of costs.querySelectorAll('input')){
       if(!input.reportValidity())return
       values[input.name]=input.value===''?null:input.valueAsNumber
      }
      estimates.set(index,values)
     }else if(action==='reset')estimates.delete(index)
     costs.innerHTML=compare()
     costs.firstElementChild.open=true
     costs.scrollIntoView({block:'start'})
    }
    return
   }
   const b=e.target.closest('[data-a]')
   if(!b||b.dataset.a==='movePlan49')return
   e.stopPropagation()
   const a=b.dataset.a==='pairKeep'?'save':b.dataset.a
   if(a==='pairPrev'||a==='pairNext')return findPairRooms(id,Math.max(0,start+(a==='pairPrev'?-5:5)))
   if(a==='pool'||a==='shortlist'){
    if(a==='shortlist'&&!saved.length)return note('Chọn Lưu cho cả hai trên một tin phòng.')
    return findPairRooms(id,0,a==='shortlist')
   }
   const r=rows[Number(b.dataset.id)]
   if(!r||owner!==draftKey||!threads().some(x=>x.id===id))return
         if(a==='review54'||a==='clear54'){
    const box=b.closest('details'),rating=Number(box.querySelector('[data-rating]')?.value||0),issue=box.querySelector('[data-issue]').value
    if(a==='review54'&&!rating&&!issue)return note('Chọn số sao hoặc vấn đề cần báo.')
    b.disabled=true
    try{
     await request('house',{op:'shortlist',choice:'feedback',to:id,rev:d.rev,key:r.id,listingVersion:r.version,index:r.index,rating,issue,clear:a==='clear54'})
     if(root.isConnected&&modal.open&&owner===draftKey){
      await findPairRooms(id,0,true,r.index)
      note(a==='clear54'?'Đã rút phản hồi.':'Đã lưu phản hồi của bạn.')
     }
    }catch(err){if(root.isConnected){b.disabled=false;note(err.message)}}
    return
   }

   if(a==='mark'){
    if(b.dataset.set==='1'&&!confirm('Xác nhận “'+b.textContent.trim()+'” cho '+(r.unavailable?'mã '+r.ref:r.name)+'? Hai bạn sẽ thấy kết quả.'))return
   }

   if(['save','remove','yes','no','maybe','mark'].includes(a)){
    if(a==='remove'&&!confirm('Gỡ cho cả hai sẽ xóa phản hồi của cả hai về tin này. Mốc đã đạt vẫn được tính trong lịch sử của kết nối.'))return
    if(a==='yes'&&saved.some(x=>x.mine==='yes'&&x.id!==r.id)&&!confirm('Đổi phòng ưu tiên của bạn?'))return
    b.disabled=true
    try{
     await request('house',{op:'shortlist',to:id,rev:d.rev,choice:a,stage:b.dataset.stage,value:b.dataset.set==='1',index:r.index,key:r.id,listingVersion:r.version})
     if(root.isConnected&&modal.open&&owner===draftKey)return findPairRooms(id,0,true,a==='mark'?r.index:null)
    }catch(err){if(root.isConnected){note(err.message);b.disabled=false}}
    return
   }

   if(a==='pairListing'){
    b.disabled=true
    try{
     await request('read',{roomTarget:r.id})
     if(!root.isConnected||!modal.open||owner!==draftKey)return
     const p=people.find(x=>x.id===r.id)
     if(!p?.room||p.room.version!==r.version)return note('Tin phòng đã thay đổi. Hãy tìm lại.')
     return roomTour(r.id)
    }catch(err){note(err.message)}finally{b.disabled=false}
   }
   if(a==='pairDate'){
    modal.close();activePeer=id;page='inbox';render()
    planViewing(id,r)
   }
  }
 }catch(err){
  if(root.isConnected&&modal.open)root.innerHTML='<h2>Phòng cho hai người</h2><p>'+esc(err.message)+'</p>'+btn('findPairRooms','Thử lại','outline',id)
 }
}

function planViewing(id,listing=null){
 const person=threads().find(x=>x.id===id),input=$('#chat textarea')
 if(!person||id!==activePeer||input?.form.dataset.peer!==id||paused||hiddenByAdmin)return
 const original=input.value
 const local=()=>new Date(Date.now()+7*3600000).toISOString()
 const today=local().slice(0,10)
 open('<section class="pkPlan"><small>HẸN XEM PHÒNG</small><h2>Hẹn '+esc(person.name)+' lúc nào?</h2><p>Chọn giờ Hà Nội và hẹn ở nơi công cộng. Tránh gửi địa chỉ nhà riêng.</p>'+
 '<div><label>Ngày gặp<input id="pkDate" type="date" min="'+today+'" required></label><label>Giờ gặp<input id="pkHour" type="time" value="18:00" required></label></div>'+
 '<label>Điểm hẹn gợi ý<select id="pkWhere"><option>quán cà phê gần phòng</option><option>sảnh tòa nhà</option><option>cổng trường</option></select></label>'+
 '<details class="rmMeetExtras"><summary>Thêm giờ dự phòng và chia chi phí</summary><label>Giờ khác cùng ngày<input id="pkAlt" type="time"></label><small>Nhập tổng tiền của hai người bằng đồng. Bỏ trống khoản chưa biết.</small>'+
 ['Tiền thuê mỗi tháng','Phí mỗi tháng','Tiền cọc một lần'].map(t=>'<label>'+t+'<input data-charge type="number" min="0" max="1000000000" step="1" inputmode="numeric" placeholder="Chưa biết"></label>').join('')+
 '<p><strong aria-live="polite" id="pkBudget"></strong></p></details>'+
 '<label>Nội dung sẽ thêm vào ô nhắn<textarea rows="4" id="pkText" readonly></textarea></label><p role="status"></p>'+
 btn('useViewing',original.trim()?'Thêm vào bản nháp':'Đưa vào ô nhắn','primary',id)+
 '<small>Bạn có thể sửa trước khi gửi. Tin nhắn chưa xác nhận lịch.</small>'+
 (person.note?.appointment?.when>Date.now()+clockOffset?btn('notices','Xem lịch trong Thông báo'):btn('offerSlot','Gửi đề xuất lịch riêng','outline',id)+'<small>Chỉ chia sẻ giờ chính và điểm hẹn. Lịch có hiệu lực khi cả hai đồng ý.</small>')+'</section>',false)
 const box=modal.querySelector('.pkPlan'),date=box.querySelector('#pkDate'),hour=box.querySelector('#pkHour')
 date.value=new Date(Date.now()+clockOffset+31*3600000).toISOString().slice(0,10)
 if(listing){
  const summary=document.createElement('p')
  summary.className='fitBox'
  summary.textContent=fields.area[1][listing.area]+' · '+listing.name+' · '+(listing.price?vnd(listing.price*2)+' cho hai người, chưa gồm phí':'Cần hỏi giá')
  box.querySelector('h2').after(summary)
  if(listing.price)box.querySelector('[data-charge]').value=String(listing.price*2)
 }
 function compose(){
   const when=Date.parse(date.value+'T'+hour.value+':00+07:00')
   const valid=date.validity.valid&&hour.validity.valid&&Number.isFinite(when)&&when>Date.now()+clockOffset
   const alt=box.querySelector('#pkAlt').value
   const altTime=Date.parse(date.value+'T'+alt+':00+07:00')
   const badAlt=alt&&(!Number.isFinite(altTime)||altTime<=Date.now()+clockOffset||altTime===when)
   const charges=[...box.querySelectorAll('[data-charge]')]
   const badMoney=charges.some(el=>!el.validity.valid||el.value!==''&&!Number.isSafeInteger(el.valueAsNumber))
   const [rent,fee,deposit]=charges.map(el=>el.value===''?null:el.valueAsNumber)
   const split=n=>Math.round(n/2).toLocaleString('vi-VN')+' đ'
   const details=[]
   if(rent!=null)details.push('thuê '+split(rent)+'/tháng')
   if(fee!=null)details.push('phí '+split(fee)+'/tháng')
   if(deposit!=null)details.push('cọc '+split(deposit))
   box.querySelector('#pkBudget').textContent=badMoney?'':rent!=null&&fee!=null?'Mỗi người khoảng '+split(rent+fee)+'/tháng'+(deposit!=null?' · Tháng đầu gồm cọc '+split(rent+fee+deposit):''):''
   const estimate=details.length&&!badMoney?' Nếu chia đôi thì mỗi người dự kiến trả '+details.join(', ')+'. Bạn thấy ổn không?':''
   const line=valid&&!badAlt?(listing?'Phòng ở '+fields.area[1][listing.area]+' do '+listing.name+' đăng. ':'')+'Bạn có tiện xem phòng lúc '+hour.value+(alt?' hoặc '+alt:'')+' ngày '+date.value.split('-').reverse().join('/')+' không? Mình gặp nhau ở '+box.querySelector('#pkWhere').value+' trước nhé.'+estimate:''

   const draft=original+(original.trim()?' ':'')+line
   const preview=box.querySelector('#pkText')
   preview.value=line
   preview.rows=details.length?8:4
   const error=!valid?'Chọn ngày và giờ sắp tới.':badAlt?'Chọn giờ dự phòng khác giờ chính và chưa qua.':badMoney?'Nhập số đồng nguyên từ 0 đến 1 tỷ.':draft.length>input.maxLength?'Bản nháp sẽ vượt 350 ký tự. Hãy rút gọn tin đang viết.':''
   box.querySelector('[role=status]').textContent=error
   box.querySelector('[data-a=useViewing]').disabled=!!error
   return error?'':draft
 }
 box.oninput=box.onchange=compose
 compose()
 const send=box.querySelector('[data-a=offerSlot]')
 if(send)send.onclick=async e=>{
   e.stopPropagation()
   const when=Date.parse(date.value+'T'+hour.value+':00+07:00')
   if(!date.validity.valid||!hour.validity.valid||!Number.isFinite(when)||when<=Date.now()+clockOffset)return note('Chọn giờ gặp trong tương lai.')
   if(input.form?.dataset.peer!==id||activePeer!==id||!input.isConnected)return note('Mở lại cuộc trò chuyện trước khi hẹn.')
   const place=box.querySelector('#pkWhere').selectedIndex
   if(!confirm('Gửi lịch '+hour.value+' ngày '+date.value.split('-').reverse().join('/')+' tại '+meetingPlaces[place]+'? Chỉ gửi giờ chính và điểm hẹn. Bản nháp, giờ khác và chi phí vẫn riêng tư.'))return
   send.disabled=true
   try{
     await request('house',{op:'appointment',choice:'propose',rev:person.note?.rev||0,to:id,when,place})
     if(box.isConnected){modal.close();render();note('Đã đề xuất lịch. Xem phản hồi trong Thông báo.')}
   }catch(err){note(err.message)}finally{send.disabled=false}
 }

 box.querySelector('[data-a=useViewing]').onclick=e=>{
   e.stopPropagation()
   const draft=compose()
   if(!draft)return
   if(!input.isConnected||activePeer!==id||input.value!==original||!threads().some(x=>x.id===id)||paused||hiddenByAdmin){
    modal.close();return note('Cuộc trò chuyện đã thay đổi. Hãy mở lại lời hẹn.')
   }
   input.value=draft
   input.dispatchEvent(new Event('input',{bubbles:true}))
   modal.close();input.focus()
   input.setSelectionRange(draft.length,draft.length)
 }
}
function viewingPrompt(p){
 if(p.note?.appointment?.when>Date.now()+clockOffset&&!p.note.visited&&!p.note.livingTogether)return '<div class="pkMeet">'+btn('notices',p.note.appointment.accepted?'Xem lịch đã hẹn':'Xem đề xuất lịch')+'</div>'
 if(!p.messages.length||p.note?.planned||p.note?.bothPlanned||p.note?.visited||p.note?.bothVisited||p.note?.livingTogether||p.note?.moved||!p.messages.some(m=>m.to===p.id)||!p.messages.some(m=>m.to!==p.id))return ''
 return '<div class="pkMeet'+(p.messages.at(-1)?.to===p.id?' mine':'')+'">'+btn('planViewing',icon('M3 5H21V21H3ZM3 10H21M8 3V7M16 3V7')+' Soạn lời hẹn','',p.id)+'</div>'
}

const chatCache=new WeakMap()
const chatDay=new Intl.DateTimeFormat('vi-VN'),chatTime=new Intl.DateTimeFormat('vi-VN',{hour:'2-digit',minute:'2-digit'})
function messages(p){
 const el=$("#msgs")
 if(!el||!p||p.id!==activePeer)return
 const old=chatCache.get(el),rows=p.messages,latest=rows.at(-1)?.at||0
 const near=()=>el.scrollHeight-el.scrollTop-el.clientHeight<72
 const end=!old||old.id!==p.id||near()
 const fresh=old&&old.id===p.id&&latest>old.latest
 const today=chatDay.format(),prior=new Date()
 prior.setDate(prior.getDate()-1)
 const yesterday=chatDay.format(prior)
 const same=(m,n)=>n&&m.at===n.at&&m.to===n.to&&m.text===n.text
 const append=old&&old.id===p.id&&old.today===today&&old.rows.length>0&&old.rows.every((m,i)=>same(m,rows[i]))
 const top=el.scrollTop
 let anchor=-1,offset=0
 if(!append&&!end){
  const rect=el.getBoundingClientRect()
  const idx=Array.from(el.querySelectorAll('p')).findIndex(x=>x.getBoundingClientRect().bottom>rect.top)
  if(idx>=0&&old.rows[idx]){
   anchor=rows.findIndex(m=>same(m,old.rows[idx]))
   offset=el.querySelectorAll('p')[idx].getBoundingClientRect().top
  }
 }
 el.querySelector('.pkMeet')?.remove()
 let day=append?old.day:''
 const html=rows.slice(append?old.rows.length:0).map(m=>{
  const date=chatDay.format(new Date(m.at))
  const label=date===today?'Hôm nay':date===yesterday?'Hôm qua':date
  const divider=date===day?'':'<div class="rmDay">'+label+'</div>'
  day=date
  return divider+'<p class="'+(m.to===p.id?'mine':'')+'">'+esc(m.text)+'<time>'+chatTime.format(new Date(m.at))+'</time></p>'
 }).join('')
 if(!append)el.innerHTML=html||'<div class="firstChat">'+portrait(p)+'<strong>'+esc(p.name)+'</strong>Hai bạn đã kết nối!'+btn('nextTogether','Gợi ý riêng cho hai bạn','duetFirst',p.id)+'</div>'
 else if(html)el.insertAdjacentHTML('beforeend',html)
 const meeting=viewingPrompt(p)
 const find=p.note?.appointment?.when>Date.now()+clockOffset?'':pairSearchButton(p,true)
 const prompt=find?'<div class="pkMeet" data-pair-tools>'+find+meeting.replace(/^<div[^>]*>|<\/div>$/g,'')+'</div>':meeting
 if(prompt){
  el.insertAdjacentHTML('beforeend',prompt)
  const tools=el.querySelector('[data-pair-tools]')
  if(tools){tools.style.gap='8px';tools.style.flexWrap='wrap'}
 }
 const state={id:p.id,today,day,latest,rows:rows.map(({at,to,text})=>({at,to,text}))}
 chatCache.set(el,state)
 el.dataset.lastAt=String(latest)
 if(fresh)el.querySelector('p:last-of-type')?.classList.add('rmArrived')
 if(end||(fresh&&rows.at(-1)?.to===p.id))el.scrollTop=el.scrollHeight
 else{
  el.scrollTop=top
  if(anchor>=0)el.scrollTop+=el.querySelectorAll('p')[anchor].getBoundingClientRect().top-offset

 }
 function mark(){
  if(document.hidden||modal.open||!near()||!el.isConnected||p.id!==activePeer)return
  if(!unread(p))return
  unread(p,true);counters()
  const list=$('#mailList')
  if(list)list.innerHTML=threadList()
 }
 if(!old)el.closest('.mailGrid')?.querySelector('.mailTools')?.addEventListener('click',event=>{
  if(event.target.closest('.rmLatest')&&el.isConnected){
   event.stopPropagation()
   el.scrollTop=el.scrollHeight
   requestAnimationFrame(()=>requestAnimationFrame(()=>{el.scrollTop=el.scrollHeight;el.onscroll?.()}))
  }
 },true)
 el.onscroll=mark;mark()
}
modal.addEventListener('close',()=>$('#msgs')?.onscroll?.())
let syncTag,quietPolls=0,mailErrors=0
async function pollMail(force=false,full=false){
 if(location.hash==='#tim-phong')return
 if(!me||document.hidden||pollBusy||checking||paused)return
 pollBusy=true
 if(main.hasAttribute('aria-busy')){pollBusy=false;return}
 const seq=latestRequest, key=draftKey,spec=pageSpec()
 try{
 const res=await fetch('/api/pilot',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'read',pagedPhotos:true,discovery:spec,syncTag:full||force?undefined:syncTag}),signal:deadline(12000)})
 const data=await res.json()
 if(seq!==latestRequest||!me||JSON.stringify(spec)!==JSON.stringify(pageSpec()))return
 if(!res.ok||data.draftKey!==key){
  if(res.status===401||res.ok&&data.draftKey!==key){location.reload();return}
  throw Error('Refresh failed')
 }
 mailErrors=0
 quietPolls=data.unchanged?Math.min(quietPolls+1,5):0
 if(data.me&&(profileSteps(data.me).complete||data.me.extra?.hidden||data.paused||data.hiddenByAdmin))$('.pfTip')?.remove()
 if(!data.unchanged){
 const old=new Map(people.map(p=>[p.id,p]))
 if(data.paused&&$('.livingLab'))modal.close()
 if(full&&page==='connections'&&data.paused!==undefined)paused=!!data.paused
 const restricted=hiddenByAdmin!==!!data.hiddenByAdmin||limited!==!!data.limited
 hiddenByAdmin=!!data.hiddenByAdmin;limited=!!data.limited
 const previousMeta=pageMeta;rememberPage(data,spec)
 syncTag=data.syncTag;avatarViewer=data.avatarViewer;people=data.people;syncPhotos(people)
 const rosterChanged=JSON.stringify(previousMeta)!==JSON.stringify(pageMeta)||old.size!==people.length||people.some(p=>!old.has(p.id))
 if((restricted||rosterChanged)&&page!=='edit'&&(restricted||['discover','connections','places'].includes(page))){
  if(modal.querySelector('.profileSheet,.roomTour,.rcBoard,.hnIndex,.mapGroup,.browse,.nest,#shared,.areaGuide,.livingLab'))modal.close()
  dashboard()
  if(hiddenByAdmin)return
 }
 const invite=people.find(p=>p.received&&!old.get(p.id)?.received)
 const incoming=threads().find(p=>p.messages.some(m=>m.to!==p.id&&m.at>(old.get(p.id)?.messages.at(-1)?.at||0)))
 if(page==='inbox'){
 const p=threads().find(x=>x.id===activePeer)
 if(!p)inbox()
 else{$('#mailList').innerHTML=threadList();messages(p)}
 }else if(page==='connections'&&!modal.open)dashboard()
 if(invite)note(invite.name+(invite.sent?' đã kết nối với bạn.':' vừa gửi lời mời kết nối.'))
 else if(incoming&&(page!=='inbox'||activePeer!==incoming.id||modal.open))note('Tin nhắn mới từ '+incoming.name)
 const routePeer=modal.querySelector('.rmRoute')?.dataset.peer
 if(routePeer&&!threads().some(x=>x.id===routePeer))modal.close()
 const space=$('.nest')?.dataset.peer
 if(space){
  const fresh=threads().find(p=>p.id===space)
  if(!fresh)modal.close()
  else if(+$('.nest').dataset.rev!==(fresh.note?.rev||0)||+$('.nest').dataset.version!==(fresh.note?.version||0)||fresh.note?.both!==old.get(space)?.note?.both)note('Sống chung có thay đổi. Hãy giữ lại nội dung đang nhập trước khi tải lại.')
 }
 if(modal.open&&$('#shared')&&!threads().some(x=>x.id===focusId))modal.close()
 }
 counters()
 if($('#mailStatus'))$('#mailStatus').textContent='Đã cập nhật '+stamp(Date.now())
 if(force)note('Đã cập nhật hộp thư.')
 return true
 }catch{mailErrors=Math.min(5,mailErrors+1);if($('#mailStatus'))$('#mailStatus').textContent='Đang kết nối lại…'}
 finally{pollBusy=false}
}
let mailTimer
function scheduleMail(){
 clearTimeout(mailTimer)
 if(document.hidden||!navigator.onLine)return
 const base=pollDelay(page,quietPolls,!!activePeer,document.activeElement?.matches('#chat textarea'))
 const delay=mailErrors?Math.min(120000,5000*2**mailErrors):base
 mailTimer=setTimeout(watchMail,delay+Math.random()*(page==='inbox'?900:Math.min(7000,delay*0.2)))
}
async function watchMail(){
 if(!document.hidden&&navigator.onLine)await pollMail()
 scheduleMail()
}
document.addEventListener('visibilitychange',()=>document.hidden?clearTimeout(mailTimer):watchMail())
window.addEventListener('online',()=>{
 mailErrors=0;clearTimeout(mailTimer)
 if(!document.hidden)mailTimer=setTimeout(watchMail,Math.random()*2500)
})
window.addEventListener('offline',()=>clearTimeout(mailTimer))
function note(s) {
  const a = $("[role=alert]");
  (modal.open ? modal : document.body).append(a);
  a.textContent = s;
  a.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (a.hidden = true), 5000);
}
async function request(action, data = {}, navigation, initial=false) {
  const signingIn=!me&&['google','login','keyLogin'].includes(action)
  const seq=++latestRequest, spec=signingIn
    ?{size:narrowResults.matches?4:12,index:0,sort:'match',filter:appliedGuestCriteria()}
    :navigation?navigation.spec:pageSpec()
  if(!navigation){pageBusy++;main.removeAttribute('aria-busy')}
  const body=JSON.stringify({ ...data, action, pagedPhotos:true, discovery:spec })
  const early=initial ? await takeInitialRead(body) : null
  if(early?.error)throw early.error
  const r = early || await fetch("/api/pilot", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    ...(['read','google'].includes(action)?{signal:deadline(18000)}:{}),
  });
  const d = await r.json();
  if(navigation&&(navigation.ticket!==pageBusy||seq!==latestRequest||navigation.owner!==draftKey||navigation.origin!==page))return
  if (r.status === 401 && !(!me&&(action==='google'||(action==='join'&&data.credential)))) {
    temporary.clear();resetRoom(draftKey);votes.clear();drafts.clear();unsent.clear();activePeer="";forget(draftKey);
    modal.close();
    me = null;
    rememberPage({},null);people = [];syncPhotos(people);
    render();
  }
  if (!r.ok) throw Error(d.error || "Vui lòng thử lại.");
  if (d.operatorOnly || d.optionsJSON || d.signup || action==="stats" || action==="flag") return d;
  if(!d.me || (draftKey && d.draftKey!==draftKey)){temporary.clear();resetRoom(draftKey);votes.clear();drafts.clear();unsent.clear();activePeer="";forget(draftKey);}
  if(d.me)forget("join");
  draftKey=d.draftKey;profileVersion=d.profileVersion;
  if(d.me&&profileSteps(d.me).complete)$('.pfTip')?.remove()
  canManage = d.admin===true;
  analyticsAdmin(canManage,!!d.me,["google","keyLogin","login"].includes(action));
  if(action==="invite")analyticsEvent(d.people?.find(p=>p.id===data.to)?.received?"accepted":"invite");
  else if(action==="room")analyticsEvent(data.remove?"roomRemoved":"room");
  else if(["join","google","keyLogin","login","update","message","house","agreement","agree"].includes(action))analyticsEvent(action);
  googleLinked = !!d.googleLinked;
  hasKey = d.hasKey;
  me = d.me;hiddenByAdmin=!!d.hiddenByAdmin;limited=!!d.limited;
  searches=d.searches||[];paused=!!d.paused;permissions=d.permissions
  if(signingIn&&me){
    filter=spec.filter
    mapMode=false;sortBy='match';filtersOpen=false
    resultKey='';resultPage=0
    sampleFilter={};tested=false;trialMode=false
  }
  rememberPage(d,spec);syncTag=d.syncTag;quietPolls=0;mailErrors=0;avatarViewer=d.avatarViewer;people = d.people || [];syncPhotos(people);latestRequest++;
  if(d.paused){temporary.clear();resetRoom(draftKey)}
  if(d.serverTime)clockOffset=d.serverTime-Date.now()
  for(const [id,vote] of votes){
    const person=people.find(p=>p.id===id)
    if(pageMeta&&!person&&!paused)continue
    if(!me||paused||!person)votes.delete(id)
    else vote.x=vector(match(person))
  }
  if(!me){hubIndex=null;hubOwner=null;hubQuery="";hubTab="";unsent.clear();activePeer=""}
  return d;
}
function avatarEditor(value, original) {
  return `<div class="avatarBox">
 <div class="avatarView">${value ? '<img alt="Ảnh đại diện xem trước" src="' + esc(value) + '">' : icon("M4 20V18a8 6 0 0 1 16 0V20 M16 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0")}</div>
 <div class="avatarInfo"><strong>Ảnh đại diện</strong>
 <small>Không bắt buộc, JPG, PNG, WebP tối đa 10 MB</small>
 <input type="file" name="file" accept="image/jpeg,image/png,image/webp" hidden aria-label="Chọn ảnh đại diện">
 <div class="avatarActions">${btn("pickPhoto", value ? "Đổi ảnh" : "Chọn ảnh", "alt")}${value ? btn("dropPhoto", "Gỡ ảnh", "danger") : ""}${original && value !== original ? btn("undoPhoto", "Khôi phục ảnh cũ") : ""}</div>
 <small aria-live="polite">${original && !value ? "Ảnh cũ sẽ được gỡ khi bạn lưu hồ sơ." : ""}</small></div></div>`;
}
function syncPortrait(f){
 const slot=f.querySelector('.pkPreview>b')
 if(!slot)return
 const photo=f.querySelector('.avatarView img')
 if(!photo){slot.textContent=Array.from(f.elements.namedItem('name').value.trim())[0]?.toLocaleUpperCase('vi')||'♡';return}
 if(slot.firstElementChild?.src===photo.src)return
 const img=photo.cloneNode(false)
 img.alt=''
 slot.replaceChildren(img)
}
function changePhoto(f, value, save=true) {
  f.avatar = value;
  f.querySelector(".avatarBox").outerHTML = avatarEditor(value ?? me?.photo, me?.photo);
  syncPortrait(f);
  if(save) f.saveDraft?.();
}
async function previewFile(input) {
  const f = input.form,
    file = input.files?.[0];
  input.value = "";
  if (!file) return;
  f.processing = true;
  const box = f.querySelector(".avatarBox");
  box.querySelector("[aria-live]").textContent = "Đang xử lý ảnh…";
  box.querySelectorAll("button").forEach((b) => (b.disabled = true));
  try {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
      throw Error("Chọn ảnh JPG, PNG hoặc WebP.");
    const encoded = await photo(file);
    if (f.isConnected) changePhoto(f, encoded);
  } catch (err) {
    box.querySelector("[aria-live]").textContent =
      err.name === "InvalidStateError"
        ? "Không đọc được ảnh. Hãy chọn tệp khác."
        : err.message;
    box.querySelectorAll("button").forEach((b) => (b.disabled = false));
  } finally {
    f.processing = false;
  }
}

async function photo(file) {
  if (file.size > 10000000) throw Error("Chọn ảnh nhỏ hơn 10 MB.");
  let img;
  try {
    img = await createImageBitmap(file);
  } catch {
    const src = await new Promise((resolve,reject)=>{
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    img = new Image();
    img.src = src;
    await img.decode();
  }
  const size = Math.min(img.width,img.height);
  const canvas = document.createElement("canvas");
  try {
    for (const edge of [220,176,128,96]) {
      canvas.width = canvas.height = edge;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0,0,edge,edge);
      ctx.drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,edge,edge);
      for (const type of ["image/webp","image/jpeg"]) {
        for (const q of [0.82,0.64,0.45,0.28]) {
          let value;
          try { value = canvas.toDataURL(type,q); } catch { break; }
          if (!value.startsWith("data:"+type+";base64,")) break;
          if (value.length < 20000) return value;
        }
      }
    }
  } finally {
    img.close?.();
    canvas.width = canvas.height = 0;
  }
  throw Error("Không thể nén ảnh. Hãy thử ảnh khác hoặc bỏ ảnh.");
}
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target,
    b = Object.fromEntries(new FormData(f)),
    s = e.submitter;
  if(f.id==='roomForm')return saveRoom(f)
  if(f.id==='fast'){
 const {criteria,error}=queryDraft()
 if(error){hideHints();$('.readQuery').textContent=error;return}
 quickResults(criteria);return
 }
 if(f.id==='ask'){if(b.question.trim())respond(b.question.trim());f.reset();f.elements.question.focus();return}
  if (f.id === "filters") return;
  if (f.id === "try") {
    guestStep(6)
    choice = Object.fromEntries(Object.entries(b).map(([k, v]) => [k, +v]));
    tested = true;
    showExamples();
    $("#examples").scrollIntoView();
    return;
  }
  if (f.matches(".wizard") && !advance(f, +f.dataset.step + 1)) return;
  if(["house","agreement","expense"].includes(f.id))return roomAction(f.id,s||f.querySelector(".primary"),b);
  if(f.dataset.sending)return;
  const protectedForm=["join","recover"].includes(f.id);
  const label=s?.textContent;
  if(protectedForm)f.dataset.sending="yes";
  if (s) s.disabled = true;
  try {
    if (["rotate", "removeKey", "enroll"].includes(f.id)) {
      if (f.id === "enroll") {
        const keys=await prepareKeys()
        if(!f.isConnected||!modal.open)return
        const { optionsJSON } = await request("enrollStart", b);
        if(!f.isConnected||!modal.open)return
        b.response = await keys.startRegistration({
          optionsJSON,
        });
      }
      const d = await request(f.id, b);
      modal.close();
      $(".settings").outerHTML = settings();
      if (d.recovery) backup(d.recovery);
      else
        note(
          f.id === "enroll" ? "Đã thêm khóa truy cập." : "Đã gỡ khóa truy cập.",
        );
      return;
    }
    if (["linkGoogle", "unlinkGoogle"].includes(f.id)) {
      await request(f.id, { pass: b.pass, credential: f.googleToken });
      modal.close();
      $(".settings").outerHTML = settings();
      note(googleLinked ? "Đã liên kết Google." : "Đã gỡ liên kết Google.");
      return;
    }
    if (f.id === "erase") {
      await request("delete", b);
      location.reload();
      return;
    }

    if (f.id === "chat") {
      const id=f.dataset.peer
      if(checking||!b.text.trim())return
      checking=true
      try{
       await request("message",{to:id,text:b.text})
       if(unsent.get(id)===b.text){unsent.delete(id);if($("#chat")?.dataset.peer===id&&$("#chat textarea").value===b.text){$("#chat textarea").value="";$("#chat textarea").dispatchEvent(new Event("input"))}}
       if(page==="inbox"){$("#mailList").innerHTML=threadList();messages(threads().find(p=>p.id===id))}
      }finally{checking=false}
      return;
    }
    if (f.matches(".wizard")) {
      b.extra = readExtra(b);
      if(f.id==="join"){b.profileForm=2;b.traffic=visitSnapshot();if(b.traffic&&inviteKind){b.inviteVia=inviteKind;if(inviteChannel)b.inviteChannel=inviteChannel}}
      b.sleep = Math.floor((b.extra.habits.sleep - 1) / 2);
      b.clean =
        b.extra.habits.clean >= 4 ? 0 : b.extra.habits.clean === 3 ? 1 : 2;
      b.guest = Math.floor((b.extra.habits.guests - 1) / 2);
      for (const k of Object.keys(b))
        if (/^(h|w|lo|hi|q)_/.test(k)) delete b[k];

      b.photo = f.avatar ?? me?.photo ?? "";
      delete b.file;
      if (f.googleToken) b.credential = f.googleToken;
      for (const k of [...Object.keys(fields), "age", "gender"]) b[k] = +b[k];
      b.consent = !!b.consent; b.terms=!!b.terms; b.matchConsent=!!b.matchConsent; b.revision=revision;
    }
    if(f.dataset.host)Object.assign(b,{role:'host',terms:!!b.terms,consent:!!b.consent,revision})
    b.turnstileToken = challengeToken(f);
    if(b.turnstileToken){
      const status=f.querySelector(".spamCheck [role=status]");
      if(status)status.textContent="Máy chủ đang kiểm tra. Hãy giữ trang này mở.";
      if(s)s.textContent="Đang xác minh…";
    }
    if(f.id==="edit")b.profileVersion=Number(f.dataset.version);
    const wasIncomplete=f.id==='edit'&&me&&!profileSteps(me).complete
    const result = await request(f.id === "edit" ? "update" : f.id, b);
    modal.close();
    if(f.dataset.draft){f.dataset.done="true";forget(f.dataset.draft)}
    if(f.id==='login')return finishLogin()
    page = f.id==="edit"?"edit":"discover";
    filter = {};
    render();
    scrollTo(0, 0);
    if(f.id==="edit"){
     const completed=wasIncomplete&&me&&profileSteps(me).complete
     if(completed)quietProfile()
     note(completed?'Bạn đã hoàn thiện cả 3 mục cơ bản. Cảm ơn bạn!':'Đã lưu hồ sơ')
    }
    if (result.recovery) backup(result.recovery);
  } catch (err) {
    if(f.id==='join'&&f.googleToken&&/Không xác nhận được tài khoản Google|đóng và mở lại cửa sổ đăng nhập/i.test(err.message)){
      renewJoin(f)
      return
    }
    if (b.turnstileToken && f.isConnected) {
      mountChallenge(f);
      if(f.id==="join" && f.querySelector(".googleArea") && /Xác minh đang|Máy chủ chưa xác minh/.test(err.message)){
        const box=f.querySelector(".spamCheck");
        box.insertAdjacentHTML("beforeend",btn("step","Quay về bước 1 để dùng Google, giữ các mục đã nhập","alt",0));
      }
    }
    note(
      err.name === "NotAllowedError"
        ? "Đã hủy yêu cầu khóa truy cập."
        : err.message,
    );
  } finally {
    if(protectedForm){
      delete f.dataset.sending;
      if(s&&!f.querySelector('.renewJoin'))s.textContent=label;
    }
    if (s) s.disabled = waiting(f);
  }
});
document.oninput=e=>{if(e.target.matches('.cityFind input'))return findDistricts(e.target);if(e.target.id==='rmThreadFind'){$('#mailList').innerHTML=threadList();return}if(e.target.id==='hubSearch'){hubQuery=e.target.value;hubLimit=8;$('#hubResults').innerHTML=hubResults();return}if(e.target.matches('#roomForm input[name=price]'))return prettyMoney(e.target);if(e.target.matches('#expense input[name=amount]'))return prettyMoney(e.target);if(e.target.closest("#chat"))setChatDraft(activePeer,e.target.value);if(e.target.closest("#fast"))return previewSearch(e);if(e.target.closest('#costs')){if(e.target.type==='text')prettyMoney(e.target);split()}if(e.target.id==='lookup')showGuide(e.target.value)}
document.onchange = (e) => {
 if(e.target.id==='invitePlatform')return updateInvitation($('#inviteDistrict'))
 if(e.target.id==='inviteDistrict')return updateInvitation(e.target)
 if(e.target.name==='area'&&e.target.closest('.wizard')){
  const f=e.target.form;f.elements.zone.innerHTML=zoneOptions(e.target.value,'');f.saveDraft?.()
 }
 if(['roomFiles','swapPicker'].includes(e.target.id))return chooseRoomFiles(e.target)
 if(e.target.id==='sortBy'){sortBy=e.target.value;if(sortBy==='fit')signal('fitSort');filtersOpen=!!$('.filterBox')?.open;return dashboard()}
  if (e.target.name === "file") return previewFile(e.target);
  if (e.target.id==="onlyDiff"||e.target.closest("#sides")) return sides();
  if (e.target.closest("#filters")) {
    filtersOpen=true
 const data=new FormData($("#filters"))
 if(e.target.name==='area')data.delete('zone')
 for(const el of $("#filters").elements)if(el.name)delete filter[el.name]
 filter=normalizeZone(cleanCriteria({...filter,...Object.fromEntries(data)}))
 signal("search",filter)
    const field=e.target.name;
    dashboard();
    $('#filters')?.elements.namedItem(field)?.focus({preventScroll:true});
  }
  if (e.target.closest("#try")) {
    choice[e.target.name] = +e.target.value;
    showExamples();
  }
};
document.onclick = async (e) => {
  if(!e.target.closest('.qField'))hideHints()
  const b = e.target.closest("[data-a]");
  if (!b) return;
  const a = b.dataset.a;
  if(a==='notices')return showNotices()
  if(a==='findPairRooms')return findPairRooms(b.dataset.id)
  if(a==='movePlan49')return movePlan(b.dataset.id)
  if(a==='sendIntro')return sendIntro(b)
  if(a==='invite'){
    const target=people.find(p=>p.id===focusId)
    if(!target)return note('Hồ sơ không còn hiển thị.')
    if(!target.received)return inviteComposer(target)
  }
  if(a==='answerVisit'||a==='eraseVisit')return sendReview(b)
  if(['seenViewing','missedViewing','saveViewing'].includes(a))return followViewing(b)
  if(['slotCancel','slotAccept','setNeed'].includes(a))return changeNotice(b)
  if(a==='findAfterQuiz'){
    modal.close()
    if(me&&page!=='discover'){page='discover';render()}
    if(!me&&trialMode){trialMode=false;landing()}
    requestAnimationFrame(()=>{
      const panel=$('.finder')||$('.noResults')
      if(!panel)return
      panel.tabIndex=-1;panel.focus({preventScroll:true})
      panel.scrollIntoView({block:'start',behavior:reduceMotion()?'instant':'smooth'})
    })
    return
  }
  if(a==='quickFit')return quickFit()
  if(a==='planViewing')return planViewing(b.dataset.id)
  if(a==='needJoin'&&!me&&['ready','seeking'].includes(b.dataset.id)){
    const seed=guestPlan(sampleFilter,joinSeed('join'))
    open(form('join',{...seed,initialHousing:b.dataset.id}))
    return
  }
  if(a==='joinFromSearch'&&!me)return open(form('join',guestPlan(sampleFilter,joinSeed('join'))))
  if(a==='fixProfile')return returnToField(b.closest('form'),Number(b.dataset.id))
  if(a==='goStep'){
    const p=threads().find(x=>x.id===b.dataset.id)
    if(!p||paused||hiddenByAdmin)return
    signal('inbox');modal.close();page='inbox';activePeer=p.id;render();scrollTo(0,0)
    if(unsent.get(p.id)?.trim())return $('#chat textarea')?.focus()
    return showNextTogether(p.id)
  }
  if(a==='pairQuiet'){
    const p=threads().find(x=>x.id===activePeer&&x.id===b.dataset.id)
    if(!p||paused||hiddenByAdmin)return
    const key=me.id+'/'+p.id
    if(quietPairs.has(key))quietPairs.delete(key);else quietPairs.add(key)
    if($('#mailList'))$('#mailList').innerHTML=threadList()
    b.textContent=quietPairs.has(key)?'Hiện lại gợi ý trong danh sách tin nhắn':'Ẩn gợi ý của cặp này đến khi tải lại trang'
    return
  }
  if(a==='nextTogether')return showNextTogether(b.dataset.id)
  if(a==='prepareLine'){
    const p=threads().find(x=>x.id===b.dataset.id)
    const f=$('#chat')
    if(!p||paused||hiddenByAdmin||p.id!==activePeer||f?.dataset.peer!==p.id)return modal.close()
    const field=f.elements.namedItem('text')
    const original=field.value||unsent.get(p.id)||''
    const message=nextTogether(p)[2]
    if(!original.trim()&&!message)return showNextTogether(p.id)
    field.value=original.trim()?original:message
    setChatDraft(p.id,field.value)
    modal.close();field.focus()
    if(original.trim())note('Đã giữ bản nháp của bạn.')
    return
  }
  if(a==='rmMenu')return accountPanel()
  if(a==='undoIntro'){
    const box=b.closest('.introGuide'),field=b.closest('form').elements.bio
    if(field.value===box.addedBio){
      field.value=box.priorBio
      field.dispatchEvent(new Event('input',{bubbles:true}))
      box.querySelector('[role=status]').textContent='Đã hoàn tác.'
      box.querySelector('summary').focus({preventScroll:true})
    }
    return
  }
  if(a==='introLine'){
    const field=b.closest('form')?.querySelector('textarea[name=bio]')
    if(!field)return
    const status=b.closest('details').querySelector('[role=status]'),line=b.textContent
    if(field.value.includes(line))return
    const next=field.value.trimEnd()+(field.value.trim()?' ':'')+line
    if(next.length>field.maxLength){note('Hãy rút gọn giới thiệu trước khi thêm câu này.');return}
    const box=b.closest('details'),prior=field.value
    field.value=next;field.dispatchEvent(new Event('input',{bubbles:true}))
    box.priorBio=prior;box.addedBio=next
    status.innerHTML='Đã thêm · '+next.length+'/250 '+btn('undoIntro','Hoàn tác')
    field.addEventListener('input',()=>{status.textContent='';delete box.priorBio;delete box.addedBio},{once:true})
    return
  }
  if(a==='viaPick'){
    const kit=b.closest('.inviteKit')
    if(!kit||!Object.prototype.hasOwnProperty.call(inviteKinds,b.dataset.id))return
    kit.dataset.kind=b.dataset.id
    for(const option of kit.querySelectorAll('[data-a=viaPick]')){
      const current=option===b
      option.classList.toggle('primary',current)
      option.classList.toggle('outline',!current)
      option.setAttribute('aria-pressed',String(current))
    }
    return updateInvitation(kit.querySelector('#inviteDistrict'))
  }
  if(a==='draftVisit'){
    const p=threads().find(x=>x.id===b.dataset.id)
    if(!p)return note('Kết nối không còn hiển thị.')
    const text='Bạn muốn cùng đi xem phòng vào cuối tuần này không? Mình có thể gặp ở một quán cà phê gần đó trước. Bạn tiện lúc nào?'
    const before=unsent.get(p.id)||''
    if(!before.trim())unsent.set(p.id,text)
    modal.close();page='inbox';activePeer=p.id;render();scrollTo(0,0)
    const field=$('#chat textarea')
    if(field){field.focus();field.dispatchEvent(new Event('input',{bubbles:true}))}
    if(before.trim())note('Đã giữ bản nháp của bạn.')
    return
  }
  if(a==='replyQueue'){
   const list=threads().filter(needsAnswer)
   if(!list.length)return note('Bạn đã trả lời hết.')
   return open('<section class="firstSteps"><h2>Tin đang chờ bạn trả lời</h2><p>Những kết nối có tin nhắn gần nhất từ người kia.</p>'+list.map(p=>btn('talk',portrait(p)+'<span><strong>'+esc(p.name)+'</strong><small>'+(unsent.get(p.id)?.trim()?'Tiếp tục bản nháp':'Mở cuộc trò chuyện')+'</small></span>','startPeer',p.id)).join('')+'</section>',false)
  }
  if(a==='startDialogues'){
    const ready=threads().filter(p=>!p.messages.length)
    if(!ready.length){updateReturnPanel();return note('Không còn cuộc trò chuyện mới.')}
    return open('<section class="firstSteps"><h2>Kết nối chưa nhắn tin</h2><p>Chọn một người để mở trò chuyện. Bạn có thể hỏi về ngày chuyển vào, ngân sách hoặc giờ nghỉ.</p>'+
     ready.map(p=>btn('talk',portrait(p)+'<span><strong>'+esc(p.name)+'</strong><small>'+esc(fields.area[1][p.area])+' · '+(unsent.get(p.id)?.trim()?'Tiếp tục bản nháp':'Soạn lời chào')+'</small></span>','startPeer',p.id)).join('')+'</section>',false)
  }
  if(a==='poster')return posterStudio()
  if(a==='week')return weekGame()
  if(a==='previewFit')return previewFit()
  if(a==='livingDuo')return launchLab('',true)
  if(a==='livingLab')return launchLab(b.dataset.id)
  if(a==='goMatches'){
    filtersOpen=false;
    $('.filterBox').open=false;
    const heading=$('.resultsList h2');
    if(heading){
      heading.tabIndex=-1;
      heading.focus({preventScroll:true});
      heading.scrollIntoView({block:'start',behavior:reduceMotion()?'instant':'smooth'});
    }
    return;
  }
  if(a==='fillCriterion'&&!me){
    const field=({area:'#phrase',budget:'#fast [name=budget]',sleep:'#fast [name=sleep]'})[b.dataset.id]
    if(!field||!$(field))return
    modal.close()
    const input=$(field)
    input.focus({preventScroll:true})
    input.scrollIntoView({block:'center',behavior:'instant'})
    return
  }
  if(a==='sheetJump'){
    const target=modal.querySelector(({start:'.profileSheet',fit:'.matchReport,.scoreTitle',compare:'.rmCompare'})[b.dataset.id]);
    if(target){
      target.tabIndex=-1;
      target.focus({preventScroll:true});
      modal.scrollTo({top:b.dataset.id==='start'?0:modal.scrollTop+target.getBoundingClientRect().top-modal.querySelector('.dialogBar').getBoundingClientRect().bottom-10,behavior:reduceMotion()?'instant':'smooth'});
    }
    return;
  }
  if(a==='pfLater'){quietProfile();$('.pfTip')?.remove();return}
  if(a==='pfGo')return profileJump(b.dataset.id)
  if(a==='retryResults')return loadPage()
  if(a==='jumpProfile')return jumpProfile(b.dataset.id);
  if(a==='browsePage')return showBrowse(browsePage+Number(b.dataset.id));
  if(a==='resultPage'||a==='jumpAreas'){
   if(a==='resultPage'){
    if(main.hasAttribute('aria-busy'))return
    resultPage+=Number(b.dataset.id)
    if(pageMeta)return dashboard()
    dashboard()
   }
   const target=$(a==='resultPage'?'.resultsList h2':'#areaTitle')
   if(target){target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'start',behavior:reduceMotion()?'instant':'smooth'})}
   return
  }
  if(a==='addEmoji'){
   const field=$('#chat textarea')
   if(!field)return
   const value=b.dataset.id
   if(field.value.length+value.length-(field.selectionEnd-field.selectionStart)>field.maxLength)return note('Tin nhắn tối đa 350 ký tự.')
   field.setRangeText(value,field.selectionStart,field.selectionEnd,'end')
   setChatDraft(activePeer,field.value);field.focus();return
  }
  if(a==='hubTab'&&hubIndex&&me){
   hubTab=b.dataset.id;hubQuery='';hubLimit=8
   $('.hub').innerHTML=hubPanel()
   const active=$('.hubNav [aria-pressed=true]');active.focus({preventScroll:true});active.scrollIntoView({block:'nearest'})
   return
  }
  if(a==='hubClear'){hubQuery='';$('#hubSearch').value='';$('#hubResults').innerHTML=hubResults();$('#hubSearch').focus();return}
  if(a==='hubMore'){hubLimit+=8;$('#hubResults').innerHTML=hubResults();return}
  if(a==='connections'&&me&&!paused){
   if(page!=='connections'&&people.some(p=>p.received&&!p.sent)){hubTab='incoming';hubQuery=''}
   page='connections';render();scrollTo(0,0);pollMail(false,true);return
  }
  if(a==='resultView'){mapMode=b.dataset.id==='map';if(mapMode)signal('map');dashboard();$('.viewSwitch button[aria-pressed="true"]')?.focus({preventScroll:true});return}
  if(a==='mapArea')return showAreaMembers(+b.dataset.id)
  if(a==='zoneSearch'){
   modal.close();const zone=b.dataset.id
   quickResults({...filter,room:'',area:String(zoneOf(zone)),zone});return
  }
  if(a==='onlyArea'){modal.close();mapMode=false;quickResults({...filter,area:b.dataset.id});return}
  if(a==="analyticsPrefs")return analyticsPreferences()
  if(a==="join")analyticsEvent("joinStart")
  if(['inbox','living','district','bill'].includes(a))signal(a)
  if(a==='campusMap')signal('map')
  if((a==='talk'&&page!=='inbox')||(a==='goto'&&b.dataset.id==='messages'))signal('inbox')
  if(a==='topPage'){scrollTo({top:0,behavior:reduceMotion()?'instant':'smooth'});header.querySelector('.brand').focus({preventScroll:true});return}
  if(a==='areaRooms'){
    modal.close();page='discover';filter={area:b.dataset.id,room:'on'};render();$('.matches')?.scrollIntoView();return
  }
  if(a==='spot'){
   const i=Number(b.dataset.id)
   b.closest('.spotlight').outerHTML=spotlight(i)
   document.querySelectorAll('.spotTabs button')[i].focus({preventScroll:true});return
  }
  if(['dropFile','swapFile','firstFile','undoFile'].includes(a))return manageFile(a,b)
  if(a==='flash')return gemini(b)
  if(a==='market55'||a==='calendar55')return go55(a==='calendar55'?'visits':'rooms')
  if(a==='hostJoin')return register54()
  if(a==='hostDesk')return hostDesk()
  if(a==='editRoom')return editor()
  if(a==='removeRoom')return saveRoom(b.form,true)
  if(a==='rcOpen')return rcOpen()
  if(a==='rcToggle')return rcToggle(b.dataset.id)
  if(a==='rcDiff'){
   const top=modal.scrollTop
   rcDiff=!rcDiff;rcOpen()
   modal.scrollTop=top
   modal.querySelector('[data-a=rcDiff]')?.focus({preventScroll:true})
   return
  }
  if(a==='roomTour')return roomTour(b.dataset.id)
  if(a==='viewRoom'){
   const p=b.dataset.id==='self'?me:people.find(x=>x.id===b.dataset.id)
   if(!p?.room)return note('Phòng không còn hiển thị.')
   return showAlbum(b.parentElement,b.dataset.id,p.room.version)
  }
  if(a==='analyzePair'){
   const p=people.find(x=>x.id===b.dataset.id)
   if(!p)return modal.close()
   signal('pairAnalysis')
   $('#pairPanel').innerHTML=pairView(p,match(p));return
  }
  if(a==='pairDraft'){
   const question=b.closest('.duet').querySelector('blockquote').textContent
   const p=people.find(x=>x.id===b.dataset.id)
   if(p&&paired(p)){
    if(unsent.get(p.id)&&!confirm('Thay bản nháp tin nhắn hiện có?'))return
    unsent.set(p.id,question);modal.close();page='inbox';activePeer=p.id;render();scrollTo(0,0);return
   }
   try{await navigator.clipboard.writeText(question);note('Đã sao chép câu hỏi.')}catch{prompt('Sao chép câu hỏi',question)}
   return
  }
  if(a==='fitClear'){votes.clear();return dashboard()}
  if(['fitYes','fitNo','fitUndo'].includes(a)){
    const person=people.find(x=>x.id===b.dataset.id)
    if(!person)return modal.close()
    if(a==='fitUndo')votes.delete(person.id)
    else if(votes.get(person.id)?.y!==Number(a==='fitYes')){
      votes.set(person.id,{x:vector(match(person)),y:Number(a==='fitYes')})
      signal('fitVote')
    }
    b.closest('.fitBox').outerHTML=feedback(person)
    if(page==='connections'||page==='discover'&&sortBy==='fit')dashboard()
    return
  }
  if(a==="checkMail")return pollMail(true)
  if(a==="talk"){
    modal.close();page="inbox";activePeer=b.dataset.id;render();scrollTo(0,0);return
  }
  if(a==='passwordFocus'){
    const form=b.closest('form')
    const user=form?.elements.namedItem('login')
    const field=user&&!user.value?user:form?.elements.namedItem('pass')
    field?.focus()
    return
  }
  if(a==="retryGIS")return mountGoogle()
  if(a==="copySite"){
    try{await navigator.clipboard.writeText(safeBrowserLink());note("Đã sao chép liên kết.")}
    catch{prompt("Sao chép liên kết này",safeBrowserLink())}
    return
  }
  if(a==='moveStatus'){
    const peer=threads().find(p=>p.id===b.dataset.id)
    if(!peer)return
    room(peer.id)
    const panel=modal.querySelector('.moveStatus')
    if(panel){panel.tabIndex=-1;panel.focus({preventScroll:true});panel.scrollIntoView({block:'center'})}
    return
  }
  if(a.startsWith("nest"))return roomAction(a,b);
 if(a==='flagMenu')return open('<h2>Báo cáo hồ sơ</h2><p>Quản trị viên sẽ thấy tên hiển thị của hai bên và lý do báo cáo. Nội dung tin nhắn không được gửi kèm.</p><label>Lý do<select id="whyFlag">'+['Spam','Nghi lừa đảo','Quấy rối','Mạo danh','Nội dung không phù hợp'].map(v=>'<option>'+v+'</option>').join('')+'</select></label>'+btn('sendFlag','Gửi báo cáo','primary',focusId))
 if(a==='sendFlag'){
  b.disabled=true
  try{await request("flag",{to:b.dataset.id,reason:$("#whyFlag").value});modal.close();note("Đã gửi báo cáo để quản trị viên xem xét.")}
  catch(err){note(err.message)}finally{b.disabled=false}
  return
 }
 if(a==='stats')return showStats(b)
 if(['resetDraft','acceptHint','findMode','preset','untag','clearFind'].includes(a))return finderAction(a,b)
 if(a==='story')return turnStory(+b.dataset.id)
 if(['account','goto','privacy','downloadSelf','togglePrivacy','saveSearch','searches','useSearch','removeSearch','favorite'].includes(a))return memberAction(a,b)
 if(a==='exploreNow'){
   if(!me)guestStep(1)
   if(!me&&trialMode){trialMode=false;landing()}
   const panel=$('.finder')
   panel.tabIndex=-1
   panel.focus({preventScroll:true})
   panel.scrollIntoView({block:'start',behavior:reduceMotion()?'instant':'smooth'})
   if(matchMedia('(pointer:fine) and (min-width: 900px)').matches)$('#phrase')?.focus({preventScroll:true})
   return
 }
 if(a==='campusMap'){open('<section class="areaGuide" id="campus"></section>',false);return campus($('#campus'),me?.area??0,signal)}
 if(a==='district')return areaGuide(+b.dataset.id)
 if(a==='findHere'){
 if(me&&paused)return note("Bật ghép đôi trong Quyền riêng tư để tìm bạn.")
 if(me&&page!=='discover'){page='discover';render()}
 return chooseDistrict(b.dataset.id)
 }
 if(a==='inviteWhy'){
   detail(b.dataset.id)
   modal.querySelector('.inviteNotice')?.focus()
   return
 }
 if(a==='cardInvite'){
 focusId=b.dataset.id
 const p=people.find(x=>x.id===focusId)
 if(!p)return note('Hồ sơ không còn hiển thị.');if(limitedFor(p)||p.sent||p.received||me?.extra?.hidden||!match(p).eligible)return detail(focusId)
 return inviteComposer(p)
 }
 if(a==='copyBill'){
 if(!$('#estimate h3'))return note("Kiểm tra các khoản tiền trước khi sao chép.")
 try{await navigator.clipboard.writeText($('#estimate').innerText);note('Đã sao chép bảng tính')}catch{note('Hãy chọn nội dung bảng để sao chép.')}
 return
 }
 if(a==='browse'&&page==='connections'&&!modal.open){page='discover';filter={};render();$('.matches')?.scrollIntoView({block:'start'});return}
 if(a==='browse'){
 if(hiddenByAdmin)return note('Hồ sơ đang được quản trị viên ẩn.')
 if(paused)return note("Hồ sơ của bạn đang tạm ẩn.")
 if(modal.open)modal.close()
 try{await request('read');if(!me)return render()
 showBrowse(0)
 }catch(err){note(err.message)}
 return
 }
 if(a==='allAreas')return allAreas()
 if(a==='perk')return benefitInfo(+b.dataset.id)
 if(a==='startTrial'){guestStep(5);modal.close();trialMode=true;sampleFilter={};tested=false;landing();$('.finder').scrollIntoView({block:'center'});$('#try select').focus({preventScroll:true});return}
 if(a==='assistant')return assistant()
 if(a==='safety')return open('<h2>An toàn và riêng tư</h2><p>'+guides[4][1]+'</p><p>'+guides[5][1]+'</p>')
 if(a==='quick')return respond(b.textContent)
 if(a==='muAction'){
 const [task,data]=b.dataset.id.split(':')
 if(task==='copy'){
 const t=b.previousElementSibling
 try{await navigator.clipboard.writeText(t.value);b.textContent='Đã sao chép'}catch{t.select();b.textContent='Chọn Sao chép trên thiết bị'}
 return
 }
 modal.close()
 if(task==='search')return runSearch(JSON.parse(decodeURIComponent(data)))
 if(['edit','connections','join','login'].includes(task))return $('nav [data-a="'+task+'"]').click()
 return openUtility(task)
 }
 if(['preview','share','topics','nextTopic','bill','help'].includes(a))return openUtility(a)
 if(['sendLink','copyPost','copyLink','copyTopic'].includes(a)){
 try{
 const url=$('.inviteKit input')?.value||location.origin+'/',text=$('.inviteKit textarea')?.value.trim()||''
 if(a==='sendLink')await navigator.share({title:'RoommateMatch',text,url})
 else if(a==='copyPost'){await navigator.clipboard.writeText([text,url].filter(Boolean).join('\n'));note('Đã chép lời mời và đường dẫn')}
 else {await navigator.clipboard.writeText(a==='copyLink'?url:$('#conversation h3').textContent);note('Đã sao chép')}
 }catch(err){if(err.name!=='AbortError')note('Hãy chọn nội dung và sao chép thủ công.')}
 return
 }
 if(a==='edit'&&modal.open){modal.close();if(page==='edit'){document.querySelector('#edit').scrollIntoView();return}}
  if (a === "pickPhoto") return b.form.elements.file.click();
  if (a === "dropPhoto" || a === "undoPhoto")
    return changePhoto(b.form, a === "dropPhoto" ? "" : me.photo);
  if (a === "linkGoogle" || a === "unlinkGoogle")
    return open(
      `<form id="${a}"><h2>${b.textContent}</h2>${a === "linkGoogle" ? googleArea() : ""}<p>Nhập mật khẩu RoommateMatch để xác nhận.</p>${password()}<button type="submit" class="primary" ${a === "linkGoogle" ? "disabled" : ""}>Xác nhận</button></form>`,
    );
  if (a === "eye") {
    const input = b.parentElement.querySelector("input");
    input.type = input.type === "password" ? "text" : "password";
    b.textContent = input.type === "password" ? "Hiện" : "Ẩn";
    return;
  }
  if (a === "step" || a === "prev") {
    const f = b.closest("form");
    return advance(f, a === "prev" ? +f.dataset.step - 1 : +b.dataset.id);
  }
  if (a === "recover")
    return open(
      `<form id="recover"><h2>Đặt lại mật khẩu</h2><p>Dùng mã khôi phục một lần. Khóa truy cập và liên kết Google cũ sẽ bị gỡ sau khi đặt lại.</p>${account}<label>Mã khôi phục<input name="code" required maxlength="64" autocomplete="off"></label>${password(true)}<button class="primary">Đặt lại mật khẩu</button>${btn("login", "Quay lại đăng nhập")}</form>`,
    );
  if (["rotate", "removeKey", "enroll"].includes(a))
    return open(
      `<form id="${a}"><h2>${b.textContent}</h2><p>Nhập mật khẩu để xác nhận. ${a === "rotate" ? "Mã cũ sẽ hết hiệu lực." : ""}</p>${password()}<button class="primary">Xác nhận</button></form>`,
    );
  if (a === "versus") return versus();
  if(a==='suggest'){
    const p=people.find(v=>v.id===activePeer&&paired(v))
    if(!p||!$('#chat textarea'))return
    const topics=match(p).lifestyle.discuss
    const questions=prompts.filter(v=>topics.includes(v.id)).map(v=>v.discussion).filter(Boolean)
    const groups=conversationIdeas(p.room||p.extra?.housing==='ready',fields.area[1][p.area],questions)
    if(p.messages.length&&questions.length)groups.unshift(groups.pop())
    const shared=sharedLiving(p)
    const drafting=$('#chat textarea').value.trim()
    if(shared.length&&!p.messages.length)groups.unshift(['Dựa trên hồ sơ hai bạn',shared.slice(0,3).map(([,line])=>drafting?line.replace(/^Chào bạn, mình/,'Mình').replace(/^Chào bạn, phòng/,'Phòng'):line)])
    open('<section class="homieIdeas"><h2>Homie AI gợi ý</h2><p>Chọn một câu để thêm vào bản nháp. Bạn có thể sửa trước khi gửi.</p>'+
      groups.map(([title,lines],i)=>'<details '+(i?'':'open')+'><summary>'+title+'</summary>'+lines.map(line=>btn('useIdea',esc(line),'',p.id)).join('')+'</details>').join('')+'</section>',false)
    return
  }
  if(a==='useIdea'){
    const input=$('#chat textarea')
    if(!input||activePeer!==b.dataset.id||input.form.dataset.peer!==activePeer)return modal.close()
    const next=input.value+(input.value&&!/\s$/.test(input.value)?' ':'')+b.textContent
    if(next.length>input.maxLength)return note('Bản nháp sẽ vượt 350 ký tự. Bạn hãy rút gọn trước nhé.')
    input.value=next
    setChatDraft(activePeer,next)
    modal.close()
    input.focus()
    input.setSelectionRange(next.length,next.length)
    return
  }
  if (a === "close") return modal.close();
  if (a === "login" || a === "join") return open(form(a));
  if (a === "how") return $("#how").scrollIntoView();
  if (a === "detail") return detail(b.dataset.id);
  if (a === "reset") {filtersOpen=false;
    filter = {};
    return dashboard();
  }
  if (a === "home" && !me) return scrollTo(0, 0);
  b.disabled = true;
  try {
    if (a === "copyCode") {
      await navigator.clipboard.writeText($("dialog code").textContent);
      b.textContent = "Đã sao chép";
      return;
    }
    if (a === "keyLogin") {
      const field = $("#login [name=login]");
      if (!field.reportValidity()) return;
      const login = field.value;
      const keys=await prepareKeys()
      if(!field.isConnected||!modal.open)return
      const { optionsJSON } = await request("keyStart", { login });
      if(!field.isConnected||!modal.open)return
      const response = await keys.startAuthentication({
        optionsJSON,
      });
      await request("keyLogin", { login, response });
      finishLogin()
      return;
    }

    if (
      a === "withdraw" &&
      people.find((v) => v.id === focusId)?.received &&
      !confirm("Ngắt kết nối và xóa bảng việc, sổ chi cùng thỏa thuận của hai bạn?")
    )
      return;
    if (a === "save") {
      await request("save", { to: focusId, saved: !people.find(p=>p.id===focusId)?.saved });
      dashboard();
      detail(focusId,false);
      return;
    }
    if (["home", "discover", "connections", "edit","places","living","inbox"].includes(a)) {
      await request("read");
      page = a === "home" ? "discover" : a;
    } else if (a === "refresh") {
      await request("read");
      const p = people.find((p) => p.id === focusId);
      if (p?.sent && p.received) {
        messages(p);
        if ($("#shared") && !$("#shared").open)
          $("#shared").outerHTML = agreement(p);
        return;
      }
      modal.close();
    } else {
      if (
        a === "block" &&
        !confirm("Chặn vĩnh viễn hồ sơ này? Hai bạn sẽ không còn thấy nhau.")
      )
        return;
      if (a === "delete")
        return open(
          '<form id="erase"><h2>Xóa tài khoản?</h2><p>Hồ sơ và tin nhắn sẽ bị xóa vĩnh viễn.</p><label>Nhập mật khẩu để xác nhận<input name="pass" type="password" required autocomplete="current-password"></label><button class="danger">Xóa vĩnh viễn</button></form>',
        );
      await request(a, { to: focusId,...(a==='invite'?{acceptOnly:true}:{}) });
      modal.close();
      if (a === "logout" || a === "delete") {filtersOpen=false;mapMode=false;sortBy="match";
        page = "discover";
        filter = {};
        choice = { area: 0, budget: 4, sleep: 1 };
        sampleFilter={};trialMode=false;
        tested = false;
      }
    }
    render();
    if(a==="invite")note(people.find(p=>p.id===focusId)?.received?"Đã kết nối. Bạn có thể nhắn tin.":"Đã gửi lời mời.")
    if (a === "invite" && people.find((p) => p.id === focusId)?.received){activePeer=focusId;page="inbox";render()}
    if (!modal.open) scrollTo(0, 0);
  } catch (err) {
    note(
      err.name === "NotAllowedError"
        ? "Đã hủy yêu cầu khóa truy cập."
        : err.message,
    );
  } finally {
    b.disabled = false;
  }
};
async function start() {
  const loadConfig = () => fetch("/api/pilot",{signal:deadline(12000)})
    .then((r) => r.ok?r.json():null)
    .then((d) => {
      if(!d)return null
      googleReady = !!d.google;
      geminiReady = !!d.gemini;
      mapsKey=d.mapsEmbed||'';
      if (googleReady && me && $(".settings"))
        $(".settings").outerHTML = settings();
      return d;
    })
    .catch(() => null);
  let configPromise=loadConfig()
  let first=true
  for(;;){
    try{
      await request('read',{},undefined,first)
      break
    }catch(e){
      const boot=main.querySelector('.rmBoot')
      if(!boot||e.message==='Vui lòng đăng nhập lại.')break
      first=false
      boot.classList.add('problem')
      boot.querySelector('p').textContent=navigator.onLine===false?'Bạn đang ngoại tuyến. Kết nối mạng rồi thử lại.':'Chưa tải được phiên của bạn. Kiểm tra kết nối rồi thử lại.'
      const retry=boot.querySelector('button')
      retry.hidden=false
      await new Promise(resolve=>retry.addEventListener('click',resolve,{once:true}))
      retry.hidden=true
      configPromise=configPromise.then(value=>value||loadConfig())
      boot.querySelector('p').textContent='Đang kết nối lại…'
    }
  }
  render();
  mountHomie();
  configPromise.then(config=>{
    if (googleReady && new URLSearchParams(location.search).get("admin-login")==="1") {history.replaceState(null,"","/");open(loginForm());}
    analyticsInit(config?.analytics,canManage,!!me);
    if(analyticsAvailable())siteEnd();
  });
}
async function previewFit(){
 open('<section class="livingLab previewFit"><p>Đang mở tình huống…</p></section>',false)
 const root=modal.querySelector('.previewFit')
 modal.addEventListener('close',()=>root.remove(),{once:true})
 try{
  const {startPreview}=await import('./preview-fit.js')
  if(root.isConnected&&modal.open)startPreview(root,!!me)
 }catch{if(root.isConnected)root.innerHTML='<p>Chưa tải được tình huống. Bạn có thể thử lại.</p>'+btn('previewFit','Thử lại','primary')}
}
function weekBanner(){
 return '<section class="wkBanner"><img loading="lazy" src="/perks-v2/2.webp" alt=""><div><small>Chơi một mình hoặc cùng bạn</small><h2>Thử sống chung 7 ngày</h2><p>Từ giờ ngủ đến tiền điện, hai bạn sẽ chọn giống nhau bao nhiêu lần?</p>'+btn('week','Bắt đầu thử thách '+icon('M5 12H19M13 6L19 12L13 18'),'primary')+'</div></section>'
}
async function weekGame(){
 open('<section class="wkGame">Đang chuẩn bị căn phòng…</section>',false)
 const root=modal.querySelector('.wkGame')
 try{
  const {startWeek}=await import('./week.js')
  if(root.isConnected&&modal.open)startWeek(root)
 }catch{if(root.isConnected)root.innerHTML=btn('week','Tải lại thử thách','primary')}
}
async function posterStudio(){
 open('<section class="postStudio">Đang chuẩn bị mẫu…</section>',false)
 const root=modal.querySelector('.postStudio')
 try{
  const {studio}=await import('./poster.js')
  if(root.isConnected&&modal.open)studio(root,fields.area[1],me&&!paused&&!hiddenByAdmin&&!me.extra?.hidden?{area:me.area,mode:me.room||me.extra?.housing==='ready'?'ready':me.extra?.housing,budget:me.budget}:null)
 }catch{if(root.isConnected)root.innerHTML=btn('poster','Tải lại mẫu','primary')}
}
function checkPreview(){
 if(location.hash==='#tim-phong'||$('#market55')){
  if(location.hash==='#tim-phong'&&$('#market55'))return
  if(modal.open)modal.close()
  render();scrollTo(0,0);return
 }
 if(location.hash==='#poster'&&!modal.open)return posterStudio()
 if(location.hash==='#7ngay'&&!modal.open)return weekGame()
 if(location.hash==='#hop-gu'&&!modal.open)previewFit()
}
window.addEventListener('hashchange',checkPreview)
start().then(()=>{scheduleMail();checkPreview()});
