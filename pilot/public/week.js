// V1: keep the order of days and choices stable for exchanged codes.
const days=[
 [8,'Giờ ngủ','Bạn cần học đến 1h sáng. Bạn cùng phòng muốn tắt đèn lúc 23h. Bạn chọn cách nào?',
 ['Dùng đèn bàn và tai nghe','Ra khu học chung sau 23h','Đi ngủ sớm và học vào sáng mai'],
 ['Ánh đèn có thể vẫn hắt sang giường bên cạnh.','Bạn giữ được giờ ngủ cho cả phòng nếu khu học còn mở.','Đặt báo thức rung để sáng mai không đánh thức bạn cùng phòng.'],'Sau mấy giờ cả phòng cần yên tĩnh?'],
 [12,'Điều hòa','Đêm nóng, bạn thấy dễ chịu ở 25°C nhưng người ở cùng lại thấy lạnh.',
 ['Chỉnh hướng gió','Hẹn tắt sau một giờ','Tăng nhiệt độ và dùng quạt riêng'],
 ['Thử hướng gió lên trần rồi hỏi lại sau 15 phút.','Nếu đêm vẫn nóng, ai sẽ bật lại máy?','Hãy kiểm tra xem tiếng quạt có làm người kia khó ngủ.'],'Hai bạn thấy thoải mái ở khoảng nhiệt độ nào?'],
 [4,'Việc nhà','Phòng cần dọn nhưng cả hai đều sắp thi. Bạn muốn chia việc thế nào?',
 ['Chia theo khu vực','Cùng dọn 15 phút mỗi tối','Luân phiên theo tuần'],
 ['Mỗi người tự chọn lúc rảnh, nhưng cần thống nhất thế nào là sạch.','Làm cùng nhau sẽ nhanh hơn nếu lịch học cho phép.','Hãy chốt cách đổi ca khi một người bận thi.'],'Việc nào phải làm mỗi ngày, việc nào có thể để cuối tuần?'],
 [5,'Đón khách','Một người bạn muốn ghé phòng tối nay trong lúc người ở cùng đang ôn bài.',
 ['Hẹn ở quán gần nhà','Hỏi trước và giới hạn 30 phút','Đổi sang cuối tuần'],
 ['Phòng vẫn yên tĩnh, bạn cần tính thêm thời gian đi lại.','Chỉ mời khách vào khi người kia thực sự đồng ý.','Chọn trước một khung giờ cả phòng đều rảnh.'],'Cần báo trước bao lâu khi có khách?'],
 [13,'Tiền điện','Hóa đơn là 360.000 ₫. Bạn ở 30 ngày, người kia ở 15 ngày. Bạn đề xuất cách chia nào?',
 ['Chia đôi','Chia theo số ngày ở','Tách điện dùng chung'],
 ['Mỗi người trả 180.000 ₫. Hãy hỏi người vắng nhà xem có thấy hợp lý.','Bạn trả 240.000 ₫, người kia trả 120.000 ₫ nếu tính theo ngày.','Nếu chia đôi 90.000 ₫ điện tủ lạnh rồi chia phần còn lại theo ngày, bạn trả 225.000 ₫ và người kia trả 135.000 ₫.'],'Khoản nào vẫn chia đều khi một người về quê?'],
 [14,'Bếp chung','Bạn nấu bữa tối cho cả hai. Bát đĩa còn đầy bồn, ai sẽ dọn?',
 ['Người không nấu sẽ rửa','Cùng dọn ngay sau bữa ăn','Luân phiên trọn bữa'],
 ['Hai việc có thể tốn thời gian khác nhau. Hãy thử đổi vai vào hôm sau.','Một người rửa, một người cất đồ ăn và lau bếp.','Người trực lo cả nấu lẫn dọn, hôm sau được nghỉ.'],'Nếu một người về muộn thì đổi lượt ra sao?'],
 [7,'Thỏa thuận','Cuối tuần đầu tiên, cả hai muốn tránh lặp lại những chuyện chưa vừa ý. Bạn sẽ làm gì?',
 ['Trò chuyện mỗi Chủ Nhật','Viết vài quy ước chung','Góp ý ngay khi có việc'],
 ['Chọn một giờ cố định và bắt đầu bằng điều bạn thấy dễ chịu.','Giữ danh sách ngắn và hẹn ngày xem lại.','Hỏi xem người kia có sẵn sàng nghe trước khi góp ý.'],'Khi có bất đồng, hai bạn muốn nói chuyện lúc nào?']
]
const letters='ABC', sample='BACABBA'
const action=(key,text,style='')=>'<button type="button" class="'+style+'" data-week="'+key+'">'+text+'</button>'
const pic=i=>'<img class="wkPic" src="/perks-v2/'+i+'.webp" alt="">'
const valid=s=>/^[ABC]{7}$/.test(s)
export function startWeek(root){
 let picks='',partner='',index=0,mode='',filter=false
 const q=s=>root.querySelector(s)
 const dialog=root.closest('dialog')
 function show(title,body){
  root.innerHTML='<h2 tabindex="-1">'+title+'</h2>'+body
  q('h2').focus({preventScroll:true})
  dialog.scrollTop=0
 }
 function intro(){
  draft=null;picks=partner=mode='';index=0
  show('Thử sống chung 7 ngày',pic(2)+'<p>Đi qua một tuần trong 7 lượt chọn. Bạn có thể đổi đáp án trước khi chia sẻ.</p>'+
   action('solo','Chơi thử cùng An','primary')+action('pair','Chơi trên hai điện thoại')+
   '<small>An là nhân vật mẫu. Khi chơi cùng bạn, mỗi người chọn độc lập rồi đổi mã để so sánh. Đóng cửa sổ sẽ xóa lượt chơi trên máy.</small>')
 }
 function invite(){
  show('Chơi cùng bạn',pic(1)+'<p>Gửi đường dẫn cho bạn cùng phòng. Hai bạn có thể chơi vào những lúc khác nhau.</p>'+
   action('invite','Chia sẻ đường dẫn')+'<div class="wkNotice" role="status"></div>'+
   '<p>Mỗi người sẽ nhận mã riêng sau 7 lượt. Ai có mã đều có thể xem lựa chọn tương ứng.</p>'+
   action('start','Bắt đầu 7 ngày','primary')+action('restore','Đã có hai mã')+action('intro','Quay lại','wkText'))
 }
 function round(){
  const [image,topic,prompt,choices]=days[index]
  const nav=days.map((d,j)=>'<span class="'+(j===index?'now':picks[j]?'done':'')+'">'+(j===6?'CN':'T'+(j+2))+'</span>').join('')
  show(topic,'<div class="wkTrack" aria-label="Ngày '+(index+1)+' trên 7">'+nav+'</div>'+pic(image)+'<p class="wkPrompt">'+prompt+'</p>'+
   '<div class="wkChoices">'+choices.map((c,j)=>action(letters[j],c)).join('')+'</div>'+
   '<div role="status" class="wkHint"></div><div class="wkBar">'+action('back','Quay lại','wkText')+action('next',index===6?'Xem kết quả':'Tiếp tục','primary')+'</div>')
  feedback()
 }
 function feedback(){
  const selected=letters.indexOf(picks[index]||'-')
  root.querySelectorAll('.wkChoices button').forEach((el,j)=>el.setAttribute('aria-pressed',String(j===selected)))
  q('.wkHint').textContent=days[index][4][selected]||''
  q('[data-week=next]').disabled=selected<0
 }
 function confirmExit(){
  show('Làm lại từ đầu?','<p>Các lựa chọn trong lượt này sẽ bị xóa.</p>'+action('review','Tiếp tục chơi','primary')+action('intro','Xóa lượt này'))
 }
 function exchange(){
  show('Đổi mã với bạn','<div class="wkCode">Mã của bạn<strong>'+picks+'</strong></div><p>Chỉ gửi cho người bạn tin tưởng. Mã thể hiện đủ 7 lựa chọn của bạn.</p>'+
   action('send','Chia sẻ mã của mình')+'<div class="wkNotice" role="status"></div>'+
   '<label>Mã của bạn cùng phòng<input maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Ví dụ ABCABCA"></label><div role="status" class="wkHint"></div>'+
   action('compare','So sánh hai người','primary')+action('review','Xem lại lựa chọn','wkText')+
   '<small>Giữ cửa sổ này mở khi đổi mã. Nếu đã đóng, bạn có thể nhập lại cả hai mã.</small>'+action('restore','Nhập lại cả hai mã','wkText'))
 }
 function restore(){
  show('So sánh từ hai mã','<p>Chỉ dùng mã bạn được phép xem. Mỗi mã gồm 7 chữ A, B hoặc C.</p><label>Mã của bạn<input autocomplete="off" maxlength="12"></label><label>Mã bạn cùng phòng<input autocomplete="off" maxlength="12"></label><div role="status" class="wkHint"></div>'+action('compare','Xem kết quả','primary')+action('return','Quay lại','wkText'))
 }
 function compare(){
  const codes=Array.from(root.querySelectorAll('input'),el=>el.value.trim().toUpperCase())
  if(!codes.every(valid)){q('.wkHint').textContent='Mỗi mã cần đúng 7 chữ A, B hoặc C.';return}
  if(codes.length===2)picks=codes[0]
  partner=codes.at(-1);mode='pair';index=6;report()
 }
 function count(){return [...picks].filter((a,i)=>a===partner[i]).length}
 let draft=null
 function matches(i){return picks[i]===partner[i]}
 function answer(code,i){return days[i][3][letters.indexOf(code[i])]}
 function overview(n){
  // Each arc represents one day, clockwise from Monday.
  const arcs=days.map((_,i)=>'<circle cx="60" cy="60" r="50" pathLength="700" stroke-dasharray="83 617" transform="rotate('+(i*360/7-86)+' 60 60)" stroke="'+(matches(i)?'#80edc7':'#ffc27a')+'"/>').join('')
  const buttons=days.map((d,i)=>'<button type="button" data-week="day'+i+'" aria-label="'+(i===6?'Chủ Nhật':'Thứ '+(i+2))+', '+d[1]+', '+(matches(i)?'đồng điệu':'cần bàn')+'" class="'+(matches(i)?'wkYes':'wkNo')+'">'+(i===6?'CN':'T'+(i+2))+'<span aria-hidden="true">'+(matches(i)?'✓':'?')+'</span></button>').join('')
  return '<div class="wkScore wkWheel"><div><svg viewBox="0 0 120 120" fill="none" stroke-width="9" stroke-linecap="round" aria-hidden="true">'+arcs+'</svg><strong>'+n+'/7</strong></div><section><small>'+(mode==='solo'?'Bạn và An (nhân vật mẫu)':'Bạn và người cùng chơi')+'</small><b>'+n+' lần đồng điệu</b><b>'+ (7-n)+' điểm cần bàn</b></section></div>'+
   '<p class="wkExplain">Mỗi phần vòng tròn là một ngày, bắt đầu từ thứ Hai theo chiều kim đồng hồ. Chọn ngày để xem hai bạn nghĩ gì.</p>'+
   '<div class="wkMap">'+buttons+'</div><div class="wkPeek" aria-live="polite"></div>'
 }
 function peek(i){
  root.querySelectorAll('.wkMap button').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
  q('.wkPeek').innerHTML='<b>'+days[i][1]+'</b><p>'+(matches(i)?'Cùng chọn “'+answer(picks,i)+'”':'Bạn chọn “'+answer(picks,i)+'”<br>'+(mode==='solo'?'An':'Người cùng chơi')+' chọn “'+answer(partner,i)+'”')+'</p><strong>'+days[i][5]+'</strong>'
 }
 const suggestions=[
 'Sau 23h, chỉ dùng đèn bàn và tai nghe. Nếu cần gọi điện, hãy ra ngoài phòng.',
 'Thử một mức nhiệt trong 30 phút, hướng gió tránh giường rồi cùng điều chỉnh.',
 'Mỗi người phụ trách một khu vực và báo trước nếu cần đổi việc.',
 'Hỏi ý nhau trước khi mời khách và hẹn rõ giờ ra về.',
 'Chia đều chi phí cố định. Thống nhất cách chia phần sử dụng riêng trước khi thanh toán.',
 'Một người nấu, người kia dọn. Đổi vai vào bữa tiếp theo.',
 'Dành 10 phút cuối tuần để nói về một điều hài lòng và một điều muốn thay đổi.'
 ]
 function editPlan(){
  const key=mode+picks+partner
  if(draft?.key!==key)draft={key,items:days.map((d,i)=>({text:matches(i)?answer(picks,i):suggestions[i],checked:false}))}
  const fields=days.map((d,i)=>'<details data-item="'+i+'"><summary>'+d[1]+'<span></span></summary><p>'+d[5]+'</p><small>'+(matches(i)?'Cùng chọn “'+answer(picks,i)+'”':'Hai lựa chọn là “'+answer(picks,i)+'” và “'+answer(partner,i)+'”. Bên dưới là gợi ý để trao đổi.')+'</small><textarea aria-label="Dự thảo về '+d[1]+'" rows="3" maxlength="600" autocomplete="off"></textarea><label><input type="checkbox">Đã bàn xong</label></details>').join('')
  show('Dự thảo sống chung','<p>Chỉnh từng mục rồi đánh dấu những điều đã bàn. '+(mode==='solo'?'Đây là bài tập với An, nhân vật mẫu. ':'')+'Bản nháp chỉ ở trong cửa sổ này. Hãy tải về trước khi đóng, chơi lại hoặc đổi mã.</p>'+
   '<div class="wkProgress" role="status"></div><div class="wkPlan">'+fields+'</div>'+action('download','Tải bản nháp (.txt)','primary')+action('copyPlan','Sao chép bản nháp')+'<div class="wkNotice" role="status"></div>'+action('report','Về kết quả','wkText'))
  const update=()=>{q('.wkProgress').textContent='Đã bàn '+draft.items.filter(v=>v.checked).length+' trong 7 mục'}
  root.querySelectorAll('.wkPlan details').forEach((el,i)=>{
   const data=draft.items[i],field=el.querySelector('textarea'),check=el.querySelector('input')
   function sync(){
    check.disabled=!field.value.trim()
    data.checked=check.checked
    el.querySelector('span').textContent=data.checked?'Đã bàn':'Còn mở'
    el.classList.toggle('wkDone',data.checked);update()
   }
   field.value=data.text;check.checked=data.checked
   field.oninput=()=>{data.text=field.value;check.checked=false;sync()}
   check.onchange=sync;sync()
  })
  q('[data-item="'+Math.max(0,days.findIndex((_,i)=>!matches(i)))+'"]').open=true
 }
 async function exportPlan(copy){
  const notice=q('.wkNotice')
  const content=['RoommateMatch','DỰ THẢO SỐNG CHUNG',mode==='solo'?'Bài tập với nhân vật mẫu':'Bản ghi cá nhân để cùng xem lại',...draft.items.map((v,i)=>(i+1)+'. '+days[i][1]+' ('+(v.checked?'Đã bàn':'Còn mở')+')\n'+(v.text.trim()||'Chưa ghi nội dung'))].join('\n\n')
  try{
   if(copy){await navigator.clipboard.writeText(content);notice.textContent='Đã sao chép bản nháp.';return}
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob(['\uFEFF',content],{type:'text/plain;charset=utf-8'}))
   a.download='RoommateMatch-Quy-uoc.txt';a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }catch{
   const field=document.createElement('textarea')
   field.value=content;field.readOnly=true;notice.replaceChildren('Sao chép thủ công bên dưới.',field);field.select()
  }
 }
 function report(){
  if(draft&&draft.key!==mode+picks+partner)draft=null
  filter=false
  const n=count()
  show('Một tuần ở chung',overview(n)+
   action('plan','Soạn quy ước sống chung','primary')+
   action('card','Tải thẻ kết quả')+'<div role="status" class="wkNotice"></div><small>Ảnh chỉ ghi số lựa chọn trùng nhau, không kèm tên, mã hoặc bản nháp.</small>'+
   (n<7?action('filter','Xem '+(7-n)+' điểm cần bàn'):'')+'<div class="wkRows"></div>'+
   '<small>Hãy tải bản nháp trước khi đổi mã, sửa lựa chọn hoặc chơi lại.</small>'+(mode==='pair'?action('exchange','Đổi mã với bạn khác'):action('exchange','So sánh với bạn thật'))+action('review','Sửa lựa chọn')+action('intro','Chơi lại','wkText'))
  peek(Math.max(0,days.findIndex((_,i)=>!matches(i))))
  rows()
 }
 function rows(){
  q('.wkRows').innerHTML=days.map((d,i)=>{
   const same=picks[i]===partner[i]
   if(same&&filter)return ''
   const a=d[3][letters.indexOf(picks[i])],b=d[3][letters.indexOf(partner[i])]
   return '<details><summary>'+d[1]+'<span class="'+(same?'agree':'discuss')+'">'+(same?'Đồng điệu':'Cần bàn')+'</span></summary><p>'+d[2]+'</p><p><b>Bạn</b> chọn “'+a+'”<br><b>'+(mode==='solo'?'An':'Người cùng chơi')+'</b> chọn “'+b+'”</p><p class="wkAsk">'+d[5]+'</p></details>'
  }).join('')
  q('details').open=true
 }
 async function share(code){
  const notice=q('.wkNotice')
  const text=(code?'Mã 7 ngày của mình là '+picks+'. ':'')+'Thử sống chung 7 ngày cùng mình nhé! '+location.origin+'/#7ngay'
  try{
   if(navigator.share)await navigator.share({text})
   else{await navigator.clipboard.writeText(text);notice.textContent='Đã sao chép lời mời.'}
  }catch(e){
   if(e.name==='AbortError')return
   const t=document.createElement('textarea');t.readOnly=true;t.value=text;notice.replaceChildren('Sao chép lời mời dưới đây.',t);t.select()
  }
 }
 async function card(){
  const n=count(),solo=mode==='solo',notice=q('.wkNotice')
  try{
   const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350
   const c=canvas.getContext('2d')
   c.fillStyle='#083e37';c.fillRect(0,0,1080,1350)
   const img=new Image();img.src='/perks-v2/2.webp'
   try{await img.decode();c.drawImage(img,0,0,1080,540)}catch{c.fillStyle='#23655c';c.fillRect(0,0,1080,540)}
   c.textAlign='center'
   function line(t,y,size,color='#fff'){c.font='700 '+size+'px "Be Vietnam Pro", sans-serif';c.fillStyle=color;c.fillText(t,540,y,980)}
   c.fillStyle='#083e37da';c.fillRect(0,0,1080,125);line('RoommateMatch',84,55);line('THỬ SỐNG CHUNG 7 NGÀY',660,47,'#ffdb96')
   line(n+'/7',900,204);line('tình huống chọn giống nhau',986,52)
   line(solo?'Chơi cùng An, nhân vật mẫu':'Hai người cùng chơi',1070,38,'#bce7dc')
   line('roommatematch-hanoi.vercel.app/#7ngay',1250,37)
   const a=document.createElement('a');a.href=canvas.toDataURL();a.download='RoommateMatch-7-ngay.png';if(notice.isConnected)a.click()
  }catch{notice.textContent='Trình duyệt chưa hỗ trợ tải thẻ.'}
 }
 root.onclick=e=>{
  const k=e.target.closest('[data-week]')?.dataset.week
  if(!k)return
  if(/^day[0-6]$/.test(k))return peek(Number(k[3]))
  if(k==='plan')return editPlan()
  if(k==='report')return report()
  if(k==='download'||k==='copyPlan')return exportPlan(k==='copyPlan')
  if(k==='intro')return intro()
  if(k==='pair'){mode='pair';return invite()}
  if(k==='solo'||k==='start'){mode=k==='solo'?'solo':'pair';return round()}
  if(k==='restore')return restore()
  if(k==='return')return valid(picks)?exchange():invite()
  if(k==='compare')return compare()
  if(k==='card')return card()
  if(k==='filter'){filter=!filter;e.target.textContent=filter?'Xem đủ 7 ngày':'Xem '+(7-count())+' điểm cần bàn';return rows()}
  if(k==='invite'||k==='send')return share(k==='send')
  if(k==='exchange'){draft=null;mode='pair';return exchange()}
  if(k==='review'){draft=null;index=0;return round()}
  if(k==='back'){if(index===0)return picks?confirmExit():intro();index--;return round()}
  if(k==='next'&&picks[index]){
   if(index<6){index++;return round()}
   if(mode==='pair')return exchange()
   partner=sample;return report()
  }
  if(/^[ABC]$/.test(k)){picks=picks.slice(0,index)+k+picks.slice(index+1);feedback()}
 }
 intro()
}