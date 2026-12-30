import {setupCard,quizProfile} from './gu-card.js'
import {rounds,decorate} from './living-lab.js'

// V1 codes follow the four original rounds in fixed order, independent of profile scores.
export function startPreview(root,member){
 let picks='',editing=-1,peerCode=''
 const action=(key,label,style='')=>'<button type="button" data-preview="'+key+'" class="'+style+'">'+label+'</button>'
 const cta=member?'<button type="button" class="primary" data-a="living">Mở không gian sống chung</button>':'<button type="button" class="primary" data-a="join">Tạo hồ sơ miễn phí</button>'
 function show(title,body){
  root.innerHTML='<h2 tabindex="-1">'+title+'</h2>'+body
  decorate(root)
  root.querySelector('h2').focus({preventScroll:true})
  root.closest('dialog').scrollTop=0
 }
 function ask(){
  const i=editing<0?picks.length:editing
  const [,time,topic,question,options]=rounds[i]
  show('<span class="llStep">Tình huống '+(i+1)+' trên 4</span>'+topic,
   '<progress aria-label="Tiến độ" max="4" value="'+(i+1)+'"></progress><div class="llScene"><small>'+time+'</small><h3>'+(i===0?'Bạn cùng phòng phải thi sớm ngày mai. Bạn đang họp nhóm trực tuyến và còn 40 phút nữa mới xong.':question)+'</h3></div><b>Bạn sẽ làm gì?</b>'+
   options.map((o,j)=>action('ABC'[j],o,'previewChoice'+(editing===i&&picks[i]==='ABC'[j]?' chosenAnswer':''))).join('')+
   (editing>=0?action('result','Giữ lựa chọn cũ'):i?action('back','Quay lại'):'<small>Chọn theo ý bạn. Không có đáp án đúng hay sai. Bạn có thể nhập mã của bạn bè sau câu cuối.</small>'))
 }
 const summary=()=>rounds.map((r,i)=>'<div class="previewRow"><button type="button" data-preview="edit'+i+'" aria-label="Sửa câu '+(i+1)+'">Sửa</button><b>'+r[2]+'</b><div>'+r[4]['ABC'.indexOf(picks[i])]+'</div></div>').join('')
 function result(){
  editing=-1
  const {title,desc}=quizProfile(picks)
  show('Gu ở ghép của bạn','<section class="styleResult"><small>Gợi ý từ 4 tình huống</small><h3>'+title+'</h3><p>'+desc+'</p></section><button type="button" class="primary quizSearch" data-a="findAfterQuiz">Tìm người phù hợp</button>'+action('review','Sửa câu trả lời','quizEdit')+'<button type="button" class="guSkip">So sánh mã</button><details class="makePoster"><summary>Tạo ảnh chia sẻ</summary><div class="guCard"></div></details><h3>So sánh cùng bạn bè</h3><div class="previewCode"><span>Mã lựa chọn</span><strong>'+picks+'</strong></div>'+
   '<p>Gửi mã này để bạn bè trả lời bốn câu rồi so sánh. Người có mã có thể xem các lựa chọn của bạn.</p>'+
   action('share','Gửi lời mời kèm mã','primary')+
   '<p role="status"></p><form class="codeForm"><label>Mã của bạn cùng phòng<input name="code" placeholder="Ví dụ ABCA" maxlength="8" autocomplete="off" spellcheck="false" autocapitalize="characters"></label><button type="submit">So sánh</button></form>'+
   '<div aria-live="polite" class="codeError"></div>'+
   '<div class="previewList"><h3>Câu trả lời của bạn</h3>'+summary()+'</div>'+cta+
   action('reset','Thử lại từ đầu')+'<small>Đóng cửa sổ sẽ xóa lượt thử trên trang này.</small>')
  const poster=root.querySelector('.makePoster')
  poster.addEventListener('toggle',()=>{
   const box=poster.querySelector('.guCard')
   if(poster.open&&poster.isConnected&&!box.children.length)setupCard(box,picks)
  })
  const field=root.querySelector('[name=code]')
  field.value=peerCode
  field.oninput=()=>{peerCode=field.value}
  root.querySelector('.guSkip').onclick=()=>{
   const input=root.querySelector('[name=code]')
   input.focus();input.scrollIntoView({block:'center'})
  }
  root.querySelector('form').onsubmit=e=>{
   e.preventDefault();e.stopPropagation()
   const code=e.target.elements.code.value.toUpperCase().replace(/\s/g,'')
   if(!/^[ABC]{4}$/.test(code)){
    root.querySelector('.codeError').textContent='Mã gồm 4 chữ cái A, B hoặc C.'
    e.target.elements.code.focus()
    return
   }
   compare(code)
  }
 }
 function compare(code){
  const same=rounds.filter((_,i)=>code[i]===picks[i]).length
  show('Hai bạn hợp nhau ở đâu?', '<div class="llGauge"><strong>'+same+'/4</strong><div>Lựa chọn giống nhau<small>Chỉ phản ánh bốn tình huống này.</small></div></div>'+
   rounds.map((r,i)=>{
    const mine='ABC'.indexOf(picks[i]),other='ABC'.indexOf(code[i]),ok=mine===other
    return '<div class="llClause" data-same="'+ok+'"><b>'+r[2]+'</b> <span class="llLabel">'+(ok?'Trùng ý':'Cần bàn thêm')+'</span><p>Bạn chọn '+r[4][mine].toLowerCase()+'.<br>Người kia chọn '+r[4][other].toLowerCase()+'.</p><small>'+(ok?r[5][mine]:r[6])+'</small></div>'
   }).join('')+'<p>Khi đã kết nối, hai bạn có thể cùng soạn thỏa thuận, chia việc và theo dõi chi phí.</p>'+cta+action('result','So sánh với mã khác'))
 }
 async function share(){
  const status=root.querySelector(':scope > [role=status]')
  const message='Nếu ở chung, hai đứa mình sẽ hợp nhau ở đâu? Thử 4 tình huống rồi nhập mã '+picks+' để so sánh nhé! '+location.origin+'/#hop-gu'
  try{
   if(navigator.share)await navigator.share({text:message})
   else{await navigator.clipboard.writeText(message);status.textContent='Đã sao chép lời mời.'}
  }catch(e){
   if(e.name==='AbortError')return
   const field=document.createElement('textarea')
   field.readOnly=true;field.value=message;field.setAttribute('aria-label','Lời mời để sao chép')
   status.textContent='Sao chép lời mời dưới đây.';status.append(field);field.select()
  }
 }
 root.onclick=e=>{
  const k=e.target.closest('[data-preview]')?.dataset.preview
  if(!k)return
  if(k==='review'){
   const list=root.querySelector('.previewList')
   list.querySelector('button').focus({preventScroll:true})
   list.scrollIntoView({block:'start',behavior:'instant'})
   return
  }
  if(k==='share')return share()
  if(k==='result')return result()
  if(/^edit[0-3]$/.test(k)){editing=Number(k.slice(-1));return ask()}
  if(k==='reset'){picks='';peerCode='';editing=-1}

  else if(k==='back')picks=picks.slice(0,-1)
  else if(/^[ABC]$/.test(k))picks=editing<0?picks+k:picks.slice(0,editing)+k+picks.slice(editing+1)
  if(picks.length===4)result();else ask()
 }
 ask()
}
