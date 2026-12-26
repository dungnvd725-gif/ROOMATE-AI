import { SCORE_WEIGHTS, roundEven } from './match-score.js'
import { scenarios } from './cohabitation.js'

export const rounds=[
 ['rhythm','23:30','Giấc ngủ','Mai bạn thi sớm. Người cùng phòng còn một cuộc họp nhóm kéo dài 40 phút.',
 ['Ra ngoài gọi','Đeo tai nghe, nói nhỏ','Dời cuộc họp'],
 ['Sau 23h, gọi thoại ở nơi riêng an toàn ngoài phòng.','Sau 23h, dùng tai nghe và chỉ nói nhỏ khi cả hai đồng ý.','Hẹn nhóm trước 22h vào những hôm có người thi sớm.'],
 'Cả hai cần ngủ đủ. Nếu khó ra ngoài, thử chuyển sang nhắn tin hoặc hẹn lại.'],
 ['space','07:15','Bếp chung','Bồn rửa đầy bát từ tối qua. Cả hai chỉ còn 15 phút trước khi đi học.',
 ['Ai dùng người ấy rửa','Chia ca theo ngày','Rửa cùng sau giờ học'],
 ['Ai dùng bát đĩa thì rửa ngay sau bữa ăn.','Luân phiên dọn bếp theo ngày và báo trước khi cần đổi ca.','Gạt sạch thức ăn ngay, cùng rửa bát trước 19h nếu sáng bận.'],
 'Chốt một thời hạn thay vì chỉ nói “lát nữa”. Thống nhất cả cách đổi ca vào tuần thi.'],
 ['boundaries','18:20','Khách đến','Một người bạn vừa nhắn muốn ghé chơi tối nay. Người cùng phòng đang ôn bài.',
 ['Hẹn ở quán gần nhà','Ghé tối đa 30 phút','Hẹn một hôm khác'],
 ['Khi có người ôn thi, gặp khách ở ngoài phòng.','Chỉ đón khách khi cả hai đồng ý và giới hạn 30 phút trong tuần thi.','Hẹn lại sau kỳ thi và hỏi ý nhau trước khi mời khách.'],
 'Đừng xem im lặng là đồng ý. Hãy chốt cả giờ về và quyền từ chối.'],
 ['money_conflict','Cuối tháng','Tiền điện','Hóa đơn tăng 240.000 đ. Một người ở nhà nhiều hơn và dùng điều hòa ban ngày.',
 ['Chia đều 120.000 đ','Chia phần tăng theo giờ dùng','Xem lại số điện trước'],
 ['Chia đều tiền điện khi cả hai thống nhất mức sử dụng.','Ghi giờ dùng điều hòa riêng và thống nhất cách chia phần phát sinh trước kỳ tới.','Đối chiếu công tơ và hóa đơn trước khi chốt phần mỗi người.'],
 'Chưa rõ nguyên nhân tăng thì nên kiểm tra hóa đơn. Cách chia mới chỉ áp dụng khi cả hai đồng ý.']
]
const labels={acceptance:'Hai chiều',habits:'Thói quen',budget:'Ngân sách',move:'Lịch chuyển',lifestyle:'Tình huống'}
export function trial(m,key){
 if(!Object.hasOwn(SCORE_WEIGHTS,key)||m.parts[key]==null)return m.score
 const w=SCORE_WEIGHTS[key]
 const sum=Object.entries(SCORE_WEIGHTS).reduce((n,[k,v])=>n+(m.parts[k]??50)*v/100,0)
 const raw=roundEven(sum+(m.parts.school??0)+(m.parts.hometown??0)+m.parts[key]*w/100)
 return Math.max(0,Math.min(100,Math.round(raw*100/(m.max+w))))
}
export function sequence(disagree=[]){
 const groups=new Set(scenarios.filter(q=>disagree.includes(q.id)).map(q=>q.group))
 return rounds.slice().sort((a,b)=>Number(groups.has(b[0]))-Number(groups.has(a[0])))
}
export function startLab({root,peers,score,escape,save}){
 let person=peers[0],m=person?score(person):null,order=[],answers=[],step=0,first,second
 const button=(action,label,i='',cls='')=>'<button type="button" class="'+cls+'" data-lab="'+action+'" data-index="'+i+'">'+label+'</button>'
 const options=(action,items)=>items.map((t,i)=>button(action,t,i)).join('')
 const show=(title,body)=>{
  root.innerHTML='<h2 tabindex="-1">'+title+'</h2>'+body
  decorate(root)
  root.querySelector('h2').focus({preventScroll:true})
  root.closest('dialog').scrollTop=0
 }
 function intro(){
  show('Thử sống chung', (m?'<label>So sánh với<select data-partner>'+peers.map((p,i)=>'<option value="'+i+'" '+(p===person?'selected':'')+'>'+escape(p.name)+'</option>').join('')+'</select></label>'+
   '<div class="llGauge"><strong>'+m.score+'%</strong><div>Điểm ghép hiện tại<br><small>'+m.lifestyle.aligned+' câu trả lời tương đồng trong '+m.lifestyle.compared+' tình huống</small></div></div>'+
   (!m.canInvite?'<p class="llWarn">Có điều kiện bắt buộc chưa phù hợp. Điểm thử không thay đổi điều kiện này.</p>':'')+
   '<h3>Điều gì quan trọng nhất?</h3><p>Thử nhân đôi trọng số một tiêu chí. Điểm chính và thứ tự gợi ý vẫn giữ nguyên.</p>'+
   '<div class="llChips">'+[['','Mặc định'],...Object.entries(labels)].map(([k,v])=>'<button type="button" data-lab="weight" data-index="'+k+'" aria-pressed="'+(!k)+'" '+(k&&m.parts[k]==null?'disabled':'')+'>'+v+'</button>').join('')+'</div>'+
   '<p class="llRead" aria-live="polite"></p>':'<p>Bạn có thể thử một mình hoặc cùng một người bạn. Khi đã kết nối, bạn còn có thể thử thay đổi trọng số điểm ghép.</p>')+
   '<h3>4 tình huống trong một tháng</h3><p>Chọn cách xử lý cho hai vai trên cùng thiết bị. Lượt đầu được ẩn khi chọn lượt hai. Nếu chơi một mình, lượt hai chỉ là giả định.</p>'+
   (m?.lifestyle.discuss.length?'<p>Ưu tiên chủ đề hai bạn đã trả lời khác nhau.</p>':'')+
   button('start','Bắt đầu mô phỏng','','primary')+'<small>Đóng cửa sổ sẽ xóa lượt thử. Không gửi câu trả lời cho người khác.</small>')
  if(m)reweight('')
 }
 function reweight(k){
  const n=trial(m,k),diff=n-m.score
  root.querySelectorAll('[data-lab="weight"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.index===k)))
  root.querySelector('.llRead').textContent='Điểm thử '+n+'%'+(diff?', '+(diff>0?'tăng ':'giảm ')+Math.abs(diff)+' điểm phần trăm':'')+(k?'. '+labels[k]+' đạt '+m.parts[k]+'%, trọng số tăng từ '+SCORE_WEIGHTS[k]+' lên '+2*SCORE_WEIGHTS[k]:'')+'. Mục thiếu dữ liệu được giữ ở mức trung tính.'
 }
 function play(phase){
  const [,time,topic,prompt,choices,,tip]=order[step]
  let body='<progress max="4" value="'+(step+1)+'"></progress><div class="llScene"><small>'+time+'</small><h3>'+prompt+'</h3></div>'
  if(phase==='resolve'){
   body+='<h3>'+(first===second?'Cùng lựa chọn':'Hai hướng khác nhau')+'</h3><p><span class="llLabel">Vai 1</span> '+choices[first]+'<br><span class="llLabel">Vai 2</span> '+choices[second]+'</p><p>'+tip+'</p><b>Chọn phương án để bàn tiếp</b>'+options('pick',choices)+button('skip','Để sau')+button('redo','Chọn lại hai vai')
  }else body+='<h3>'+(phase==='one'?'<span class="llLabel">Vai 1</span> Bạn sẽ làm gì?':'<span class="llLabel">Vai 2</span> Bạn cùng phòng chọn gì?')+'</h3>'+options(phase,choices)+(phase==='two'?button('redo','Quay lại vai 1'):'')
  show('<span class="llStep">Tình huống '+(step+1)+' trên 4</span>'+topic,body)
 }
 function finish(){
  const same=answers.filter(a=>a.same).length,kept=answers.filter(a=>a.text)
  show('Kế hoạch ở chung','<div class="llGauge"><strong>'+same+'/4</strong><div>Lựa chọn ban đầu trùng nhau<br><small>Chỉ tính trong lượt mô phỏng này.</small></div></div>'+
   answers.map(a=>'<div class="llClause" data-same="'+(a.same)+'"><b>'+a.topic+'</b> <span class="llLabel">'+(a.same?'Trùng ý':'Khác ý')+'</span><p>'+(a.text||'Để hai bạn trao đổi sau.')+'</p></div>').join('')+
   (person&&kept.length?button('draft','Thêm vào nháp với '+escape(person.name),'','primary')+'<small>Chưa gửi. Bạn có thể sửa và kiểm tra trước khi gửi.</small>':'')+
   button('restart','Thử lại')+'<p role="status"></p>')
 }
 root.onchange=e=>{if(e.target.matches('[data-partner]')){person=peers[+e.target.value];m=score(person);intro();root.querySelector('select').focus()}}
 root.onclick=e=>{
  const b=e.target.closest('[data-lab]')
  if(!b)return
  const k=b.dataset.index,i=+k
  switch(b.dataset.lab){
   case 'weight':reweight(k);break
   case 'restart':intro();break
   case 'start':order=sequence(m?.lifestyle.discuss);answers=[];step=0;play('one');break
   case 'redo':play('one');break
   case 'one':first=i;play('two');break
   case 'two':second=i;play('resolve');break
   case 'skip':case 'pick':
    answers.push({topic:order[step][2],same:first===second,text:k===''?'':order[step][5][i]})
    if(++step===order.length)finish();else play('one')
    break
   case 'draft':{
    const error=save(person,answers.map(a=>a.text).filter(Boolean))
    if(error)root.querySelector('[role=status]').textContent=error
   }
  }
 }
 intro()
}

let audio,enabled=false
function tap(final=false){
 if(!enabled)return
 try{
  if(audio.state==='suspended')audio.resume().catch(()=>{})
  const t=audio.currentTime,o=audio.createOscillator(),v=audio.createGain()
  o.frequency.setValueAtTime(final?550:740,t)
  o.frequency.exponentialRampToValueAtTime(final?890:330,t+.09)
  v.gain.setValueAtTime(.0001,t)
  v.gain.exponentialRampToValueAtTime(.045,t+.009)
  v.gain.exponentialRampToValueAtTime(.0001,t+(final ? .22 : .09))
  o.connect(v).connect(audio.destination)
  o.start(t);o.stop(t+.24)
 }catch{enabled=false}
}
const motifs={
 '23:30':'<path fill="#ffe098" d="M61 10a31 31 0 1 0 31 44A32 32 0 0 1 61 10"/><path fill="#fff6d7" d="m84 9 3 9 9 3-9 3-3 9-3-9-9-3 9-3zM22 18l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
 '07:15':'<path d="M77 36q26-3 18 14-3 7-19 7M39 23q-8-6 0-13M55 25q-7-6 0-13" fill="none" stroke="#fff6da" stroke-width="4" stroke-linecap="round"/><path fill="#ffca77" d="M24 30h56v13q0 22-22 22H46Q24 65 24 43z"/><ellipse cx="52" cy="31" rx="28" ry="5" fill="#ffe5ac"/><ellipse cx="52" cy="32" rx="23" ry="3" fill="#784539"/><path d="M15 65h79q-3 7-13 7H28q-10 0-13-7" fill="#ffefd5"/>',
 '18:20':'<path fill="#f8ccb0" d="M24 69V36L55 9l32 27v33z"/><path fill="#e8805c" d="m11 39 44-37 44 37-6 6-38-32-38 32z"/><path fill="#27545c" d="M34 69V46a10 10 0 0 1 20 0v23z"/><path fill="#fffbcb" d="M63 38h16v16H63z"/><circle cx="49" cy="54" r="2" fill="#ffc878"/>',
 'Cuối tháng':'<path fill="#ffdd89" d="M45 54c0-11-14-13-14-28a23 23 0 1 1 46 0c0 15-14 17-14 28z"/><path d="M46 60h16m-13 7h10M14 24h9m62 0h9M20 44l7-5m54 0 7 5" stroke="#fff5ce" stroke-width="5" stroke-linecap="round"/><path fill="#e68a38" d="M60 11 43 31h10l-4 13 17-20H55z"/>'
}
export function decorate(root){
 const scene=root.querySelector('.llScene'),time=scene?.querySelector('small')?.textContent
 if(motifs[time]){
  scene.dataset.sky=Object.keys(motifs).indexOf(time)
  scene.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 110 80" width="110" height="80">'+motifs[time]+'</svg>')
 }
 const controls=document.createElement('div')
 controls.className='labSound'
 const sound=document.createElement('button')
 sound.type='button'
 const update=()=>{
  sound.setAttribute('aria-pressed',String(enabled))
  sound.textContent=enabled?'Tắt âm thanh':'Bật âm thanh'
 }
 update()
 sound.onclick=async()=>{
  if(enabled){enabled=false;update();return}
  try{
   audio??=new (window.AudioContext||window.webkitAudioContext)()
   await audio.resume()
   enabled=true;tap();update()
  }catch{enabled=false;sound.textContent='Âm thanh không khả dụng';sound.disabled=true}
 }
 controls.append(sound)
 root.prepend(controls)
 if(!root.dataset.taps){
  root.dataset.taps='1'
  root.addEventListener('click',e=>{
   if(e.target.closest('button[data-lab],button[data-pair]'))tap()
  },true)
 }
 const rows=[...root.querySelectorAll('.llClause')]
 if(!rows.length)return
 const different=rows.filter(row=>row.dataset.same==='false')
 const meter=root.querySelector('.llGauge')
 if(!meter)return
 const n=rows.length-different.length
 meter.style.setProperty('--agreed',n*100/rows.length+'%')
 meter.classList.add('labResult')
 if(!document.hidden)tap(true)
 if(!n||!different.length)return
 const toggle=document.createElement('button')
 toggle.type='button';toggle.className='labToggle'
 let filtered=false
 function draw(){
  toggle.textContent=filtered?'Xem đủ '+rows.length+' tình huống':'Chỉ xem '+different.length+' mục cần bàn thêm'
  toggle.setAttribute('aria-pressed',String(filtered))
  rows.forEach(r=>r.hidden=filtered&&r.dataset.same==='true')
 }
 toggle.onclick=()=>{filtered=!filtered;draw();tap()}
 draw();meter.after(toggle)
}
