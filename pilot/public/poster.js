const themes=[
 ['Nắng sớm',1,'#61331f','#ffdda2','#fffaef'],
 ['Vườn xanh',2,'#073d36','#bceacb','#f5faf4'],
 ['Hồ chiều',3,'#383258','#ffd2b4','#fff6ef'],
 ['Đêm Hà Nội',0,'#102d44','#ffe799','#eef6fb']
]
export function studio(root,areas,profile=null){
 const q=s=>root.querySelector(s)
 const list=(id,title,items)=>'<label>'+title+'<select id="ps'+id+'">'+items.map(x=>'<option>'+x+'</option>').join('')+'</select></label>'
 const habits=['Ngủ sớm','Thích yên tĩnh','Gọn gàng','Hay nấu ăn','Có thú cưng','Không hút thuốc','Học khuya','Chia việc nhà']
 const prompts=['Không thêm câu hỏi','Bạn dự định chuyển vào khi nào?','Bạn muốn ở gần trường nào?','Bạn thường ngủ lúc mấy giờ?','Bạn dự tính chi bao nhiêu mỗi tháng?']
 root.innerHTML='<h2>Poster tìm bạn ở ghép</h2><p>Tạo ảnh và lời đăng cho nhóm tìm trọ. Bạn tự chọn nội dung công khai.</p>'+
 (profile?'<div class="psImport"><button type="button" id="psImport">Dùng thông tin hồ sơ</button><small>Chỉ lấy khu vực, nhu cầu và ngân sách tìm phòng. Bạn có thể sửa trước khi đăng lên Facebook, Zalo hoặc Messenger.</small></div>':'')+
 '<div class="psGrid"><div class="psPreview"><canvas width="1080" height="1350" role="img"></canvas><small>Tranh minh họa bằng AI</small></div>'+
 '<div class="psConfig">'+list('Channel','Nơi đăng',['Nhóm tìm trọ','Nhóm trường','Bạn bè'])+list('Network','Nền tảng chia sẻ',['Không gắn nhãn','Facebook','Zalo','Messenger'])+list('Mode','Nhu cầu',['Cùng tìm phòng','Đã có phòng'])+list('Area','Khu vực',['Hà Nội',...areas.filter(area=>area!=='Khác ở Hà Nội')])+
 '<label><span class="psPrice">Ngân sách tối đa mỗi người mỗi tháng</span><input id="psMoney" autocomplete="off" inputmode="numeric" maxlength="10" placeholder="Ví dụ 2.500.000"><small class="psValue">Để trống để ẩn giá</small></label>'+
 list('Time','Chuyển vào',['Chưa ấn định','Có thể vào ngay','Trong tháng này','Đầu tháng sau','Tháng sau'])+
 '<fieldset><legend>Nếp sống của mình (tối đa 3)</legend><div class="psTags">'+habits.map(x=>'<button type="button" aria-pressed="false">'+x+'</button>').join('')+'</div></fieldset>'+
 '<div class="duetAsk">'+list('Ask','Câu hỏi để bắt chuyện',prompts)+'<small>Hiện trên ảnh và trong lời đăng. Không kèm tên, ảnh đại diện hoặc địa chỉ riêng.</small></div>'+
 '<div class="psPair">'+list('Theme','Mẫu tranh',themes.map(t=>t[0]))+list('Size','Khổ ảnh',['Bài đăng 4:5','Tin dọc 9:16'])+'</div></div></div>'+
 '<button type="button" id="psLook">Xem lại poster</button><div class="psFeedback" role="status"></div><div class="psActions"><button type="button" class="primary" id="psSave" disabled>Tải ảnh PNG</button><button type="button" id="psShare" hidden>Chia sẻ ảnh</button><button type="button" id="psCopy">Sao chép lời đăng</button></div>'+
 '<div class="duetLink"><small>Liên kết mời theo khu vực</small><input id="psURL" readonly aria-label="Liên kết mời"><button type="button" id="psLink">Sao chép liên kết</button></div>'+
 '<details><summary>Xem lời đăng</summary><p class="psCaption"></p></details><small>Ảnh và lời đăng không kèm thông tin tài khoản. Hãy đăng từ tài khoản mà bạn muốn nhận tin nhắn. Đóng cửa sổ sẽ xóa bản nháp.</small>'
 const canvas=q('canvas'),save=q('#psSave'),share=q('#psShare'),feedback=q('.psFeedback')
 const index=k=>q('#ps'+k).selectedIndex
 const value=k=>q('#ps'+k).value
 const tags=Array.from(root.querySelectorAll('.psTags button'))
 const selected=()=>tags.filter(b=>b.getAttribute('aria-pressed')==='true')
 let revision=0,file,caption='',delay
 const images=new Map()
 function picture(i){
  if(!images.has(i)){
   const image=new Image()
   images.set(i,new Promise(resolve=>{
    image.onload=()=>resolve(image)
    image.onerror=()=>resolve(null)
    image.src='/gu-v1/'+i+'.webp'
   }))
  }
  return images.get(i)
 }
 function render(typing=false){
  const token=++revision
  save.disabled=true;share.disabled=true;file=null
  const own=index('Mode'),area=value('Area'),story=index('Size')
  const raw=value('Money').trim(),price=Number(raw.replace(/[. ,]/g,''))
  const valid=!raw||(/^(\d+|\d{1,3}([., ]\d{3})+)$/.test(raw)&&price>=1000&&price<=99999999)
  const amount=price&&valid?price.toLocaleString('vi-VN')+' ₫':''
  const money=amount?(own?'Tiền phòng ':'Tối đa ')+amount+' mỗi người mỗi tháng':''
  const move=index('Time')?value('Time'):''
  const traits=selected().map(b=>b.textContent)
  q('.psPrice').textContent=(own?'Tiền phòng':'Ngân sách tối đa')+' mỗi người mỗi tháng'
  q('.psValue').textContent=valid?amount||'Để trống để ẩn giá':'Nhập số tiền bằng đồng, ví dụ 2500000.'
  q('#psMoney').setAttribute('aria-invalid',String(!valid))
  q('.psPreview').classList.toggle('psTall',!!story)
  const url=location.origin+'/?via='+['housing','campus','friends'][index('Channel')]+['','&channel=facebook','&channel=zalo','&channel=messenger'][index('Network')]+(areas.includes(area)?'&district='+areas.indexOf(area):'')
  q('#psURL').value=url
  const ask=index('Ask')?value('Ask'):''
  caption=[own?'Mình có phòng ở '+area+', đang tìm bạn ở ghép.':'Mình tìm bạn cùng thuê phòng ở '+area+'.',money&&money+'.',move&&(index('Time')===1?move:'Dự kiến chuyển vào '+move.toLowerCase())+'.',traits.length?'Nếp sống của mình gồm '+traits.map(t=>t.toLowerCase()).join(', ')+'.':'',ask,'Nếu thấy phù hợp, nhắn riêng cho mình nhé!','','Cùng tìm bạn ở ghép tại '+url].filter(Boolean).join('\n')
  q('.psCaption').textContent=caption
  q('#psCopy').disabled=!valid
  canvas.setAttribute('aria-label',caption)
  feedback.textContent=valid?'Đang tạo ảnh…':'Kiểm tra lại số tiền trước khi chia sẻ.'
  const [,scene,ink,accent,paper]=themes[index('Theme')]
  const paint=async()=>{
   const image=await Promise.race([picture(scene),new Promise(ok=>setTimeout(()=>ok(null),4000))])
   if(token!==revision||!root.isConnected)return
   canvas.height=story?1920:1350
   const ctx=canvas.getContext('2d'),y=story?190:0,h=story?620:465
   ctx.fillStyle=paper;ctx.fillRect(0,0,1080,canvas.height)
   function write(str,x,baseline,size,color=ink,max=952){
    ctx.font='700 '+size+'px "Be Vietnam Pro",Arial,sans-serif'
    ctx.fillStyle=color;ctx.fillText(str,x,y+baseline,max)
   }
   ctx.fillStyle=ink;ctx.fillRect(0,0,1080,y+330)
   write('RoommateMatch',64,80,42,accent)
   write('Tìm bạn ở ghép',60,200,104,paper)
   write(own?'Mình đã có phòng':'Cùng nhau tìm phòng',64,281,48,accent)
   if(image){
    const sh=image.width*h/1080
    ctx.drawImage(image,0,(image.height-sh)/2,image.width,sh,0,y+330,1080,h)
   }else{
    ctx.fillStyle=accent;ctx.fillRect(0,y+330,1080,h)
    ctx.fillStyle=ink
    ctx.globalAlpha=.1
    for(let i=0;i<10;i++){
     const height=65+(i*53)%122
     ctx.fillRect(i*112,y+330+h-height,100,height)
    }
    ctx.globalAlpha=1
    write('HÀ NỘI',64,330+h/2,105)
    write('Cùng khu vực · Hợp nếp sống',66,396+h/2,40)
   }
   const base=330+h
   write(area,60,base+98,78)
   const lines=[money||'Chi phí cùng trao đổi',move,traits.join(', ')].filter(Boolean)
   lines.forEach((line,j)=>write(line,64,base+181+j*(story?88:70),j===0?46:41))
   const footer=base+(story?520:390)
   ctx.fillStyle=ink;ctx.fillRect(0,y+footer,1080,canvas.height)
   write(ask||'Nhắn riêng cho mình nhé!',64,footer+70,ask?43:47,paper)
   write(image?'Minh họa AI':'RoommateMatch',64,footer+126,27,accent)
   ctx.textAlign='right';write('roommatematch-hanoi.vercel.app',1016,footer+126,27,accent,640)
   if(!valid)return
   canvas.toBlob(blob=>{
    if(token!==revision||!root.isConnected)return
    if(!blob){feedback.textContent='Không thể xuất ảnh. Bạn có thể sao chép lời đăng.';return}
    file=blob;save.disabled=false
    q('.psPreview small').textContent=image?'Tranh minh họa bằng AI':'Mẫu chữ · Hà Nội';feedback.textContent='Xem lại lời đăng trước khi chia sẻ. Một số ứng dụng chỉ nhận ảnh.'
    try{
     file=new File([blob],'RoommateMatch.png',{type:'image/png'})
     share.hidden=!(navigator.share&&navigator.canShare?.({files:[file]}))
     share.disabled=false
    }catch{share.hidden=true}
   },'image/png')
  }
  clearTimeout(delay)
  delay=setTimeout(()=>paint().catch(()=>{if(revision===token)feedback.textContent='Không thể tạo ảnh. Bạn vẫn có thể sao chép lời đăng.'}),typing?180:0)
 }
 tags.forEach(b=>b.onclick=()=>{
  b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'))
  const full=selected().length===3
  tags.forEach(t=>t.disabled=full&&t.getAttribute('aria-pressed')!=='true')
  render()
 })
 if(profile)q('#psImport').onclick=()=>{
  const area=areas[profile.area]
  q('#psArea').value=area&&area!=='Khác ở Hà Nội'?area:'Hà Nội'
  q('#psMode').selectedIndex=profile.mode==='ready'?1:0
  q('#psMoney').value=profile.mode==='seeking'&&Number.isInteger(profile.budget)?String((profile.budget+1)*500000):''
  render()
  feedback.textContent='Kiểm tra lại nhu cầu và chi phí trước khi chia sẻ. Liên kết mở trang tìm bạn, không dẫn đến tài khoản cá nhân.'
 }
 q('#psMoney').oninput=()=>render(true)
 root.onchange=e=>{if(e.target.tagName==='SELECT')render()}
 q('#psLook').onclick=()=>q('.psPreview').scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 save.onclick=()=>{
  if(!file)return
  const a=document.createElement('a')
  a.href=URL.createObjectURL(file);a.download='RoommateMatch.png';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 share.onclick=async()=>{
  if(!file)return
  try{await navigator.share({files:[file],text:caption})}
  catch(e){if(e.name!=='AbortError')feedback.textContent='Hãy tải ảnh về để chia sẻ thủ công.'}
 }
 q('#psAsk').selectedIndex=1
 q('#psLink').onclick=async()=>{
  const field=q('#psURL')
  try{await navigator.clipboard.writeText(field.value);feedback.textContent='Đã sao chép liên kết mời.'}
  catch{field.focus();field.select();feedback.textContent='Chọn Sao chép để lấy liên kết.'}
 }
 q('#psCopy').onclick=async()=>{
  try{await navigator.clipboard.writeText(caption);feedback.textContent='Đã sao chép lời đăng.'}
  catch{
   q('details').open=true
   const range=document.createRange();range.selectNodeContents(q('.psCaption'))
   const sel=getSelection();sel.removeAllRanges();sel.addRange(range)
   feedback.textContent='Chọn Sao chép trong trình duyệt.'
  }
 }
 render()
}