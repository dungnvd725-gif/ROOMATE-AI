const themes=[
 ['Cầu Long Biên',4,'#542f42','#ffcea2','#fff5eb'],
 ['Tháp Rùa',5,'#104a4d','#b9efdd','#f9fbf1'],
 ['Buồm chiều',6,'#302a52','#ffcc96','#fff8f2'],
 ['Mái phố',7,'#233d61','#ffd0ae','#fff9ee'],
 ['Nắng sớm',1,'#61331f','#ffdda2','#fffaef'],
 ['Vườn xanh',2,'#073d36','#bceacb','#f5faf4'],
 ['Hồ chiều',3,'#383258','#ffd2b4','#fff6ef'],
 ['Đêm Hà Nội',0,'#102d44','#ffe799','#eef6fb']
]
// Fixed-coordinate postcard scenes. Draw locally at preview and export resolutions.
function postcard(scene){
 const canvas=document.createElement('canvas')
 canvas.width=1080;canvas.height=620
 const g=canvas.getContext('2d')
 const [sky,haze,sun,far,mid,ink,lit]=[
 ['#feb38f','#fff1bd','#fffad8','#ec9575','#c75f51','#593148','#ffe4a9'],
 ['#81cfd1','#fff2cc','#fff9de','#80b6aa','#3b8279','#124d53','#f5c181'],
 ['#384679','#f1a496','#ffdc9b','#a06d82','#634e76','#252443','#ffe5ae'],
 ['#4679ae','#f6bfad','#fdf1d2','#8688af','#816185','#283457','#ffce98']
 ][scene-4]
 let seed=19
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
 const oval=(x,y,w,h,c,angle=0)=>{g.beginPath();g.ellipse(x,y,w,h,angle,0,2*Math.PI);g.fillStyle=c;g.fill()}
 const line=(pts,c,w=3,fill=false)=>{g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.strokeStyle=g.fillStyle=c;g.lineWidth=w;fill?g.fill():g.stroke()}
 const gradient=(a,b,top,base)=>{const f=g.createLinearGradient(0,top,0,base);f.addColorStop(0,a);f.addColorStop(1,b);return f}
 rect(0,0,1080,620,gradient(sky,haze,0,394))
 const sx=[756,330,802,400][scene-4]
 oval(sx,230,92,92,sun)
 for(let j=0;j<13;j++)oval(random()*1100,105+random()*166,22+random()*123,1+random()*5,'#fff6e452')
 for(let i=0;i<7;i++){const x=420+random()*210,y=120+random()*110;line([[x-12,y-4],[x,y+3],[x+9,y-6]],ink,2)}
 const town=(y,c)=>{for(let x=0;x<1080;){const w=18+random()*47,h=30+random()*95;rect(x,y-h,w,h,c);rect(x+w*.2,y-h-10,w*.42,12,c);for(let k=0;k<4;k++)rect(x+4,y-h+5+9*k,w-10,3,'#ffffff32');x+=w+2}}
 town(398,far)
 if(scene===7)town(425,mid)
 else{
  rect(0,397,1080,223,gradient(haze,mid,397,620))
  for(let j=0;j<170;j++)rect(random()*1080,402+random()*207,12+random()*62,random()*3,'#fffde255')
  for(let j=0;j<35;j++)rect(sx-80+random()*110,402+random()*170,random()*84,3,sun)
 }
 if(scene===4){
  for(let k=-1;k<5;k++){
   const x=k*260
   rect(x,355,27,126,ink)
   line([[x,354],[x+55,275],[x+205,275],[x+260,354]],ink,7)
   for(let j=0;j<6;j++){
    const a=x+j*43.33,h=Math.min(76,j*55),b=Math.min(h,(6-j)*55)
    line([[a,354],[a,354-b],[a+43,354]],ink,4)
   }
   rect(x-6,466,40,12,ink)
  }
  rect(0,350,1080,17,ink);rect(0,371,1080,5,ink)
 }else if(scene===5){
  oval(617,422,242,17,ink)
  for(let i=0;i<3;i++){
   const w=188-42*i,y=424-i*58
   rect(610-w/2,y-57,w,58,mid)
   for(let j=-1;j<=1;j++){rect(610+j*w*.29-10,y-30,20,31,ink);oval(610+j*w*.29,y-30,10,12,ink)}
   line([[580-w/2,y-66],[610,y-55],[640+w/2,y-66],[606+w/2,y-45],[614-w/2,y-45]],ink,1,true)
  }
  line([[547,250],[610,211],[674,250]],ink,1,true);rect(607,190,6,36,ink)
 }else if(scene===6){
  for(const x of [130,318,500,727]){
   const y=420+random()*76
   line([[x-77,y],[x+61,y],[x+42,y+11],[x-52,y+11]],ink,1,true)
   rect(x-6,y-105,4,108,ink);line([[x-10,y-103],[x-10,y-10],[x-61,y-10]],x===500?lit:mid,1,true)
   line([[x+4,y-80],[x+45,y-12],[x+4,y-12]],ink,1,true)
  }
 }else{
  for(let i=0;i<7;i++){
   const x=i*164,y=335+random()*114
   rect(x,y,162,300,[lit,haze,mid][i%3]);rect(x+80,y-64,6,60,ink)
   line([[x-8,y],[x+87,y-55],[x+167,y],[x+165,y+9],[x-8,y+9]],ink,1,true)
   for(let k=0;k<3;k++){rect(x+19+46*k,y+27,32,62,ink);rect(x+24+46*k,y+34,21,37,k%2?lit:mid)}
   for(let k=0;k<11;k++)rect(x+k*15,y+62,4,38,ink)
   rect(x,y+60,162,4,ink);rect(x,y+96,162,9,ink);rect(x+22,y+121,115,160,mid)
  }
 }
 for(let j=0;j<2;j++){
  g.save();if(j){g.translate(1080,0);g.scale(-1,1)}
  for(let k=0;k<24;k++){
   const x=random()*190,y=465+random()*165
   line([[0,620],[x,y]],ink,4)
   oval(x,y,46,13,ink,random()*2-1)
  }
  g.restore()
 }
 return canvas
}

export function studio(root,areas,profile=null){
 const q=s=>root.querySelector(s)
 const list=(id,title,items)=>'<label>'+title+'<select id="ps'+id+'">'+items.map(x=>'<option>'+x+'</option>').join('')+'</select></label>'
 const habits=['Ngủ sớm','Thích yên tĩnh','Gọn gàng','Hay nấu ăn','Có thú cưng','Không hút thuốc','Học khuya','Chia việc nhà']
 const prompts=['Không thêm câu hỏi','Bạn dự định chuyển vào khi nào?','Bạn muốn ở gần trường nào?','Bạn thường ngủ lúc mấy giờ?','Bạn dự tính chi bao nhiêu mỗi tháng?']
 root.innerHTML='<h2>Poster tìm bạn ở ghép</h2><p>Tạo ảnh và lời đăng cho nhóm tìm trọ. Bạn tự chọn nội dung công khai.</p>'+
 (profile?'<div class="psImport"><button type="button" id="psImport">Dùng thông tin hồ sơ</button><small>Chỉ lấy khu vực, nhu cầu và ngân sách tìm phòng. Bạn có thể sửa trước khi đăng lên Facebook, Zalo hoặc Messenger.</small></div>':'')+
 '<div class="psGrid"><div class="psPreview"><canvas width="1080" height="1350" role="img"></canvas></div>'+
 '<div class="psConfig">'+list('Channel','Nơi đăng',['Nhóm tìm trọ','Nhóm trường','Bạn bè'])+list('Network','Nền tảng chia sẻ',['Không gắn nhãn','Facebook','Zalo','Messenger'])+list('Mode','Nhu cầu',['Cùng tìm phòng','Đã có phòng'])+list('Area','Khu vực',['Hà Nội',...areas.filter(area=>area!=='Khác ở Hà Nội')])+
 '<label><span class="psPrice">Ngân sách tối đa mỗi người mỗi tháng</span><input id="psMoney" autocomplete="off" inputmode="numeric" maxlength="10" placeholder="Ví dụ 2.500.000"><small class="psValue">Để trống để ẩn giá</small></label>'+
 list('Time','Chuyển vào',['Chưa ấn định','Có thể vào ngay','Trong tháng này','Đầu tháng sau','Tháng sau'])+
 '<fieldset><legend>Nếp sống của mình (tối đa 3)</legend><div class="psTags">'+habits.map(x=>'<button type="button" aria-pressed="false">'+x+'</button>').join('')+'</div></fieldset>'+
 '<div class="duetAsk">'+list('Ask','Câu hỏi để bắt chuyện',prompts)+'<small>Hiện trên ảnh và trong lời đăng. Không kèm tên, ảnh đại diện hoặc địa chỉ riêng.</small></div>'+
 '<fieldset class="postThemes"><legend>Mẫu tranh</legend><div>'+themes.map(([name],i)=>'<button type="button" aria-pressed="'+(i===0)+'"><canvas width="216" height="124" aria-hidden="true"></canvas><span>'+name+'</span></button>').join('')+'</div></fieldset><div class="psPair">'+list('Size','Khổ ảnh',['Bài đăng 4:5','Tin dọc 9:16'])+'</div></div></div>'+
 '<button type="button" id="psLook">Xem lại poster</button><div class="psFeedback" role="status"></div><div class="psActions"><button type="button" class="primary" id="psSave" disabled>Tải ảnh PNG</button><button type="button" id="psShare" hidden>Chia sẻ ảnh</button><button type="button" id="psCopy">Sao chép lời đăng</button></div>'+
 '<div class="duetLink"><small>Liên kết mời theo khu vực</small><input id="psURL" readonly aria-label="Liên kết mời"><button type="button" id="psLink">Sao chép liên kết</button></div>'+
 '<details><summary>Xem lời đăng</summary><p class="psCaption"></p></details><small>Ảnh và lời đăng không kèm thông tin tài khoản. Hãy đăng từ tài khoản mà bạn muốn nhận tin nhắn. Đóng cửa sổ sẽ xóa bản nháp.</small>'
 const canvas=q('canvas'),save=q('#psSave'),share=q('#psShare'),feedback=q('.psFeedback')
 let theme=0
 const index=k=>k==='Theme'?theme:q('#ps'+k).selectedIndex
 const value=k=>q('#ps'+k).value
 const tags=Array.from(root.querySelectorAll('.psTags button'))
 const selected=()=>tags.filter(b=>b.getAttribute('aria-pressed')==='true')
 let revision=0,file,caption='',delay
 const images=new Map()
 function picture(i){
  if(!images.has(i)){
       if(i>=4){images.set(i,Promise.resolve(postcard(i)));return images.get(i)}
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
   write('HÀ NỘI',64,footer+126,27,accent)
   ctx.textAlign='right';write('roommatematch-hanoi.vercel.app',1016,footer+126,27,accent,640)
   if(!valid)return
   canvas.toBlob(blob=>{
    if(token!==revision||!root.isConnected)return
    if(!blob){feedback.textContent='Không thể xuất ảnh. Bạn có thể sao chép lời đăng.';return}
    file=blob;save.disabled=false
    feedback.textContent='Xem lại lời đăng trước khi chia sẻ. Một số ứng dụng chỉ nhận ảnh.'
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
 const swatches=Array.from(root.querySelectorAll('.postThemes button'))
 swatches.forEach((button,i)=>{
   picture(themes[i][1]).then(img=>{
    if(!root.isConnected)return
    if(!img){button.hidden=true;return}
    button.querySelector('canvas').getContext('2d').drawImage(img,0,0,216,124)
   })
   button.onclick=()=>{
    theme=i
    swatches.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
    render()
   }
 })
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