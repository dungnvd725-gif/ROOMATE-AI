const types=[
 ['Góc riêng yên tĩnh','Mình thích một căn phòng đủ yên để nghỉ ngơi và đủ riêng để mỗi người có nhịp sống của mình.','Sau mấy giờ thì mình nên giữ yên tĩnh?'],
 ['Căn bếp có đôi','Mình thích những thoả thuận vừa sức cả hai, từ chuyện rửa bát đến cách chia tiền điện.','Nếu một người bận thi, hai đứa sẽ đổi ca dọn bếp thế nào?'],
 ['Ngôi nhà có nếp','Mình thấy thoải mái khi cả hai biết rõ phần việc của mình và hẹn nhau trước khi đổi lịch.','Những việc nào mình cần thống nhất ngay từ tuần đầu?'],
 ['Một mái nhà linh hoạt','Mình thích nghe cả hai phía rồi cùng tìm cách phù hợp với từng tình huống.','Nếu lịch sinh hoạt thay đổi, mình sẽ báo nhau bằng cách nào?']
]
export function styleOf(code){
 const scores=[0,0,0,0]
 const votes=[[0,3,2],[2,2,1],[0,1,3],[1,2,3]]
 for(let i=0;i<4;i++)scores[votes[i]['ABC'.indexOf(code[i])]]++
 const best=Math.max(...scores)
 return scores.filter(x=>x===best).length>1?3:scores.indexOf(best)
}
const colors=[['#102e41','#ffe59f'],['#673422','#ffe4ae'],['#063e35','#e0f3ae'],['#373858','#ffdac0']]
function draw(canvas,img,type,scene){
 const c=canvas.getContext('2d'),[ink,accent]=colors[scene]
 const [title,desc]=types[type]
 c.fillStyle=ink;c.fillRect(0,0,1080,1350)
 const font=(n)=>{c.font='700 '+n+'px "Be Vietnam Pro",Arial,sans-serif'}
 function line(str,x,y,n,color,width){
  font(n);c.fillStyle=color;c.fillText(str,x,y,width)
 }
 line('RoommateMatch',62,89,46,'white',540)
 c.textAlign='right';line('HÀ NỘI',1018,85,29,accent,235);c.textAlign='left'
 if(img){
  const h=img.width*610/1080
  c.drawImage(img,0,(img.height-h)/2,img.width,h,0,136,1080,610)
 }else{
  const g=c.createLinearGradient(0,136,980,746);g.addColorStop(0,accent);g.addColorStop(1,'#629a94')
  c.fillStyle=g;c.fillRect(0,136,1080,610)
  c.fillStyle='#fff5d4';c.beginPath();c.arc(760,360,126,0,Math.PI*2);c.fill()
  c.fillStyle=ink
  for(let j=0;j<12;j++)c.fillRect(90*j,746-(j*79%240),92,240)
 }
 line('GU Ở GHÉP CỦA MÌNH',62,829,32,accent,930)
 line(title,58,942,80,'white',963)
 font(40);let part='',y=1023
 for(const word of desc.split(' ')){
  if(c.measureText(part+word).width>952){line(part,62,y,40,'white',956);y+=57;part=''}
  part+=word+' '
 }
 line(part,62,y,40,'white',956)
 c.fillStyle=accent;c.fillRect(62,1210,956,2)
 line('Thử độ hợp gu',62,1290,34,accent,340)
 c.textAlign='right';line('roommatematch-hanoi.vercel.app',1018,1290,29,'white',598);c.textAlign='left'
}
export function quizProfile(code){
 const [title,desc,question]=types[styleOf(code)]
 return {title,desc,question}
}
export function setupCard(box,code){
 const type=styleOf(code),[title,desc,question]=types[type]
 box.innerHTML='<div class="guPoster"><canvas width="1080" height="1350" role="img"></canvas></div>'+
 '<div class="guThemes" aria-label="Chọn tranh cho thẻ"></div>'+
 '<div class="guSave"><button type="button" disabled>Tải ảnh</button><button type="button" disabled>Chia sẻ ảnh</button></div>'+
 '<small>Ảnh không chứa tên hay mã lựa chọn.</small><div role="status" class="guNotice"></div>'+
 '<details><summary>Vì sao mình có kết quả này?</summary><p>Đây là gợi ý vui từ 4 câu trả lời. Mỗi câu tính một lượt cho sự riêng tư, phối hợp, quy củ hoặc linh hoạt. Khi bằng điểm, thẻ dùng chủ đề linh hoạt.</p></details>'+
 '<div class="guTalk"><b>Thử hỏi bạn cùng phòng</b><p>'+question+'</p></div>'
 const canvas=box.querySelector('canvas'),note=box.querySelector('.guNotice')
 canvas.setAttribute('aria-label',title+'. '+desc)
 const [download,share]=box.querySelectorAll('.guSave button')
 let version=0,file
 const themes=box.querySelector('.guThemes')
 async function render(i){
  const token=++version
  download.disabled=share.disabled=true
  note.textContent='Đang tạo thẻ…'
  Array.from(themes.children).forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)))
  const img=new Image()
  img.src='/gu-v1/'+i+'.webp'
  let pic=img
  try{await img.decode()}catch{pic=null}
  if(token!==version||!box.isConnected)return
  try{
   draw(canvas,pic,type,i)
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)canvas.animate?.([{opacity:.55,transform:'scale(.99)'},{opacity:1,transform:'scale(1)'}],{duration:245})
   canvas.toBlob(blob=>{
    if(token!==version||!box.isConnected)return
    if(!blob){note.textContent='Chưa tạo được tệp ảnh.';return}
    note.textContent=''
    file=new File([blob],'Gu-o-ghep.png',{type:'image/png'})
    download.disabled=false
    share.hidden=!navigator.canShare?.({files:[file]})
    share.disabled=false
   },'image/png')
  }catch{note.textContent='Trình duyệt chưa hỗ trợ xuất ảnh.'}
 }
 for(const [i,t] of ['Đêm','Nắng','Vườn','Hồ'].entries()){
  const btn=document.createElement('button')
  btn.type='button';btn.textContent=t;btn.onclick=()=>render(i)
  themes.append(btn)
 }
 download.onclick=()=>{
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),45000)
 }
 share.onclick=async()=>{
  try{await navigator.share({files:[file],text:'Thử độ hợp gu cùng mình nhé! '+location.origin+'/#hop-gu'})}
  catch(e){if(e.name!=='AbortError')note.textContent='Hãy tải ảnh về để chia sẻ thủ công.'}
 }
 render(type)
}