import {rounds,decorate} from './living-lab.js'

export function duoPanel({root,peers,send,draft,refresh,escape,stamp,now}){
 let id='',session='',choices='',screen='',busy=false,last=''
 const button=(a,t,i='',primary=false)=>'<button type="button" data-pair="'+a+'" data-value="'+escape(i)+'" class="'+(primary?'primary':'')+'">'+t+'</button>'
 const peer=()=>peers().find(p=>p.id===id)
 const active=p=>p?.duo?.until>now()?p.duo:null
 const status=d=>!d?'Mời tham gia':d.done&&d.ready?'Xem kết quả':d.done?'Đợi bạn cùng phòng':d.host?'Tiếp tục':'Lời mời mới'
 const stampKey=()=>JSON.stringify(peers().map(p=>[p.id,active(p)]))
 function show(mode,title,body){
  screen=mode
  last=stampKey()
  root.innerHTML='<h2 tabindex="-1">'+title+'</h2>'+body+'<p role="status"></p>'
  root.closest('dialog').scrollTop=0
  decorate(root)
  root.querySelector('h2').focus({preventScroll:true})
 }
 function list(){
  choices='';id='';session=''
  const ps=peers().sort((a,b)=>Number(!!active(b))-Number(!!active(a)))
  show('list','Chơi trên hai điện thoại','<p>Mỗi người dùng tài khoản riêng. Cả hai cùng trả lời 4 tình huống rồi mới xem đáp án của nhau.</p>'+
   (ps.length?ps.map(p=>button('select',escape(p.name)+'<small>'+status(active(p))+'</small>',p.id)).join(''):'<p>Kết nối hai chiều với một người để mời họ chơi. Bạn vẫn có thể thử trên một máy.</p>')+
   button('refresh','Cập nhật'))
 }
 function detail(){
  const p=peer()
  if(!p)return list()
  const d=active(p),name=escape(p.name)
  choices='';session=d?.id||''
  if(!d)return show('detail','Mời '+name+'?', '<p>Lời mời sẽ hiện ở mục Sống chung trên thiết bị của bạn ấy. Phiên kéo dài 48 giờ. Một trong hai người có thể kết thúc sớm.</p>'+button('start','Gửi lời mời','',true)+button('list','Quay lại'))
  const footer='<small>Hết hạn lúc '+stamp(d.until)+' theo giờ thiết bị</small>'+button('list','Danh sách phiên')+button('confirm',!d.host&&!d.done?'Từ chối lời mời':'Kết thúc phiên')
  if(d.done&&d.ready){
   const same=rounds.filter((_,i)=>d.mine[i]===d.theirs[i]).length
   show('result','Bạn và '+name,'<div class="llGauge"><strong>'+same+'/4</strong><div>Lựa chọn giống nhau<small>Đây là kết quả mô phỏng, không thay đổi điểm hồ sơ.</small></div></div>'+
    rounds.map(([,time,topic,,opts,terms,tip],i)=>'<div class="llClause" data-same="'+(d.mine[i]===d.theirs[i])+'"><b>'+topic+'</b> <span class="llLabel">'+(d.mine[i]===d.theirs[i]?'Trùng ý':'Cần bàn thêm')+'</span><p><b>Bạn</b><br>'+opts[d.mine[i]]+'<br><b>'+name+'</b><br>'+opts[d.theirs[i]]+'</p><small>'+(d.mine[i]===d.theirs[i]?terms[d.mine[i]]:tip)+'</small></div>').join('')+
    button('draft','Soạn nháp thỏa thuận','',true)+'<small>Thêm điều đã trùng ý và câu hỏi còn mở. Chưa gửi cho người kia.</small>'+footer)
   return
  }
  show('detail','Bạn và '+name,'<div class="llScene"><small>PHIÊN HAI NGƯỜI</small><h3>'+(d.done?'Đã chốt lựa chọn của bạn':d.host?'Đã gửi lời mời':'Bạn nhận được lời mời')+'</h3><p>'+name+(d.ready?' đã trả lời xong.':' chưa chốt lựa chọn.')+'</p></div>'+
   (d.done?'<p>Giữ trang mở để tự cập nhật hoặc quay lại sau.</p>':'<p>Sau khi cả hai chốt, mỗi người sẽ thấy cả hai bộ đáp án. Đóng trước khi chốt sẽ bỏ các lựa chọn tạm.</p>'+button('play',d.host?'Bắt đầu trả lời':'Tham gia và trả lời','',true))+
   button('refresh','Cập nhật')+footer)
 }
 function play(){
  const i=choices.length
  if(i===4)return show('play','Kiểm tra trước khi chốt',rounds.map((r,j)=>'<p><b>'+r[2]+'</b><br>'+r[4][choices[j]]+'</p>').join('')+'<small>Chốt xong sẽ không thể sửa. Chỉ chia sẻ với '+escape(peer().name)+' sau khi cả hai hoàn tất.</small>'+button('vote','Chốt 4 lựa chọn','',true)+button('back','Sửa lựa chọn')+button('detail','Bỏ lượt trả lời'))
  const [,time,topic,prompt,opts]=rounds[i]
  show('play','<span class="llStep">Tình huống '+(i+1)+' trên 4</span>'+topic,'<progress max="4" value="'+(i+1)+'"></progress><div class="llScene"><small>'+time+'</small><h3>'+prompt+'</h3></div>'+opts.map((o,j)=>button('choose',o,j)).join('')+button(i?'back':'detail','Quay lại'))
 }
 function sync(){
  if(busy||!root.isConnected||last===stampKey())return
  if(!id)return list()
  const d=active(peer())
  if(!peer()||(d?.id||'')!==session)return list()
  if((screen==='play'&&!d?.done)||screen==='confirm'||screen==='result')return
  detail()
 }
 root.addEventListener('pairupdate',sync)
 root.onclick=async e=>{
  const b=e.target.closest('[data-pair]')
  if(!b||busy)return
  const {pair:a,value:v}=b.dataset
  if(a==='list')return list()
  if(a==='select'){id=v;return detail()}
  const p=peer(),d=active(p)
  if(id&&(!p||(d?.id||'')!==session))return list()
  if(a==='detail')return detail()
  if(a==='play')return play()
  if(a==='back'){choices=choices.slice(0,-1);return play()}
  if(a==='choose'){choices+=v;return play()}
  if(a==='confirm')return show('confirm','Kết thúc cho cả hai?','<p>Phiên và kết quả sẽ được gỡ khỏi không gian chung. Thỏa thuận, tin nhắn và sổ chi vẫn được giữ.</p>'+button('end','Kết thúc phiên')+button('detail','Giữ phiên','',true))
  if(a==='draft'&&d?.mine){
   const lines=rounds.map((r,i)=>d.mine[i]===d.theirs[i]?r[5][d.mine[i]]:'Cùng bàn về '+r[2].toLowerCase()+'. '+r[6])
   const err=draft(p,lines)
   if(err)root.querySelector('[role=status]').textContent=err
   return
  }
  busy=true
  b.disabled=true
  root.querySelector('[role=status]').textContent='Đang cập nhật…'
  try{
   if(a==='refresh')await refresh()
   else await send({op:a,to:id,session,choices:a==='vote'?choices:undefined})
   if(!root.isConnected)return
   if(!id||a==='end'||(session&&active(peer())?.id!==session))list()
   else detail()
  }catch(err){
   if(root.isConnected)root.querySelector('[role=status]').textContent=err.message+' Hãy kiểm tra mạng và thử lại.'
  }finally{busy=false;b.disabled=false}
 }
 list()
}
