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
  picks=partner=mode='';index=0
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
 function report(){
  filter=false
  const n=count()
  show('Một tuần ở chung','<div class="wkScore"><small>'+(mode==='solo'?'Bạn và An (nhân vật mẫu)':'Bạn và người cùng chơi')+'</small><strong>'+n+'/7</strong>tình huống chọn giống nhau</div>'+
   '<p>Đây là số lựa chọn trùng nhau trong mô phỏng. Mỗi khác biệt là một dịp để hai bạn trao đổi.</p>'+
   action('card','Tải thẻ kết quả','primary')+'<div role="status" class="wkNotice"></div><small>Ảnh không kèm tên, mã hay đáp án.</small>'+
   (n<7?action('filter','Xem '+(7-n)+' điểm cần bàn'):'')+'<div class="wkRows"></div>'+
   (mode==='pair'?action('exchange','Đổi mã với bạn khác'):action('exchange','So sánh với bạn thật'))+action('review','Sửa lựa chọn')+action('intro','Chơi lại','wkText'))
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
  if(k==='intro')return intro()
  if(k==='pair'){mode='pair';return invite()}
  if(k==='solo'||k==='start'){mode=k==='solo'?'solo':'pair';return round()}
  if(k==='restore')return restore()
  if(k==='return')return valid(picks)?exchange():invite()
  if(k==='compare')return compare()
  if(k==='card')return card()
  if(k==='filter'){filter=!filter;e.target.textContent=filter?'Xem đủ 7 ngày':'Xem '+(7-count())+' điểm cần bàn';return rows()}
  if(k==='invite'||k==='send')return share(k==='send')
  if(k==='exchange'){mode='pair';return exchange()}
  if(k==='review'){index=0;return round()}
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