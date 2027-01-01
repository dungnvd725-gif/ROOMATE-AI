import {groups,rules,keys,views} from './permissions.js'
import {duration,waits} from './duration.js'
import {fields} from './model.js';
const $=q=>document.querySelector(q),view=$('#view'),dlg=$('dialog'),range=$('#range'),[period,start,end]=range.elements;
const titles=['Tổng quan','Thành viên','Ghép đôi','Hành vi','Báo cáo vi phạm','Nhật ký','Báo cáo chi tiết'];
const symbols=['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M3 21v-2a6 6 0 0112 0v2M9 11a4 4 0 100-8 4 4 0 100 8M17 5q6 3 0 6M18 14q4 1 4 6','M10 13a5 5 0 007 0l4-4a5 5 0 00-7-7l-2 2M14 11a5 5 0 00-7 0l-4 4a5 5 0 007 7l2-2','M2 13h5l4-10 4 18 3-8h4','M12 2l9 4v6q0 6-9 10-9-4-9-10V6zM12 7v5M12 16v.1','M4 5v5h5M4 10a9 9 0 119 11M13 7v6l3 2','M4 2h11l5 5v15H4zM8 12h8M8 16h8'];
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const time=t=>t?new Date(t).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'medium'}):'Chưa ghi nhận';
const dt=d=>d.split('-').reverse().join('/');
const pct=(n,d)=>d?(100*n/d).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%':'—';
const card=(name,body)=>`<section><h3>${name}</h3>${body}</section>`;
const tiles=rows=>'<div class="kpis">'+rows.map(([k,v,n])=>`<section><span>${k}</span><strong>${v}</strong><small>${n||''}</small></section>`).join('')+'</div>';
const table=(head,rows)=>'<div class="scroll"><table><thead><tr>'+head.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+(rows.length?'':'<p>Chưa có dữ liệu phù hợp.</p>');
const bars=items=>{const max=Math.max(1,...items.map(x=>x[1]));return items.map(([k,v])=>`<div class="pair"><span>${k}</span><b>${v}</b></div><div class="track"><i style="width:${100*v/max}%"></i></div>`).join('')||'<p>Chưa có dữ liệu trong kỳ.</p>'};
let D,tab=0,exportRows=[],busy=false,query={period:7},search='',state='';
const adminDate=t=>new Date(t+25200000).toISOString().slice(0,10);
const name=id=>esc(D.profiles.find(p=>p.id===id)?.name||'Đã xóa');
const op={hide:'Ẩn hồ sơ với mọi người',restore:'Gỡ ẩn của quản trị',limit:'Chặn gửi lời mời mới',allow:'Cho gửi lời mời lại',lock:'Khóa',unlock:'Mở khóa',resolve:'Đã xử lý'};
const label={zone:'Khu vực nhỏ',room:'Có phòng',eligible:'Đạt điều kiện',noise:'Tiếng ồn',guest:'Khách',clean:'Dọn dẹp',area:'Khu vực',budget:'Ngân sách',gender:'Giới tính',score:'Điểm ghép',sleep:'Giờ ngủ',smoke:'Thuốc lá',school:'Trường',photo:'Ảnh',pets:'Thú cưng',age:'Tuổi',home:'Quê quán'};
const dayLabels={joined:'Đăng ký',senders:'Người mời',sent:'Lời mời',accepted:'Được nhận',pairs:'Cặp ghép',connections:'Lượt ghép',declines:'Từ chối',withdrawals:'Rút lời',ended:'Ngắt',messages:'Tin nhắn'};
// Only aggregate timings and byte counts in this tab. No response content retained.
const overviewTimes=[]
function recordOverview(start,bytes,ok){
 overviewTimes.push({ms:Math.max(0,Math.round(performance.now()-start)),bytes,ok})
 if(overviewTimes.length>20)overviewTimes.shift()
}
function operatingPanel(){
 if(!overviewTimes.length||D.previewAdmin)return ''
 const good=overviewTimes.filter(x=>x.ok)
 const times=good.map(x=>x.ms).sort((a,b)=>a-b)
 const sum=good.reduce((n,x)=>n+x.bytes,0)
 const kib=n=>(n/1024).toLocaleString('vi-VN',{maximumFractionDigits:1})+' KiB'
 const last=good.at(-1)
 const estimated=interval&&good.length?Math.floor(3600/interval):0
 const metric=(k,v)=>'<div><small>'+k+'</small><b>'+v+'</b></div>'
 return card('Hiệu năng tải báo cáo','<div class="rmOps rmOpsLive">'+
 metric('Lần thành công mới nhất',last?last.ms+' ms':'—')+
 metric('JSON trước nén',last?kib(last.bytes):'—')+
 metric('Trung vị',times.length?Math.round((times[Math.floor((times.length-1)/2)]+times[Math.floor(times.length/2)])/2)+' ms':'—')+
 metric('Lượt lỗi trong tab',(overviewTimes.length-good.length)+' / '+overviewTimes.length)+'</div>'+
 '<p>'+(estimated?'Nếu tab luôn hoạt động, lịch hiện tại có thể làm mới khoảng '+estimated+' lần/giờ, tương đương '+kib(sum*estimated/good.length)+' JSON/giờ. Chọn Thủ công khi chỉ cần xem một lần.':'Đang cập nhật thủ công hoặc chưa có mẫu thành công.')+'</p>'+
 '<small>Tối đa 20 lượt tải tổng quan gần nhất trong tab này. Thời gian gồm mạng và đọc phản hồi. Dung lượng ước tính không phản ánh hóa đơn hay lưu lượng PostgreSQL.</small>')
}
function nextActionPanel(j,o){
 const gaps=[['Chưa mở lời',j.none,'Kiểm tra xem người mới kết nối có tìm thấy gợi ý mở lời không.'],['Mới một bên nhắn',j.one,'Kiểm tra lối mở tin cần trả lời trên điện thoại.']]
 if(!o.pairs)return card('Ưu tiên trong kỳ','<p>Chưa có cặp mới còn kết nối. Kiểm tra số hồ sơ hiển thị đủ ba mục theo từng nguồn trước khi tăng lượt mời.</p>')
 const [stage,count,tip]=gaps.sort((a,b)=>b[1]-a[1])[0]
 return card('Ưu tiên trong kỳ','<div class="rmOps">'+
 '<div><small>Chưa trò chuyện hai chiều</small><b>'+(j.none+j.one)+' / '+o.pairs+' cặp</b></div>'+
 '<div><small>Cùng xác nhận ở chung</small><b>'+pct(o.moved,o.pairs)+'</b></div></div>'+
 '<p>'+(count?'<b>'+stage+' · '+count+' cặp.</b> '+tip:'Mọi cặp trong nhóm đều đã nhắn hai chiều. Theo dõi các xác nhận xem phòng bên dưới.')+'</p>'+
 '<small>Chỉ xét cặp kết nối trong kỳ và còn duy trì. Xác nhận do hai bên tự khai. Mốc xem phòng là tùy chọn.</small>')
}
function deny(){
 pairFilter=pairDefaults()
 overviewTimes.length=0
 $('#matrix')?.close();$('#rightsPast')?.close()
 previewBar.hidden=true;pvSelect.replaceChildren();filters={};pageNo=0;D=null;exportRows=[];view.replaceChildren();dlg.close();dlg.replaceChildren();$('#workspace').hidden=true;$('#gate').hidden=false;
 $('#gate h2').textContent='Cần đăng nhập Google bằng tài khoản quản trị';
}
async function api(action,data,target=D?.previewAdmin){
 if(target){
   if(!['overview','archives'].includes(action))throw Error('Chế độ xem trước chỉ cho phép đọc.')
   data={...data,previewAdmin:target}
 }
 const timed=action==='overview'&&!target
 const started=performance.now()
 let r,d
 try{
  r=await fetch('/api/pilot',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,action})})
  if(![401,403].includes(r.status)){
   if(timed){
    const raw=await r.text()
    d=JSON.parse(raw)
    recordOverview(started,new TextEncoder().encode(raw).length,r.ok)
   }else d=await r.json()
  }
 }catch(err){if(timed)recordOverview(started,0,false);throw err}
 if([401,403].includes(r.status)){deny();throw Error('Phiên quản trị không hợp lệ')}
 if(!r.ok)throw Object.assign(Error(d.error||'Không thể tải báo cáo'),{status:r.status});return d
}
const previewBar=document.createElement('div')
previewBar.id='previewBar'
previewBar.hidden=true
previewBar.innerHTML=`<div class="pvWho"><label for="pvSelect">Xem trước · Chỉ đọc</label><select id="pvSelect"></select></div>
<button id="pvRights"></button><button id="pvExit">Thoát xem trước</button>
<small role="status" id="pvNotice"></small>`
$('main').prepend(previewBar)
const pvSelect=$('#pvSelect')
function previewHint(label){
 const message='Có quyền “'+label+'”. Chế độ xem trước không thực hiện thao tác này.'
 if(dlg.open){
  let tip=dlg.querySelector('.pvTip')
  if(!tip){tip=document.createElement('p');tip.className='pvTip';tip.setAttribute('role','status');dlg.prepend(tip)}
  tip.textContent=message
  tip.scrollIntoView({block:'nearest'})
 }else $('#pvNotice').textContent=message
}
function setPreviewBar(){
 previewBar.hidden=!D?.previewAdmin
 $('#signout').hidden=!!D?.previewAdmin
 if(previewBar.hidden){pvSelect.replaceChildren();return}
 pvSelect.value=D.previewAdmin
 $('#pvRights').textContent='Xem quyền · '+D.rights.length+'/'+keys.length
 $('#pvNotice').textContent='Bạn có thể thử các nút. Dữ liệu sẽ không thay đổi.'
}
function switchView(email){
 if(busy){pvSelect.value=D?.previewAdmin||'';return}
 if(D?.admins)pvSelect.replaceChildren(...D.admins.map(mail=>new Option(mail,mail)))
 dlg.close();dlg.replaceChildren()
 load(query,false,email)
}
pvSelect.onchange=()=>switchView(pvSelect.value)
$('#pvExit').onclick=()=>switchView('')
$('#pvRights').onclick=()=>{
 if(!D?.previewAdmin)return
 dlg.innerHTML=`<div class="pvList"><button id="close">Đóng ×</button><h2>Quyền đã lưu</h2>
 <strong>${esc(D.previewAdmin)}</strong>
 <p>${D.rights.length} quyền được cấp · ${keys.length-D.rights.length} quyền chưa cấp</p>
 ${groups.map(([title,items])=>'<h3>'+title+'</h3>'+items.map(([k,label])=>'<div class="'+(can(k)?'pvYes':'pvNo')+'"><span>'+label+'</span><b>'+(can(k)?'Được phép':'Chưa cấp')+'</b></div>').join('')).join('')}
 <p>Quản lý quyền và xem nhật ký quản trị chỉ dành cho chủ sở hữu.</p></div>`
 $('#close').onclick=()=>dlg.close();dlg.showModal();dlg.scrollTop=0
}
const can=k=>!!D?.admins||!!D?.rights?.includes(k)
function adjustRights(selected,checked){
 const chosen=new Set(selected)
 if(checked){
   for(const [k,,parent] of [...rules].reverse())if(parent&&chosen.has(k))chosen.add(parent)
 }else{
   for(const [k,,parent] of rules)if(parent&&!chosen.has(parent))chosen.delete(k)
 }
 if(!views.some(k=>chosen.has(k))){
   if(checked)chosen.add('summary')
   else chosen.clear()
 }
 return keys.filter(k=>chosen.has(k))
}
function openRightsHistory(email){
 if(!D?.admins||$('#rightsPast'))return
 const box=document.createElement('dialog')
 box.id='rightsPast';box.setAttribute('aria-labelledby','pastTitle')
 document.body.append(box)
 const el=q=>box.querySelector(q)
 box.innerHTML=`<div class="pastTop"><div><h2 id="pastTitle">Lịch sử quyền</h2><strong>${esc(email)}</strong></div>
 <button id="pastClose">Đóng ×</button></div>
 <div id="pastBody"></div>
 <div class="pastBottom"><span role="status"></span><button id="pastReload">Làm mới</button>
 <button id="pastRestore" hidden>Khôi phục</button></div>`
 const content=el('#pastBody'),status=el('[role=status]'),close=el('#pastClose'),reload=el('#pastReload'),restore=el('#pastRestore')
 let saving=false
 close.onclick=()=>box.close()
 box.oncancel=e=>{if(saving)e.preventDefault()}
 box.showModal()
 const source=v=>({grant:'Cấp quyền lần đầu',baseline:'Mốc ban đầu',matrix:'Bảng so sánh',permissions:'Chỉnh riêng',legacy:'Đối chiếu từ nhật ký',restoreRights:'Khôi phục từ bản '+v.restoredFrom})[v.source]
 const differences=(a,b)=>rules.filter(([k])=>a.includes(k)!==b.includes(k))
 const describe=v=>'Bản '+v.number+' · '+(v.at?time(v.at):'Chưa rõ thời điểm')+' · '+v.permissions.length+'/'+keys.length+' quyền'
 async function read(message=''){
   reload.disabled=true;restore.hidden=true;content.replaceChildren();status.textContent='Đang tải lịch sử…'
   try{
    const {revision,versions}=await api('rightsHistory',{email})
    if(!box.open||!D?.admins)return
    const current=versions[0]
    const account=D.grants.find(g=>g.email===email)
    if(account)Object.assign(account,{permissions:current.permissions,revision})
    content.innerHTML=`<div class="pastNow"><strong>Đang áp dụng · Bản ${current.number}</strong><b>${current.permissions.length} / ${keys.length} quyền</b>
    <small>${source(current)} · ${current.at?time(current.at):'Chưa có thời gian ghi nhận'}</small></div>
    <label for="pastVersion">Phiên bản theo giờ Việt Nam</label>
    <select id="pastVersion"></select><div id="pastDiff"></div>
    <p class="pastNote">Giữ tối đa 100 phiên bản của lần cấp quyền này. Chỉ hiện các mốc có thể xác minh. Khôi phục sẽ tạo phiên bản mới.</p>`
    const picker=el('#pastVersion'),detail=el('#pastDiff')
    versions.forEach((v,i)=>picker.add(new Option(describe(v)+(i===0?' · Hiện tại':''),String(i))))
    picker.selectedIndex=versions.length>1?1:0
    function show(){
      const index=Number(picker.value),v=versions[index],prior=versions[index+1]
      const delta=differences(current.permissions,v.permissions)
      const changed=prior?differences(prior.permissions,v.permissions):[]
      status.textContent=delta.length?delta.length+' quyền sẽ thay đổi':versions.length===1?'Chưa có phiên bản cũ để khôi phục.':'Quyền giống bản đang áp dụng.'
      restore.hidden=!delta.length
      restore.textContent='Khôi phục bản '+v.number
      const item=([key,title])=>'<div><b class="'+(v.permissions.includes(key)?'addRight':'dropRight')+'">'+(v.permissions.includes(key)?'Thêm':'Gỡ')+'</b><span>'+title+'</span></div>'
      detail.innerHTML='<p class="pastSource">'+source(v)+(v.at?' · '+time(v.at):'')+'</p>'+
       (prior?'<details><summary>Thay đổi so với bản '+prior.number+' ('+changed.length+')</summary>'+changed.map(item).join('')+'</details>':'')+
       (delta.length?'<h3>Nếu khôi phục bản '+v.number+'</h3>'+(v.permissions.length?'':'<p>Toàn bộ quyền quản trị sẽ tạm dừng.</p>')+delta.map(item).join(''):'')+
       '<details '+(!delta.length?'open':'')+'><summary>Xem đủ '+keys.length+' quyền ở bản '+v.number+'</summary>'+
       rules.map(([k,title])=>'<div><b class="'+(v.permissions.includes(k)?'addRight':'offRight')+'">'+(v.permissions.includes(k)?'Có':'Không')+'</b><span>'+title+'</span></div>').join('')+'</details>'
      restore.onclick=async()=>{
        if(saving||!delta.length)return
        const list=delta.map(([k,t])=>(v.permissions.includes(k)?'+ ':'− ')+t).join('\\n')
        if(!confirm('Khôi phục quyền của '+email+' về bản '+v.number+'?\\n'+list+'\\nQuyền hiện tại vẫn được lưu trong lịch sử.'))return
        saving=true;restore.disabled=picker.disabled=reload.disabled=close.disabled=true
        status.textContent='Đang khôi phục…'
        try{
          const result=await api('roles',{op:'restoreRights',email,revision,versionId:v.id})
          if(!D?.admins)return
          Object.assign(D,result)
          if(tab===9)showJournal()
          await read('Đã khôi phục bản '+v.number+'. Quyền cũ vẫn có trong lịch sử.')
        }catch(e){
          status.textContent=e.message
          if(e.status===409){restore.hidden=true;picker.disabled=true;return}
          picker.disabled=false
        }finally{saving=false;close.disabled=restore.disabled=reload.disabled=false}
      }
    }
    picker.onchange=show
    show()
    if(message)status.textContent=message
    content.scrollTop=0
   }catch(e){status.textContent=e.message}
   finally{reload.disabled=false}
 }
 reload.onclick=()=>read()
 box.onclose=()=>{box.remove();if(D?.admins&&dlg.open&&$('#adminList'))rolesButton.onclick()}
 read()
}
function comparePermissions(){
 if(!D?.admins||!D.grants.length||document.querySelector('#matrix'))return
 let records=D.grants,draft=records.map(g=>new Set(g.permissions)),saving=false,review=false
 const box=document.createElement('dialog')
 box.id='matrix';box.setAttribute('aria-labelledby','mxTitle')
 document.body.append(box)
 const el=q=>box.querySelector(q)
 box.innerHTML=`<div class="mxHead"><div><h2 id="mxTitle">So sánh quyền</h2>
 <small>${records.length} quản trị viên · ${keys.length} quyền · Chỉ chủ sở hữu được chỉnh</small></div>
 <button id="mxClose">Đóng ×</button></div>
 <div class="mxTools"><input type="search" aria-label="Tìm quyền" placeholder="Tìm quyền…">
 <select aria-label="Lọc quyền"><option value="all">Tất cả quyền</option><option value="diff">Chỉ hiện quyền khác nhau</option><option value="edit">Chỉ hiện quyền vừa sửa</option></select>
 <button id="mxReset">Hoàn tác tất cả</button></div>
 <div class="mxGrid" tabindex="0" role="region" aria-label="Bảng quyền có thể cuộn">
 <table><thead><tr><th scope="col">Quyền truy cập</th>${records.map(({email},i)=>'<th scope="col"><strong>'+esc(email).replace('@','<wbr>@')+'</strong><span class="mxCount"></span><button data-reset="'+i+'" aria-label="Hoàn tác cho '+esc(email)+'">Hoàn tác</button></th>').join('')}</tr></thead>
 ${groups.map(([title,items])=>'<tbody><tr class="mxGroup"><th scope="rowgroup" colspan="'+(1+records.length)+'">'+title+'</th></tr>'+
 items.map(([k,label,parent])=>'<tr data-key="'+k+'"><th scope="row">'+label+(parent?'<small>Cần '+rules.find(([key])=>key===parent)[1].toLowerCase()+'</small>':'')+'</th>'+
 records.map(({email},i)=>'<td><label><input type="checkbox" data-person="'+i+'" value="'+k+'" aria-label="'+esc(email+' · '+label)+'"><small></small></label></td>').join('')+'</tr>').join('')+'</tbody>').join('')}</table>
 <p id="mxEmpty" hidden>Không có quyền phù hợp với bộ lọc.</p></div>
 <div class="mxReview" hidden></div>
 <div class="mxFoot"><span role="status"></span><button id="mxBack" hidden>Chỉnh tiếp</button><button id="mxSave">Xem thay đổi</button></div>`
 const grid=el('.mxGrid'),receipt=el('.mxReview'),status=el('[role=status]'),save=el('#mxSave'),back=el('#mxBack')
 el('table').style.setProperty('--people',String(records.length))
 const query=el('input[type=search]'),mode=el('select'),reset=el('#mxReset')
 const normalize=t=>t.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d')
 const delta=(i,k)=>draft[i].has(k)!==records[i].permissions.includes(k)
 const changes=()=>records.map((g,i)=>rules.filter(([k])=>delta(i,k)))
 const dirty=()=>changes().some(list=>list.length)
 function draw(message){
   const diff=changes(),count=diff.flat().length,people=diff.filter(list=>list.length).length
   const term=normalize(query.value.trim())
   let visible=0
   box.querySelectorAll('.mxCount').forEach((span,i)=>{
     span.textContent=draft[i].size?draft[i].size+'/'+keys.length+' quyền':'Tạm dừng'
     span.nextElementSibling.disabled=!diff[i].length
   })
   for(const body of box.querySelectorAll('tbody')){
     let n=0
     for(const row of body.querySelectorAll('[data-key]')){
       const k=row.dataset.key,hasDiff=draft.some(set=>set.has(k)!==draft[0].has(k)),edited=records.some((_,i)=>delta(i,k))
       row.hidden=!(normalize(body.rows[0].textContent+' '+row.cells[0].firstChild.textContent).includes(term)&&
        (mode.value==='all'||(mode.value==='diff'?hasDiff:edited)))
       if(!row.hidden)n++
       row.classList.toggle('mxDifferent',hasDiff)
       row.querySelectorAll('input').forEach((input,i)=>{
         input.checked=draft[i].has(k)
         const change=delta(i,k)?input.checked?'Thêm':'Gỡ':''
         input.parentElement.dataset.change=change
         input.nextElementSibling.textContent=change
       })
     }
     body.hidden=!n;visible+=n
   }
   el('#mxEmpty').hidden=!!visible
   reset.disabled=save.disabled=!count
   status.textContent=message||(count?count+' thay đổi · '+people+' người · Chưa lưu':'Tích ô để cấp quyền. Bỏ tích để gỡ quyền.')
 }
 function showReview(open){
   review=open
   grid.hidden=el('.mxTools').hidden=open
   back.hidden=receipt.hidden=!open
   save.textContent=open?'Xác nhận lưu':'Xem thay đổi'
   if(!open){draw();return}
   receipt.innerHTML='<h3>Kiểm tra trước khi lưu</h3><p>Bao gồm các quyền liên quan được tự động điều chỉnh và những ô đang bị bộ lọc ẩn.</p>'+
    changes().map((items,i)=>!items.length?'':'<section><strong>'+esc(records[i].email)+'</strong>'+
    (!draft[i].size?'<p>Tài khoản này sẽ bị tạm dừng toàn bộ quyền quản trị.</p>':'')+
    items.map(([k,label])=>'<div><b class="'+(draft[i].has(k)?'mxAdd':'mxRemove')+'">'+(draft[i].has(k)?'Thêm':'Gỡ')+'</b> '+label+'</div>').join('')+'</section>').join('')
   receipt.scrollTop=0;back.focus()
 }
 grid.onchange=e=>{
   const input=e.target,i=Number(input.dataset.person),key=input.value
   const prev=new Set(draft[i])
   if(input.checked)draft[i].add(key);else draft[i].delete(key)
   draft[i]=new Set(adjustRights(draft[i],input.checked))
   const extra=keys.filter(k=>k!==key&&draft[i].has(k)!==prev.has(k))
   draw(extra.length?'Đã điều chỉnh thêm '+extra.length+' quyền liên quan. Chưa lưu.':null)
 }
 grid.onclick=e=>{
   const which=e.target.dataset.reset
   if(which===undefined)return
   draft[which]=new Set(records[which].permissions);draw()
 }
 query.oninput=mode.onchange=()=>{draw();grid.scrollTop=0}
 reset.onclick=()=>{draft=records.map(g=>new Set(g.permissions));draw()}
 back.onclick=()=>showReview(false)
 const leave=()=>{if(!saving&&(!dirty()||confirm('Bỏ tất cả thay đổi chưa lưu?')))box.close()}
 el('#mxClose').onclick=leave
 box.oncancel=e=>{e.preventDefault();leave()}
 box.onclose=()=>{box.remove();window.removeEventListener('beforeunload',warn)}
 function warn(e){if(dirty()){e.preventDefault();e.returnValue=''}}
 window.addEventListener('beforeunload',warn)
 save.onclick=async()=>{
   if(saving||!dirty())return
   if(!review)return showReview(true)
   const updates=changes().flatMap((items,i)=>items.length?[{email:records[i].email,revision:records[i].revision,permissions:[...draft[i]]}]:[])
   saving=save.disabled=back.disabled=true;status.textContent='Đang lưu…'
   try{
     const result=await api('roles',{op:'matrix',updates})
     if(!D?.admins||!box.isConnected)return
     Object.assign(D,result)
     draft=records.map(g=>new Set(g.permissions))
     box.close();rolesButton.onclick()
     $('#roleStatus').textContent='Đã cập nhật quyền cho '+updates.length+' quản trị viên.'
     if(tab===9)showJournal()
   }catch(err){
     status.textContent=err.message
     if(err.status===409){
       save.textContent='Tải lại bảng'
       save.onclick=async()=>{
         if(!confirm('Tải quyền mới nhất và bỏ các thay đổi chưa lưu?'))return
         box.close();dlg.close();await load()
         if(D?.admins){rolesButton.onclick();comparePermissions()}
       }
       back.hidden=true
     }
   }finally{saving=save.disabled=back.disabled=false}
 }
 draw();box.showModal();el('#mxClose').focus({preventScroll:true})
}
function editPermissions(entry){
 const {email,permissions,revision}=entry
 const presets=[
  ['Chỉ báo cáo',['summary','behavior','traffic']],
  ['Hỗ trợ thành viên',['members','flags','resolve']],
  ['Kiểm duyệt',['members','history','flags','audit','resolve','hide','restore','limit','allow']],
  ['Tạm dừng',[]]
 ]
 dlg.innerHTML=`<div class="grantEditor"><button type="button" id="goBack">← Quay lại</button>
 <h2>Phân quyền</h2><strong>${esc(email)}</strong>
 <p>Chọn mẫu để thay thế các lựa chọn bên dưới, sau đó chỉnh từng quyền và lưu.</p>
 <div class="grantSets">${presets.map(([label],i)=>'<button data-set="'+i+'">'+label+'</button>').join('')}</div>
 <form id="grants">${groups.map(([label,items])=>'<fieldset><legend>'+label+'</legend>'+
 items.map(([key,title,parent])=>'<label><input type="checkbox" value="'+key+'"><span>'+title+(parent?'<small>Cần quyền '+rules.find(([k])=>k===parent)[1].toLowerCase()+'</small>':'')+'</span></label>').join('')+'</fieldset>').join('')}
 <p>Quyền xuất chỉ áp dụng cho nút tải và in trên website. Người xem vẫn có thể sao chép nội dung đã hiển thị.</p>
 <div class="grantSave"><span role="status"></span><button>Lưu quyền</button></div></form></div>`
 dlg.scrollTop=0
 const form=$('#grants'),status=form.querySelector('[role=status]'),save=form.querySelector('button')
 const inputs=[...form.querySelectorAll('input')]
 const selected=()=>inputs.filter(x=>x.checked).map(x=>x.value)
 const set=list=>{
  inputs.forEach(x=>x.checked=list.includes(x.value))
  const diff=keys.filter(k=>list.includes(k)!==permissions.includes(k))
  save.disabled=!diff.length
  status.textContent=(list.length?list.length+' / '+keys.length+' quyền':'Tạm dừng mọi quyền')+(diff.length?' · '+diff.length+' thay đổi':'')
 }
 set(permissions)
 $('#goBack').onclick=rolesButton.onclick
 dlg.querySelectorAll('[data-set]').forEach(b=>b.onclick=()=>set(presets[b.dataset.set][1]))
 form.onchange=e=>{
   set(adjustRights(selected(),e.target.checked))
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  const list=selected()
  const changes=rules.filter(([k])=>permissions.includes(k)!==list.includes(k)).map(([k,title])=>(list.includes(k)?'+ ':'− ')+title)
  if(save.disabled||!confirm('Lưu thay đổi cho '+email+'?\\n\\n'+changes.join('\\n')))return
  save.disabled=true;status.textContent='Đang lưu…'
  const back=$('#goBack');back.disabled=true
  try{
    const result=await api('roles',{op:'permissions',email,revision,permissions:list})
    if(!D)return
    Object.assign(D,result)
    if(form.isConnected&&dlg.open){rolesButton.onclick();$('#roleStatus').textContent='Đã lưu quyền cho '+email}
    if(tab===9)showJournal()
  }catch(err){status.textContent=err.message;save.disabled=false;back.disabled=false}
 }
}
const rolesButton=document.createElement('button')
rolesButton.textContent='Quản trị viên'
rolesButton.hidden=true
$('#sync').before(rolesButton)
rolesButton.onclick=()=>{
 if(!D?.admins)return
 dlg.innerHTML=`<button id="close">Đóng ×</button><h2>Quản trị viên</h2>
 <p><strong>Bạn là chủ sở hữu</strong><br>Chỉ bạn có thể thêm, gỡ và phân quyền. Người mới chỉ được xem báo cáo tổng hợp.</p>
 <button id="compareGrants">So sánh quyền</button>
 <form id="accessForm"><label for="adminEmail">Email đăng nhập Google</label>
 <input id="adminEmail" autocomplete="off" type="email" maxlength="254" required placeholder="ten@gmail.com">
 <button>Thêm quản trị viên</button></form>
 <p role="status" id="roleStatus"></p><div id="adminList"></div>
 <small>Người mới cần đăng nhập lại bằng Google. Gỡ quyền vẫn giữ nguyên hồ sơ thành viên.</small>`
 $('#close').onclick=()=>dlg.close()
 $('#compareGrants').onclick=()=>{if(!saving)comparePermissions()}
 const list=$('#adminList'),status=$('#roleStatus'),field=$('#adminEmail'),form=$('#accessForm')
 const draw=()=>{
   $('#compareGrants').disabled=!D.admins.length
   list.replaceChildren()
   if(!D.admins.length)list.textContent='Chưa có quản trị viên khác.'
   for(const email of D.admins){
     const row=document.createElement('p'),remove=document.createElement('button')
     row.textContent=email+' '
     remove.textContent='Gỡ quyền'
     remove.setAttribute('aria-label','Gỡ quyền của '+email)
     remove.onclick=()=>update('remove',email)
     const history=document.createElement('button')
     history.textContent='Xem nhật ký'
     history.className='whoLog'
     history.setAttribute('aria-label','Xem nhật ký của '+email)
     history.onclick=()=>{
       dlg.close();filters={actor:email};pageNo=0;tab=9;render()
       view.scrollIntoView({block:'start'})
     }
     const entry=D.grants?.find(g=>g.email===email)
     if(entry){
       const edit=document.createElement('button')
       edit.className='editGrant'
       edit.textContent='Phân quyền · '+entry.permissions.length+'/'+keys.length
       edit.onclick=()=>editPermissions(entry)
       const who=document.createElement('strong')
       const preview=document.createElement('button')
       preview.className='previewGrant';preview.textContent='Xem trước'
       preview.setAttribute('aria-label','Xem trước giao diện của '+email)
       preview.onclick=()=>{if(!saving)switchView(email)}
       who.textContent=email;row.replaceChildren(who,preview,edit)
     }
     const past=document.createElement('button')
     past.className='rightsTimeline';past.textContent='Lịch sử quyền'
     past.setAttribute('aria-label','Lịch sử quyền của '+email)
     past.onclick=()=>{if(!saving)openRightsHistory(email)}
     row.append(past,history,remove)
     list.append(row)
   }
 }
 let saving=false
 async function update(op,email){
   if(saving||!confirm((op==='add'?'Cấp quyền chỉ xem báo cáo tổng hợp cho ':'Gỡ quyền quản trị của ')+email+'?'))return
   saving=true
   status.textContent='Đang lưu…'
   try{
     const result=await api('roles',{op,email})
     if(!D)return
     Object.assign(D,result)
     if(!status.isConnected)return
     draw()
     if(op==='add')form.reset()
     status.textContent=op==='add'?'Đã thêm '+email:'Đã gỡ quyền của '+email
   }catch(e){status.textContent=e.message}
   finally{saving=false}
 }
 form.onsubmit=e=>{e.preventDefault();update('add',field.value.trim().toLowerCase())}
 draw()
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
let nextQuery=null,interval=60,receivedAt=0,lastTry=0
const rateSelect=document.createElement('select')
rateSelect.setAttribute('aria-label','Tần suất cập nhật')
rateSelect.innerHTML='<option value="30">Mỗi 30 giây</option><option value="60" selected>Mỗi phút</option><option value="120">Mỗi 2 phút</option><option value="0">Thủ công</option>'
$('#sync').after(rateSelect)
function ageReport(){
 if(!D)return
 const age=Math.floor((performance.now()-receivedAt)/1000)
 $('#stamp').textContent='Giờ Việt Nam   '+time(D.s.now)+'   Đã qua '+(age<60?age+' giây':Math.floor(age/60)+' phút')+' kể từ lần tải'
 $('#stamp').classList.toggle('grLate',age>Math.max(90,interval*2))
}
rateSelect.onchange=()=>{interval=Number(rateSelect.value);ageReport();const panel=view.querySelector('.rmOpsLive')?.closest('section');if(panel)panel.outerHTML=operatingPanel()}
async function load(q=query,auto=false,target=D?.previewAdmin||''){
 if(busy){if(!auto)nextQuery=q;return}busy=true;lastTry=performance.now();
 $('#notice').textContent='Đang cập nhật…';
 try{
 const changing=target!==(D?.previewAdmin||'')
 if(changing)$('#workspace').inert=true
 const data=await api('overview',{...q,open:!D&&!target},target)
 if((data.previewAdmin||'')!==target||target&&data.admins)throw Error('Không xác nhận được chế độ xem trước.')
 if(changing){pairFilter=pairDefaults();tab=target&&tab!==9?tab:0;search='';state='';queue=freshQueue();filters={};pageNo=0;exportRows=[];view.replaceChildren()}
 if(auto&&(!idleReport()||!interval)){$('#notice').textContent='';return}
 const positions=auto?[...view.querySelectorAll('.scroll,.columns')].map(el=>el.scrollLeft):[]
 const navX=$('nav').scrollLeft
 if(D&&JSON.stringify(D.rights)!==JSON.stringify(data.rights)){
   dlg.close();dlg.replaceChildren();exportRows=[];search='';state='';queue=freshQueue()
 }
 D=data
 if(location.hostname==='roommatematch-hanoi.vercel.app'){
  try{
   localStorage.setItem('rm:internal','1')
   const last=JSON.parse(localStorage.getItem('rm:traffic-session:v2'))
   if(last?.v2&&Date.now()-last.at<86400000&&(localStorage.getItem('rm:analytics-consent:v4')||localStorage.getItem('rm:analytics-consent:v3'))==='yes'){
    fetch('/api/pilot',{method:'POST',credentials:'omit',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'traffic',visit:last.visit,v2:true,internal:true})}).then(r=>{if(r.ok&&JSON.parse(localStorage.getItem('rm:traffic-session:v2'))?.visit===last.visit)localStorage.removeItem('rm:traffic-session:v2')}).catch(()=>{})
   }
   localStorage.removeItem('rm:traffic-last:v2')
  }catch{}
 }
 setPreviewBar();rolesButton.hidden=!Array.isArray(D.admins);query=q;receivedAt=performance.now()
 period.value=String(q.period||0);
 const s=D.s;
 start.min=end.min=[s.launch,adminDate(s.now-59*86400000)].sort().pop();
 end.max=start.max=adminDate(s.now);start.value=s.from;end.value=s.today;
 $('#backup').textContent=s && D.archivedAt?'Bản sao báo cáo lúc '+time(D.archivedAt):'Kiểm tra bản sao báo cáo';
 ageReport()
 $('#gate').hidden=true;$('#workspace').hidden=false;$('#notice').textContent=D.archiveFailed?'Chưa xác nhận được bản sao. Bấm Làm mới để thử lại.':'';render();
 if(changing){
   scrollTo(0,0)
   if(!target&&D.admins)rolesButton.onclick()
 }
 if(auto){$('nav').scrollLeft=navX;view.querySelectorAll('.scroll,.columns').forEach((el,i)=>el.scrollLeft=positions[i]||0)}
 }catch(e){if(D?.previewAdmin){
  pvSelect.value=D.previewAdmin;$('#pvNotice').textContent=e.message
  exportRows=[];view.replaceChildren();$('#notice').textContent='Hãy làm mới hoặc thoát xem trước.'
  if(!target)location.reload()
 }else if(D){period.value=String(query.period||0);start.value=D.s.from;end.value=D.s.today;$('#notice').textContent='Đang giữ báo cáo cũ. '+e.message;}else if(!$('#gate h2').textContent.includes('Google'))$('#gate h2').textContent='Không tải được báo cáo. Hãy tải lại trang.'}
 finally{$('#workspace').inert=false;busy=false;if(nextQuery){const next=nextQuery;nextQuery=null;load(next)}}
}
titles.push('Lượt truy cập')
symbols.push('M3 3v18h18M7 16v-4m5 4V6m5 10V9')
const trafficNames={facebook:'Facebook',zalo:'Zalo',messenger:'Messenger',tiktok:'TikTok',instagram:'Instagram',threads:'Threads',google:'Google',youtube:'YouTube',qr:'Mã QR',email:'Email',friends:'Lời mời bạn bè',campus:'Nhóm trường',housing:'Nhóm tìm trọ',other:'Nguồn khác',unknown:'Trực tiếp / chưa rõ'}
let stageSource=''
function stagePanel(rows){
 const valid=rows.filter(r=>r.volume>0&&r.starts>=r.joined&&r.starts<=r.volume)
 const data=valid.map(r=>({...r,before:r.volume-r.starts,after:r.starts-r.joined}))
 const csv=[['Bước rời theo nguồn · chỉ phiên chốt'],['Nguồn','Phiên chốt','Chưa vào đăng ký','% trên phiên chốt','Đã vào đăng ký','Chưa hoàn tất','% bỏ dở trên đã vào','Đăng ký','% hoàn tất trên đã vào'],...data.map(r=>[r.name,r.volume,r.before,pct(r.before,r.volume),r.starts,r.after,pct(r.after,r.starts),r.joined,pct(r.joined,r.starts)])]
 if(!data.length)return {csv,html:''}
 const selected=data.find(r=>r.code===stageSource)
 const sum=k=>data.reduce((n,r)=>n+r[k],0)
 const r=selected||Object.fromEntries(['before','after','joined','volume','starts'].map(k=>[k,sum(k)]))
 const stages=[['Chưa vào đăng ký',r.before],['Đăng ký dở dang',r.after],['Đã đăng ký',r.joined]]
 const html='<div class="rmStages"><div class="rmStageTop"><h4>Khách dừng ở đâu?</h4><select aria-label="Nguồn cần phân tích" id="rmStagePicker"><option value="">Tất cả nguồn đã đo</option>'+data.map(v=>'<option value="'+v.code+'" '+(selected===v?'selected':'')+'>'+v.name+'</option>').join('')+'</select></div>'+
 '<div class="rmStageBody" aria-live="polite"><div class="rmStageRail" aria-hidden="true">'+stages.map(([,n])=>'<span style="width:'+(n/r.volume*100)+'%"></span>').join('')+'</div>'+
 '<div class="rmStageKeys">'+stages.map(([title,n])=>'<div><span>'+title+'</span><b>'+n+' <small>'+pct(n,r.volume)+'</small></b></div>').join('')+'</div>'+
 '<p>Trong '+r.volume+' phiên đã chốt, '+(r.starts?r.starts+' phiên vào bước đăng ký. <strong>'+pct(r.joined,r.starts)+' hoàn tất</strong> trong nhóm này.':'chưa có phiên nào vào bước đăng ký.')+'</p>'+
 '<small>'+(r.volume<20?'Mẫu nhỏ. ':'')+'Ba tỷ lệ trên thanh tính theo phiên đã chốt. Bước đăng ký bao gồm cả phiên tạo tài khoản trực tiếp.'+(rows.some(v=>v.volume&&!valid.includes(v))?' Đã bỏ qua nguồn có số liệu không nhất quán.':'')+'</small></div></div>'
 return {csv,html}
}
let trafficSort='volume',chosenSource='facebook'
function channelReport(a={}){
 const labels=['Nguồn','Phiên chốt','TB hoạt động','Rời đi','Rời sớm','Đăng ký','Tỷ lệ đăng ký']
 const rows=Object.entries(trafficNames).map(([code,name])=>{
  const get=k=>a['ch_'+code+'_'+k]||0
  const left=get('left'),joined=get('joined'),volume=left+joined,ms=get('ms'),pending=get('pending')
  return {name,code,volume,left,joined,ms,pending,starts:get('starts'),quick:get('quick'),avg:volume?ms/volume:0,rate:volume?joined/volume:0}
 }).filter(x=>x.volume||x.pending)
 const total=k=>rows.reduce((n,r)=>n+r[k],0)
 const stages=stagePanel(rows)
 const closed=total('volume'),waiting=total('pending'),unassigned=Math.max(0,(a.guest||0)+(a.joined||0)-closed-waiting)
 const head=['Nguồn','Phiên chốt','Hoạt động TB (giây)','Rời đi','Tỷ lệ rời','Rời sớm','Tỷ lệ rời sớm','Vào bước đăng ký','Đăng ký','Tỷ lệ đăng ký','Đang chờ']
 const line=r=>[r.name,r.volume,r.volume?Math.round(r.avg/1000):'—',r.left,pct(r.left,r.volume),r.quick,pct(r.quick,r.volume),r.starts,r.joined,pct(r.joined,r.volume),r.pending]
 const eligible=rows.filter(r=>!['unknown','other'].includes(r.code)&&r.volume>=20).sort((x,y)=>y.rate-x.rate)
 const lead=eligible[0]
 const reliable=eligible.length>=2&&lead.joined>=3&&lead.rate>eligible[1].rate
 const tip=reliable?'<b>Ưu tiên thử thêm trên '+lead.name+'</b><p>'+lead.joined+' lượt đăng ký từ '+lead.volume+' phiên đã chốt ('+pct(lead.joined,lead.volume)+'), cao nhất theo tỷ lệ trong các kênh đủ mẫu. Hãy so sánh thêm chi phí trước khi tăng ngân sách.</p>':'<b>Chưa đủ cơ sở ưu tiên một kênh</b><p>Chỉ gợi ý khi có ít nhất hai kênh xác định đạt 20 phiên đã chốt mỗi kênh và kênh dẫn đầu có từ 3 đăng ký, không đồng hạng.</p>'
 const options=Object.entries(trafficNames).filter(([code])=>!['unknown','other','campus','friends','housing'].includes(code))
 const link='<details class="chLinks"><summary>Tạo liên kết theo kênh</summary><label>Kênh chia sẻ<select id="chSource">'+options.map(([k,n])=>'<option value="'+k+'" '+(chosenSource===k?'selected':'')+'>'+n+'</option>').join('')+'</select></label><input aria-label="Liên kết chia sẻ" id="chUrl" readonly><button id="chCopy" type="button">Sao chép</button><small role="status" id="chStatus"></small></details>'
 const fmt=ms=>ms<1000?'&lt; 1 giây':(ms>=60000?Math.floor(ms/60000)+' phút ':'')+Math.floor(ms/1000)%60+' giây'
 const item=r=>{
  const vals=['<b>'+r.name+'</b>'+(r.volume<20?'<small>Ít dữ liệu</small>':''),r.volume+(r.pending?'<small>'+r.pending+' đang chờ</small>':''),r.volume?fmt(r.avg):'—',pct(r.left,r.volume),pct(r.quick,r.volume),r.joined+'<small>'+r.starts+' vào bước đăng ký</small>','<strong>'+pct(r.joined,r.volume)+'</strong><i aria-hidden="true" style="width:'+Math.round(r.rate*100)+'%"></i>']
  return '<tr>'+vals.map((v,i)=>'<td data-label="'+labels[i]+'">'+v+'</td>').join('')+'</tr>'
 }
 const order={volume:'Số phiên',rate:'Tỷ lệ đăng ký',joined:'Số đăng ký',avg:'Thời gian'}
 rows.sort((x,y)=>y[trafficSort]-x[trafficSort]||y.volume-x.volume)
 const data=rows.length?'<label class="chSort">Xếp theo<select id="chOrder">'+Object.entries(order).map(([k,n])=>'<option value="'+k+'" '+(k===trafficSort?'selected':'')+'>'+n+'</option>').join('')+'</select></label><div class="chScroll"><table aria-label="So sánh hiệu quả nguồn"><thead><tr>'+labels.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(item).join('')+'</tbody></table></div>':'<p>Chưa ghi nhận phiên có nhãn nguồn trong kỳ này.</p>'
 return {csv:[['Hiệu quả nguồn truy cập'],head,...rows.map(line),['Chưa có dữ liệu nguồn khi đo hành trình',unassigned],...stages.csv],html:'<section class="chReport"><h3>Hiệu quả từng nguồn truy cập</h3><p>'+closed+' phiên đã chốt · '+waiting+' đang chờ · '+unassigned+' chưa đo nguồn</p><div class="chTip">'+tip+'</div>'+stages.html+data+
 '<p class="hint">Chỉ tính khách đồng ý thống kê. Phiên đã chốt gồm phiên đăng ký thành công và phiên rời đi sau 30 phút không hoạt động. Loại phiên đăng nhập tài khoản cũ, nội bộ và đang chờ.</p>'+
 '<details><summary>Cách đọc các tỷ lệ</summary><p>Rời đi là kết thúc mà chưa đăng ký. Rời sớm là một phần trong đó, chỉ ghi nhận trang chủ dưới 15 giây hoạt động và chưa mở đăng ký. Cả ba tỷ lệ và thời gian trung bình đều tính trên phiên đã chốt của từng nguồn.</p><p>Giữ nguồn đầu phiên theo nhãn channel, utm_source, trang giới thiệu hoặc nhóm lời mời. Liên kết chuyển tiếp có thể giữ nhãn cũ. Trực tiếp / chưa rõ gồm cả ứng dụng ẩn nguồn. Phiên trước khi có đo nguồn không được phân bổ lại. Ngưỡng gợi ý chỉ để tham khảo.</p></details>'+link+'</section>'}
}
const campaignLabels={vietnext:'VietNext',student_hub:'Student Hub',housing:'Nhóm trọ',ptit:'Cộng đồng PTIT'}
let campaignPick='vietnext',campaignNetwork=''
let dailyMetric='signups',dailyFocus='',bindCampaignChart
function campaignTimeline(t,groups){
 const codes=Object.keys(campaignLabels)
 const dates=Object.keys(t.campaignDays||{}).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)).sort()
 if(!dates.length)return {html:'',csv:[]}
 const hasPeople=codes.every(c=>groups?.[c]?.days)
 const metrics={signups:'Đăng ký trong phiên',sessions:'Phiên đã chốt',rate:'Tỷ lệ đăng ký',starts:'Vào bước đăng ký',avg:'Hoạt động TB (giây)',...(hasPeople?{joined:'Tài khoản tạo mới',complete:'Hồ sơ hoàn thiện',connected:'Đã kết nối',chat:'Nhắn hai chiều',plan:'Hẹn xem',visit:'Đã xem phòng',live:'Xác nhận ở chung'}:{})}
 const people=['joined','complete','connected','chat','plan','visit','live']
 const csv=[['Chiến dịch theo ngày • giờ Việt Nam'],['Ngày','Chiến dịch','Phiên chốt','Đang chờ','Vào đăng ký','Đăng ký trong phiên','Tỷ lệ đăng ký','Hoạt động TB (giây)',...(hasPeople?people.map(k=>metrics[k]):[])]]
 const daily=dates.map(date=>codes.map(code=>{
  const get=k=>t.campaignDays[date]['camp_'+code+'_'+k]||0
  const signups=get('joined'),sessions=signups+get('left'),starts=get('starts'),pending=get('pending')
  const rate=sessions?signups/sessions*100:null,avg=sessions?Math.round(get('ms')/sessions/1000):null
  const account=groups?.[code]?.days?.[date]
  const values=Object.fromEntries(people.map(k=>[k,account?.[k]||0]))
  csv.push([date,campaignLabels[code],sessions,pending,starts,signups,pct(signups,sessions),avg??'—',...(hasPeople?Object.values(values):[])])
  return {signups,sessions,rate,avg,starts,pending,...values}
 }))
 const totals=codes.map((code,i)=>{
  const sum=k=>daily.reduce((n,row)=>n+row[i][k],0)
  return {name:campaignLabels[code],n:sum('sessions'),y:sum('signups'),complete:sum('complete'),joined:sum('joined'),connected:sum('connected')}
 })
 const candidates=totals.filter(r=>r.n>=20).sort((a,b)=>b.y/b.n-a.y/a.n)
 const [lead,next]=candidates
 let tip='Chưa đủ dữ liệu để ưu tiên chiến dịch. Cần ít nhất hai chiến dịch có từ 20 phiên chốt và kênh dẫn đầu có từ 3 đăng ký.'
 if(next&&lead.y>=3){
  tip=lead.y*next.n===next.y*lead.n?'Các chiến dịch dẫn đầu đang bằng nhau về tỷ lệ đăng ký. Hãy so thêm số hồ sơ và kết nối.':
   '<b>'+lead.name+'</b> dẫn đầu về tỷ lệ đăng ký trong nhóm đủ mẫu với '+lead.y+'/'+lead.n+' phiên ('+pct(lead.y,lead.n)+').'
  if(hasPeople){
   const best=totals.slice().sort((a,b)=>b.complete-a.complete)
   if(best[0].complete>best[1].complete)tip+=' <b>'+best[0].name+'</b> có nhiều hồ sơ hoàn thiện nhất ('+best[0].complete+' trên '+best[0].joined+' tài khoản, '+best[0].connected+' đã kết nối).'
  }
 }
 const html='<section class="cdChart"><div class="cdTop"><h4>So sánh theo ngày</h4><select aria-label="Chỉ số theo ngày">'+Object.entries(metrics).map(([k,label])=>'<option value="'+k+'">'+label+'</option>').join('')+'</select></div><div class="cdPlot"></div><div class="cdInsight"><b>Nhận xét toàn kỳ</b><p>'+tip+'</p></div><details><summary>Ngày và tỷ lệ được tính thế nào?</summary><p>Phiên tính theo ngày bắt đầu, giờ Việt Nam. Tỷ lệ đăng ký bằng số phiên có đăng ký chia cho số phiên đã chốt. Phiên đang chờ không vào mẫu số. Chỉ tính khách đồng ý thống kê có nhãn chiến dịch. Ngày chưa có nhãn không thể phân bổ lại.</p>'+
 (hasPeople?'<p>Tài khoản và các mốc tiếp theo nhóm theo ngày đăng ký, tính tình trạng lúc tải. Ở chung tính theo người khi cả hai đã xác nhận. Nhóm mới đăng ký có ít thời gian để kết nối hơn.</p>':'')+
 '<p>Nhận xét so các chiến dịch từ 20 phiên chốt, cần ít nhất 3 đăng ký ở kênh dẫn đầu. Đây là ngưỡng tham khảo. Chưa xét chi phí.</p></details></section>'
 function bind(box){
  const select=box.querySelector('select'),plot=box.querySelector('.cdPlot')
  if(!Object.hasOwn(metrics,dailyMetric))dailyMetric='signups'
  select.value=dailyMetric
  let focus=dates.indexOf(dailyFocus)
  if(focus<0)focus=dates.length-1
  const size=7
  let end=dates.length-Math.floor((dates.length-1-focus)/size)*size
  function render(){
   const k=dailyMetric,start=Math.max(0,end-size),isRate=k==='rate'
   const fmt=n=>n==null?'—':isRate?pct(n,100):n.toLocaleString('vi-VN')
   const high=Math.max(1,...daily.flat().map(r=>r[k]||0))
   const max=isRate?100:high===1?1:Math.ceil(high/2)*2
   const short=d=>dt(d).slice(0,5)
   const bars=daily.slice(start,end).map((row,j)=>{
    const index=j+start,d=dates[index]
    const label=row.map((r,i)=>campaignLabels[codes[i]]+' '+fmt(r[k])).join(', ')
    return '<button type="button" data-day="'+index+'" aria-label="'+dt(d)+', '+label+'" aria-pressed="'+(index===focus)+'" title="'+label+'"><span>'+row.map((r,i)=>'<i class="cd'+i+'" style="height:'+((r[k]||0)*100/max)+'%"></i>').join('')+'</span>'+short(d)+'</button>'
   }).join('')
   const legend=daily[focus].map((r,i)=>'<div><i class="cd'+i+'"></i><span>'+campaignLabels[codes[i]]+'</span><b>'+fmt(r[k])+'</b><small>'+(people.includes(k)?r.joined+' tài khoản':r.signups+'/'+r.sessions+' phiên có đăng ký'+(r.pending?' · '+r.pending+' chờ':''))+'</small></div>').join('')
   const nav=dates.length>size?'<div class="cdNav"><button type="button" data-dir="-1" '+(!start?'disabled':'')+'>Trước</button><span>'+short(dates[start])+' – '+short(dates[end-1])+'</span><button type="button" data-dir="1" '+(end===dates.length?'disabled':'')+'>Sau</button></div>':''
   const today=dates[focus]===new Date(Date.now()+25200000).toISOString().slice(0,10)
   const available=daily.slice(start,end).some(row=>row.some(r=>people.includes(k)?r.joined:r.sessions))
   plot.innerHTML=nav+'<div class="cdBars"><div class="cdAxis"><span>'+fmt(max)+'</span><span>'+(max>1?fmt(max/2):'')+'</span><span>0</span></div>'+bars+'</div>'+
    '<div aria-live="polite"><div class="cdCaption">'+dt(dates[focus])+(today?' · Hôm nay, chưa hết ngày':'')+' · '+(people.includes(k)?'Theo ngày tạo tài khoản':'Theo ngày bắt đầu phiên')+'</div>'+
    (!available?'<p>Chưa có '+(people.includes(k)?'tài khoản có nhãn':'phiên đã chốt')+' trong các ngày này.</p>':'')+'<div class="cdLegend">'+legend+'</div></div>'
  }
  select.onchange=()=>{dailyMetric=select.value;render()}
  plot.onclick=e=>{
   const b=e.target.closest('button')
   if(!b||b.disabled)return
   if(b.dataset.dir){end+=Number(b.dataset.dir)*size;focus=end-1}
   else focus=Number(b.dataset.day)
   dailyFocus=dates[focus];render()
   plot.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
  }
  render()
 }
 return {html,csv,bind}
}
function campaignReport(a={},groups,t){
 const timeline=campaignTimeline(t,groups)
 bindCampaignChart=timeline.bind
 const rows=Object.entries(campaignLabels).map(([id,name])=>{
  const get=k=>a['camp_'+id+'_'+k]||0
  const joined=get('joined'),volume=get('left')+joined,starts=get('starts')
  return {id,name,volume,starts,joined,wait:get('pending'),avg:volume?Math.round(get('ms')/volume/1000):null,r:groups?.[id]}
 })
 const csv=[['Chiến dịch • phiên bắt đầu trong kỳ'],['Chiến dịch','Phiên chốt','Đang chờ','Hoạt động TB (giây)','Vào đăng ký','Đăng ký trong phiên','Đăng ký / phiên'],...rows.map(x=>[x.name,x.volume,x.wait,x.avg??'—',x.starts,x.joined,pct(x.joined,x.volume)])]
 const groupsReady=rows.every(x=>x.r)
 const milestones=['joined','complete','connected','chat','plan','visit','live','pairs']
 const titles=['Tài khoản','Đủ hồ sơ','Kết nối','Nhắn hai chiều','Hẹn xem','Đã xem','Ở chung','Cặp ở chung']
 if(groupsReady)csv.push(['Chiến dịch • tài khoản tạo trong kỳ, tình trạng lúc tải'],['Chiến dịch',...titles,'Ở chung / tài khoản'],...rows.map(x=>[x.name,...milestones.map(k=>x.r[k]),pct(x.r.live,x.r.joined)]))
 const field=(name,n)=>'<div><dt>'+name+'</dt><dd>'+n+'</dd></div>'
 const cards=rows.map(x=>{
  const r=x.r
  return '<article><h4>'+x.name+'</h4><span>'+x.volume+' phiên chốt · '+x.wait+' chờ</span><strong>'+pct(x.joined,x.volume)+'</strong><small>Đăng ký trong phiên'+(x.volume&&x.volume<20?' · Mẫu nhỏ':'')+'</small><dl>'+
   field('Vào đăng ký',x.starts)+field('Đã đăng ký',x.joined)+field('Hoạt động TB',x.avg==null?'—':x.avg+' giây')+'</dl>'+
   (groupsReady?'<details><summary>Hành trình · '+r.joined+' tài khoản</summary><dl>'+milestones.slice(1).map((k,i)=>field(titles[i+1],r[k])).join('')+field('Ở chung / tài khoản',pct(r.live,r.joined))+'</dl></details>':'')+'</article>'
 }).join('')
 const opts=(map,pick)=>Object.entries(map).map(([k,n])=>'<option value="'+k+'" '+(k===pick?'selected':'')+'>'+n+'</option>').join('')
 const net=Object.fromEntries(Object.entries(trafficNames).filter(([k])=>!['other','unknown','campus','housing','friends'].includes(k)))
 const goal=D.usage?.journey
 const capacity=Number.isInteger(goal?.registered)&&Number.isInteger(goal?.limit)&&goal.limit>0?
 '<div class="campGoal"><b>'+goal.registered+' / '+goal.limit+' tài khoản toàn hệ thống</b><progress aria-label="Số tài khoản đã đăng ký" value="'+goal.registered+'" max="'+goal.limit+'"></progress><small>Đã đăng ký, chưa xác minh số người thực.</small></div>':''
 const html='<section class="rmCampaign"><small>PHÁT TRIỂN CỘNG ĐỒNG</small><h3>Hiệu quả chiến dịch</h3>'+capacity+timeline.html+'<p>So sánh các phiên khách đồng ý thống kê, theo liên kết đầu phiên. Dấu — nghĩa là chưa có mẫu để tính.</p><div class="campCards">'+cards+'</div>'+
 '<p>'+(groupsReady?'Mở Hành trình để xem tài khoản tạo trong kỳ và các mốc hiện tại. Một người có thể có nhiều phiên. Hai người cùng xác nhận mới được tính là ở chung. Một cặp có thể liên quan đến hai chiến dịch.':'Chưa có dữ liệu hành trình hoặc thiếu quyền xem hành vi.')+'</p>'+
 '<details class="campKit"><summary>Tạo liên kết chiến dịch</summary><div><label>Chiến dịch<select id="campaignPick">'+opts(campaignLabels,campaignPick)+'</select></label><label>Nền tảng<select id="campaignNetwork">'+opts({"":"Tự nhận diện",...net},campaignNetwork)+'</select></label></div><input readonly id="campaignUrl" aria-label="Liên kết chiến dịch"><button id="campaignCopy" type="button">Sao chép liên kết</button><span role="status"></span><p>Chọn nền tảng khi biết nơi đăng. Liên kết chuyển tiếp giữ nhãn cũ. Không cộng số liệu chiến dịch với số liệu nguồn.</p></details></section>'
 return {html,csv:[...csv,...timeline.csv]}
}
function campaignControls(){
 const chart=view.querySelector(".cdChart")
 if(chart&&!chart.dataset.ready){bindCampaignChart?.(chart);bindCampaignChart=null;chart.dataset.ready="1"}
 const kit=view.querySelector('.campKit')
 if(!kit)return
 const pick=kit.querySelector('#campaignPick'),network=kit.querySelector('#campaignNetwork'),url=kit.querySelector('input'),status=kit.querySelector('[role=status]')
 function update(){
  campaignPick=pick.value
  campaignNetwork=network.value
  const link=new URL('https://roommatematch-hanoi.vercel.app/')
  link.searchParams.set('utm_campaign',campaignPick)
  if(campaignNetwork)link.searchParams.set('utm_source',campaignNetwork)
  if(campaignPick==='housing'||campaignPick==='ptit'){
   link.searchParams.set('via',campaignPick==='ptit'?'campus':'housing')
   if(['facebook','messenger','zalo'].includes(campaignNetwork))link.searchParams.set('channel',campaignNetwork)
  }
  url.value=link.href
  status.textContent=''
 }
 pick.onchange=network.onchange=update
 update()
 kit.querySelector('button').onclick=async()=>{
  try{await navigator.clipboard.writeText(url.value);status.textContent='Đã sao chép'}
  catch{url.focus();url.select();status.textContent='Chọn Sao chép trên thiết bị.'}
 }
}
function channelControls(){
 campaignControls()
 const box=view.querySelector('.chReport')
 if(!box)return
 const stage=box.querySelector('#rmStagePicker')
 if(stage)stage.onchange=()=>{
  stageSource=stage.value
  const panel=document.createElement('div')
  panel.innerHTML=channelReport(D.traffic.insights).html
  box.querySelector('.rmStageBody').innerHTML=panel.querySelector('.rmStageBody').innerHTML
 }
 const order=box.querySelector('#chOrder')
 if(order)order.onchange=()=>{
  trafficSort=order.value
  box.outerHTML=channelReport(D.traffic.insights).html
  channelControls()
  view.querySelector('#chOrder')?.focus({preventScroll:true})
 }
 const picker=box.querySelector('#chSource'),url=box.querySelector('#chUrl'),status=box.querySelector('#chStatus')
 picker.onchange=()=>{
  chosenSource=picker.value
  url.value='https://roommatematch-hanoi.vercel.app/?utm_source='+chosenSource
  status.textContent=''
 }
 picker.onchange()
 box.querySelector('#chCopy').onclick=async()=>{
  try{await navigator.clipboard.writeText(url.value);status.textContent='Đã sao chép liên kết'}
  catch{url.focus();url.select();status.textContent='Chọn Sao chép trên thiết bị của bạn.'}
 }
}
function guestInsights(a){
 if(!a)return ''
 const get=k=>a[k]||0
 const guests=get('guest'),pending=get('pending'),done=guests-pending
 const count=guests+get('login')+get('joined')
 if(!count)return card('Hành trình trước đăng ký','<p>Chưa có phiên đồng ý đo hành trình trong kỳ. Lịch sử lượt mở và phiên trước đây vẫn được báo cáo riêng.</p>')
 const labels=['Trang chủ','Mở tìm bạn','Áp dụng bộ lọc','Xem hồ sơ mẫu','Khám phá khu vực','Mở bài thử','Xem kết quả thử','Đăng nhập','1. Thông tin cơ bản','2. Kế hoạch ở ghép','3. Nếp sống','4. Tình huống sống chung','5. Xem lại hồ sơ']
 const duration=ms=>ms<1000?'Dưới 1 giây':(ms>=60000?Math.floor(ms/60000)+' phút ':'')+Math.floor(ms/1000)%60+' giây'
 const band=['Dưới 15 giây','15 đến dưới 60 giây','1 đến dưới 3 phút','Từ 3 phút'].map((label,i)=>[label,get('band'+i)])
 const hours=Array.from({length:24},(_,i)=>[String(i).padStart(2,'0')+' giờ',get('h'+i)]).sort((a,b)=>b[1]-a[1])
 const seen=labels.map((name,i)=>[name,get('guestView'+i),pct(get('guestView'+i),guests)]).sort((a,b)=>b[1]-a[1])
 const stops=labels.map((name,i)=>[name,get('exit'+i),pct(get('exit'+i),done)]).sort((a,b)=>b[1]-a[1])
 const steps=labels.slice(8).map((name,i)=>{
  const r=get('reach'+(i+8)),exit=get('exit'+(i+8))
  return [name,r,exit,pct(exit,r)]
 })
 const rows=[['Phiên đo hành trình',count],['Tổng giây hoạt động',Math.round(get('ms')/1000)],['Phiên khách chưa đăng nhập hoặc đăng ký',guests],['Phiên khách đang chờ',pending],['Phiên khách đã dừng',done],['Phiên tạo tài khoản',get('joined')],['Phiên vào tài khoản cũ',get('login')]]
 const sections=[['Thời lượng','Phiên'],['Giờ bắt đầu (VN)','Phiên'],['Nội dung','Phiên khách','Tỷ lệ xem'],['Điểm cuối','Phiên dừng','Tỷ trọng'],['Bước đăng ký','Đã xem','Dừng tại đây','Tỷ lệ dừng']]
 ;[band,hours,seen,stops,steps].forEach((list,i)=>rows.push(sections[i],...list))
 exportRows.push(['Hành trình trước đăng ký'],...rows)
 const hot=stops.filter(r=>r[1]===stops[0][1]).map(r=>r[0]).join(', ')
 const headline=done?'Dừng nhiều nhất tại '+hot+' · '+stops[0][1]+'/'+done+' phiên'+(stops[1][1]===stops[0][1]?' mỗi mục':'')+'.':'Chưa có phiên khách đủ 30 phút để xác định điểm dừng.'
 const next=['Làm rõ lợi ích tìm bạn ngay đầu trang.','Thử rút gọn bộ lọc ban đầu.','Kiểm tra trạng thái khi bộ lọc không có kết quả.','Thử nút tạo hồ sơ ngay sau phần so sánh.','Đặt nút tìm bạn ngay trong hướng dẫn khu vực.','Kiểm tra độ dài bài thử.','Cho phép tiếp tục từ kết quả thử.','Kiểm tra lỗi đăng nhập trên điện thoại.','Kiểm tra các trường bắt buộc và xác thực.','Kiểm tra cách chọn khu vực, phòng và ngân sách.','Thử rút gọn câu hỏi về nếp sống.','Kiểm tra các tình huống khó trả lời.','Kiểm tra lỗi gửi biểu mẫu và xác nhận tài khoản.']
 const idea=done>=10&&stops[0][1]>stops[1][1]?'<p><b>Gợi ý thử nghiệm</b> · '+next[labels.indexOf(stops[0][0])]+'</p>':''
 return card('Hành trình trước đăng ký','<p><b>'+headline+'</b></p><p>'+guests+' phiên chưa ghi nhận đăng nhập hoặc đăng ký, trong đó '+pending+' phiên còn chờ. Điểm cuối là thao tác gần nhất ghi nhận được, chưa cho biết lý do rời trang.</p>'+idea)+
 tiles([['Hoạt động trung bình',duration(get('ms')/count),count+' phiên bắt đầu khi chưa đăng nhập'],['Thời gian của khách chưa chuyển đổi',guests?duration(get('guestMs')/guests):'—','Trung bình mỗi phiên khách'],['Giờ cao điểm',hours[0][0],hours[0][1]+' phiên theo giờ Việt Nam'],['Dừng khi tạo hồ sơ',steps.reduce((n,r)=>n+r[2],0),'Phiên đã chờ đủ 30 phút']])+
 '<div class="grid">'+card('Khách thường xem gì?',guests?table(sections[2],seen.filter(r=>r[1]))+'<p>Mỗi mục chỉ tính một lần trong mỗi phiên khách, kể cả khi xem lại.</p>':'<p>Chưa có phiên khách.</p>')+
 card('Điểm cuối của phiên khách',done?table(sections[3],stops.filter(r=>r[1])):'<p>Đang chờ thêm dữ liệu.</p>')+'</div>'+
 card('Khách dừng ở bước đăng ký nào?',table(sections[4],steps)+'<p>Tỷ lệ dừng tính trên các phiên đã xem bước đó, gồm phiên đã đăng ký và phiên khách đã dừng. Loại trừ phiên đăng nhập tài khoản cũ và phiên đang chờ.</p>')+
 '<div class="grid">'+card('Thời gian hoạt động',bars(band)+'<p>Ước tính trước khi đăng nhập hoặc đăng ký. Tạm dừng khi chuyển tab hoặc sau 60 giây không tương tác. Đóng trang đột ngột có thể làm thiếu dữ liệu.</p>')+
 card('Giờ bắt đầu phiên',bars(hours.filter(r=>r[1]).slice(0,5))+'<p>5 khung giờ có nhiều phiên nhất. Xem đầy đủ 24 giờ trong báo cáo xuất.</p>')+'</div>'
}
let growthDay=''
const fhLabels=['Đang ẩn hoặc tạm dừng','Thiếu thông tin hồ sơ','Chưa gửi lời mời','Chưa kết nối hai chiều','Chưa nhắn tin hai chiều','Đã trò chuyện hai chiều']
const fhActions=['Kiểm tra trạng thái hiển thị trước khi đánh giá.','Rút gọn bước còn thiếu nhiều nhất.','Gợi ý ba hồ sơ cùng khu vực và ngân sách.','Kiểm tra độ phù hợp và thời gian chờ phản hồi.','Thử gợi ý câu mở đầu về giờ ngủ và mức thuê.']
function fhStops(row){
 const sample=row.n-row.waiting,values=row.steps.slice(0,5),max=Math.max(...values),i=values.indexOf(max)
 const note=sample<5?'Cần ít nhất 5 tài khoản đủ 48 giờ để gợi ý.':max?fhActions[i]:'Các tài khoản đủ 48 giờ đều đã trò chuyện.'
 return '<p>'+sample+' tài khoản đủ 48 giờ · '+row.waiting+' còn mới</p>'+row.steps.map((n,j)=>'<div class="fhLine"><span>'+fhLabels[j]+'</span><b>'+n+' · '+pct(n,sample)+'</b><progress max="'+(sample||1)+'" value="'+n+'"></progress></div>').join('')+
 (row.steps[1]?'<p>Hồ sơ cần bổ sung · '+['Nhu cầu phòng','Giới thiệu','Tình huống'].map((k,j)=>k+' '+row.missing[j]).join(' · ')+'. Một hồ sơ có thể thiếu nhiều mục.</p>':'')+'<div class="fhTip">'+note+'</div>'
}
const durationNames=['Kết nối','Nhắn tin hai chiều','Hẹn xem phòng','Đã xem phòng','Xác nhận ở chung']
function elapsedLabel(ms){
 if(ms==null)return '—'
 if(ms<60000)return '< 1 phút'
 if(ms<3600000)return Math.floor(ms/60000)+' phút'
 return (ms/(ms<86400000?3600000:86400000)).toLocaleString('vi-VN',{maximumFractionDigits:1})+(ms<86400000?' giờ':' ngày')
}
function durationRows(row){
 return row.timing.map((t,i)=>'<article><b>'+durationNames[i]+'</b><div><span>Trung vị<strong>'+elapsedLabel(t.median)+'</strong></span><span>Trung bình<strong>'+elapsedLabel(t.mean)+'</strong></span></div><small>'+t.n+' tài khoản có thời gian · '+t.missing+' thiếu mốc</small></article>').join('')
}
function durationPanel(f,csv){
 if(!f.all.timing)return ''
 csv.push(['Thời gian từ đăng ký đến từng mốc'],['Kênh','Mốc','Tài khoản có thời gian','Thiếu thời gian','Trung vị (phút)','Trung bình (phút)'])
 for(const [c,r] of Object.entries({all:f.all,...f.by}))r.timing.forEach((t,i)=>csv.push([campaignLabels[c]||'Tất cả nguồn',durationNames[i],t.n,t.missing,...[t.median,t.mean].map(v=>v==null?'':Math.round(v/600)/100)]))
 return '<div class="rmDur"><h3>Từ đăng ký đến ở chung mất bao lâu?</h3><select aria-label="Thời gian theo chiến dịch"><option value="">Tất cả nguồn</option>'+Object.entries(campaignLabels).map(([c,name])=>'<option value="'+c+'">'+name+'</option>').join('')+'</select><div class="rmTimes" aria-live="polite">'+durationRows(f.all)+'</div><p>Mỗi tài khoản đăng ký trong kỳ được tính một lần cho từng mốc, theo thời điểm sớm nhất còn ghi nhận trong các kết nối hiện tại. Loại quản trị viên. Mốc thiếu ngày giờ và người chưa đạt mốc không tham gia tính thời gian.</p><p>Nhắn tin tính khi cả hai đã gửi tin. Ở chung tính khi cả hai xác nhận trên website. Trung vị là mức giữa của các thời gian đã ghi nhận.</p></div>'
}

const hnPoints=[[32,51],[25,78],[40,68],[49,57],[63,68],[20,59],[23,39],[44,36],[76,46],[60,81],[48,46],[61,54],[89,58],[10,49],[48,91],[57,22],[9,68],[9,25],[53,8]]
const hnTop=r=>{
 const n=Math.max(0,...Object.values(r.budgets))
 return n?Object.keys(r.budgets).filter(k=>r.budgets[k]===n).map(k=>fields.budget[1][k]).join(' / '):'—'
}
function hnDetail(r,i){
 const gap=r.seeking-r.slots
 return '<h3>'+esc(fields.area[1][i])+'</h3><strong>'+r.current+' hồ sơ xác nhận trong 14 ngày</strong><dl>'+
 [['Cùng tìm phòng',r.seeking],['Đã có phòng',r.hosts],['Chỗ đã đăng',r.slots],['Chưa xác nhận gần đây',r.stale],['Ngân sách phổ biến',hnTop(r)],['Đã ở chung / đăng ký trong kỳ',r.moved+' / '+r.signups+' · '+pct(r.moved,r.signups)]].map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+
 '</dl><p>'+(gap>0?'Có thể thử mời thêm chủ phòng. Số người cùng tìm cao hơn số chỗ đăng '+gap+'.':r.slots?'Có thể giới thiệu các chỗ còn trống cho người cùng khu vực.':'Chưa đủ dữ liệu để gợi ý.')+'</p>'
}
function sharedJourney(f,csv){
 const flow=f.ops?.shared
 if(!flow)return ''
 const labels=['Đã kết nối','Nhắn tin hai chiều','Đã lưu phòng','Cùng chọn một phòng','Đã hẹn xem','Đã xem phòng','Cùng xác nhận ở chung']
 const rows=labels.map((label,i)=>{
  const previous=flow.chain[i-1],n=flow.chain[i]
  return {label,n,all:flow.any[i],rate:previous?pct(n,previous):'—',lost:i?previous-n:0}
 })
 const worst=rows.slice(1).filter(r=>r.lost).sort((a,b)=>b.lost-a.lost)[0]
 csv.push(['Hành trình cặp hiện còn kết nối'],['Mốc','Đạt riêng','Đủ các bước','Tỷ lệ từ bước trước','Chưa ghi nhận tiếp'],...rows.map(r=>[r.label,r.all,r.n,r.rate,r.lost]))
 return '<div class="pairReport49 flow51"><h3>Từ kết nối đến dọn vào</h3><p>Cặp còn kết nối, không gồm quản trị viên · Không áp dụng bộ lọc ngày.</p>'+
 (worst?'<div class="flowHint">Mốc có chênh lệch lớn nhất <b>'+worst.label+' · '+worst.lost+' cặp</b></div>':'')+
 rows.map((r,i)=>'<div class="pairRow49"><div><strong>'+(i+1)+'. '+r.label+'</strong><span>'+r.n+' cặp'+(i?' · '+r.rate:'')+'</span></div><progress value="'+r.n+'" max="'+(rows[0].n||1)+'"></progress><small>Đạt riêng mốc này · '+r.all+' cặp</small></div>').join('')+
 '<p>Thanh màu đếm cặp có đủ bằng chứng từ đầu đến mốc này, không xét thứ tự thời gian. Tỷ lệ so với bước liền trước. Số riêng gồm cả cặp bỏ qua bước hoặc thiếu lịch sử.</p><p>Lưu và cùng chọn tính từ khi có tính năng, kể cả sau khi đổi ý. Tin nhắn dựa trên lịch sử còn lưu. Hẹn, xem và ở chung cần xác nhận hai phía, chưa chứng minh hai người dọn vào chính phòng đã chọn.</p></div>'
}
const source51={host:'Chủ trọ',facebook:'Facebook',zalo:'Zalo'}
function sourceReport(rows,csv){
 const data=D.roomImpact||[]
 const now=Date.now(),names={...source51,member:'Thành viên',unknown:'Chưa rõ nguồn'}
 const indicators=['Đã lưu','Cùng chọn','Hẹn xem','Đã xem','Vào ở']
 const total=data.find(x=>x.type==='total')?.counts||[0,0,0,0,0]
 const summary=(type,name)=>{
  const counts=data.find(x=>x.type===type&&x.name===name)?.counts||[0,0,0,0,0]
  const inventory=rows.filter(r=>type==='partner'?r.partner===name:r.source===name)
  const active=inventory.filter(r=>r.live&&r.at<=now&&now-r.at<1209600000&&r.slots>=2)
  const slots=active.reduce((s,r)=>s+r.slots,0)
  const soon=active.filter(r=>now-r.at>=11*86400000).length
  const rate=pct(counts[4],counts[0]),title=type==='partner'?name:names[name]
  const managed=type==='partner'||Object.hasOwn(source51,name)
  csv.push([type==='partner'?'Đối tác':'Nguồn',title,...counts,rate,...(managed?[active.length,slots,soon]:['','',''])])
  return '<article><header><strong>'+esc(title)+'</strong><b>'+rate+'</b></header><small>'+(managed?active.length+' tin đủ chỗ · '+slots+' chỗ trống'+(soon?' · '+soon+' tin sắp hết hạn':''):'Tỷ lệ từ lưu đến ở')+'</small><div class="counts52">'+counts.map((n,i)=>'<div><b>'+n+'</b><small>'+indicators[i]+'</small></div>').join('')+'</div>'+
   (counts[0]&&counts[0]<5?'<small>Ít hơn 5 cặp lưu, chưa nên so sánh tỷ lệ.</small>':'')+'</article>'
 }
 csv.push(['Hiệu quả phòng trong danh sách còn lưu'],['Nhóm','Tên',...indicators,'Vào ở / lưu','Tin đủ chỗ','Chỗ trống','Hết hạn trong 3 ngày'],['Chung','Cặp duy nhất',...total,pct(total[4],total[0])])
 const channels=Object.keys(names).filter(k=>rows.some(r=>r.source===k)||data.some(x=>x.type==='channel'&&x.name===k))
 const partners=[...new Set([...rows.map(r=>r.partner),...data.filter(x=>x.type==='partner').map(x=>x.name)].filter(Boolean))].sort()
 return '<section class="impact52"><h3>Hiệu quả nguồn phòng</h3><div class="headline52"><div><strong>'+total[4]+' / '+total[0]+' cặp</strong><br>đã xác nhận vào ở tại phòng đã lưu</div><b>'+pct(total[4],total[0])+'</b></div><p>Mỗi cặp còn kết nối tính một lần trong từng nhóm. Tỷ lệ = cặp vào ở / cặp lưu. Một cặp có thể lưu từ nhiều nguồn.</p>'+
 '<div class="grid52">'+(channels.map(k=>summary('channel',k)).join('')||'<p>Chưa có tin hoặc lượt lưu.</p>')+'</div>'+
 '<h4>Đối tác · '+partners.length+'</h4><div class="grid52">'+(partners.map(k=>summary('partner',k)).join('')||'<p>Gắn mã đối tác trong nguồn phòng để theo dõi.</p>')+'</div>'+
 '<p>Chỉ tính danh sách đang lưu, kể cả tin hết hạn. Gỡ tin chỉ loại số liệu khỏi báo cáo hiện tại. Các mốc sau lưu cần hai người xác nhận cùng tin, độc lập với nhau. Vào ở cần thêm xác nhận ở chung. Số liệu tự khai, không theo bộ lọc ngày. Tin cũ thiếu nguồn được tách riêng.</p><p>Tồn phòng tính theo tin đối tác đang hiện còn ít nhất 2 chỗ. Tin sắp hết hạn còn tối đa 3 ngày.</p></section>'
}

function quality54(r){
 const m=r.metrics
 if(!m)return ''
 const issues=m.flags.map((n,i)=>n?[ 'Khác giá','Hết chỗ','Sai mô tả'][i]+' · '+n:'').filter(Boolean)
 return (r.checkedAt?'<strong>Đã đối chiếu với chủ trọ · '+new Date(r.checkedAt).toLocaleDateString('vi-VN')+'</strong>':'')+'<small>'+m.saved+' cặp lưu · '+m.seen+' cặp đã xem'+(m.count?' · '+m.stars+'/5 từ '+m.count+' người':'')+'</small>'+
 (issues.length?'<strong class="alert54">Cần kiểm tra · '+issues.join(' / ')+'</strong>':'')
}
function business54(rows,csv){
 const fmt=n=>n.toLocaleString('vi-VN')+' ₫'
 const today=new Date(Date.now()+25200000).toISOString().slice(0,10)
 const days=new Map(),months=new Map(),partners=new Map()
 let opening=0
 csv.push(['Ngày thu hoặc điều chỉnh','Đối tác','Mã giao dịch','Biến động (đồng)'])
 for(const row of rows){
  opening+=row.opening??row.received
  const p=partners.get(row.partner)||{balance:0,month:0}
  p.balance+=row.expected-row.received
  for(const pay of row.payments||[]){
   const key=pay.day.slice(0,7)
   days.set(pay.day,(days.get(pay.day)||0)+pay.amount)
   months.set(key,(months.get(key)||0)+pay.amount)
   if(key===today.slice(0,7))p.month+=pay.amount
   csv.push([pay.day,row.partner,row.ref,pay.amount])
  }
  partners.set(row.partner,p)
 }
 csv.push(['Đã thu chưa rõ ngày',opening])
 const graph=(map,title,limit)=>{
  const points=[...map].sort(([a],[b])=>b.localeCompare(a)).slice(0,limit)
  const max=Math.max(1,...points.map(x=>Math.abs(x[1])))
  return '<article><strong>'+title+'</strong>'+(points.length?points.map(([k,v])=>'<div class="point54"><span>'+k.split('-').reverse().join('/')+'</span><b>'+fmt(v)+'</b><i style="width:'+100*Math.abs(v)/max+'%;background:'+(v<0?'#b34d26':'#087462')+'"></i></div>').join(''):'<p>Chưa có khoản thu ghi ngày.</p>')+'</article>'
 }
 const balances=[...partners].sort((a,b)=>b[1].balance-a[1].balance)
 csv.push(['Đối tác','Thu ròng tháng này','Còn phải thu'],...balances.map(([k,p])=>[k,p.month,p.balance]))
 return '<section class="impact52"><h3>Điều hành kinh doanh</h3><div class="headline52"><div>Thu ròng hôm nay<br><strong>'+fmt(days.get(today)||0)+'</strong></div><div>Tháng này<br><b>'+fmt(months.get(today.slice(0,7))||0)+'</b></div></div><p>Số tiền nhận thêm trừ điều chỉnh giảm, theo ngày nhập trên phiếu (giờ Việt Nam). Chỉ hiện kỳ có phát sinh. Khoản cũ chưa rõ ngày thu được tách riêng · '+fmt(opening)+'</p><div class="grid52">'+graph(days,'7 ngày có phát sinh gần nhất',7)+graph(months,'6 tháng có phát sinh gần nhất',6)+'</div><h4>Đối soát theo đối tác</h4>'+
 (balances.map(([k,p])=>'<div class="row53"><b>'+esc(k)+'</b><span>Tháng này '+fmt(p.month)+'</span><strong>Còn thu '+fmt(p.balance)+'</strong></div>').join('')||'<p>Chưa có giao dịch.</p>')+'</section>'
}

function finance53(csv){
 if(!D.roomHistory&&!D.partnerFees)return ''
 const past=D.roomHistory||{},channels={...source51,member:'Thành viên',unknown:'Chưa rõ nguồn'}
 const labels=['Lưu','Cùng chọn','Hẹn xem','Đã xem','Vào ở']
 const label=k=>k==='total'?'Tất cả':k.startsWith('partner:')?'Đối tác '+k.slice(8):channels[k.slice(7)]||'Chưa rõ'
 csv.push(['Lịch sử trong các kết nối còn hoạt động'],['Nhóm',...labels])
 const series=Object.entries(past).sort(([a],[b])=>Number(b==='total')-Number(a==='total')||a.localeCompare(b))
 const history='<section class="impact52"><h3>Lịch sử chuyển đổi</h3><p>Mỗi mốc đếm số cặp đã đạt và còn kết nối, gồm cả tin đã gỡ hoặc hết hạn và xác nhận đã rút. Bắt đầu lưu khi cặp cập nhật danh sách hoặc xác nhận ở chung từ bản 53. Không áp dụng bộ lọc ngày.</p><div class="grid52">'+series.map(([k,counts])=>{
  csv.push([label(k),...counts])
  return '<article><strong>'+esc(label(k))+'</strong><div class="counts52">'+counts.map((n,i)=>'<div><b>'+n+'</b><small>'+labels[i]+'</small></div>').join('')+'</div></article>'
 }).join('')+'</div>'+(!series.length?'<p>Chưa có mốc được lưu.</p>':'')+'</section>'
 if(!Array.isArray(D.partnerFees))return history+'<p>Chưa tải được sổ thu. Hãy làm mới.</p>'
 const rows=D.partnerFees,codes=[...new Set([...(D.partnerRooms||[]).map(r=>r.partner),...rows.map(r=>r.partner)])].filter(Boolean).sort()
 const money=n=>n.toLocaleString('vi-VN')+' ₫'
 const totals=items=>items.reduce((x,r)=>[x[0]+r.expected,x[1]+r.received],[0,0])
 const [due,paid]=totals(rows)
 csv.push(['Phí giới thiệu · lũy kế'],['Đối tác','Dự kiến','Thực thu','Còn lại'])
 const cards=codes.map(code=>{
  const [a,b]=totals(rows.filter(r=>r.partner===code))
  csv.push([code,a,b,a-b])
  return '<article><header><strong>'+esc(code)+'</strong><b>'+pct(b,a)+'</b></header><h4>'+money(b)+' đã thu</h4><small>Dự kiến '+money(a)+' · Còn '+money(a-b)+'</small></article>'
 }).join('')
 csv.push(['Ngày ghi nhận','Mã','Đối tác','Dự kiến','Đã thu','Còn lại'])
 const list=rows.map((r,i)=>{
  csv.push([r.day,r.ref,r.partner,r.expected,r.received,r.expected-r.received])
  return '<div class="row53"><div><b>'+esc(r.ref)+' · '+esc(r.partner)+'</b><br><small>'+esc(r.day)+' · '+money(r.received)+' / '+money(r.expected)+'</small></div><button type="button" data-fee="'+i+'">Cập nhật</button></div>'
 }).join('')
 return history+business54(rows,csv)+'<section class="impact52" id="fees53"><h3>Phí giới thiệu theo đối tác</h3><div class="headline52"><div>Thực thu lũy kế<br><strong>'+money(paid)+'</strong></div><div>Còn phải thu<br><b>'+money(due-paid)+'</b></div></div><p>Chỉ chủ dự án nhập sau khi đối soát. Tỷ lệ thu tính trên phí dự kiến. Không tự ghi tiền khi cặp xác nhận vào ở. Không lọc theo ngày.</p><div class="grid52">'+cards+'</div>'+
 '<details><summary>Quản lý khoản thu · '+rows.length+' mã</summary><p>Mỗi giao dịch dùng một mã riêng. Nếu chưa chọn ngày thu cho khoản mới, dùng ngày ghi nhận. Khi thu thêm hoặc điều chỉnh, nhập tổng đã thu mới và ngày phát sinh. Không ghi thông tin cá nhân.</p><form><label>Đối tác<select name="partner" required><option value="">Chọn mã</option>'+codes.map(k=>'<option>'+esc(k)+'</option>').join('')+'</select></label><label>Mã giao dịch<input name="ref" required maxlength="24" placeholder="VD GD-001"></label><label>Ngày ghi nhận<input name="day" type="date" required></label><label>Ngày thu hoặc điều chỉnh<input name="paymentDay" type="date"></label><label>Phí dự kiến (đồng)<input name="expected" type="number" required min="0" max="1000000000"></label><label>Đã thu lũy kế (đồng)<input name="received" type="number" required min="0" max="1000000000"></label><button type="submit">Lưu khoản thu</button><button type="reset">Nhập mới</button></form><output role="status"></output>'+list+'</details></section>'
}
function bind53(){
 const root=view.querySelector('#fees53')
 if(!root)return
 const f=root.querySelector('form'),out=root.querySelector('output'),state=D,e=f.elements
 let old=null,busy=false
 f.onreset=()=>{old=null;e.partner.disabled=false;e.ref.readOnly=false}
 root.onclick=ev=>{
  const b=ev.target.closest('[data-fee]')
  if(!b||busy)return
  old=D.partnerFees[b.dataset.fee]
  for(const k of ['partner','ref','day','expected','received'])e[k].value=old[k]
  e.paymentDay.value='';e.partner.disabled=true;e.ref.readOnly=true;e.received.focus()
 }
 f.onsubmit=async ev=>{
  ev.preventDefault()
  if(busy)return
  const payload={paymentDay:e.paymentDay.value,partner:e.partner.value,ref:e.ref.value.trim().toUpperCase(),day:e.day.value,expected:Number(e.expected.value),received:Number(e.received.value),version:old?.version||0}
  if(old&&old.received!==payload.received&&!payload.paymentDay){out.textContent='Chọn ngày nhận tiền hoặc điều chỉnh.';e.paymentDay.focus();return}
  if(!confirm('Ghi nhận '+payload.ref+' · '+payload.partner+' với tổng thực thu '+payload.received.toLocaleString('vi-VN')+' đồng?'))return
  busy=true
  try{
   const d=await api('partnerFees',payload)
   if(state!==D)return
   D.partnerFees=d.entries;render()
   const panel=view.querySelector('#fees53')
   panel.querySelector('details').open=true
   panel.querySelector('output').textContent='Đã lưu khoản thu.'
   panel.scrollIntoView({block:'start'})
  }catch(err){out.textContent=err.message}finally{busy=false}
 }
}

function partnerPanel(csv){
 if(D.partnerRooms===null)return '<p>Chưa tải được danh sách đối tác. Hãy làm mới.</p>'
 if(!D.partnerRooms)return ''
 const rows=D.partnerRooms
 const active=r=>r.live&&Date.now()-r.at<1209600000
 const input=(name,label,type='text',props='')=>'<label>'+label+'<input required name="'+name+'" type="'+type+'" '+props+'></label>'
 const options=(name,label,enumeration)=>'<label>'+label+'<select name="'+name+'">'+Object.entries(enumeration).map(([k,v])=>'<option value="'+k+'">'+esc(v)+'</option>').join('')+'</select></label>'
 return sourceReport(rows,csv)+'<p><b>'+rows.filter(r=>r.metrics?.flags.some(Boolean)).length+' tin có báo cáo cần kiểm tra</b> · Xem trong bộ lọc trạng thái của nguồn phòng.</p>'+'<div class="pairReport49"><details id="partner51"><summary>Nguồn phòng đối tác · '+rows.filter(active).length+' / '+rows.length+' tin đang hiện</summary>'+
 '<p>Chỉ chủ dự án quản lý. Nhập tin được phép chia sẻ, không ghi địa chỉ cụ thể hoặc số điện thoại. Chỉ tin còn từ hai chỗ mới được gợi ý.</p>'+
 '<form><label>Mã đối tác nội bộ<input name="partner" placeholder="VD PTIT-01" maxlength="18" list="partnerCodes"></label><datalist id="partnerCodes">'+[...new Set(rows.map(r=>r.partner).filter(Boolean))].map(k=>'<option value="'+esc(k)+'"></option>').join('')+'</datalist>'+input('name','Tên tin hoặc mã phòng','text','maxlength="55" placeholder="Ví dụ Phòng A · Văn Quán"'.replace('·','-'))+options('source','Nguồn',source51)+options('area','Khu vực',fields.area[1])+input('slots','Chỗ trống','number','min="1" max="6"')+input('price','Đồng/người/tháng · 0 nếu cần hỏi','number','min="0" max="100000000"')+input('url','Link công khai Facebook hoặc Zalo','url','maxlength="350" placeholder="https://…"')+[['utilities','Điện nước dự kiến / người / tháng'],['fees','Phí khác / người / tháng'],['deposit','Cọc / người'],['distance','Đến PTIT Hà Đông (m)']].map(([k,t])=>'<label>'+t+'<input type="number" min="0" step="1" name="'+k+'" placeholder="Chưa rõ"></label>').join('')+'<small>Nhập tiền theo đồng, ghi 0 nếu miễn phí. Dùng cùng mã cho các tin của một đối tác.</small><button type="submit">Lưu nháp</button><button type="reset">Nhập mới</button></form><output role="status"></output>'+
 '<div class="find52"><label>Tìm theo đối tác hoặc phòng<input type="search" placeholder="Mã, tên tin, khu vực"></label><label>Trạng thái<select><option value="">Tất cả</option><option value="flagged">Có báo cáo cần kiểm tra</option><option value="pending">Chờ duyệt</option><option value="live">Đang hiện</option><option value="soon">Còn tối đa 3 ngày</option><option value="expired">Hết hạn</option><option value="off">Nháp hoặc tạm ẩn</option></select></label></div><small role="status" id="count52"></small>'+
 rows.map((r,i)=>'<div data-room="'+i+'" class="pairRow49"><strong>'+esc(r.name)+' · '+esc(fields.area[1][r.area])+'</strong><small>'+(esc(r.partner||'Chưa gắn mã'))+' · '+source51[r.source]+' · '+r.slots+' chỗ · '+(r.price?r.price.toLocaleString('vi-VN')+' ₫/người':'Cần hỏi giá')+'</small><small>'+(r.withdrawn?'Chủ trọ đang tạm ẩn':r.pending?'Chủ trọ gửi · Chờ duyệt':!r.live?'Chưa hiển thị':active(r)?'Hiện đến '+new Date(r.at+1209600000).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'Hết hạn')+'</small>'+quality54(r)+'<a target="_blank" rel="noopener noreferrer" href="'+esc(r.url||'')+'">Kiểm tra tin gốc</a><div>'+[['edit','Sửa'],...(active(r)?[r.checkedAt?['unverify','Gỡ xác minh']:['verify','Đối chiếu tin']]:[]),...(r.pending?[['pause','Trả lại']]:[]),...(r.withdrawn?[]:[[active(r)?'pause':'show',active(r)?'Tạm ẩn':'Xác nhận đăng']]),['remove','Xóa']].map(([a,t])=>'<button type="button" data-index="'+i+'" data-partner="'+a+'">'+t+'</button>').join('')+'</div></div>').join('')+'</details></div>'
}
function bindPartners(){
 bind53()
 const root=view.querySelector('#partner51')
 if(!root)return
 const query=root.querySelector('.find52 input'),stateFilter=root.querySelector('.find52 select')
 const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d').trim()
 function narrow(){
  let n=0
  for(const row of root.querySelectorAll('[data-room]')){
   const r=D.partnerRooms[row.dataset.room],age=Date.now()-r.at
   const statuses={flagged:r.metrics?.flags.some(Boolean),pending:r.pending,live:r.live&&age<1209600000,soon:r.live&&age>=950400000&&age<1209600000,expired:r.live&&age>=1209600000,off:!r.live}
   const show=(!stateFilter.value||statuses[stateFilter.value])&&norm([r.partner,r.name,fields.area[1][r.area],source51[r.source]].join(' ')).includes(norm(query.value))
   row.style.display=show?'':'none'
   if(show)n++
  }
  root.querySelector('#count52').textContent=n+' / '+D.partnerRooms.length+' tin'
 }
 query.oninput=stateFilter.onchange=narrow
 narrow()
 const form=root.querySelector('form'),out=root.querySelector('output'),state=D
 let old=null,busy=false
 form.onreset=()=>{old=null;form.querySelector('button').textContent='Lưu nháp'}
 async function save(op,r,fields={}){
  if(busy)return
  if(op==='show'&&!confirm('Bạn đã được phép chia sẻ công khai, đã kiểm tra liên kết, giá và chỗ trống? Tin sẽ hiển thị trong 14 ngày.'))return
  if(op==='remove'&&!confirm('Xóa tin này khỏi nguồn phòng?'))return
  if(op==='save'&&r?.live&&!confirm('Sửa tin sẽ chuyển về nháp và cần xác nhận đăng lại.'))return
  if(op!=='save'&&(old||form.elements.namedItem('name').value)&&!confirm('Thao tác này sẽ bỏ nội dung đang nhập. Tiếp tục?'))return
  busy=true;out.textContent='Đang lưu…'
  try{
   const data=await api('partnerRooms',{op,key:r?.id,version:r?.version||0,confirmed:op==='show',...fields})
   if(state!==D)return
   D.partnerRooms=data.rows
   render()
   const next=view.querySelector('#partner51')
   next.open=true;next.querySelector('output').textContent='Đã cập nhật nguồn phòng.'
   next.scrollIntoView({block:'start'})
  }catch(e){out.textContent=e.message;out.scrollIntoView({block:'center'})}finally{busy=false}
 }
 form.onsubmit=e=>{
  e.preventDefault()
  const data=Object.fromEntries(new FormData(form))
  for(const k of ['area','price','slots'])data[k]=Number(data[k])
  for(const k of ['utilities','fees','deposit','distance'])data[k]=data[k]===''?null:Number(data[k])
  save('save',old,data)
 }
 root.onclick=e=>{
  const b=e.target.closest('[data-partner]')
  if(!b||busy)return
  const r=D.partnerRooms[b.dataset.index]
  if(b.dataset.partner==='verify'){
   if(!r.price){out.textContent='Cập nhật giá trước khi xác minh.';out.scrollIntoView({block:'center'});return}
   if(!confirm('Bạn đã liên hệ chủ trọ để đối chiếu cả 3 thông tin của '+r.name+'?\n'+fields.area[1][r.area]+' · '+r.slots+' chỗ · '+r.price.toLocaleString('vi-VN')+' ₫/người/tháng. Chỉ xác nhận khi cả ba đều đúng.'))return
   return save('verify',r,{previousCheck:r.checkedAt||0,priceChecked:true,slotsChecked:true,locationChecked:true})
  }
  if(b.dataset.partner==='unverify')return save('unverify',r,{previousCheck:r.checkedAt})
  if(b.dataset.partner!=='edit')return save(b.dataset.partner,r)
  old=r
  for(const el of form.elements)if(el.name)el.value=r[el.name]??''
  form.querySelector('button').textContent='Lưu thay đổi vào nháp'
  form.elements.namedItem('name').focus()
 }
}

function introResults(f,csv){
 const results=f.ops?.intros
 if(!results)return ''
 const labels=['Giờ giấc','Khu vực','Chi phí','Ngày chuyển vào','Việc nhà','Không kèm lời nhắn']
 const duration=r=>r.timed?(r.ms/r.timed<60000?'Dưới 1 phút':r.ms/r.timed<3600000?Math.round(r.ms/r.timed/60000)+' phút':(r.ms/r.timed/3600000).toLocaleString('vi-VN',{maximumFractionDigits:1})+' giờ'):'—'
 const items=results.map((r,i)=>({...r,label:labels[i],pending:r.sent-r.accepted-r.declined-r.closed}))
 csv.push(['Lời mời theo ngày gửi trong kỳ'],['Chủ đề','Gửi','Đồng ý','Từ chối','Đã đóng','Chờ','Tỷ lệ nhận','Phản hồi trong 24 giờ','Số phản hồi có thời gian','Trung bình (phút)'],...items.map(r=>[r.label,r.sent,r.accepted,r.declined,r.closed,r.pending,r.sent?pct(r.accepted,r.sent):'—',r.fast,r.timed,r.timed?Math.round(r.ms/r.timed/60000):'—']))
 const rows=items.filter(r=>r.sent).sort((a,b)=>b.sent-a.sent)
 return '<div class="pairReport49 introReport50"><h3>Lời mời nào được đón nhận?</h3><p>Theo ngày gửi trong kỳ đã chọn, cập nhật đến lần tải này. Chỉ tính lời mời mới từ khi bắt đầu đo. Không tính quản trị viên.</p>'+
 (rows.length?rows.map(r=>'<div class="pairRow49"><div><strong>'+r.label+'</strong><span>'+r.accepted+' / '+r.sent+' đồng ý · '+pct(r.accepted,r.sent)+'</span></div><progress value="'+r.accepted+'" max="'+r.sent+'"></progress><small>'+r.declined+' từ chối · '+r.pending+' đang chờ · '+r.closed+' đã đóng</small><small>Phản hồi bình quân '+duration(r)+' · '+r.fast+' trong 24 giờ'+(r.sent<5?' · Mẫu dưới 5 lời mời':'')+'</small></div>').join(''):'<p>Chưa có lời mời mới trong kỳ. Lời mời cũ vẫn nằm trong báo cáo tổng thể.</p>')+
 '<p>Phản hồi gồm đồng ý hoặc từ chối. Đã đóng gồm lời mời rút lại hoặc bị chặn trước khi phản hồi. Tỷ lệ đồng ý tính trên tất cả lời mời đã gửi, kể cả đang chờ.</p></div>'
}

function outcomePanel(f,csv){
 const data=f.ops?.outcomes
 if(!data)return ''
 const dimensions=[['area','Khu vực mong muốn'],['budget','Ngân sách mỗi người'],['fit','Điểm tương thích']]
 const renderGroup=([key,title],i)=>{
  const rows=Object.entries(data[key]).filter(([,v])=>v.pairs>0).sort((a,b)=>b[1].pairs-a[1].pairs||a[0].localeCompare(b[0],'vi'))
  csv.push(['Hiệu quả ghép đôi hiện tại',title],['Nhóm','Cặp kết nối','Đã xem hai phía','Ở chung hai phía','Tỷ lệ ở chung'],...rows.map(([label,v])=>[label,v.pairs,v.visited,v.living,pct(v.living,v.pairs)]))
  return '<details '+(i===0?'open':'')+'><summary>'+title+'</summary>'+
   (rows.map(([label,v])=>'<div class="pairRow49"><div><strong>'+esc(label)+'</strong><span>'+v.living+' / '+v.pairs+' cặp ở chung · '+pct(v.living,v.pairs)+'</span></div><progress value="'+v.living+'" max="'+v.pairs+'"></progress><small>'+v.visited+' cặp xác nhận đã xem phòng'+(v.pairs<5?' · Mẫu dưới 5 cặp':'')+'</small></div>').join('')||'<p>Chưa có cặp kết nối đủ điều kiện.</p>')+'</details>'
 }
 return '<div class="pairReport49"><h3>Từ kết nối đến ở chung</h3><p>Tỷ lệ tính trên các cặp còn kết nối, không gồm quản trị viên. Cả hai phải xác nhận ở chung. Mỗi cặp được tính một lần trong từng bảng.</p>'+
 dimensions.map(renderGroup).join('')+'<p>Dùng hồ sơ hiện tại và mức ngân sách thấp hơn của hai người. Khu vực là nơi muốn ở, không phải địa chỉ đã chuyển đến. Không áp dụng bộ lọc ngày. Số cặp đã xem và đã ở chung được đếm độc lập.</p></div>'
}

function opsPanel(f,csv){
 const o=f.ops
 if(!o)return ''
 const groups=[
 ['Sắp xem trong 24 giờ',o.soon,'Kiểm tra hướng dẫn lưu lịch và nhắc hẹn.'],
 ['Đang chờ đồng ý lịch',o.pending,'Rà soát bước phản hồi và đổi giờ hẹn.'],
 ['Chờ xác nhận đã xem',o.checkIn,'Kiểm tra nhắc sau hẹn và lựa chọn hẹn lại.'],
 ['Hai bên đã xem, chưa cùng xác nhận ở chung',o.deciding,'Xem phản hồi để tìm trở ngại trước khi dọn vào.'],
 ['Đã trò chuyện hai chiều, chưa hẹn',o.ready,'Ưu tiên hướng dẫn đề xuất giờ xem phòng.'],
 ['Chưa nhắn đủ hai chiều',o.hello,'Rà soát lời chào và gợi ý bắt chuyện.']]
 const top=groups.filter(r=>r[1]>0).sort((a,b)=>b[1]-a[1])[0]
 csv.push(['Điều hành • cặp hiện tại'],...groups.map(([k,v])=>[k,v]),['Cùng xác nhận ở chung',o.living])
 const labels=['Muốn bàn tiếp','Cần thời gian','Chi phí','Vị trí','Nếp sống','Khác']
 const total=o.reasons?.reduce((a,b)=>a+b,0)
 if(total)csv.push(['Phản hồi sau xem • 30 ngày'],...labels.map((s,i)=>[s,o.reasons[i]]))
 return '<div class="rmPairDesk"><h3>Điều hành tăng trưởng</h3><p>Các cặp còn kết nối hiện tại · Không tính quản trị viên. Số liệu độc lập với khoảng ngày của báo cáo.</p>'+
 '<div class="opsLead"><small>Đề xuất hôm nay</small><h4>'+(top?top[0]+' · '+top[1]+' cặp':'Chưa có cặp cần theo dõi')+'</h4>'+(top?top[2]:'Kiểm tra nguồn hồ sơ mới và cân đối cung cầu theo khu vực.')+'</div>'+
 '<div class="opsGrid">'+groups.map(([k,v])=>'<div><b>'+v+'</b>'+k+'</div>').join('')+'</div><p><strong>'+o.living+' cặp cùng xác nhận ở chung</strong> · Mỗi cặp tính một lần. Ưu tiên nhóm đông nhất trong các bước cần theo dõi.</p>'+
 '<h4>Phản hồi sau khi xem phòng · 30 ngày</h4>'+
 (total?'<p>'+total+' phản hồi tự nguyện, mỗi người một câu trả lời cho mỗi cặp.</p>'+labels.map((s,i)=>'<div class="opsReason"><span>'+s+'</span><progress max="'+total+'" value="'+o.reasons[i]+'"></progress><b>'+o.reasons[i]+'</b></div>').join(''):'<p>Chỉ hiển thị phân bố khi có ít nhất 5 người phản hồi.</p>')+'</div>'
}

function marketPanel(rows,csv){
 const totals=rows.reduce((a,r)=>[a[0]+r.seeking,a[1]+r.slots,a[2]+r.stale],[0,0,0])
 const ranked=rows.map(r=>({...r,gap:r.seeking-r.slots})).filter(r=>r.slots||r.seeking).sort((a,b)=>Math.abs(b.gap)-Math.abs(a.gap)||b.seeking-a.seeking)
 const action=r=>r.gap>0?'Mời thêm chủ phòng':r.gap<0?'Tiếp cận người tìm phòng':'Theo dõi'
 csv.push(['Đối chiếu cung cầu • 14 ngày'],['Khu vực','Người tìm','Chỗ đăng','Người tìm trừ chỗ đăng','Hướng thử nghiệm'],...ranked.map(r=>[fields.area[1][r.i],r.seeking,r.slots,r.gap,action(r)]))
 const scale=Math.max(1,...ranked.flatMap(r=>[r.seeking,r.slots]))
 const group=(title,items)=>!items.length?'':'<h4>'+title+'</h4>'+items.map(r=>'<button type="button" data-market="'+r.i+'"><span><b>'+esc(fields.area[1][r.i])+'</b><small>'+r.seeking+' người tìm · '+r.slots+' chỗ đăng</small></span><span class="mkBars" aria-hidden="true"><i style="width:'+100*r.seeking/scale+'%"></i><i style="width:'+100*r.slots/scale+'%"></i></span><strong>'+(r.gap>0?'+':'')+r.gap+'</strong></button>').join('')
 return '<section class="mkBalance"><h3>Nên tìm thêm phòng ở đâu?</h3><p>Trong 14 ngày gần nhất · Xếp theo chênh lệch giữa người cùng tìm phòng và số chỗ đã đăng.</p><div class="mkTotals">'+['Người tìm','Chỗ đăng','Cần xác nhận'].map((s,i)=>'<span><b>'+totals[i]+'</b>'+s+'</span>').join('')+'</div>'+
 (ranked.length?group('Mời thêm chủ phòng',ranked.filter(r=>r.gap>0).slice(0,3))+group('Tiếp cận người tìm phòng',ranked.filter(r=>r.gap<0).slice(0,3))+(!ranked.some(r=>r.gap)?'<p>Số người tìm và số chỗ đăng bằng nhau ở các khu vực có dữ liệu.</p>':''):'<p>Chưa có người tìm hoặc chỗ đăng đã xác nhận.</p>')+
 '<p>Tối đa 3 khu vực mỗi nhóm. Chọn một dòng để xem bản đồ. Chênh lệch chưa xét giá, thời điểm dọn vào hay độ phù hợp. Hồ sơ cần xác nhận được tính riêng.</p></section>'
}


function hnPanel(f,csv){
 if(!f.districts)return ''
 const rows=f.districts.map((r,i)=>({...r,i})).sort((a,b)=>b.seeking-a.seeking||b.current-a.current||b.slots-a.slots||b.stale-a.stale)
 const first=rows[0]
 csv.push(['Hà Nội • nhu cầu xác nhận 14 ngày'],['Khu vực','Xác nhận','Cùng tìm','Có phòng','Chỗ đã đăng','Chưa xác nhận gần đây','Ngân sách phổ biến','Đăng ký trong kỳ','Đã ở chung','Tỷ lệ'],...rows.map(r=>[fields.area[1][r.i],r.current,r.seeking,r.hosts,r.slots,r.stale,hnTop(r),r.signups,r.moved,pct(r.moved,r.signups)]))
 return sharedJourney(f,csv)+finance53(csv)+partnerPanel(csv)+opsPanel(f,csv)+introResults(f,csv)+outcomePanel(f,csv)+marketPanel(rows,csv)+'<div class="hnDemand"><h3>Nhu cầu ở ghép tại Hà Nội</h3><p>Vị trí tương đối · Mỗi số là số hồ sơ cùng tìm phòng đã xác nhận trong 14 ngày. Chọn một điểm để xem khu vực.</p><div class="hnLayout"><div class="hnMap"><svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M10 -5 Q28 24 55 34 T80 105" stroke="#a5d9e8" stroke-width="5" fill="none"/><ellipse cx="44" cy="36" rx="7" ry="6" fill="#a5d9e8"/></svg>'+
 hnPoints.map(([x,y],i)=>{const r=f.districts[i],label=esc(fields.area[1][i])+' · '+r.seeking;return '<button type="button" data-hn="'+i+'" style="left:'+x+'%;top:'+y+'%" aria-label="'+label+'" title="'+label+'" aria-pressed="'+(i===first.i)+'" data-live="'+!!r.seeking+'">'+r.seeking+'</button>'}).join('')+'</div><div><select aria-label="Khu vực Hà Nội">'+rows.map(r=>'<option value="'+r.i+'">'+esc(fields.area[1][r.i])+' · '+r.seeking+' cùng tìm</option>').join('')+'</select><div class="hnInfo" aria-live="polite">'+hnDetail(first,first.i)+'</div></div></div><p>Hồ sơ tính theo khu vực mong muốn, chỗ trống theo nơi đăng phòng. Chỉ xét hồ sơ hiển thị ngoài quản trị. Tỷ lệ ở chung tính riêng theo nhóm đăng ký trong kỳ, dựa trên xác nhận hai phía. Chênh lệch chỉ gợi ý hướng tiếp cận.</p></div>'
}
function bindHn(){
 const root=view.querySelector('.hnDemand')
 if(!root)return
 const pick=root.querySelector('select')
 const show=i=>{
  pick.value=i
  root.querySelectorAll('[data-hn]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.hn===i)))
  root.querySelector('.hnInfo').innerHTML=hnDetail(D.usage.sourceTotal.focus.districts[i],i)
 }
 pick.onchange=()=>show(pick.value)
 view.querySelectorAll('[data-market]').forEach(b=>b.onclick=()=>{
  show(b.dataset.market)
  pick.focus({preventScroll:true})
  pick.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
 })
 root.querySelectorAll('[data-hn]').forEach(b=>b.onclick=()=>show(b.dataset.hn))
}

function bindHundred(){
 bindPartners()
 bindHn()
 const timing=view.querySelector('.rmDur select')
 if(timing)timing.onchange=()=>{
  const f=D.usage.sourceTotal.focus
  view.querySelector('.rmTimes').innerHTML=durationRows(timing.value?f.by[timing.value]:f.all)
 }
 const el=view.querySelector('.fhCols select')
 if(el)el.onchange=()=>view.querySelector('.fhStops').innerHTML=fhStops(el.value?D.usage.sourceTotal.focus.by[el.value]:D.usage.sourceTotal.focus.all)
}
function moveByCampaign(f,dates,csv){
 if(!f.all.path)return ''
 const labels=['Kết nối','Trò chuyện','Hẹn xem','Đã xem','Ở chung']
 csv.push(['Kết quả ở ghép theo ngày đăng ký • trạng thái hiện tại'],['Nguồn','Đăng ký',...labels.map(k=>'Cặp • '+k),'Tài khoản ở chung','Tỷ lệ trên đăng ký',...(D.spend?['Chi phí / cặp ở chung (đồng)']:[])])
 const html=Object.entries({all:f.all,...f.by}).map(([c,r])=>{
  const name=campaignLabels[c]||'Tất cả nguồn',rate=pct(r.moved,r.n)
  const amounts=dates.map(day=>D.spend?.[day]?.amounts[c])
  const price=c!=='all'&&dates.length&&r.path[4]&&amounts.every(Number.isFinite)?Math.round(amounts.reduce((n,x)=>n+x,0)/r.path[4]):null
  csv.push([name,r.n,...r.path,r.moved,rate,...(D.spend?[price??'']:[])])
  return '<article><div><b>'+name+'</b><span>'+r.moved+' / '+r.n+' tài khoản ở chung · '+rate+'</span></div><dl>'+labels.map((label,i)=>'<div><dt>'+label+'</dt><dd>'+r.path[i]+'</dd></div>').join('')+'</dl>'+(D.spend&&c!=='all'?'<small>Chi phí mỗi cặp ở chung · '+(price==null?'—':price.toLocaleString('vi-VN')+' ₫')+'</small>':'')+'</article>'
 }).join('')
 return '<section class="rmMoveChannels"><h3>Từ kết nối đến ở chung</h3><p>Mỗi mốc đếm cặp riêng biệt có ít nhất một người đăng ký trong kỳ. Trò chuyện cần tin nhắn từ hai phía. Hẹn xem, đã xem và ở chung cần cả hai xác nhận.</p>'+html+'<p>Một cặp có thể thuộc hai kênh. Tổng tính một lần, gồm cả nguồn khác. Tỷ lệ tính theo số tài khoản đăng ký đã xác nhận ở chung với ít nhất một người. Loại tài khoản quản trị nhận diện được.</p></section>'
}

function firstHundred(){
 const f=D.usage?.sourceTotal?.focus
 if(!f)return {html:'',csv:[]}
 const {registered,limit}=D.usage.journey,slots=Math.max(0,limit-registered),gap=Math.max(0,100-f.active),blocked=Math.max(0,100-(limit-f.staff))
 const diff=f.recent-f.previous,pace=f.recent/7
 const dates=Object.keys(D.traffic.campaignDays||{}).sort(),codes=Object.keys(campaignLabels)
 const eta=!gap?'Đã đạt mục tiêu':blocked?'Thiếu '+blocked+' chỗ do giới hạn tài khoản':!pace?'Chưa đủ tốc độ để dự báo':'Dự kiến khoảng '+dt(adminDate(D.s.now+Math.ceil(gap/pace)*86400000))
 const csv=[['Mục tiêu 100 • hiện tại'],['Hoạt động đủ hồ sơ','Còn thiếu','Quản trị','Chỗ trống','Mới 7 ngày đủ','7 ngày trước','Điều kiện'],[f.active,gap,f.staff,slots,f.recent,f.previous,eta],['Tình trạng nhóm đăng ký trong kỳ'],['Kênh','Đăng ký','Chưa đủ 48 giờ',...fhLabels,'Thiếu nhu cầu phòng','Thiếu giới thiệu','Thiếu tình huống']]
 for(const [key,r] of Object.entries({all:f.all,...f.by}))csv.push([campaignLabels[key]||'Tất cả',r.n,r.waiting,...r.steps,...r.missing])
 const money=n=>n==null?'—':Math.round(n).toLocaleString('vi-VN')+' ₫'
 const rows=codes.map(c=>{
  const r=f.by[c],costs=dates.map(d=>D.spend?.[d]?.amounts[c])
  const valid=!!D.spend&&dates.length&&costs.every(Number.isFinite),cost=valid?costs.reduce((a,b)=>a+b,0):null
  const unit=valid&&r.paired?cost/r.paired:null
  const rate=r.n?r.paired/r.n:0
  const hint=r.n<10?'Ít đăng ký':r.ready/r.n<.5?'Cải thiện hồ sơ':r.paired<3?'Tăng kết nối':!valid&&D.spend?'Thiếu chi phí':'Đủ mẫu'
  return {c,r,rate,unit,hint}
 })
 const picks=rows.filter(x=>x.hint==='Đủ mẫu').sort((a,b)=>(a.unit??0)-(b.unit??0)||b.rate-a.rate||b.r.paired-a.r.paired)
 const best=picks[0],winners=picks.filter(x=>x.unit===best.unit&&x.rate===best.rate&&x.r.paired===best.r.paired)
 const advice=picks.length<2?'Chờ ít nhất hai kênh đủ điều kiện để so sánh.':winners.length>1?'Các kênh dẫn đầu đang ngang nhau. Tiếp tục thử nghiệm.':'Ưu tiên thử '+campaignLabels[best.c]+' · '+(best.unit==null?pct(best.r.paired,best.r.n)+' đăng ký có kết nối':money(best.unit)+' cho mỗi tài khoản đạt chuẩn có kết nối')+'.'
 csv.push(['So sánh chiến dịch',advice],['Kênh','Đăng ký','Đạt chuẩn','Có kết nối','Tỷ lệ trên đăng ký',...(D.spend?['Đồng / tài khoản đạt chuẩn có kết nối']:[]),'Gợi ý'])
 const list=rows.map(({c,r,hint,unit})=>{
  csv.push([campaignLabels[c],r.n,r.ready,r.paired,pct(r.paired,r.n),...(D.spend?[unit==null?'':Math.round(unit)]:[]),hint])
  return '<article><div><b>'+campaignLabels[c]+'</b><span>'+hint+'</span></div><div>'+r.n+' đăng ký · '+r.ready+' đạt chuẩn · '+r.paired+' kết nối</div><div><strong>'+pct(r.paired,r.n)+'</strong>'+(D.spend?'<span>'+money(unit)+' / người đã kết nối</span>':'')+'</div></article>'
 }).join('')
 const html='<section class="fhTarget"><div class="fhHero"><div><small>MỤC TIÊU CỘNG ĐỒNG</small><h2>'+f.active+' <span>/ 100</span></h2><b>Tài khoản hoạt động đủ hồ sơ</b><progress aria-label="Tiến độ" value="'+Math.min(f.active,100)+'" max="100"></progress><div>Còn thiếu '+gap+' · Còn '+slots+' chỗ đăng ký</div></div><div><small>7 NGÀY ĐÃ QUA</small><h3>'+f.recent+' đăng ký đạt chuẩn</h3><div>'+(diff>0?'+':'')+diff+' so với 7 ngày trước · '+pace.toLocaleString('vi-VN',{maximumFractionDigits:1})+' / ngày</div><b>'+eta+'</b></div></div>'+
 '<details><summary>Cách tính tiến độ và dự báo</summary><p>Hồ sơ hiển thị, có nhu cầu phòng, giới thiệu và ít nhất 3 câu trả lời tình huống, hoạt động trong 30 ngày. Đã loại '+f.staff+' tài khoản có dấu hiệu quản trị. Chưa xác minh danh tính hoặc loại được mọi tài khoản thử. Dự báo giả định giữ tốc độ đăng ký đạt chuẩn tuần qua và không mất người hoạt động. Giới hạn hiện tại là '+limit+' tài khoản.</p></details>'+
 '<div class="fhRange">Đăng ký từ '+dt(D.s.from)+' đến '+dt(D.s.today)+' · Trạng thái hiện tại</div><div class="fhCols"><div><h3>Hiệu quả chiến dịch</h3><div class="fhTip">'+advice+'</div><div class="fhCards">'+list+'</div><p>Tỷ lệ tính trên đăng ký ngoài quản trị. Chỉ so sánh kênh có từ 10 đăng ký, ít nhất 50% đạt chuẩn và 3 tài khoản đạt chuẩn kết nối với thành viên khác. '+(D.spend?'Ưu tiên chi phí thấp khi nhập đủ cả kỳ, sau đó xét tỷ lệ kết nối.':'Ưu tiên tỷ lệ kết nối cao.')+'</p></div>'+
 '<div><h3>Người dùng dừng ở đâu?</h3><select aria-label="Lọc điểm dừng theo chiến dịch"><option value="">Tất cả nguồn</option>'+codes.map(c=>'<option value="'+c+'">'+campaignLabels[c]+'</option>').join('')+'</select><div class="fhStops" aria-live="polite">'+fhStops(f.all)+'</div><p>Mỗi tài khoản được tính ở một trạng thái. Chưa hoàn tất sau 48 giờ chưa đủ để kết luận đã rời đi.</p></div></div>'+hnPanel(f,csv)+durationPanel(f,csv)+moveByCampaign(f,dates,csv)+'</section>'
 return {html,csv}
}

function growthBrief(){
 const dates=Object.keys(D.traffic.campaignDays||{}).sort(),all=D.usage?.sourceTotal?.days
 if(!dates.length||!all)return {html:'',csv:[]}
 const today=adminDate(D.s.now||Date.now()),day=growthDay=dates.includes(growthDay)?growthDay:dates.at(-1)
 const codes=Object.keys(campaignLabels),journey=D.usage.journey,a=D.traffic.insights||{},groups=D.usage.campaigns
 const metric=(d,k)=>all[d]?.[k]||0
 const n=metric(day,'joined'),before=dates.indexOf(day)-1,diff=before<0?null:n-metric(dates[before],'joined')
 const cards=[['Đăng ký mới',n,diff==null?'Đầu kỳ':(diff>0?'+':'')+diff+' so với hôm trước'],['Đủ hồ sơ',metric(day,'complete'),pct(metric(day,'complete'),n)+' trong nhóm mới'],['Đã kết nối',metric(day,'connected'),'Trong nhóm mới'],['Tài khoản hiện có',journey.registered+' / '+journey.limit,'Còn '+Math.max(0,journey.limit-journey.registered)+' chỗ']]
 const csv=[['Tăng trưởng theo ngày đăng ký • trạng thái hiện tại'],['Ngày','Tài khoản','Đủ hồ sơ','Đã kết nối','Đã nhắn tin','Đã ở chung'],...dates.map(d=>[d,...['joined','complete','connected','chat','live'].map(k=>metric(d,k))])]
 const alerts=[],money=v=>v==null?'—':v.toLocaleString('vi-VN')+' ₫',spend=D.spend
 const costs=[],labels=['Tổng chi','Mỗi đăng ký','Mỗi hồ sơ đủ','Mỗi cặp ở chung']
 for(const c of codes){
  const label=campaignLabels[c],g=groups?.[c],get=k=>a['camp_'+c+'_'+k]||0
  const j=get('joined'),v=j+get('left'),s=get('starts')
  if(v>=20&&j/v<.1)alerts.push([label,j+'/'+v+' phiên có đăng ký. Kiểm tra lời mời và nội dung trang đích.'])
  if(s>=10&&j/s<.4)alerts.push([label,j+' đăng ký trên '+s+' phiên mở biểu mẫu. Thử lại luồng đăng ký trên điện thoại.'])
  if(g?.joined>=5&&g.complete/g.joined<.5)alerts.push([label,g.complete+'/'+g.joined+' tài khoản mới đủ hồ sơ. Rà soát bước nhập thông tin còn thiếu.'])
  if(spend){
   const values=dates.map(d=>spend[d]?.amounts[c]).filter(Number.isFinite),missing=dates.length-values.length
   const total=missing?null:values.reduce((x,y)=>x+y,0)
   costs.push([label,missing,total,...['joined','complete','pairs'].map(k=>total!=null&&g?.[k]?Math.round(total/g[k]):null)])
  }
 }
 const range=dt(dates[0])+' – '+dt(dates.at(-1))
 csv.push(['Cảnh báo trong kỳ',range],...alerts)
 if(spend)csv.push(['Chi phí trong kỳ (VND)'],['Chiến dịch','Ngày thiếu',...labels],...costs.map(row=>row.map(v=>v??'')),['Ngày chi',...codes.map(c=>campaignLabels[c])],...dates.map(d=>[d,...codes.map(c=>spend[d]?.amounts[c]??'')]))
 const editor=spend&&day<=today&&day>=adminDate((D.s.now||Date.now())-59*86400000)?'<details class="gxEditor"><summary>Nhập chi phí ngày '+dt(day)+'</summary><form><p>Nhập số đồng đã chi. Ghi 0 nếu miễn phí, để trống nếu chưa biết.</p><div class="gxGrid">'+codes.map(c=>'<label>'+campaignLabels[c]+'<input name="'+c+'" type="number" min="0" max="1000000000" step="1" inputmode="numeric" placeholder="Chưa nhập" value="'+(spend[day]?.amounts[c]??'')+'"></label>').join('')+'</div><button>Lưu chi phí</button><output role="status"></output></form></details>':''
 const table=spend?'<h3>Chi phí theo chiến dịch</h3><div class="gxCosts">'+costs.map(([label,missing,...values])=>'<article><strong>'+label+'</strong>'+values.map((v,i)=>'<div><span>'+labels[i]+'</span><b>'+(missing&&!i?'Thiếu '+missing+' ngày':money(v))+'</b></div>').join('')+'</article>').join('')+'</div><p>Chỉ tính khi đủ chi phí cả kỳ và có kết quả tương ứng. Một cặp có thể thuộc hai chiến dịch. Không cộng số cặp giữa các kênh.</p>':spend===null?'<p>Chưa tải được chi phí. Hãy làm mới báo cáo.</p>':''
 return {csv,html:'<section class="gx"><header><div><small>ROOMMATEMATCH  /  HÀ NỘI</small><h2>Tăng trưởng trong ngày</h2></div><select aria-label="Ngày báo cáo">'+dates.slice().reverse().map(d=>'<option value="'+d+'" '+(d===day?'selected':'')+'>'+dt(d)+(d===today?' · Tạm tính':'')+'</option>').join('')+'</select></header><div class="gxGrid">'+cards.map(([label,v,sub])=>'<article>'+label+'<strong>'+v+'</strong><span>'+sub+'</span></article>').join('')+'</div><p>Hồ sơ và kết nối tính đến hiện tại của nhóm đăng ký ngày '+dt(day)+'. Chỉ tiêu tính theo tài khoản.</p>'+editor+'<div class="gxPeriod"><small>TOÀN KỲ  /  '+range+'</small><h3>Cảnh báo chuyển đổi</h3>'+(alerts.map(([label,msg])=>'<div class="gxAlert"><b>'+label+'</b> '+msg+'</div>').join('')||'<p>Chưa có cảnh báo đủ mẫu trong kỳ.</p>')+'<p>Ngưỡng theo dõi • Đăng ký dưới 10% từ 20 phiên đã chốt, dưới 40% từ 10 phiên mở biểu mẫu hoặc hoàn thiện hồ sơ dưới 50% từ 5 tài khoản.</p>'+table+'</div></section>'}
}
function bindBrief(){
 const root=view.querySelector('.gx')
 if(!root)return
 const select=root.querySelector('select'),form=root.querySelector('form')
 let dirty=false
 select.onchange=()=>{
  if(dirty&&!confirm('Bỏ chi phí chưa lưu để chuyển ngày?')){select.value=growthDay;return}
  growthDay=select.value
  render()
 }
 if(!form)return
 form.oninput=()=>dirty=true
 const day=growthDay,state=D,prior=D.spend[day]
 form.onsubmit=async e=>{
  e.preventDefault()
  const amounts=Object.fromEntries([...new FormData(form)].map(([c,v])=>[c,v===''?null:Number(v)]))
  if(Object.keys(amounts).some(c=>amounts[c]==null&&prior?.amounts[c]!=null)&&!confirm('Xóa các khoản đã nhập ở những ô đang để trống?'))return
  const output=form.querySelector('output'),button=form.querySelector('button')
  button.disabled=select.disabled=true
  output.textContent='Đang lưu…'
  try{
   const {entry}=await api('campaignCost',{day,version:prior?.version??0,amounts})
   if(state!==D)return
   D.spend[day]=entry
   render()
   const panel=view.querySelector('.gxEditor')
   if(panel){panel.open=true;panel.querySelector('output').textContent='Đã lưu chi phí.'}
  }catch(err){output.textContent=err.message}
  finally{button.disabled=select.disabled=false}
 }
}

function trafficPanel(compact){
 const t=D.traffic
 if(!Array.isArray(t?.rows))return card('Lượt truy cập','<p>Chưa tải được thống kê. Hãy thử Làm mới.</p>')
 const old=t.rows.filter(r=>r.opens)
 const archive=t.history||old
 const totalOld=list=>list.reduce((n,r)=>n+r.opens,0)
 const rows=(t.sessions||[]).filter(r=>r.sessions||r.internal)
 const sum=k=>rows.reduce((a,r)=>a+(r[k]||0),0)
 const n=sum('sessions'),g=sum('guests'),back=sum('today')+sum('week')+sum('month')
 const summary=tiles([['Phiên truy cập',n,sum('opens')+' lượt mở · '+sum('mobile')+' phiên màn hình nhỏ'],['Chưa đăng nhập lúc đầu',g,(n-g)+' phiên đã đăng nhập'],['Phiên khách quay lại',back,'Đã ghé trong 30 ngày'],['Đăng ký trong phiên',sum('joined'),g?pct(sum('joined'),g)+' trên số phiên khách':'Chưa có phiên khách']])
 const info='<p class="hint">Chỉ tính phiên đồng ý thống kê'+(t.sessionSince?' từ '+time(t.sessionSince):'')+'. Một người có thể có nhiều phiên. Lượt cũ trong kỳ · '+totalOld(old)+' lượt mở, được giữ riêng.</p>'
 if(compact)return '<button class="trafficLink" data-tab="7">Chi tiết lượt truy cập</button>'+summary+info
 const head=['Ngày bắt đầu','Phiên','Lượt mở','Khách','Đã đăng nhập','Chưa thấy trong 30 ngày','Dưới 24 giờ','1 đến dưới 7 ngày','7 đến dưới 30 ngày','Không rõ','Đăng nhập lại','Mở đăng ký','Đăng ký xong','Tỷ lệ đăng ký','Có bấm','Lượt bấm','Màn hình nhỏ','Đã loại']
 const values=r=>[r.sessions,r.opens,r.guests,r.sessions-r.guests,r.first,r.today,r.week,r.month,r.unknown,r.logins,r.starts,r.joined,pct(r.joined,r.guests),r.engaged,r.clicks,r.mobile,r.internal]
 const daily=rows.map(r=>[dt(r.date),...values(r)]).reverse()
 const totals=Object.fromEntries(Object.keys(rows[0]||{}).filter(k=>k!=='date').map(k=>[k,sum(k)]))
 const legacyHead=['Ngày mở','Lượt mở cũ','Chưa đăng nhập','Đã đăng nhập','Mở đăng ký','Đăng ký xong','Lượt bấm','Có bấm','Màn hình nhỏ']
 const legacy=archive.map(r=>[dt(r.date),r.opens,r.guests,r.opens-r.guests,r.starts,r.joined,r.clicks,r.engaged,r.mobile])
 exportRows=[head,...daily,...(rows.length?[['Tổng kỳ',...values(totals)]]:[]),...(legacy.length?[['Lịch sử còn lưu (tối đa 60 ngày), chưa lọc nội bộ'],legacyHead,...legacy]:[])]
 const device='<p id="deviceStatus" role="status"></p><button type="button" id="deviceExclude">Loại trừ trình duyệt này</button>'
 const history=card('Lịch sử lượt mở trước khi đổi cách đếm','<p><b>'+totalOld(old)+' lượt trong kỳ</b> · '+totalOld(archive)+' lượt còn lưu trong tối đa 60 ngày.</p><p>Mỗi lần tải lại từng được tính riêng và có thể gồm lượt nội bộ. Không cộng vào phiên mới.</p>'+(legacy.length?'<details><summary>Xem tất cả ngày còn lưu</summary>'+table(legacyHead,legacy)+'</details>':'<p>Không có lượt cũ trong dữ liệu trả về. Có thể đối chiếu với bản sao báo cáo trước đây.</p>'))
 const channel=channelReport(t.insights)
 const campaign=campaignReport(t.insights,D.usage?.campaigns,t)
 const brief=growthBrief(),goalPanel=firstHundred()
 exportRows.push(...goalPanel.csv)
 exportRows.push(...channel.csv,...campaign.csv,...brief.csv)
 return goalPanel.html+history+summary+info+brief.html+campaign.html+channel.html+guestInsights(t.insights)+'<div class="grid">'+card('Lần ghé trước của khách',bars([['Chưa thấy trong 30 ngày',sum('first')],['Dưới 24 giờ',sum('today')],['1 đến dưới 7 ngày',sum('week')],['7 đến dưới 30 ngày',sum('month')],['Chưa xác định',sum('unknown')]])+'<p>So với lần hoạt động trước trên cùng trình duyệt. Đổi thiết bị, xóa dữ liệu hoặc mở riêng tư có thể khiến khách cũ trông như mới.</p>')+
 card('Kết quả của phiên khách',bars([['Tạo tài khoản',sum('joined')],['Vào tài khoản đã có',sum('logins')],['Chưa đăng nhập hay đăng ký',g-sum('joined')-sum('logins')]])+'<p>'+sum('starts')+' phiên mở biểu mẫu đăng ký. Dùng Tổng quan để xem số tài khoản thực tế.</p>')+'</div>'+
 card('Lượt nội bộ',device+'<p>'+sum('internal')+' phiên đã được rút khỏi thống kê trong kỳ. Lượt bị chặn ngay từ đầu không gửi dữ liệu. Thiết lập áp dụng cả sau đăng xuất, riêng cho từng trình duyệt.</p>')+
 card('Chi tiết theo ngày', (daily.length?table(head,daily):'<p>Chưa có phiên theo cách đo mới trong kỳ.</p>')+'<p>Phiên tính theo ngày bắt đầu ở Việt Nam. Tải lại trang trong 30 phút được gộp nếu trình duyệt cho phép lưu. Phiên kết thúc sau 30 phút không hoạt động hoặc tối đa 23 giờ. Số liệu có thể thiếu khi mất mạng và không xác minh được danh tính khách ẩn danh.</p>')
}
function deviceControls(){
 const status=document.querySelector('#deviceStatus'),btn=document.querySelector('#deviceExclude')
 if(!btn)return
 try{
  const excluded=localStorage.getItem('rm:internal')==='1'
  status.textContent=excluded?'Trình duyệt này đang được loại trừ.':'Chưa lưu loại trừ trên trình duyệt này.'
  btn.hidden=excluded
  btn.onclick=()=>{
   try{
    localStorage.setItem('rm:internal','1')
    localStorage.removeItem('rm:traffic-last:v2')
    deviceControls()
   }catch{status.textContent='Không lưu được tùy chọn trên thiết bị này.'}
  }
 }catch{btn.hidden=true;status.textContent='Trình duyệt không cho phép lưu tùy chọn.'}
}
titles.push('Tăng trưởng')
symbols.push('M3 18L9 11L13 15L21 5M14 5H21V12')
// Cohorts are aggregated by local signup week on the server.
const featureNames={flash:'Yêu cầu Gemini Flash',room:'Cập nhật phòng',pairAnalysis:'Phân tích hai hồ sơ',moveIn:'Cập nhật tình trạng ở cùng',fitVote:'Phản hồi gợi ý',fitSort:'Chọn xếp theo phản hồi',ledger:'Thao tác sổ chi',search:'Tìm và lọc',profile:'Xem hồ sơ',save:'Lưu hoặc bỏ lưu',inbox:'Mở hộp thư',message:'Gửi tin nhắn',district:'Xem khu vực',map:'Mở bản đồ riêng',compare:'Đổi trường trên bản đồ',route:'Mở chỉ đường',living:'Mở trang Sống chung',house:'Thao tác việc nhà',agreement:'Gửi thỏa thuận',agree:'Duyệt thỏa thuận',bill:'Mở chia chi phí',assistant:'Trò chuyện với Homie AI'};
const actionLabels={invite:'Chủ động gửi lời mời',...featureNames}
let featureDay=1,featureMin=1,featureOrder='gap'
const deltaText=v=>v==null?'—':(v>0?'+':'')+v.toLocaleString('vi-VN')+' đpt'
function featureStats(set){
 return Object.entries(actionLabels).map(([key,name])=>{
   const [n,y]=set.by[key]||[0,0],m=set.n-n,z=set.y-y
   return {name,n,y,m,z,rate:n?y/n:null,gap:n&&m?Math.round(1000*(y/n-z/m))/10:null}
 })
}
const actionNote='Hành vi trong ngày đăng ký (D0). So sánh số tài khoản quay lại đúng ngày D+N với nhóm chưa ghi nhận hành vi đó. Kết quả mô tả mối liên hệ, chưa chứng minh nguyên nhân.'
function featureExport(){
 const sets=D.usage.featureReturn
 if(!sets)return []
 const m=D.usage.moveWindow
 return [...(D.usage.journey?[['Kết nối trong kỳ','Số cặp','Tổng cặp'],...outreach().map(r=>[...r,D.usage.outcomes.pairs])]:[]),...sourceExport(),...(m?[[ 'Xác nhận tự khai • cặp còn kết nối và hiển thị',m.from,m.until],['Cùng xác nhận trong 30 ngày',m.recent],['Tổng đang cùng xác nhận',m.total],['Trong đó chưa rõ ngày',m.unknown],['Chỉ một bên xác nhận',m.waiting]]:[]),[actionNote],['Mốc','Hành vi','Có • quay lại','Có • đủ hạn','Có • tỷ lệ','Chưa ghi nhận • quay lại','Chưa ghi nhận • đủ hạn','Chưa ghi nhận • tỷ lệ','Chênh lệch (điểm %)','Chưa đủ hạn'],
 ...sets.flatMap(s=>featureStats(s).map(r=>['D'+s.day,r.name,r.y,r.n,pct(r.y,r.n),r.z,r.m,pct(r.z,r.m),r.gap??'—',s.waiting]))]
}
const acquisition={friends:'Bạn bè',campus:'Nhóm trường',housing:'Nhóm tìm trọ',other:'Khác hoặc chưa rõ'}
function outreach(){
 const {journey:j,outcomes:o,sources}=D.usage
 if(!j)return []
 return [['Chưa nhắn',j.none],['Chỉ một bên nhắn',j.one],['Nhắn hai chiều',o.chat],['Đã hẹn xem phòng',j.planned],['Đã cùng xem phòng',j.visited],['Đã ở cùng',o.moved]]
}
const channelNames={...acquisition,facebook:'Facebook',zalo:'Zalo',messenger:'Messenger',unknown:'Chưa rõ nền tảng',all:'Toàn kỳ'}
const sourceMeasures={joined:'Đăng ký',complete:'Đủ hồ sơ',connected:'Kết nối',chat:'Nhắn hai chiều',plan:'Hẹn xem',visit:'Đã xem',live:'Ở chung'}
function sourceExport(){
 const {sources,platforms,sourceTotal}=D.usage
 if(!sources||!platforms||!sourceTotal)return []
 const groups=[['Loại lời mời',sources],['Nền tảng',platforms]]
 return [['Đăng ký từ',D.s.from,'đến',D.s.today,'Tình trạng lúc tải báo cáo'],...groups.flatMap(([title,rows])=>[
  [title,...Object.values(sourceMeasures),'Cặp ở chung liên quan','Đủ hồ sơ / đăng ký','Kết nối / đăng ký','Nhắn hai chiều / đăng ký','Hẹn / đăng ký','Đã xem / đăng ký','Ở chung / đăng ký','Ở chung / kết nối'],
  ...Object.entries({...rows,all:sourceTotal}).map(([k,r])=>[channelNames[k],...Object.keys(sourceMeasures).map(m=>r[m]),r.pairs,...Object.keys(sourceMeasures).slice(1).map(m=>pct(r[m],r.joined)),pct(r.live,r.connected)])
 ]),['Mỗi người tính một lần mỗi mốc. Một cặp có thể thuộc hai nguồn. Không cộng các dòng hoặc hai bảng. Ở chung do cả hai tự xác nhận.']]
}
function sourceBoard(){
 if(!D.usage.sources||!D.usage.platforms||!D.usage.sourceTotal)return ''
 return '<section class="acq"><div class="acTop"><small>HÀ NỘI · NGƯỜI ĐĂNG KÝ TRONG KỲ</small><h3>Hiệu quả từng nguồn</h3><p>'+D.s.from+' – '+D.s.today+' · Xem tình trạng hiện tại của những người đăng ký trong khoảng này.</p><div class="acKpi"></div></div>'+
 '<div class="acTools"><label>So sánh theo<select id="bySource"><option value="sources">Loại lời mời</option><option value="platforms">Nền tảng chia sẻ</option></select></label><label>Xếp theo<select id="byOutcome"><option value="live">Số người ở chung</option><option value="joined">Số đăng ký</option><option value="complete">Số hồ sơ đủ</option><option value="connected">Số người kết nối</option><option value="ratio">Tỷ lệ ở chung / đăng ký</option></select></label></div>'+
 '<div id="acResult" aria-live="polite"></div><details class="acNote"><summary>Cách tính và giới hạn</summary><p>Đủ hồ sơ gồm tình trạng phòng, giới thiệu và ít nhất 3 câu trả lời tình huống hợp lệ trên hồ sơ đang hiển thị. Kết nối tính khi hai người vẫn kết nối hợp lệ. Nhắn hai chiều dựa trên tin còn lưu từ lúc kết nối, hoặc toàn bộ tin còn lưu nếu thiếu ngày.</p><p>Hẹn, xem phòng và ở chung cần cả hai tự xác nhận. Các mốc độc lập. Mỗi tài khoản được tính tối đa một lần mỗi mốc, có thể với các bạn khác nhau. Một cặp khác nguồn xuất hiện ở cả hai dòng nhưng chỉ tính một lần trong tổng. Bạn cùng phòng có thể đăng ký ngoài kỳ.</p><p>Loại lời mời và nền tảng là hai cách phân nhóm cùng tập tài khoản. Nhãn do người chia sẻ chọn, có thể được chuyển tiếp. Tài khoản cũ hoặc thiếu đồng ý phân tích có thể chưa rõ nguồn. Dấu — nghĩa là chưa có mẫu số. Nhóm dưới 5 đăng ký được đánh dấu để tránh kết luận sớm.</p></details></section>'
}
function setupSources(){
 const root=view.querySelector('.acq')
 if(!root)return
 const by=root.querySelector('#bySource'),order=root.querySelector('#byOutcome'),total=D.usage.sourceTotal
 const draw=()=>{
  const rows=D.usage[by.value],unknown=rows.other||rows.unknown,known=total.joined-unknown.joined
  const score=r=>order.value==='ratio'?(r.joined?r.live/r.joined:-1):r[order.value]
  const flat=Object.entries(rows).sort((a,b)=>score(b[1])-score(a[1])||b[1].joined-a[1].joined)
  root.querySelector('.acKpi').innerHTML=[[total.joined,'Đăng ký'],[pct(known,total.joined),'Có nhãn nguồn'],[total.live,'Người ở chung'],[total.pairs,'Cặp riêng biệt']].map(([n,t])=>'<div><b>'+n+'</b>'+t+'</div>').join('')
  const tip=r=>{
    if(r.joined<5)return 'Chưa đủ 5 đăng ký để so sánh ổn định.'
    const gaps=[[r.joined-r.complete,'chưa hiển thị đủ hồ sơ. Thử nhắc điền nhu cầu, giới thiệu và 3 tình huống.'],[r.joined-r.connected,'chưa có kết nối hiện tại. Thử mời thêm người cùng khu vực, có nhu cầu bổ sung cho nhau.'],[r.connected-r.chat,'đã kết nối nhưng chưa ghi nhận nhắn hai chiều. Thử gợi ý câu mở đầu ngắn.']]
    const [n,msg]=gaps.sort((a,b)=>b[0]-a[0])[0]
    return n?n+' người '+msg:'Hãy theo dõi tiếp các mốc hẹn, xem phòng và xác nhận ở chung.'
  }
  const cell=(r,m)=>'<div><small>'+sourceMeasures[m]+'</small><b>'+r[m]+'</b>'+(m==='joined'?'':'<span>'+pct(r[m],r.joined)+'</span><i style="--v:'+(r.joined?100*r[m]/r.joined:0)+'%"></i>')+'</div>'
  const row=([k,r])=>'<article class="acRow"><div class="acLine"><strong>'+channelNames[k]+(r.joined>0&&r.joined<5?'<em>Mẫu nhỏ</em>':'')+'</strong>'+['joined','complete','connected','live'].map(m=>cell(r,m)).join('')+'</div>'+
   (r.joined?'<details><summary>'+r.pairs+' cặp ở chung · Xem các mốc</summary><div class="acSteps">'+['chat','plan','visit'].map(m=>cell(r,m)).join('')+'</div><p>Trong '+r.connected+' người có kết nối, '+r.live+' người cùng bạn xác nhận ở chung ('+pct(r.live,r.connected)+').</p><p>'+tip(r)+'</p></details>':'')+'</article>'
  const missing=total.joined-total.complete
  root.querySelector('#acResult').innerHTML='<p>Số người và tỷ lệ trên đăng ký của mỗi dòng. '+(total.joined?unknown.joined+' đăng ký chưa rõ nhãn.':'Chưa có đăng ký trong kỳ.')+'</p>'+
   '<div class="acLine acHeader"><b>Nguồn</b><b>Đăng ký</b><b>Đủ hồ sơ</b><b>Kết nối</b><b>Ở chung</b></div>'+flat.map(row).join('')+row(['all',total])+
   (total.joined?'<p class="acHelp">'+(missing?'Có '+missing+' tài khoản chưa hiển thị đủ hồ sơ. ':'')+(total.connected-total.chat)+' người đã kết nối nhưng chưa ghi nhận nhắn hai chiều. '+(unknown.joined?'Chọn nền tảng khi tạo lời mời hoặc poster để đo nguồn ở các lượt đăng ký mới.':'')+'</p>':'')
 }
 by.onchange=order.onchange=draw
 draw()
}


function outreachPanel(){
 const {journey:j,outcomes:o,sources}=D.usage
 if(!j)return ''
 const rows=outreach().map(([label,n])=>'<div><span>'+label+'</span><b>'+n+' / '+o.pairs+'</b><meter min="0" max="'+(o.pairs||1)+'" value="'+n+'" aria-label="'+label+'"></meter><strong>'+(o.pairs?pct(n,o.pairs):'—')+'</strong></div>')
 return nextActionPanel(j,o)+operatingPanel()+card('Từ kết nối đến ở cùng','<p>'+o.pairs+' cặp kết nối trong kỳ và còn kết nối. Mỗi tỷ lệ tính trên toàn bộ nhóm này.</p><div class="growRows"><h4>Trò chuyện</h4>'+rows.slice(0,3).join('')+'<h4>Hai người cùng xác nhận</h4>'+rows.slice(3).join('')+'</div><p>Tin nhắn dựa trên lịch sử còn lưu. Các mốc tự khai độc lập, có thể bỏ qua. Chưa xác nhận không có nghĩa là chưa gặp.</p>')+
 card('Sức chứa tài khoản','<p><b>Đã đăng ký '+(j.registered??(100-j.slots))+' / '+(j.limit||100)+' tài khoản</b> · Còn '+j.slots+' chỗ · '+(j.hostAccounts||0)+' tài khoản chủ trọ</p><progress style="width:100%;accent-color:#007263" aria-label="Tài khoản đã đăng ký" value="'+(j.registered??(100-j.slots))+'" max="'+(j.limit||100)+'"></progress>'+(j.slots<=(j.limit||100)*0.1?'<p role="status"><b>'+(j.slots?'Sắp đủ chỗ':'Đã tạm dừng nhận thêm tài khoản')+'</b>. Kiểm tra sao lưu, dung lượng và tốc độ máy chủ trước khi mở thêm chỗ.</p>':'')+(sources?'':'<p>Cần quyền xem lưu lượng truy cập để xem nguồn đăng ký.</p>'))
}
function movePanel(){
 const m=D.usage.moveWindow
 if(!m)return ''
 const fmt=d=>d.split('-').reverse().join('/')
 return card('Cặp xác nhận ở cùng trong 30 ngày qua',`<div class="moveWindow">
 <div><strong>${m.recent} cặp</strong><span>Hai bên cùng xác nhận từ ${fmt(m.from)} đến ${fmt(m.until)} · Giờ Hà Nội</span></div>
 <dl><dt>Cả hai đang xác nhận ở cùng</dt><dd>${m.total}</dd><dt>Trong đó, chưa rõ ngày xác nhận</dt><dd>${m.unknown}</dd><dt>Mới có một bên xác nhận</dt><dd>${m.waiting}</dd></dl></div>
 <p>Chỉ tính các cặp còn kết nối và hiển thị. Mỗi cặp tính một lần theo lần xác nhận chung gần nhất, kể cả khi đã kết nối từ trước. Cặp thiếu ngày được tách khỏi số liệu 30 ngày.</p>
 <p>Khoảng này luôn tính đến hôm nay, độc lập với bộ lọc. Đây là ngày xác nhận trên ứng dụng, có thể khác ngày dọn vào thực tế.</p>`)
}
function featurePanel(){
 if(!D.usage.featureReturn)return ''
 const o=D.usage.outcomes,g=D.growth
 const stat=(title,n,d,sub)=>'<div><span>'+title+'</span><b>'+n+' / '+d+'</b><small>'+pct(n,d)+' · '+sub+'</small></div>'
 return movePanel()+outreachPanel()+card('Từ hồ sơ đến ở cùng',`<div class="fxSteps">
 ${stat('Hồ sơ đủ 3 mục',g.complete,g.visible,'đang hiển thị')}
 ${stat('Nhắn tin hai chiều',o.chat,o.pairs,'cặp còn kết nối')}
 ${stat('Cùng xác nhận ở chung',o.moved,o.pairs,'cặp còn kết nối')}
 </div><p>Hồ sơ tính tại lúc tải. Hai chỉ số sau tính riêng trên các cặp kết nối trong kỳ và còn kết nối. Tin nhắn dựa trên lịch sử còn lưu. Việc ở chung do cả hai tự xác nhận, chưa được kiểm chứng độc lập.</p>`)+
 card('Giữ chân theo hành vi ngày đăng ký',`<div class="fxReport">
 <div class="fxControls">
 <label>Ngày quay lại<select name="fxDay">${D.usage.featureReturn.map(x=>'<option value="'+x.day+'">D'+x.day+' · Sau '+x.day+' ngày</option>').join('')}</select></label>
 <label>Sắp xếp<select name="fxOrder"><option value="gap">Chênh lệch tỷ lệ</option><option value="rate">Tỷ lệ quay lại</option><option value="y">Số người quay lại</option><option value="n">Số người dùng</option></select></label>
 <label>Tối thiểu mỗi nhóm<select name="fxMin"><option value="1">1 người</option><option value="5">5 người</option><option value="10">10 người</option><option value="30">30 người</option></select></label>
 </div><div class="fxLive" aria-live="polite"></div>
 <details><summary>Phương pháp và giới hạn</summary><p>${actionNote}</p>
 <p>Mốc ngày theo giờ Việt Nam. Chỉ xét người đăng ký trong kỳ và đã kết thúc ngày cần đo, kể cả khi ngày đó nằm sau kỳ. Một tài khoản có thể thuộc nhiều hàng, mỗi hàng chỉ đếm một lần. Nhóm chưa ghi nhận có thể bao gồm người dùng trước khi tính năng được đo. Người đăng ký muộn có ít thời gian hơn trong ngày đầu.</p>
 <p>Chênh lệch tính bằng tỷ lệ có hành vi trừ tỷ lệ chưa ghi nhận, theo điểm phần trăm (đpt). Tệp xuất chứa đủ năm mốc và mọi hành vi, kể cả khi lọc. Để kiểm tra tác động, hãy thử thay đổi một tính năng rồi so sánh các tuần có thời gian theo dõi tương đương.</p></details></div>`)
}
function setupFeatures(){
 const root=view.querySelector('.fxReport')
 if(!root)return
 const [day,order,min]=root.querySelectorAll('select'),live=root.querySelector('.fxLive')
 day.value=featureDay;order.value=featureOrder;min.value=featureMin
 function draw(){
   featureDay=+day.value;featureMin=+min.value;featureOrder=order.value
   const s=D.usage.featureReturn.find(x=>x.day===featureDay)
   const all=featureStats(s),rows=all.filter(r=>Math.min(r.n,r.m)>=featureMin)
   rows.sort((a,b)=>b[featureOrder]-a[featureOrder]||b.n-a.n)
   const summary='<p><b>D'+s.day+' · '+s.y+' / '+s.n+' người quay lại ('+pct(s.y,s.n)+')</b> · '+s.waiting+' chưa đủ hạn</p>'
   if(!s.n){live.innerHTML=summary+'<p>Chưa có người đủ thời gian theo dõi. Chọn mốc ngắn hơn hoặc mở rộng kỳ đăng ký.</p>';return}
   const line=(label,v,n)=>'<div class="fxLine"><span>'+label+'</span><div aria-hidden="true"><i style="width:'+100*v/n+'%"></i></div><b>'+v+'/'+n+' · '+pct(v,n)+'</b></div>'
   const item=r=>'<div class="fxItem"><div><strong>'+esc(r.name)+'</strong><b>'+deltaText(r.gap)+'</b></div>'+line('Có hành vi',r.y,r.n)+line('Chưa ghi nhận',r.z,r.m)+(Math.min(r.n,r.m)<10?'<small>Mẫu nhỏ · Có nhóm dưới 10 người</small>':'')+'</div>'
   const other=all.filter(r=>r.n&&Math.min(r.n,r.m)<featureMin)
   const missing=other.length?'<details><summary>Chưa đủ mẫu so sánh ('+other.length+')</summary>'+other.map(r=>'<p>'+esc(r.name)+' · '+r.y+'/'+r.n+' quay lại trong nhóm có hành vi, '+r.z+'/'+r.m+' trong nhóm còn lại.</p>').join('')+'</details>':''
   live.innerHTML=summary+'<p>So sánh từng hành vi riêng. Người có nhu cầu cao có thể vừa dùng nhiều tính năng vừa quay lại thường xuyên hơn.</p>'+
    (rows.length?rows.slice(0,5).map(item).join(''):'<p>Chưa đủ mẫu để xếp hạng. Thử giảm ngưỡng hoặc mở rộng kỳ đăng ký.</p>')+
    (rows.length>5?'<details><summary>Xem thêm '+(rows.length-5)+' hành vi</summary>'+rows.slice(5).map(item).join('')+'</details>':'')+missing
 }
 root.onchange=draw
 draw()
}

function weekRows(){
 const groups=D.usage?.signupWeeks
 if(!groups?.length)return []
 const out=[['Giữ chân theo tuần đăng ký • Thứ hai đến Chủ nhật • UTC+7'],
 ['Đầu tuần','Từ ngày','Đến ngày','Đăng ký','Nhóm','Mốc','Quay lại','Đủ hạn','Đang chờ','Tỷ lệ','Chênh lệch với tuần trước (điểm %)']]
 for(const [i,w] of groups.entries())for(const mode of ['each','same']){
   w[mode].forEach((r,j)=>{
     const prev=groups[i-1]?.[mode][j]
     out.push([w.monday,w.from,w.to,w.total,mode==='same'?'Cùng nhóm đủ 30 ngày':'Từng mốc','D'+r.day,r.returned,r.eligible,w.total-r.eligible,pct(r.returned,r.eligible),weekDelta(r,prev)??'—'])
   })
 }
 return out
}
function weekDelta(r,p){
 if(!r.eligible||!p?.eligible)return null
 return Math.round(1000*(r.returned/r.eligible-p.returned/p.eligible))/10
}
let weekMode='each',weekDay=7
function weekPanel(){
 if(!D.usage?.signupWeeks?.length)return ''
 return card('Giữ chân theo tuần đăng ký',`<div class="wkRet">
 <p>Thứ hai đến Chủ nhật theo giờ Việt Nam. Mỗi ô hiển thị tỷ lệ và số người quay lại đúng ngày trên số người đủ hạn.</p>
 <div class="wkTools"><label>Nhóm theo dõi<select name="weekMode"><option value="each">Đủ hạn từng mốc</option><option value="same">Cùng nhóm đủ 30 ngày</option></select></label>
 <label>Mốc so sánh<select name="weekDay">${[1,3,7,14,30].map(d=>'<option value="'+d+'">Ngày '+d+'</option>').join('')}</select></label>
 <button type="button" data-weeks>8 tuần gần nhất</button></div>
 <div class="wkCaption"></div><div class="wkMatrix"></div><div class="wkRead" role="status"></div>
 <details><summary>Cách đọc bảng và xuất số liệu</summary><p>Tính theo ngày đăng ký, chỉ xét các ngày hoạt động đã kết thúc, kể cả sau kỳ báo cáo. Mỗi tài khoản tính một lần tại mỗi mốc. Màu đậm hơn thể hiện tỷ lệ cao hơn. Dấu — là chưa có mẫu đủ hạn. 0% nghĩa là đã có người đủ hạn nhưng chưa ai quay lại.</p>
 <p>Tuần lẻ chỉ gồm các ngày nằm trong kỳ và có thể thiếu ngày đầu hoặc cuối tuần. Cột chênh lệch so với tuần liền trước trong bảng, theo điểm phần trăm. Mẫu nhỏ hoặc chưa đủ tuần có thể gây dao động mạnh. Tệp xuất gồm cả hai chế độ và đủ năm mốc.</p></details></div>`)
}
function setupWeeks(){
 const root=view.querySelector('.wkRet')
 if(!root)return
 const groups=D.usage.signupWeeks
 const [mode,day]=root.querySelectorAll('select')
 mode.value=weekMode;day.value=weekDay
 const matrix=root.querySelector('.wkMatrix'),read=root.querySelector('.wkRead')
 const fmt=d=>dt(d).slice(0,5)
 const range=w=>fmt(w.from)+' – '+fmt(w.to)
 const delta=n=>n==null?'—':(n>0?'+':'')+n.toLocaleString('vi-VN')+' đpt'
 let selected=groups.findLastIndex(w=>w[weekMode].some(r=>r.day===weekDay&&r.eligible))
 if(selected<0)selected=groups.length-1
 function detail(i,j){
   const w=groups[i],r=w[weekMode][j],prev=groups[i-1]?.[weekMode][j]
   selected=i
   for(const b of matrix.querySelectorAll('button'))b.setAttribute('aria-pressed',String(+b.dataset.i===i&&+b.dataset.j===j))
   const comparison=weekDelta(r,prev)
   read.innerHTML='<b>'+dt(w.from)+' – '+dt(w.to)+' · D'+r.day+'</b><p>'+
    (r.eligible?r.returned+' / '+r.eligible+' người quay lại ('+pct(r.returned,r.eligible)+'). ':w.total?'Chưa có ai đủ hạn. ':'Không có đăng ký. ')+
    (w.total-r.eligible)+' người đang chờ. '+(comparison==null?'Chưa thể so sánh với tuần trước.':'Tuần trước có '+prev.returned+'/'+prev.eligible+' người quay lại. Chênh lệch '+delta(comparison)+'.')+'</p>'+
    (r.eligible&&r.eligible<10?'<small>Mẫu dưới 10 người. Nên theo dõi thêm trước khi kết luận.</small>':'')
 }
 function draw(){
   weekMode=mode.value;weekDay=Number(day.value)
   const points=groups[0][weekMode],j=points.findIndex(r=>r.day===weekDay)
   root.querySelector('.wkCaption').textContent=dt(groups[0].from)+' – '+dt(groups.at(-1).to)+' · '+groups.reduce((a,g)=>a+g.total,0)+' đăng ký · Chọn ô để xem chi tiết. Nút 8 tuần đổi kỳ cho toàn báo cáo.'
   const rows=groups.map((w,i)=>{
     const change=weekDelta(w[weekMode][j],groups[i-1]?.[weekMode][j])
     const cells=w[weekMode].map((r,k)=>{
       const color=!r.eligible?'none':Math.min(4,Math.floor(5*r.returned/r.eligible))
       return '<td><button type="button" class="wkCell wkTone'+color+'" data-i="'+i+'" data-j="'+k+'" aria-label="'+dt(w.from)+' đến '+dt(w.to)+', D'+r.day+', '+r.returned+' trên '+r.eligible+' đủ hạn"><span>D'+r.day+'</span><b>'+pct(r.returned,r.eligible)+'</b><small>'+(r.eligible?r.returned+'/'+r.eligible:w.total?'Chờ':'Trống')+'</small></button></td>'
     }).join('')
     return '<tr><th scope="row">'+range(w)+'<small>'+w.total+' đăng ký'+(w.from!==w.monday||w.to!==w.sunday?' · Tuần lẻ':'')+'</small></th>'+cells+'<td class="wkChange"><span>D'+weekDay+' so với tuần trước </span>'+delta(change)+'</td></tr>'
   })
   matrix.innerHTML='<table aria-label="Giữ chân theo tuần, tuần mới nhất trước"><thead><tr><th>Tuần đăng ký</th>'+points.map(r=>'<th>D'+r.day+'</th>').join('')+'<th>Δ D'+weekDay+'</th></tr></thead><tbody>'+rows.reverse().join('')+'</tbody></table>'
   detail(selected,j)
 }
 mode.onchange=day.onchange=draw
 matrix.onclick=e=>{
   const b=e.target.closest('button[data-i]')
   if(!b)return
   const i=+b.dataset.i,k=+b.dataset.j
   selected=i
   if(+day.value!==groups[i][weekMode][k].day){
     day.value=groups[i][weekMode][k].day
     draw()
     matrix.querySelector('[aria-pressed=true]').focus({preventScroll:true})
   }else detail(i,k)
 }
 root.querySelector('[data-weeks]').onclick=async()=>{
   const today=adminDate(D.s.now),d=new Date(today),ago=49+(d.getUTCDay()+6)%7
   const from=[new Date(+d-ago*86400000).toISOString().slice(0,10),D.s.launch].sort().at(-1)
   await load({from,until:today})
   view.querySelector('.wkRet')?.scrollIntoView({block:'start'})
 }
 draw()
}

let retentionMode='each'
const retentionHead=['Mốc','Quay lại','Đủ thời gian','Chờ đủ hạn','Tỷ lệ']
function retentionRows(rows){
 return rows.map(r=>['Ngày '+r.day,r.returned,r.eligible,r.waiting,pct(r.returned,r.eligible)])
}
function retentionExport(){
 const g=D.growth
 if(!g?.cohorts)return []
 return [['Giữ chân đúng ngày • chỉ tính ngày đã kết thúc theo giờ Việt Nam'],['Từng mốc • người đăng ký trong kỳ, kể cả hoạt động sau kỳ'],retentionHead,...retentionRows(g.cohorts),
   ...(g.sameCohort?[['Cùng nhóm đủ 30 ngày • cột chờ tính theo ngày 30'],retentionHead,...retentionRows(g.sameCohort)]:[])]
}
function retentionPanel(){
 const {s,growth:g}=D
 if(!g?.cohorts)return ''
 const shift=n=>new Date(Date.parse(adminDate(s.now))+n*86400000).toISOString().slice(0,10)
 const until=shift(-31),from=[shift(-59),s.launch].sort().at(-1)
 const shortcut=from<=until?'<button type="button" data-mature>Chọn kỳ đã đủ 30 ngày</button>':''
 const choices=g.sameCohort?'<div class="rtTabs" role="group" aria-label="Nhóm đăng ký"><button type="button" data-rt="each">Từng mốc</button><button type="button" data-rt="same">Cùng nhóm đủ 30 ngày</button></div>':''
 return card('Tỷ lệ quay lại sau đăng ký','<div class="rtBox">'+choices+'<div class="rtLive" aria-live="polite"></div>'+
 '<details><summary>Cách tính và dữ liệu xuất</summary><p>Ngày đăng ký là ngày 0. Mỗi tài khoản còn trong hệ thống có thao tác được ghi nhận đúng ngày cần đo chỉ tính một lần, kể cả quản trị viên. Chỉ tính ngày đã kết thúc theo giờ Việt Nam. Có thể ghi nhận hoạt động sau ngày cuối kỳ đăng ký.</p>'+
 '<p>Từng mốc dùng tất cả tài khoản đủ hạn ở mốc đó. Cùng nhóm chỉ dùng những người đã đủ 30 ngày ở cả năm mốc. Tệp xuất gồm cả hai cách tính. Ví dụ, quay lại ngày 3 nhưng không quay lại ngày 7 chỉ được tính ở ngày 3 trong hai mốc này.</p></details>'+
 (shortcut?'<div class="rtAction">'+shortcut+'<small>Đổi kỳ của toàn báo cáo sang '+dt(from)+' – '+dt(until)+'.</small></div>':'')+'</div>')
}
function setupRetention(){
 const box=view.querySelector('.rtBox')
 if(!box)return
 const {growth:g,s}=D
 const buttons=box.querySelectorAll('[data-rt]')
 const live=box.querySelector('.rtLive')
 function draw(){
   const same=retentionMode==='same'&&g.sameCohort
   const rows=same?g.sameCohort:g.cohorts
   for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.rt===retentionMode))
   const total=rows[0].eligible+rows[0].waiting
   const subtitle=!total?'Chưa có tài khoản đăng ký trong kỳ này.':same?
     rows[0].eligible+' / '+total+' tài khoản đã đủ 30 ngày. '+rows[0].waiting+' tài khoản đang chờ.':
     total+' tài khoản đăng ký. Số người đủ hạn có thể khác nhau giữa các mốc.'
   const bars=rows.map(r=>{
     const rate=r.eligible?100*r.returned/r.eligible:0
     const label=r.eligible?pct(r.returned,r.eligible):'Chưa đủ mẫu'
     const detail=r.eligible?r.returned+' / '+r.eligible+' người':'Chưa có mẫu'
     return '<div class="rtLine"><b>Ngày '+r.day+'</b><div class="rtTrack'+(r.eligible?'':' rtEmpty')+'" aria-hidden="true"><i style="width:'+rate+'%"></i></div><strong>'+label+'</strong><small>'+detail+(same?'':' · Chờ '+r.waiting)+'</small></div>'
   }).join('')
   const note=rows.some(r=>r.eligible>0&&r.eligible<10)?'<p class="rtHint">Có mốc dưới 10 người đủ hạn. Hãy xem cả số người trước khi kết luận từ tỷ lệ.</p>':''
   const pending=rows.filter(r=>r.waiting&&!r.eligible&&r.available)
   const next=pending.length?'<p class="rtNext">Sớm nhất có số liệu '+pending.map(r=>'ngày '+r.day+' từ '+dt(r.available)).join(', ')+'.</p>':''
   live.innerHTML='<p>Đăng ký từ '+dt(s.from)+' đến '+dt(s.today)+' · '+subtitle+'</p>'+
     (total?'<div class="rtBars">'+bars+'</div>'+next+note:'<p>Thử mở rộng khoảng ngày đăng ký.</p>')
 }
 for(const b of buttons)b.onclick=()=>{retentionMode=b.dataset.rt;draw()}
 const mature=box.querySelector('[data-mature]')
 if(mature)mature.onclick=async()=>{
   const day=n=>new Date(Date.parse(adminDate(s.now))-n*86400000).toISOString().slice(0,10)
   await load({from:[day(59),s.launch].sort().at(-1),until:day(31)})
   view.querySelector('.rtBox')?.scrollIntoView({block:'center'})
 }
 draw()
}

function stayReport(rows){
 if(!rows?.length)return ''
 const names=['Không gian','Chi phí','Nếp sống','Kế hoạch','Khác hoặc bỏ qua']
 return '<section class="afterMove"><h2>Sau khi dọn vào</h2><p>Mỗi người tự trả lời. Mốc 7 ngày mở đến trước ngày 30. Mốc 30 ngày mở từ ngày 30. Tính từ lần cả hai xác nhận gần nhất.</p><div>'+rows.map(r=>
 '<article><b>SAU '+r.day+' NGÀY</b><strong>'+r.answers+' phản hồi</strong><small>'+r.eligible+' cặp đủ thời gian và còn thông tin</small>'+
 (r.answers<5?'<p>Cần ít nhất 5 phản hồi để hiển thị kết quả.</p>':
 '<strong>'+r.average.toLocaleString('vi-VN')+' / 5 điểm hài lòng</strong><progress aria-label="Điểm hài lòng" max="5" value="'+r.average+'"></progress><p>'+r.still+' / '+r.answers+' lượt cho biết vẫn ở chung. Có '+r.both+' cặp cùng trả lời vẫn ở chung.</p>'+
 (r.reasons?'<small>Lý do ngừng ở chung</small>'+r.reasons.map((n,i)=>'<p>'+names[i]+' · '+n+'</p>').join(''):'<small>Hiển thị lý do khi có ít nhất 5 lượt báo ngừng ở chung.</small>'))+
 '</article>').join('')+'</div><small>Chỉ tính các cặp còn kết nối hợp lệ, có ngày xác nhận và vẫn ở chung hoặc còn phản hồi tại mốc đó. Kết quả tự khai có thể thay đổi khi xóa phản hồi hoặc xác nhận lại. Số liệu độc lập với kỳ báo cáo.</small></section>'
}

function launchGoal(g){
 if(!Number.isInteger(g.registered))return ''
 const left=Math.max(0,g.limit-g.registered)
 const ready=g.activeComplete
 return '<section class="hundred"><div><small>HÀ NỘI · MỤC TIÊU 100</small><h2>'+ready+' / 100 hồ sơ hoạt động đủ thông tin</h2>'+
 '<progress aria-label="Hồ sơ hoạt động đủ thông tin" value="'+Math.min(100,ready)+'" max="100"></progress>'+
 '<p>Hồ sơ đang hiển thị, đủ 3 mục và có thao tác được ghi nhận trong 30 ngày qua. Đây là số tài khoản, chưa xác minh danh tính.</p></div>'+
 '<dl>'+[['Đã đăng ký',g.registered+' / '+g.limit],['Còn chỗ đăng ký',left],['Hiển thị đủ 3 mục',g.complete],['Đang hiển thị, cần bổ sung',g.visible-g.complete]].map(([k,n])=>'<div><dt>'+k+'</dt><dd>'+n+'</dd></div>').join('')+'</dl>'+
 '<div class="hundredAction">'+(left?'Ưu tiên mời người đang tìm phòng ở cùng khu vực. So sánh tỷ lệ hoàn thiện theo nguồn trong mục Hành vi.':'Đã hết chỗ đăng ký. Ưu tiên hỗ trợ người đã tham gia hoàn thiện hồ sơ và kết nối.')+'</div></section>'
}
const pathKeys=['all','chat','plan','visit','live']
const pathTitles=['Kết nối','Nhắn hai chiều','Hẹn xem phòng','Đã xem phòng','Ở chung']
function pathLevel(l){
 const p=l.path
 return p.live.count===2?4:p.visit.count===2?3:p.plan.count===2?2:p.sides===2?1:0
}
// Each optional milestone is independent. A later confirmation never fills in an earlier one.
function conversionData(group){
 const n=group.length
 const rows=pathKeys.map((key,i)=>{
   const members=group.filter(l=>pairMatches(l,key))
   const prev=i?group.filter(l=>pairMatches(l,pathKeys[i-1])):[]
   const shared=prev.filter(l=>pairMatches(l,key)).length
   const end=members.filter(l=>pathLevel(l)===i).length
   return {key,i,count:members.length,prev:prev.length,shared,end}
 })
 const max=Math.max(...rows.slice(0,4).map(r=>r.end))
 const peaks=rows.slice(0,4).filter(r=>max&&r.end===max)
 const missing=group.filter(l=>pathLevel(l)===4&&!pathKeys.slice(1,4).every(k=>pairMatches(l,k))).length
 const waiting=group.filter(l=>l.path.live.count===1).length
 return {rows,n,max,peaks,missing,waiting}
}
function conversionReport(data,ui){
 const {rows,n,max,peaks,missing,waiting}=data
 const far=ui.chart==='end'
 const rate=pct(rows[4].count,n)
 const heads=['Mốc','Số cặp đạt mốc','Tỷ lệ trên tổng','Cùng đạt mốc liền trước','Tổng đạt mốc liền trước','Tỷ lệ trong nhóm đạt mốc liền trước','Mốc xa nhất (cặp)','Tỷ trọng mốc xa nhất']
 const scope='Chỉ tính cặp còn kết nối theo tên và ngày kết nối đã lọc, tại thời điểm tải. Bộ lọc mốc chỉ áp dụng cho danh sách.'
 const definition='Nhắn hai chiều cần tin của cả hai. Hẹn, xem phòng và ở chung cần hai xác nhận. Tỷ lệ qua bước tính trên những cặp đạt mốc liền trước, không suy ra thứ tự thời gian.'
 const status='Mỗi cặp chỉ có một mốc xa nhất theo thứ tự trên biểu đồ. Chưa có mốc sau không có nghĩa là đã bỏ cuộc.'
 const report=[['Chuyển đổi của '+n+' cặp'],['Kỳ kết nối',ui.period==='all'?'Mọi thời điểm':D.s.from+' – '+D.s.today],['Lọc theo tên',ui.q?'Có':'Không'],[scope],[definition],[status],heads,...rows.map(r=>[pathTitles[r.i],r.count,pct(r.count,n),r.i?r.shared:'—',r.i?r.prev:'—',pct(r.shared,r.prev),r.end,pct(r.end,n)]),['Ở chung nhưng thiếu mốc trung gian',missing],['Một bên xác nhận ở chung',waiting]]
 if(!n)return {report,html:'<div class="cvEmpty" role="status"><strong>Chưa có cặp để phân tích</strong><p>Thử bỏ từ khóa hoặc chọn mọi thời điểm kết nối.</p></div>'}
 const focus=peaks.map(r=>pathTitles[r.i]).join(' · ')
 const tips=['cặp chưa nhắn hai chiều và chưa cùng xác nhận mốc nào khác.','cặp đã trò chuyện nhưng chưa cùng xác nhận lịch hẹn, buổi xem phòng hay việc ở chung.','cặp đã hẹn nhưng chưa cùng xác nhận đã xem phòng hoặc ở chung.','cặp đã xem phòng nhưng chưa cùng xác nhận ở chung.']
 const intro=!peaks.length?'Tất cả các cặp trong nhóm đều đã xác nhận ở chung.':peaks.length>1?'Mỗi mốc trên có '+max+' cặp chưa ghi nhận mốc nào xa hơn.':max+' '+tips[peaks[0].i]
 const toggle=(k,title)=>'<button type="button" data-chart="'+k+'" aria-pressed="'+(ui.chart===k)+'">'+title+'</button>'
 const chart=rows.map(r=>{
   const v=far?r.end:r.count,stage=far&&r.i!==4?'end'+r.i:r.key
   const tip=far?(r.i===4?'Cả hai xác nhận':'Chưa có mốc sau'):!r.i?'Toàn bộ nhóm':r.prev?r.shared+'/'+r.prev+' từ mốc trước · '+pct(r.shared,r.prev):'Chưa có cặp ở mốc trước'
   return '<button type="button" class="cvRow" data-path="'+stage+'" aria-pressed="'+(ui.stage===stage)+'">'+
     '<span class="cvName"><i>0'+(r.i+1)+'</i>'+pathTitles[r.i]+'</span><span class="cvValue">'+v+' cặp</span>'+
     '<span class="cvTrack"><i style="width:'+(100*v/n)+'%"></i></span><strong>'+pct(v,n)+'</strong><span class="cvRate">'+tip+'</span></button>'
 }).join('')
 const html='<div class="cvLead"><div><small>Tỷ lệ ở chung</small><strong>'+rate+'</strong><span>'+rows[4].count+' / '+n+' cặp cùng xác nhận</span></div><div><small>'+(peaks.length?'Mốc có nhiều cặp chưa đi tiếp nhất':'Đã hoàn thành')+'</small><b>'+(focus||'Ở chung')+'</b><span>'+intro+'</span>'+(peaks.length===1?'<button type="button" class="cvPeek" data-path="end'+peaks[0].i+'">Xem '+max+' cặp này →</button>':'')+'</div></div>'+
 '<div class="cvBar"><h3>Chuyển đổi qua 5 mốc</h3><div role="group" aria-label="Cách tính biểu đồ">'+toggle('all','Đạt mốc')+toggle('end','Mốc xa nhất')+'</div></div>'+
 '<p class="cvCaption">'+(far?'Mỗi cặp chỉ xuất hiện một lần. Chọn một dòng để xem các cặp ở mốc đó.':'Thanh biểu diễn tỷ lệ trên '+n+' cặp. Chọn một dòng để xem các cặp đã đạt mốc.')+'</p>'+
 '<div class="cvPlot">'+chart+'</div>'+
 (waiting||missing?'<div class="cvNotes">'+(waiting?'<button type="button" data-path="waiting" aria-pressed="'+(ui.stage==='waiting')+'">'+waiting+' cặp mới có một bên xác nhận ở chung →</button>':'')+(missing?'<span>'+missing+' cặp đã ở chung dù thiếu ít nhất một mốc trung gian.</span>':'')+'</div>':'')+
 '<details class="cvInfo"><summary>Cách đọc số liệu</summary><p>'+scope+'</p><p>'+definition+' Hẹn và xem phòng là tùy chọn nên cột sau có thể cao hơn cột trước.</p><p>'+status+'</p></details>'
 return {html,report}
}

const pairDefaults=()=>({chart:'all',q:'',stage:'all',period:'all',order:'recent',index:0})
let pairFilter=pairDefaults()
const pairLabels={all:'Tất cả các cặp',silent:'Chưa nhắn',one:'Nhắn một chiều',chat:'Nhắn hai chiều',plan:'Đã hẹn',visit:'Đã xem',waiting:'Một bên xác nhận ở chung',live:'Cùng xác nhận ở chung',unknown:'Thiếu ngày kết nối',end0:'Xa nhất · Kết nối',end1:'Xa nhất · Nhắn hai chiều',end2:'Xa nhất · Hẹn xem',end3:'Xa nhất · Đã xem phòng'}
function pairMatches(l,stage){
 const p=l.path
 switch(stage){
  case 'end0':case 'end1':case 'end2':case 'end3':return pathLevel(l)===Number(stage[3])
  case 'silent':return p.sides===0
  case 'one':return p.sides===1
  case 'chat':return p.sides===2
  case 'plan':return p.plan.count===2
  case 'visit':return p.visit.count===2
  case 'waiting':return p.live.count===1
  case 'live':return p.live.count===2
  case 'unknown':return !l.since
  default:return true
 }
}
function pairGuide(p){
 if(p.live.count===2)return 'Đang ở chung'
 if(p.live.count===1)return 'Chờ bên còn lại'
 if(p.visit.count===2)return 'Trao đổi điều kiện ở chung'
 if(p.visit.count===1)return 'Một bên đã xem'
 if(p.plan.count===2)return 'Chờ xem phòng'
 if(p.plan.count===1)return 'Thống nhất lịch hẹn'
 return ['Mở lời','Chờ phản hồi','Trao đổi lịch xem'][p.sides]
}
function pairBoard(links,s){
 const ui=pairFilter
 const fold=x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d').trim()
 const names=new Map(D.profiles.map(p=>[p.id,p.name]))
 const who=id=>names.get(id)||'Đã xóa'
 const recent=l=>l.since&&adminDate(l.since)>=s.from&&adminDate(l.since)<=s.today
 const options=(obj,key)=>Object.entries(obj).map(([v,label])=>'<option value="'+v+'" '+(ui[key]===v?'selected':'')+'>'+label+'</option>').join('')
 const labels=['Chưa nhắn','Một chiều','Hai chiều']
 const confirmation=['Chưa xác nhận','1/2 xác nhận','2/2 xác nhận']
 const header=['Thành viên A','Thành viên B','Tương thích','Gửi lời mời','Kết nối','Thời gian chờ','Nhắn tin','Tin gần nhất','Hẹn xem','Ngày xác nhận hẹn','Đã xem','Ngày xác nhận xem','Ở chung','Ngày cùng xác nhận','Trạng thái']
 const stamp=t=>t?time(t):'Chưa rõ ngày'
 const when=m=>m.count===2?stamp(m.at):'—'
 const row=l=>{
  const p=l.path
  return [who(l.a),who(l.b),l.score+'%',stamp(l.since&&l.delay!=null?l.since-l.delay:null),stamp(l.since),duration(l.delay),labels[p.sides],p.last?time(p.last):'—',...[p.plan,p.visit,p.live].flatMap(m=>[confirmation[m.count],when(m)]),pairGuide(p)]
 }
 const host=$('#pairBoard')
 host.innerHTML='<div class="pathTop"><div><small>ROOMMATEMATCH  /  HÀ NỘI</small><h2>Hành trình từng cặp</h2></div><span>'+links.length+' cặp còn kết nối</span></div>'+
 '<div class="pathTools"><label>Tên thành viên<input type="search" maxlength="70" placeholder="Tìm một trong hai người" id="pathName"></label>'+
 '<label>Chọn mốc<select id="pathStage">'+options(pairLabels,'stage')+'</select></label>'+
 '<label>Ngày kết nối<select id="pathPeriod">'+options({all:'Mọi thời điểm',recent:'Trong kỳ báo cáo'},'period')+'</select></label>'+
 '<label>Sắp xếp<select id="pathOrder">'+options({recent:'Kết nối mới nhất',old:'Kết nối lâu nhất',last:'Tin nhắn gần nhất',live:'Ở chung gần nhất'},'order')+'</select></label></div>'+
 '<section id="cvChart" aria-label="Chuyển đổi theo cặp"></section><div id="pathList" tabindex="-1"></div><p class="hint">Hẹn, xem và ở chung là các mốc độc lập, do hai bên tự xác nhận. Ngày hiển thị là ngày xác nhận chung gần nhất, có thể khác ngày diễn ra. Chỉ tính tin còn lưu từ khi kết nối, hoặc toàn bộ tin còn lưu nếu thiếu ngày kết nối. Không hiển thị nội dung tin nhắn.</p>'
 const input=$('#pathName')
 input.value=ui.q
 const compare=(a,b)=>a&&b?(ui.order==='old'?a-b:b-a):a?-1:b?1:0
 const field=l=>ui.order==='last'?l.path.last:ui.order==='live'?l.path.live.at:l.since
 function draw(){
  const needle=fold(ui.q)
  const group=links.filter(l=>(ui.period==='all'||recent(l))&&(!needle||[l.a,l.b].some(id=>fold(who(id)).includes(needle))))
  const list=group.filter(l=>pairMatches(l,ui.stage)).sort((a,b)=>compare(field(a),field(b)))
  const pages=Math.max(1,Math.ceil(list.length/10))
  ui.index=Math.max(0,Math.min(ui.index,pages-1))
  const start=ui.index*10
  const report=conversionReport(conversionData(group),ui)
  const chart=$('#cvChart')
  const expanded=chart.querySelector('details')?.open
  chart.toggleAttribute("data-motion",!chart.children.length||chart.dataset.mode!==ui.chart);chart.dataset.mode=ui.chart;chart.innerHTML=report.html
  if(expanded&&chart.querySelector('details'))chart.querySelector('details').open=true
  const cell=(label,value,sub,level)=>'<div role="cell" data-label="'+label+'"><span class="pathState level'+level+'">'+esc(value)+'</span>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</div>'
  const entries=list.slice(start,start+10).map(l=>{
   const p=l.path,r=row(l)
   return '<div class="pathRow" role="row"><div role="cell" data-label="Thành viên"><strong>'+esc(r[0])+' &amp; '+esc(r[1])+'</strong><small>'+r[2]+' phù hợp</small></div>'+
    '<div role="cell" data-label="Kết nối"><strong>'+r[4]+'</strong><small>Chờ '+esc(r[5])+'</small></div>'+
    cell('Nhắn tin',r[6],p.last?r[7]:'',p.sides)+
    [p.plan,p.visit,p.live].map((m,i)=>cell(['Hẹn xem','Đã xem','Ở chung'][i],confirmation[m.count],m.count===2?when(m):'',m.count)).join('')+
    '<div role="cell" data-label="Trạng thái"><strong>'+r[14]+'</strong></div></div>'
  }).join('')
  $('#pathList').innerHTML='<div class="pathNav"><span role="status">'+pairLabels[ui.stage]+' · '+list.length+' cặp · Trang '+(ui.index+1)+' / '+pages+'</span><button type="button" data-offset="-1" '+(!start?'disabled':'')+'>Trước</button><button type="button" data-offset="1" '+(ui.index>=pages-1?'disabled':'')+'>Sau</button><button type="button" data-reset>Đặt lại</button></div>'+
   (entries?'<div role="table" aria-label="Các mốc ghép ở"><div role="row" class="pathRow pathHead">'+['Thành viên','Kết nối','Nhắn tin','Hẹn xem','Đã xem','Ở chung','Trạng thái'].map(x=>'<div role="columnheader">'+x+'</div>').join('')+'</div>'+entries+'</div>':'<p>Không có cặp phù hợp. Thử đặt lại bộ lọc.</p>')
  exportRows=[['Cặp còn kết nối',pairLabels[ui.stage],ui.period==='all'?'Mọi thời điểm':s.from+' – '+s.today],header,...list.map(row),[],...report.report]
 }
 input.oninput=()=>{ui.q=input.value;ui.index=0;draw()}
 for(const key of ['Stage','Period','Order'])$('#path'+key).onchange=e=>{ui[key.toLowerCase()]=e.target.value;ui.index=0;draw()}
 host.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.hasAttribute('data-reset')){Object.assign(ui,pairDefaults());return pairBoard(links,s)}
  if(b.dataset.chart){
    ui.chart=b.dataset.chart
    ui.stage='all';ui.index=0;$('#pathStage').value='all';draw()
    host.querySelector('[data-chart="'+ui.chart+'"]').focus({preventScroll:true})
    return
  }
  if(b.dataset.path){ui.stage=b.dataset.path;$('#pathStage').value=ui.stage;ui.index=0}
  else if(b.dataset.offset)ui.index+=Number(b.dataset.offset)
  else return
  draw()
  if(b.dataset.offset||b.dataset.path){
    const panel=$('#pathList')
    panel.focus({preventScroll:true})
    panel.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
 }
 draw()
}
function growthPanel(note){
 const {growth:g,s,areas,hours,usage}=D
 if(!g){view.innerHTML=card('Chưa có dữ liệu','Hãy tải lại trang quản trị.');exportRows=[];return}
 const ratio=(a,b)=>b?pct(a,b):'Chưa đủ dữ liệu'
 const summary=[
  ['Hoạt động trong 5 phút',g.recent[0],'Tài khoản có thao tác'],
  ['Hoạt động trong 60 phút',g.recent[1],'Bao gồm 5 phút gần nhất'],
  ['Hồ sơ hoàn thiện',ratio(g.complete,g.visible),g.complete+' trên '+g.visible+' hồ sơ hiển thị'],
  ['Chờ từ 72 giờ',g.pending[2],'Lời mời chưa được phản hồi']
 ]
 const quality=[['Tình trạng phòng',g.housing],['Lời giới thiệu',g.intro],['Ít nhất 3 tình huống',g.scenarios]]
 const missing=quality.map(([k,v])=>[k,g.visible-v]).sort((a,b)=>b[1]-a[1])
 const wait=[['Dưới 24 giờ',g.pending[0]],['24 đến dưới 72 giờ',g.pending[1]],['Từ 72 giờ',g.pending[2]],['Thiếu thời điểm gửi',g.unknownWait]]
 const rows=fields.area[1].map((name,i)=>[esc(name),areas[i]||0,s.areas[i]||0,g.byArea[i]||0,usage.rooms.byArea[i]||0])
 rows.sort((a,b)=>b[1]-a[1]||b[2]-a[2])
 const areaHead=['Khu vực','Lượt tìm trong kỳ','Hồ sơ hiện có','Đủ 3 mục','Phòng đang đăng']
 const slots=g.hourPeople.map((n,h)=>[String(h).padStart(2,'0')+'h',n,hours[h]||0])
 const peak=slots.reduce((a,b)=>b[1]>a[1]?b:a)
 const max=Math.max(1,peak[1])
 const chart='<div class="grHours">'+slots.map(([h,n,e])=>'<div title="'+h+', '+n+' tài khoản, '+e+' lượt"><b>'+n+'</b><div><i style="height:'+100*n/max+'%"></i></div><small>'+h+'</small></div>').join('')+'</div>'
 const priority=rows.find(r=>r[1]>0&&!r[2])
 const ideas=[]
 if(missing[0][1])ideas.push(missing[0][1]+' hồ sơ còn thiếu mục “'+missing[0][0]+'”. Thử thay đổi gợi ý cho mục này và so sánh tỷ lệ hoàn thiện sau một tuần.')
 if(priority)ideas.push(priority[0]+' có '+priority[1]+' lượt tìm trong kỳ nhưng hiện chưa có hồ sơ. Cân nhắc tuyển người dùng thử tại đây.')
 if(peak[1])ideas.push('Khung '+peak[0]+' có '+peak[1]+' tài khoản hoạt động, thuộc nhóm cao nhất trong kỳ. Có thể thử đăng bài trước giờ này.')
 const today=adminDate(s.now)
 const todayRow=usage.days.find(r=>r.date===today)
 const series=usage.days.map(r=>[dt(r.date),r.people,r.events])
 const avg=series.length?series.reduce((sum,r)=>sum+r[1],0)/series.length:0
 const o=usage.outcomes
 const performanceRows=[
  ['Hoạt động mỗi ngày',avg.toLocaleString('vi-VN',{maximumFractionDigits:1}),'Trung bình trong kỳ, tính cả ngày chưa đủ'],
  ['Có hoạt động hôm nay',todayRow?todayRow.people:'Ngoài kỳ','Từ 0 giờ Việt Nam'],
  ['Cặp trò chuyện hai chiều',ratio(o.chat,o.pairs),o.chat+' trên '+o.pairs+' cặp còn kết nối từ kỳ này'],
  ['Cùng xác nhận ở ghép',o.moved,'Cặp còn kết nối từ kỳ này']
 ]
 const stamp=time(s.now)
 view.innerHTML='<div class="grDash">'+launchGoal(g)+stayReport(D.follow)+'<h2>Hiện tại</h2><p class="hint">Số liệu tại lần tải gần nhất, độc lập với kỳ báo cáo. Hoạt động gần đây không đồng nghĩa đang trực tuyến.</p>'+tiles(summary)+
 '<div class="grid">'+card('Hồ sơ còn thiếu thông tin',bars(missing)+'<p>Chỉ tính hồ sơ hiển thị. Một người có thể thiếu nhiều mục. Ảnh đại diện là tùy chọn.</p>')+
 card('Thời gian chờ phản hồi',bars(wait)+'<p>Không tính tài khoản bị khóa, bị quản trị ẩn, tạm dừng hoặc cặp đã chặn nhau.</p>')+'</div>'+
 '<h2>Phân tích theo kỳ</h2>'+note+tiles(performanceRows)+
 retentionPanel()+
 card('Hoạt động theo giờ Việt Nam',chart+'<p>Mỗi tài khoản được tính một lần trong từng khung giờ của cả kỳ. Ví dụ, 08h gồm các hoạt động từ 08:00 đến trước 09:00.</p>')+
 (ideas.length?card('Gợi ý thử nghiệm','<ul>'+ideas.map(t=>'<li>'+t+'</li>').join('')+'</ul><p>Đây là gợi ý để kiểm chứng. Mẫu nhỏ và ngày chưa đủ có thể làm thay đổi thứ hạng.</p>'):'')+
 card('Tìm kiếm và nguồn phòng',table(areaHead,rows)+'<p>Lượt tìm theo khu vực có thể lặp lại. Hồ sơ được nhóm theo nơi muốn ở, phòng theo nơi đăng. Các cột hiện tại không phải số liệu lịch sử.</p>')+
 '<p class="hint">Tính cả tài khoản quản trị có hoạt động, không gồm tài khoản đã xóa. Kết quả của cặp phản ánh trạng thái hiện tại, kể cả sau kỳ đã chọn.</p></div>'
 exportRows=[['Giờ Việt Nam',stamp],['Hiện tại'],...summary,['Mục còn thiếu','Hồ sơ'],...missing,['Chờ phản hồi','Lời mời'],...wait,['Kỳ',s.from,s.today],...performanceRows,...retentionExport(),['Giờ Việt Nam','Tài khoản','Lượt'],...slots,['Ngày','Tài khoản','Lượt'],...series,areaHead,...rows]
 setupRetention()
}
// Minimal store-only ZIP for an OOXML workbook. Text is always an inline string.
function workbook(sheets){
 const enc=new TextEncoder(),parts=[],central=[]
 let offset=0
 const pack=(...values)=>new Uint8Array(values.flatMap(v=>[v&255,v>>>8&255]))
 const long=n=>[n&65535,n>>>16]
 const crcTable=Array.from({length:256},(_,v)=>{for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0);return v})
 function add(path,xml){
  const name=enc.encode(path),data=enc.encode(xml)
  let crc=-1
  for(const b of data)crc=crcTable[(crc^b)&255]^(crc>>>8)
  const args=[20,0,0,0,33,...long(~crc),...long(data.length),...long(data.length),name.length,0]
  const head=pack(0x4b50,0x0403,...args)
  parts.push(head,name,data)
  central.push(pack(0x4b50,0x0201,20,...args,0,0,0,0,0,...long(offset)),name)
  offset+=head.length+name.length+data.length
 }
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
 const type='application/vnd.openxmlformats-officedocument.spreadsheetml.'
 const links=arr=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+arr.map(([k,path],i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/'+k+'" Target="'+path+'"/>').join('')+'</Relationships>'
 const paths=sheets.map((_,i)=>'worksheets/sheet'+(i+1)+'.xml')
 add('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+[['workbook.xml','sheet.main'],['styles.xml','styles'],...paths.map(p=>[p,'worksheet'])].map(([p,t])=>'<Override PartName="/xl/'+p+'" ContentType="'+type+t+'+xml"/>').join('')+'</Types>')
 add('_rels/.rels',links([['officeDocument','xl/workbook.xml']]))
 add('xl/_rels/workbook.xml.rels',links([...paths.map(p=>['worksheet',p]),['styles','styles.xml']]))
 add('xl/workbook.xml','<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+sheets.map(([name],i)=>'<sheet name="'+esc(name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>')
 add('xl/styles.xml','<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF07554C"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf xfId="0" fontId="0" fillId="0" borderId="0" numFmtId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf xfId="0" fontId="1" fillId="2" borderId="0" numFmtId="0" applyFill="1" applyFont="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>')
 const decode=document.createElement('textarea')
 const plain=v=>{decode.innerHTML=String(v);return decode.value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'')}
 sheets.forEach(([,rows],i)=>{
  const widths=Array.from({length:rows.reduce((n,r)=>Math.max(n,r.length),1)},(_,k)=>Math.min(64,Math.max(16,...rows.map(r=>String(r[k]??'').length+5))))
  const cols=widths.map((w,k)=>'<col min="'+(k+1)+'" max="'+(k+1)+'" width="'+w+'" customWidth="1"/>').join('')
  const body=rows.map((r,j)=>'<row r="'+(j+1)+'" ht="'+(j?36:30)+'" customHeight="1">'+r.map((v,k)=>{
   const cell='<c r="'+String.fromCharCode(65+k)+(j+1)+'" s="'+(j?0:1)+'"'
   return Number.isFinite(v)?cell+'><v>'+v+'</v></c>':cell+' t="inlineStr"><is><t xml:space="preserve">'+esc(plain(v??''))+'</t></is></c>'
  }).join('')+'</row>').join('')
  add('xl/'+paths[i],'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+cols+'</cols><sheetData>'+body+'</sheetData></worksheet>')
 })
 const n=central.length/2
 return new Blob([...parts,...central,pack(0x4b50,0x0605,0,0,n,n,...long(central.reduce((a,b)=>a+b.length,0)),...long(offset),0)],{type:type+'sheet'})
}
function exportExcel(){
 if(!D)return
 const {s,usage:u}=D
 const brief=tab===0?executive():null
 const sheets=brief?[
  ['Tổng quan',[['Chỉ số','Giá trị','Ghi chú'],...brief.rows.slice(0,7),...brief.rates,['Gợi ý','',brief.action]]],
  ...(comparePeriods(s).rows.length?[['So sánh kỳ',comparePeriods(s).rows]]:[]),
  ['Theo ngày',[['Ngày','Hoạt động',...Object.values(dayLabels)],...s.daily.map((r,i)=>[dt(r.date),u.days[i].people,...Object.keys(dayLabels).map(k=>r[k])])]],
  ['Khu vực',[['Khu vực','Lượt tìm','Hồ sơ hiện tại','Phòng đang đăng'],...fields.area[1].map((a,i)=>[a,D.areas[i]||0,s.areas[i]||0,u.rooms.byArea[i]||0])]]
 ]:[[titles[tab],exportRows]]
 if(tab===2){
  const split=exportRows.findIndex(r=>!r.length)
  if(split>0){sheets[0][1]=exportRows.slice(0,split);sheets.push(['Chuyển đổi theo cặp',exportRows.slice(split+1)])}
 }
 const link=document.createElement('a')
 link.href=URL.createObjectURL(workbook(sheets))
 link.download='RoommateMatch-'+titles[tab]+'-'+s.today+'.xlsx'
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
function printOverview(brief){
 const {s,usage:u,growth:g,active,returning}=D,c=s.current,o=u.outcomes
 const periodText=dt(s.from)+' đến '+dt(s.today)
 const ratio=(a,b)=>b?pct(a,b):'Chưa đủ'
 const title=(num,t)=>'<h3><span>'+num+'</span>'+t+'</h3>'
 const sheet=(n,label,content)=>'<article class="rmPrintSheet"><div class="rpHead"><strong><img src="/logo.svg" alt="">RoommateMatch</strong><span>'+periodText+'</span></div><h2>'+label+'</h2>'+content+'<div class="rpFoot"><span>Hà Nội &nbsp; / &nbsp; '+time(s.now)+' (UTC+7)</span><b>'+n+' / 2</b></div></article>'
 const kpi=rows=>'<div class="rpKpi">'+rows.map(([k,v])=>'<div><strong>'+v+'</strong>'+k+'</div>').join('')+'</div>'
 const matrix=(heads,rows)=>'<table><thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
 const chart=(rows,color)=>{
  const max=Math.max(1,...rows.map(r=>r[1])),step=600/rows.length
  const stride=Math.ceil(rows.length/10)
  return '<svg aria-hidden="true" viewBox="0 0 620 136" width="100%">'+[0,1,2].map(n=>'<path d="M10 '+(106-n*42)+'h600" stroke="#d8e4e0"/>').join('')+
   rows.map(([label,v],i)=>{
    const x=10+(i+.5)*step,w=Math.min(40,step*.73),h=v*84/max
    const show=i%stride===0
    return '<rect x="'+(x-w/2)+'" y="'+(106-h)+'" width="'+w+'" height="'+h+'" rx="2" fill="'+color+'"/>'+
     (show?'<text text-anchor="middle" x="'+x+'" y="125">'+label+'</text><text text-anchor="middle" font-weight="bold" x="'+x+'" y="'+(100-h)+'">'+v+'</text>':'')
   }).join('')+'</svg>'
 }
 const days=u.days.map(d=>[dt(d.date).slice(0,5),d.people])
 const peak=days.reduce((a,b)=>b[1]>a[1]?b:a,['',0])
 const marks=[['Lời mời được nhận',c.accepted,c.sent],['Trò chuyện hai chiều',o.chat,o.pairs],['Cùng xác nhận ở ghép',o.moved,o.pairs]]
 const transitions=marks.map(([k,v,n])=>'<div class="rpRate"><span>'+k+'</span><svg viewBox="0 0 180 9"><rect width="180" height="9" rx="4" fill="#e6eeea"/><rect width="'+(n?180*v/n:0)+'" height="9" rx="4" fill="#167d70"/></svg><span>'+v+' / '+n+'</span><b>'+ratio(v,n)+'</b></div>').join('')
 const first=sheet(1,'Tổng quan hoạt động',
  '<div class="rpLead"><b>'+active+' tài khoản hoạt động</b><p>'+ (peak[1]?'Ngày '+peak[0]+' ghi nhận '+peak[1]+' tài khoản, mức cao nhất trong kỳ.':'Chưa ghi nhận hoạt động trong kỳ.')+'</p></div>'+
  kpi([['Đăng ký',c.joined],['Người gửi lời mời',c.senders],['Cặp kết nối',c.pairs],['Tin nhắn',c.messages]])+
  title('01','Tài khoản hoạt động theo ngày')+chart(days,'#09776a')+
  '<p>Mỗi tài khoản chỉ được tính một lần mỗi ngày. '+(s.today===adminDate(s.now)?'Hôm nay chưa kết thúc. ':'')+(s.from===s.launch?'Ngày bắt đầu thống kê chưa đủ 24 giờ.':'')+'</p>'+
  title('02','Kết quả ghép đôi')+transitions+
  '<p>Dòng đầu tính theo lời mời gửi trong kỳ. Hai dòng sau tính trên các cặp kết nối trong kỳ còn duy trì. Trò chuyện dựa trên tin nhắn còn lưu. Việc ở ghép do hai bên tự khai.</p>'+
  title('03','Ưu tiên tiếp theo')+'<div class="rpCall">'+brief.action+'</div>')
 const areas=fields.area[1].map((name,i)=>[esc(name),D.areas[i]||0,s.areas[i]||0,u.rooms.byArea[i]||0]).filter(row=>row.slice(1).some(Boolean)).sort((a,b)=>b[1]-a[1]||b[2]-a[2]).slice(0,5)
 const second=sheet(2,'Gắn bó và nguồn cung',
  kpi([['Hoạt động từ 2 ngày',s.daily.length>1?ratio(returning,active):'Chưa đủ'],['Đủ 3 mục hồ sơ',ratio(g.complete,g.visible)],['Phòng hiển thị',u.rooms.total],['Chỗ còn trống',u.rooms.slots]])+
  title('04','Quay lại sau đăng ký')+matrix(['Mốc','Quay lại','Đủ thời gian','Đang chờ','Tỷ lệ'],g.cohorts.map(r=>['Ngày '+r.day,r.returned,r.eligible,r.waiting,ratio(r.returned,r.eligible)]))+
  '<p>Chỉ xét tài khoản đăng ký trong kỳ và có hoạt động đúng ngày được đo. Loại ngày chưa kết thúc khỏi mẫu số.</p>'+
  title('05','Hoạt động theo giờ Việt Nam')+chart(g.hourPeople.map((v,i)=>[String(i).padStart(2,'0')+'h',v]),'#5960a0')+
  '<p>Đếm tài khoản riêng biệt trong từng khung giờ của toàn kỳ. Một người có thể xuất hiện trong nhiều khung giờ.</p>'+
  title('06','Khu vực được tìm kiếm')+(areas.length?matrix(['Khu vực','Lượt tìm','Hồ sơ','Phòng'],areas):'<p>Chưa có dữ liệu khu vực.</p>')+
  '<p>Tối đa 5 khu vực, xếp theo lượt tìm trong kỳ rồi đến số hồ sơ. Một người có thể tìm nhiều lần. Hồ sơ, phòng và chỗ trống phản ánh thời điểm tải báo cáo.</p>'+
  '<div class="rpCall">Hồ sơ đủ ba mục gồm tình trạng phòng, lời giới thiệu và ít nhất ba câu trả lời về sống chung. Báo cáo tính cả quản trị viên, loại tài khoản đã xóa.</div>')
 return '<div class="rmPrint">'+first+second+'</div>'
}
let flowWindow='0',flowQuality='counts'
function cohortPanel(){
 const cohorts=D.usage.cohorts
 if(!cohorts?.length)return ''
 return card('So sánh theo ngày đăng ký',`<div class="rmCohort">
 <p>So sánh hai nhóm có cùng số ngày theo dõi, tính cả ngày đăng ký theo giờ Việt Nam. Chỉ dùng ngày đã kết thúc trong kỳ.</p>
 <div class="coControls">
 <label>Thời gian theo dõi<select name="horizon"><option value="1">Ngày đăng ký</option><option value="3">3 ngày đầu</option><option value="7">7 ngày đầu</option></select></label>
 <label>Bắt đầu nhóm sau<select name="split"></select></label>
 <label>Thứ tự các bước<select name="quality"><option value="counts">Gồm ước tính theo ngày</option><option value="confirmed">Chỉ đã xác nhận</option></select></label>
 </div><div class="coResult" aria-live="polite"></div>
 <details><summary>Cách đọc chênh lệch</summary><p>Mỗi hàng chia số đi tiếp cho số đã tới bước trước trong cùng nhóm. Chênh lệch bằng tỷ lệ nhóm sau trừ tỷ lệ nhóm trước, tính theo điểm phần trăm. Dấu — nghĩa là thiếu mẫu. Hai nhóm có thể khác số ngày tuyển và nguồn người dùng. Chênh lệch không chứng minh nguyên nhân.</p></details></div>`)
}
function setupCohorts(){
 const root=view.querySelector('.rmCohort')
 if(!root)return
 const [horizon,split,quality]=root.querySelectorAll('select')
 const output=root.querySelector('.coResult'),base=exportRows.slice()
 const stages=['Đăng ký','Xem hồ sơ','Gửi lời mời','Kết nối','Nhắn tin']
 function draw(reset){
   const data=D.usage.cohorts.find(x=>x.days===Number(horizon.value))
   const rows=data.groups,kind=quality.value
   if(reset){
     split.replaceChildren(...rows.slice(1).map(x=>new Option(dt(x.date),x.date)))
     split.disabled=rows.length<2
     if(split.disabled)split.add(new Option('Chưa đủ hai ngày',''))
     else split.selectedIndex=Math.floor(rows.length/2)-1
   }
   const intro=['So sánh theo ngày đăng ký',horizon.selectedOptions[0].text,quality.selectedOptions[0].text,'Chưa đủ thời gian',data.waiting]
   const pending='<p>'+data.waiting+' tài khoản chưa đủ thời gian quan sát, được loại khỏi cả hai nhóm.</p>'
   if(rows.length<2){
     output.innerHTML='<p>Chưa có hai ngày đăng ký đủ thời gian theo dõi. Hãy mở rộng kỳ hoặc chọn thời gian ngắn hơn.</p>'+pending
     exportRows=base.concat([intro,['Chưa đủ hai ngày đăng ký']]);return
   }
   const cut=rows.findIndex(x=>x.date===split.value)
   const groups=[rows.slice(0,cut),rows.slice(cut)]
   const labels=groups.map(g=>dt(g[0].date)+(g.length>1?' – '+dt(g.at(-1).date):''))
   const [a,b]=groups.map(g=>stages.map((_,i)=>g.reduce((sum,x)=>sum+x[kind][i],0)))
   const report=[intro,['Nhóm trước',labels[0],a[0],'Nhóm sau',labels[1],b[0]],['Bước','Trước • đạt','Trước • mẫu','Trước • tỷ lệ','Sau • đạt','Sau • mẫu','Sau • tỷ lệ','Chênh lệch (điểm %)']]
   let html='<div class="coLegend">'+labels.map((l,i)=>'<div>'+(i?'Sau':'Trước')+' · '+[a,b][i][0]+' người<small>'+l+'</small></div>').join('')+'</div>'
   for(const [i,j] of [[0,4],[0,1],[1,2],[2,3],[3,4]]){
     const label=stages[i]+' → '+stages[j]
     const delta=a[i]&&b[i]?Math.round((b[j]/b[i]-a[j]/a[i])*1000)/10:null
     const diff=delta==null?'—':(delta>0?'+':'')+delta.toLocaleString('vi-VN')+' điểm %'
     report.push([label,a[j],a[i],pct(a[j],a[i]),b[j],b[i],pct(b[j],b[i]),diff])
     html+='<div class="coRow"><div><b>'+label+'</b><strong>'+diff+'</strong></div>'+[a,b].map((g,k)=>
       '<div><small>'+(k?'Sau':'Trước')+'</small><div class="coTrack"><i style="width:'+(g[i]?100*g[j]/g[i]:0)+'%"></i></div><span>'+g[j]+'/'+g[i]+' · '+pct(g[j],g[i])+'</span></div>').join('')+'</div>'
   }
   const warning=Math.min(a[0],b[0])<10?'Có nhóm dưới 10 tài khoản. Hãy xem cả số người trước khi đánh giá thay đổi.':''
   output.innerHTML=html+(warning?'<p class="coWarn">'+warning+'</p>':'')+pending
   exportRows=base.concat(report)
 }
 root.onchange=e=>draw(e.target===horizon)
 draw(true)
}

function journeyReport(){
 const sets=D.usage.funnel
 if(!sets)return {html:'',rows:[]}
 const steps=['Đăng ký','Xem hồ sơ','Gửi lời mời','Kết nối','Gửi tin nhắn']
 const ideas=['Thử đưa ngay vài hồ sơ phù hợp lên màn hình sau đăng ký.','Kiểm tra xem hồ sơ có nêu rõ chi phí, giờ giấc và tiêu chí phù hợp không.','Kiểm tra lời mời còn chờ và thời gian phản hồi trước khi kết luận.','Thử gợi ý lời mở đầu ngay trong cuộc trò chuyện mới.']
 const scope='Mỗi tài khoản đăng ký trong kỳ chỉ tính một lần. Xem bất kỳ hồ sơ nào, sau đó chủ động mời, được chính người nhận đồng ý và tự gửi tin cho người đó. Không tính người chỉ nhận lời mời.'
 const timing='Toàn kỳ tính đến hết kỳ đã chọn hoặc thời điểm tải. 7 ngày đầu tính cả ngày đăng ký và chỉ gồm người đã đủ 7 ngày trọn vẹn trong kỳ theo giờ Việt Nam.'
 const limits='Dữ liệu cũ có thể chỉ xác định được ngày. Chế độ ước tính cho phép các bước cùng ngày. Chế độ xác nhận chỉ tính các mốc có bằng chứng thứ tự, nên có thể thấp hơn thực tế. Chưa đi tiếp có thể do đang chờ hoặc thiếu dữ liệu.'
 const rows=[['Phễu chuyển đổi'],[scope],[timing],[limits]]
 let panels=''
 for(const [index,set] of sets.entries())for(const key of ['counts','confirmed']){
   const ns=set[key],n=ns[0],mode=key==='confirmed'?'Đã xác nhận thứ tự':'Gồm ước tính theo ngày'
   const period=index?'7 ngày đầu':'Toàn kỳ'
   const gaps=ns.slice(1).map((v,i)=>ns[i]-v)
   const max=Math.max(...gaps),pos=gaps.indexOf(max)
   const ties=gaps.map((v,i)=>v===max?steps[i]+' → '+steps[i+1]:'').filter(Boolean)
   const focus=!n?'Chưa có người đăng ký đủ điều kiện':!max?'Tất cả đã đến bước nhắn tin':ties.join(' · ')
   const details=!n?'Thử mở rộng kỳ báo cáo.':!max?'Đối chiếu thêm với kỳ khác.':max+' người chưa đi tiếp'+(ties.length>1?' ở mỗi bước trên. ':'. ')+ideas[pos]
   const rates=gaps.map((lost,i)=>ns[i]?lost/ns[i]:0)
   const worst=Math.max(...rates)
   const relative=worst?'Tỷ lệ giảm cao nhất · '+rates.map((r,i)=>r===worst?steps[i]+' → '+steps[i+1]+' ('+pct(gaps[i],ns[i])+', '+gaps[i]+'/'+ns[i]+' người)':'').filter(Boolean).join(' · '):''
   rows.push([period,mode],[focus,details,relative],['Bước','Người','Tỷ lệ từ đăng ký','Tỷ lệ qua bước trước','Chưa đi tiếp','Tỷ lệ chưa đi tiếp','Chỉ ước tính theo ngày'])
   const list=steps.map((label,i)=>{
     const count=ns[i],lost=gaps[i],estimate=key==='counts'?count-set.confirmed[i]:0
     const from=i?pct(count,ns[i-1]):'—'
     rows.push([label,count,pct(count,n),from,lost??'—',pct(lost||0,lost==null?0:count),estimate])
     const width=n?100*count/n:0
     return '<li class="'+(max&&lost===max?'pinch':'')+'"><div><strong>'+(i+1)+'. '+label+'</strong><b>'+count+' người</b></div>'+
      '<div class="flowTrack"><i style="width:'+width+'%"></i></div>'+
      '<div><span>'+pct(count,n)+' từ đăng ký</span>'+(i?'<span>'+from+' qua bước trước</span>':'')+'</div>'+
      (estimate?'<small>Trong đó '+estimate+' người chỉ ước tính theo ngày</small>':'')+
      (lost!=null&&count?'<small>Chưa đi tiếp · '+lost+' người ('+pct(lost,count)+')</small>':'')+'</li>'
   }).join('')
   panels+='<article data-window-days="'+index+'" data-quality="'+key+'" '+(index||key!=='counts'?'hidden':'')+'>'+
     '<div class="flowSummary"><div><small>Đăng ký → Nhắn tin</small><strong>'+pct(ns[4],n)+'</strong><span>'+ns[4]+' / '+n+' người</span></div><div><small>'+(max?'Giảm nhiều nhất theo số người':'Kết quả')+'</small><b>'+focus+'</b><span>'+details+'</span></div></div>'+
     (relative?'<p class="flowRelative">'+relative+'</p>':'')+
     (index?'<p>'+ (sets[0].counts[0]-n)+' người đăng ký chưa đủ 7 ngày trong kỳ.</p>':'')+
     (n?'<ol>'+list+'</ol>':'')+'</article>'
 }
 const html=card('Phễu chuyển đổi người mới','<div class="rmFunnel"><div class="flowOptions"><select aria-label="Thời gian theo dõi"><option value="0">Toàn kỳ</option><option value="1">7 ngày đầu</option></select><select aria-label="Mức xác nhận"><option value="counts">Gồm ước tính theo ngày</option><option value="confirmed">Đã xác nhận thứ tự</option></select></div><div aria-live="polite">'+panels+'</div><p>'+scope+'</p><p>'+limits+'</p><details><summary>Cách tính thời gian và xuất tệp</summary><p>'+timing+' Tệp xuất gồm cả hai khoảng thời gian và hai mức xác nhận.</p></details></div>')
 return {html,rows}
}
function setupJourney(){
 const box=view.querySelector('.rmFunnel')
 if(!box)return
 const [period,quality]=box.querySelectorAll('select')
 period.value=flowWindow
 quality.value=flowQuality
 function update(){
   flowWindow=period.value
   flowQuality=quality.value
   for(const el of box.querySelectorAll('article'))el.hidden=el.dataset.windowDays!==flowWindow||el.dataset.quality!==flowQuality
 }
 box.onchange=update
 update()
}
function adoption(){
 const {segments,activation}=D.usage
 if(!segments||!activation)return {html:'',rows:[]}
 const labels=['Tất cả','Mới trong kỳ','Đã tham gia trước kỳ']
 const metrics=[['Tìm và lọc','search'],['Xem hồ sơ','view'],['Gửi lời mời','invite'],['Gửi tin nhắn','message'],['Hoạt động từ 2 ngày','repeat'],['Cũng gửi lời mời','viewInvite','view'],['Xem và mời cùng ngày','sameDay','view'],['Có lời mời được đồng ý','accepted','invite']]
 const breakdown=metrics.map(([title,key,den='base'])=>[title,...segments.map(g=>[g[key],g[den],pct(g[key],g[den])])])
 const total=segments[0],unknown=total.base-segments[1].base-segments[2].base
 const explain='Mỗi tài khoản có hoạt động hoặc gửi lời mời trong kỳ được tính một lần. '+(unknown?'Có '+unknown+' tài khoản chỉ tính trong tổng do thiếu ngày tham gia hợp lệ. ':'')+'Năm dòng đầu tính trên từng nhóm. Hai dòng tiếp tính trên người xem hồ sơ. Dòng cuối tính trên người gửi lời mời, kể cả khi được đồng ý sau kỳ báo cáo.'
 const note='Các hành động có thể khác đối tượng và không xác định thứ tự. Mẫu nhỏ chỉ dùng để đặt giả thuyết.'
 const cells=breakdown.map(([title,...groups])=>'<div><strong>'+title+'</strong>'+groups.map(([n,d,rate],i)=>
   '<div><small>'+labels[i]+'</small><b>'+rate+'</b><progress aria-label="'+title+' · '+labels[i]+'" max="'+(d||1)+'" value="'+n+'"></progress><span>'+n+' / '+d+'</span></div>').join('')+'</div>').join('')
 const tips=[
  [total.view-total.viewInvite,'người xem hồ sơ chưa gửi lời mời','Thử đưa điểm hợp nhau và một câu hỏi gợi ý lên đầu hồ sơ. Theo dõi tỷ lệ người xem cũng gửi lời mời.'],
  [total.invite-total.accepted,'người gửi chưa có lời mời được đồng ý','Kiểm tra thời gian chờ phản hồi trước khi thử ưu tiên hồ sơ mới hoạt động. So sánh tỷ lệ được đồng ý sau cùng thời gian chờ.']
 ].sort((a,b)=>b[0]-a[0])
 const [gap,what,tip]=tips[0]
 const focus=!total.view&&!total.invite?'Chưa ghi nhận lượt xem hồ sơ hoặc lời mời trong kỳ':gap?gap+' '+what:'Chưa thấy khoảng trống giữa xem hồ sơ, gửi lời mời và được đồng ý'
 const suggestion=gap?tip:'Kiểm tra thêm bằng một kỳ dài hơn và phỏng vấn người dùng trước khi thay đổi sản phẩm.'
 const early='Chỉ xét người đăng ký trong kỳ, từ ngày đăng ký đến hết ngày thứ 3 hoặc 7 theo giờ Việt Nam. Cần đủ ngày trọn vẹn trong kỳ. Hoạt động sau ngày đầu là có thao tác vào ít nhất một ngày tiếp theo trong khoảng đó. Hai nhóm có thể khác quy mô.'
 const cards=activation.map(w=>'<div><strong>'+w.days+' ngày đầu</strong><p>'+w.eligible+' đủ thời gian · '+w.waiting+' chưa đủ</p>'+
 (w.eligible?[['Xem hồ sơ',w.view],['Gửi lời mời',w.invite],['Hoạt động sau ngày đầu',w.returning]].map(([t,n])=>'<div><span>'+t+'</span><b>'+pct(n,w.eligible)+' <small>('+n+'/'+w.eligible+')</small></b></div>').join(''):'<p>Chưa đủ dữ liệu. Thử mở rộng kỳ báo cáo.</p>')+'</div>').join('')
 const html=card('Hành vi theo thời điểm tham gia','<aside class="rmInsight"><small>Gợi ý thử nghiệm · Toàn kỳ</small><strong>'+focus+'</strong><p>'+suggestion+'</p></aside><p>'+explain+'</p><div class="rmSegments">'+cells+'</div><p>'+note+'</p>')+
 card('Những ngày đầu sau đăng ký','<div class="rmEarly">'+cards+'</div><p>'+early+'</p>')
 const rows=[['Gợi ý',focus,suggestion],[explain],[note],['Hành vi',...labels.flatMap(l=>[l,'Mẫu số','Tỷ lệ'])],...breakdown.map(([title,...parts])=>[title,...parts.flat()]),[early],['Số ngày đầu','Đủ thời gian','Chưa đủ','Xem hồ sơ','Tỷ lệ xem','Gửi mời','Tỷ lệ mời','Hoạt động sau ngày đầu','Tỷ lệ hoạt động sau ngày đầu'],...activation.map(w=>[w.days,w.eligible,w.waiting,w.view,pct(w.view,w.eligible),w.invite,pct(w.invite,w.eligible),w.returning,pct(w.returning,w.eligible)])]
 return {html,rows}
}
function behavior(){
 const {features,overlap}=D.usage
 if(!overlap)return {html:'',rows:[]}
 const labels=[['search','Tìm và lọc','xem hồ sơ'],['profile','Xem hồ sơ','gửi lời mời'],['inbox','Mở hộp thư','gửi tin nhắn'],['district','Xem khu vực','mở bản đồ']]
 const rows=labels.map(([key,title,action],i)=>{
   const base=features[key]?.people||0,n=overlap[i]
   return [title,action,base,n,base-n,pct(n,base)]
 })
 const html='<div class="bhGrid">'+rows.map(([title,action,base,n,gap,rate])=>
   '<div><strong>'+title+'</strong><b>'+rate+'</b><progress aria-label="Cũng '+action+'" max="'+(base||1)+'" value="'+n+'"></progress><span>'+(base?n+' trong '+base+' người cũng '+action:'Chưa có người dùng trong nhóm này')+'</span></div>').join('')+'</div>'
 return {html,rows}
}
const bhNote='Mỗi tài khoản chỉ tính một lần trong từng nhóm. Hai hành động diễn ra trong cùng kỳ, có thể khác ngày hoặc khác đối tượng. Chưa xác định thứ tự.'
function comparePeriods(s){
 const shift=(date,n)=>new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10)
 const today=adminDate(s.now),size=s.daily.length
 const prevStart=shift(s.from,-size),prevEnd=shift(s.from,-1)
 const ready=s.previous&&s.today<today&&prevStart>s.launch
 const choices=[1,2,7,14].filter(n=>shift(today,-2*n)>s.launch)
 const controls=choices.map(n=>'<button type="button" data-window="'+n+'" aria-pressed="'+(size===n&&s.today===shift(today,-1))+'">'+(n===1?'Hôm qua':n+' ngày')+'</button>').join('')
 const title=ready?dt(s.from)+' đến '+dt(s.today)+' so với '+dt(prevStart)+' đến '+dt(prevEnd):s.today===today?'Hôm nay chưa kết thúc. Chọn kỳ đến hết hôm qua để so sánh công bằng.':'Chưa đủ lịch sử cho kỳ trước có cùng số ngày.'
 const rows=[],items=[]
 if(ready){
   for(const k of ['joined','senders','sent','accepted','pairs','messages']){
     const a=s.current[k],b=s.previous[k],gap=a-b,peak=Math.max(1,a,b)
     const label=k==='accepted'?'Lời mời được nhận':dayLabels[k]
     const change=gap===0?'Không đổi':(gap>0?'Tăng ':'Giảm ')+Math.abs(gap)+(b?' ('+pct(Math.abs(gap),b)+')':'')
     rows.push([label,a,b,change])
     items.push('<div class="cpItem"><div><strong>'+label+'</strong><span>'+change+'</span></div>'+
       [a,b].map((v,i)=>'<div><i aria-hidden="true" style="width:'+v*82/peak+'%"></i><b><span class="cpSr">'+(i?'Kỳ trước ':'Kỳ chọn ')+'</span>'+v+'</b></div>').join('')+'</div>')
   }
 }
 const info='Mỗi biểu đồ có thang riêng. Lời mời được nhận tính theo ngày gửi và có thể tăng khi người nhận phản hồi sau kỳ báo cáo.'
 const html='<section class="cpBox"><h3>So sánh hai kỳ</h3><p>'+title+'</p>'+
 (controls?'<div class="cpChoices" role="group" aria-label="Độ dài mỗi kỳ, kết thúc hôm qua">'+controls+'</div><small>Các nút chọn kỳ kết thúc hôm qua theo giờ Việt Nam.</small>':'')+
 (ready?'<div class="cpLegend"><span>Kỳ chọn</span><span>Kỳ trước</span></div><div class="cpGrid">'+items.join('')+'</div><p>'+info+'</p>':'')+'</section>'
 return {html,rows:ready?[[title],['Chỉ số','Kỳ chọn','Kỳ trước','Biến động'],...rows,[info]]:[]}
}
function activityLine(days){
 if(days.length<2)return ''
 const peak=Math.max(1,...days.map(x=>x.people))
 const pts=days.map((d,i)=>[Math.round(310*i/(days.length-1))+5,68-Math.round(58*d.people/peak)])
 const stroke='M'+pts.map(x=>x.join(' ')).join(' L')
 return '<svg class="haChart" role="img" aria-label="Tài khoản hoạt động theo ngày, từ '+days[0].people+' đến cuối kỳ '+days.at(-1).people+'" viewBox="0 0 320 80">'+
 '<defs><linearGradient id="haArea" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#70f2c3" stop-opacity=".45"/><stop offset="1" stop-color="#70f2c3" stop-opacity=".01"/></linearGradient></defs>'+
 '<path d="M5 10H315M5 39H315M5 68H315" stroke="#ffffff36" stroke-dasharray="3 5"/><path d="'+stroke+' V78 H5Z" fill="url(#haArea)"/><path d="'+stroke+'" fill="none" stroke="#80f5ca" stroke-width="3" stroke-linejoin="round"/>'+
 pts.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="'+(i===pts.length-1?4:pts.length<16?3:1.4)+'" fill="'+(i===pts.length-1?'#ffca78':'#beffe5')+'"><title>'+dt(days[i].date)+' · '+days[i].people+' tài khoản</title></circle>').join('')+'</svg>'
}
function focusSummary(u,g){
 if(!Number.isInteger(g?.registered)||!g.limit)return ''
 const m=u.moveWindow
 const cards=[
  ['Đã đăng ký',g.registered+' / '+g.limit,Math.max(0,g.limit-g.registered)+' chỗ còn lại',8,'Xem tăng trưởng','M3 20v-2a6 6 0 0 1 12 0v2M9 10a4 4 0 1 0 0-8a4 4 0 1 0 0 8M19 6v8M15 10h8'],
  ['Hồ sơ đủ thông tin',g.complete+' / '+g.visible,'Trong số hồ sơ hiển thị',8,'Xem hồ sơ còn thiếu','M4 3h16v18H4zM8 8h8M8 14l3 3 5-6'],
  ...(m?[['Cùng xác nhận ở chung',m.total+' cặp',m.waiting+' cặp mới xác nhận một phía',2,'Xem hành trình','M3 10l9-7 9 7v11H3zM9 21v-7h6v7']]:[])
 ]
 return '<section class="haNow"><div><h3>Hiện tại</h3><small>Khi tải báo cáo · Không theo bộ lọc ngày</small></div><div class="haFacts">'+cards.map(([label,value,help,tab,link,d],i)=>
 '<article><svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg><span>'+label+'</span><strong>'+value+'</strong><small>'+help+'</small>'+
 (i<2?'<progress aria-label="'+label+'" max="'+(i?g.visible||1:g.limit)+'" value="'+(i?g.complete:g.registered)+'"></progress>':'')+
 '<button data-tab="'+tab+'">'+link+' <span aria-hidden="true">→</span></button></article>').join('')+'</div></section><h3 class="haPeriod">Trong kỳ đã chọn</h3>'
}

function executive(){
 const {s,usage:u,growth:g,active}=D,c=s.current,o=u.outcomes
 const fmt=n=>n.toLocaleString('vi-VN',{maximumFractionDigits:2})
 const ratio=(n,d)=>d&&n!=null?pct(n,d):'Chưa đủ'
 const [day,week,month]=u.windows
 const sumDays=u.days.reduce((v,r)=>v+r.people,0)
 const multi=u.frequency[2]+u.frequency[3]
 const rates=[
  ['Lời mời được nhận',ratio(c.accepted,c.sent),c.accepted+' trong '+c.sent+' lời mời gửi trong kỳ'],
  ['Trò chuyện hai chiều',ratio(o.chat,o.pairs),o.chat+' trong '+o.pairs+' cặp kết nối từ kỳ này còn duy trì'],
  ['Tự xác nhận ở ghép',ratio(o.moved,o.pairs),o.moved+' trong '+o.pairs+' cặp còn duy trì'],
  ['Hoạt động từ 2 ngày',s.daily.length>=2?ratio(D.returning,active):'Chưa đủ',D.returning+' trong '+active+' tài khoản hoạt động'],
  ['Hoạt động từ 4 ngày',s.daily.length>=4?ratio(multi,active):'Chưa đủ',multi+' trong '+active+' tài khoản hoạt động'],
  ['Số ngày hoạt động bình quân',active?fmt(sumDays/active):'Chưa đủ',sumDays+' ngày hoạt động cộng dồn của '+active+' tài khoản'],
  ['Tần suất ngày trên tuần',ratio(day,week),'Ngày cuối kỳ so với 7 ngày kết thúc cùng ngày'],
  ['Tần suất tuần trên tháng',ratio(week,month),'7 ngày so với 30 ngày kết thúc cùng ngày']
 ]
 for(const [title,action,base,n,,rate] of behavior().rows)rates.push([title+' và '+action,base?rate:'Chưa đủ',n+' trong '+base+' người cùng kỳ, không xét thứ tự'])
 const measuring=s.today===adminDate(s.now)
 const trend=u.days.map(d=>d.people)
 const highlight=activityLine(u.days)
 const summary=[['Đăng ký',c.joined],['Người gửi lời mời',c.senders],['Cặp kết nối',c.pairs],['Tin nhắn',c.messages]]
 const bars=[['Gửi lời mời',c.sent,c.sent],['Được chấp nhận',c.accepted,c.sent],['Cặp còn kết nối',o.pairs,o.pairs],['Đã trò chuyện hai chiều',o.chat,o.pairs]]
 const flow=bars.map(([label,v,base],i)=>'<div class="qbStep"><div><span>'+label+'</span><b>'+v+'</b></div><progress aria-label="'+label+'" max="'+Math.max(1,base)+'" value="'+v+'"></progress></div>').join('')
 const warning=g?.pending[2]?['Có '+g.pending[2]+' lời mời đã chờ ít nhất 72 giờ. Kiểm tra khả năng phản hồi trước khi tăng lượt mời.',8,'Xem thời gian chờ']:
  o.pairs>o.chat?[o.pairs-o.chat+' cặp còn kết nối chưa ghi nhận trò chuyện hai chiều. Thử cải thiện gợi ý mở lời.',6,'Xem kết quả kết nối']:
  g&&g.complete<g.visible?[g.visible-g.complete+' hồ sơ hiển thị còn thiếu thông tin cơ bản. Xem mục nào thường bị bỏ qua.',8,'Xem chất lượng hồ sơ']:
  ['Theo dõi số người quay lại sau đăng ký để đánh giá mức độ gắn bó.',8,'Xem tỷ lệ quay lại']
 const head=['Chỉ số','Kết quả','Cách đọc']
 const first=dt(s.from),last=dt(s.today)
 const html='<div class="qb"><div class="qbTop haTop"><div><small>RoommateMatch &nbsp; / &nbsp; '+first+' đến '+last+'</small><h2>'+active+' tài khoản hoạt động</h2><p>'+(measuring?'Hôm nay chưa kết thúc. ':'')+'Theo giờ Việt Nam'+(s.from===s.launch?', ngày đầu thu thập chưa đủ.':'.')+'</p></div>'+(highlight?'<div class="qbTrend">'+highlight+'<small>Hoạt động mỗi ngày · Cao nhất '+Math.max(...trend)+'</small></div>':'')+'</div>'+
 focusSummary(u,g)+
 '<div class="qbFour">'+summary.map(([k,n])=>'<div><span>'+k+'</span><strong>'+n+'</strong></div>').join('')+'</div>'+
 comparePeriods(s).html+
 (u.overlap?'<section class="bhQuick"><h3>Hành vi nổi bật trong kỳ</h3>'+behavior().html+'<p>'+bhNote+'</p><button data-tab="3">Phân tích hành vi</button></section>':'')+
 '<div class="qbSplit"><section><h3>Từ lời mời đến trò chuyện</h3>'+flow+'<p>Hai thanh đầu tính theo ngày gửi. Hai thanh sau tính theo ngày kết nối và trạng thái hiện tại.</p></section>'+
 '<section><h3>Điểm cần chú ý</h3><p>'+warning[0]+'</p><button data-tab="'+warning[1]+'">'+warning[2]+'</button><p>Hồ sơ và lời mời đang chờ phản ánh thời điểm tải báo cáo.</p></section></div>'+
 card('Bảng chỉ số nhanh',table(head,rates)+'<p>Tần suất tính theo ngày lịch Việt Nam. “Chưa đủ” khi thiếu lịch sử, kỳ quá ngắn hoặc mẫu số bằng 0. Trò chuyện dựa trên tin nhắn còn lưu. Việc ở ghép do hai bên tự khai.</p>')+'</div>'
 return {html,rates,action:warning[0],rows:[['Báo cáo nhanh',s.from,s.today],['Thời điểm tải',time(s.now)],['Tài khoản hoạt động',active],...summary,head,...rates,['Gợi ý',warning[0]],['Ngày','Tài khoản hoạt động'],...u.days.map(d=>[dt(d.date),d.people])]}
}
titles[5]='Kiểm duyệt'
titles.push('Nhật ký quản trị')
symbols.push('M4 4h16v16H4zM8 8h8M8 12h8M8 16h4')
const actions={...op,restoreRights:'Khôi phục quyền',permissions:'Thay đổi quyền',login:'Đăng nhập Google',logout:'Đăng xuất',delete:'Xóa tài khoản cá nhân',dashboard:'Mở trang quản trị',archive:'Xem bản sao báo cáo',grant:'Cấp quyền',revoke:'Gỡ quyền',denied:'Đổi quyền bị từ chối',csv:'Yêu cầu CSV',excel:'Yêu cầu Excel',print:'Yêu cầu in / PDF',backupCsv:'Yêu cầu CSV bản sao'}
const category=k=>['grant','revoke','denied','permissions','restoreRights'].includes(k)?'Phân quyền':Object.hasOwn(op,k)?'Kiểm duyệt':['login','logout','delete'].includes(k)?'Tài khoản':'Báo cáo'
const actorName=a=>a==='owner'?'Chủ sở hữu':a
let filters={},pageNo=0
async function showJournal(){
 exportRows=[]
 view.innerHTML='<section class="logBook"><p role="status">Đang tải nhật ký…</p></section>'
 const box=$('.logBook')
 try{
  const {entries}=await api('journal',{})
  if(!box.isConnected||!D?.admins)return
  const people=[...new Set(['owner',...D.admins,...entries.map(e=>e.actor)])]
  const groups=['Phân quyền','Kiểm duyệt','Tài khoản','Báo cáo']
  const opts=items=>items.map(x=>'<option value="'+esc(x)+'">'+esc(actorName(x))+'</option>').join('')
  box.innerHTML=`<div class="logIntro"><small>CHỈ CHỦ SỞ HỮU</small><h2>Hoạt động quản trị</h2>
  <p>Giờ Việt Nam · Giữ 2.000 sự kiện gần nhất từ khi nâng cấp. Yêu cầu xuất và in được ghi khi bấm nút trên trang.</p></div>
  <details class="logFold" ${matchMedia('(min-width:760px)').matches?'open':''}><summary>Bộ lọc và tìm kiếm</summary><form class="logFilters">
  <label>Người thực hiện<select name="actor"><option value="">Tất cả quản trị viên</option>${opts(people)}</select></label>
  <label>Nhóm thao tác<select name="group"><option value="">Tất cả nhóm</option>${opts(groups)}</select></label>
  <label>Từ ngày<input type="date" name="from"></label><label>Đến ngày<input type="date" name="to"></label>
  <label>Tìm trong nhật ký<input name="find" type="search" placeholder="Email, tên, mã hồ sơ, lý do…"></label>
  <button type="button">Xóa bộ lọc</button></form></details>
  <div class="logStats" role="status"></div><div class="logRows"></div>
  <div class="logPages"><button>Trước</button><span></span><button>Sau</button></div>
  <small>CSV và Excel gồm toàn bộ kết quả đã lọc. Bản in chỉ gồm trang đang xem.</small>`
  const form=box.querySelector('form'),[prev,next]=box.querySelectorAll('.logPages button')
  for(const [key,value] of Object.entries(filters))form.elements.namedItem(key).value=value
  const normalize=t=>t.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d')
  const profiles=new Map(D.profiles.map(p=>[p.id,p.name]))
  const data=entries.map(e=>{
    const target=Object.hasOwn(op,e.op)?(profiles.get(e.target)||'Hồ sơ')+' #'+e.target.slice(0,8):
      e.op==='backupCsv'?'Bản sao báo cáo':['csv','print','excel'].includes(e.op)?titles[Number(e.target)]:e.target
    const row=[time(e.at),actorName(e.actor),category(e.op),actions[e.op],target||'—',e.reason||'—']
    return {row,day:adminDate(e.at),key:e.op,actor:e.actor,search:normalize(row.join(' '))}
  })
  function draw(){
    filters=Object.fromEntries(new FormData(form))
    const {actor,group,from,to,find}=filters,q=normalize(find.trim())
    const applied=[actorName(actor),group,from&&'Từ '+dt(from),to&&'Đến '+dt(to),find.trim()].filter(Boolean)
    box.querySelector('summary').textContent=applied.length?'Đang lọc · '+applied.join(' · '):'Bộ lọc và tìm kiếm'
    const invalid=from&&to&&from>to
    const list=data.filter(x=>(!actor||actor===x.actor)&&(!group||group===x.row[2])&&(!from||x.day>=from)&&(!to||x.day<=to)&&x.search.includes(q))
    const pages=Math.max(1,Math.ceil(list.length/15))
    pageNo=Math.min(Math.max(0,pageNo),pages-1)
    exportRows=[['Giờ Việt Nam','Quản trị viên','Nhóm','Thao tác','Đối tượng','Lý do'],...list.map(x=>x.row.map(esc))]
    $('.logStats').innerHTML=[[list.length,'Sự kiện'],[new Set(list.map(x=>x.actor)).size,'Người thực hiện'],[list.filter(x=>x.row[2]==='Kiểm duyệt').length,'Kiểm duyệt'],[list.filter(x=>x.row[2]==='Phân quyền').length,'Phân quyền']].map(([v,k])=>'<div><b>'+v+'</b>'+k+'</div>').join('')
    $('.logRows').innerHTML=list.slice(pageNo*15,pageNo*15+15).map(({row,key})=>{
      const [stamp,by,group,what,target,why]=row.map(esc)
      return `<article><div><strong>${by}</strong><small>${stamp}</small></div><div><span class="${['denied','lock','revoke'].includes(key)?'warn':''}">${group}</span> <b>${what}</b></div><div>${target==='—'?'':target}${why==='—'?'':'<small>'+why+'</small>'}</div></article>`
    }).join('')||'<p>'+(invalid?'Ngày bắt đầu phải trước hoặc trùng ngày kết thúc.':'Không có sự kiện phù hợp.')+'</p>'
    prev.disabled=!pageNo;next.disabled=pageNo>=pages-1
    $('.logPages span').textContent='Trang '+(pageNo+1)+' / '+pages
  }
  form.onsubmit=e=>e.preventDefault()
  form.oninput=()=>{pageNo=0;draw()}
  form.querySelector('button').onclick=()=>{form.reset();pageNo=0;draw()}
  function move(n){pageNo+=n;draw();$('.logRows').scrollIntoView({block:'start'})}
  prev.onclick=()=>move(-1);next.onclick=()=>move(1)
  draw()
 }catch(e){box.textContent='Chưa tải được nhật ký. '+e.message}
}
async function requestExport(format,run){
 if(D?.previewAdmin)return previewHint({csv:'Tải CSV',backupCsv:'Tải CSV bản sao',excel:'Tải Excel',print:'In / PDF'}[format])
 const section=tab,source=D
 if(!D||(!exportRows.length&&format!=='backupCsv'))return
 try{
  await api('exportRequest',{format,section})
  if(tab===section&&D===source)await run()
  else if(D)$('#notice').textContent='Báo cáo vừa thay đổi. Hãy xuất lại.'
 }catch(e){$('#notice').textContent=e.message}
}
const freshQueue=()=>({mode:'all',reason:'',keyword:'',order:'priority'})
let queue=freshQueue()
const queueLabels={all:'Tất cả',open:'Đang chờ',late:'Chờ từ 24 giờ',closed:'Đã xử lý'}
const lateFlag=f=>!f.closed&&D.s.now-f.at>=86400000
const queueMatch=(f,key)=>key==='all'||(key==='open'&&!f.closed)||(key==='closed'&&!!f.closed)||(key==='late'&&lateFlag(f))
function waitText(f){
 const minutes=Math.max(0,Math.floor(((f.closed||D.s.now)-f.at)/60000))
 if(minutes<1)return 'Dưới 1 phút'
 if(minutes<60)return minutes+' phút'
 const h=Math.floor(minutes/60)
 return h<24?h+' giờ '+minutes%60+' phút':Math.floor(h/24)+' ngày '+h%24+' giờ'
}
function actionPanel(){
 const items=[]
 if(can('flags')){
   const open=D.flags.filter(f=>!f.closed),late=open.filter(lateFlag)
   items.push(['open',open.length,'Báo cáo đang chờ','Xem danh sách'],['late',late.length,'Đã chờ từ 24 giờ','Xem báo cáo lâu nhất'])
 }
 if(can('members'))items.push(['alert',D.profiles.filter(p=>p.alert).length,'Hồ sơ gửi nhiều lời mời','Từ 10 lượt hôm nay'])
 if(!items.length)return ''
 return '<section class="queueHub"><h3>Cần theo dõi</h3><p>Tại thời điểm tải trang · Độc lập với kỳ báo cáo</p><div>'+
  items.map(([id,n,title,hint])=>'<button data-queue="'+id+'" class="'+(n&&id==='late'?'late':'')+'"><span>'+title+'</span><strong>'+n+'</strong><small>'+hint+' ↗</small></button>').join('')+'</div></section>'
}
function renderReports(){
 const names=new Map(D.profiles.map(p=>[p.id,p.name]))
 const plain=id=>names.get(id)||'Đã xóa'
 const norm=x=>String(x).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d')
 const rows=D.flags.map((f,index)=>({f,index,needle:norm([plain(f.by),plain(f.to),f.to,f.by,f.reason].join(' '))}))
 const reasons=[...new Set(D.flags.map(f=>f.reason))]
 if(!reasons.includes(queue.reason))queue.reason=''
 view.innerHTML=`<section class="queueBox"><h3>Tiếp nhận báo cáo</h3>
 <p>Số lượng theo trạng thái của tất cả báo cáo còn lưu. Mốc 24 giờ giúp ưu tiên xem xét, không tự động xử phạt.</p>
 <div class="queueModes" role="group" aria-label="Trạng thái báo cáo">${Object.entries(queueLabels).map(([key,label])=>'<button data-mode="'+key+'">'+label+' <b>'+rows.filter(({f})=>queueMatch(f,key)).length+'</b></button>').join('')}</div>
 <div class="queueFilters"><input type="search" aria-label="Tìm báo cáo" placeholder="Tên, mã hồ sơ, lý do…">
 <select aria-label="Lý do báo cáo"><option value="">Mọi lý do</option>${reasons.map(r=>'<option>'+esc(r)+'</option>').join('')}</select>
 <select aria-label="Sắp xếp báo cáo"><option value="priority">Chờ lâu nhất trước</option><option value="new">Mới nhất trước</option><option value="old">Cũ nhất trước</option></select>
 <button>Xóa bộ lọc</button></div>
 <p id="queueTotal" role="status"></p><div id="queueList"></div></section>`
 const [input,reason,order,reset]=view.querySelectorAll('.queueFilters > *')
 const buttons=view.querySelectorAll('[data-mode]')
 function sync(){input.value=queue.keyword;reason.value=queue.reason;order.value=queue.order;draw()}
 function draw(){
   for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.mode===queue.mode))
   const term=norm(queue.keyword.trim())
   const match=rows.filter(({f,needle})=>queueMatch(f,queue.mode)&&(!queue.reason||f.reason===queue.reason)&&needle.includes(term))
   match.sort(({f:a},{f:b})=>queue.order==='new'?b.at-a.at:queue.order==='old'?a.at-b.at:
    Number(!!a.closed)-Number(!!b.closed)||(a.closed?b.closed-a.closed:a.at-b.at))
   $('#queueTotal').textContent=match.length+' / '+rows.length+' báo cáo'+(match.length&&can('csv')||match.length&&can('excel')?' · Tệp xuất dùng kết quả đã lọc.':'')
   exportRows=[['Thời điểm gửi','Người báo','Mã người báo','Hồ sơ','Mã hồ sơ','Lý do','Trạng thái','Thời gian chờ','Xử lý lúc']]
   $('#queueList').innerHTML=match.map(({f,index})=>{
    const state=f.closed?'Đã xử lý':lateFlag(f)?'Chờ từ 24 giờ':'Đang chờ'
    const who=esc(plain(f.by)),target=esc(plain(f.to)),why=esc(f.reason),elapsed=waitText(f)
    exportRows.push([time(f.at),who,f.by.slice(0,8),target,f.to.slice(0,8),why,state,elapsed,f.closed?time(f.closed):''])
    return `<article><div><b class="queueBadge ${f.closed?'done':lateFlag(f)?'late':''}">${state}</b><strong>${why}</strong><small>${time(f.at)}</small></div>
    <div><strong>${target} · #${esc(f.to.slice(0,8))}</strong><small>Người báo · ${who} (#${esc(f.by.slice(0,8))})</small></div>
    <div><b>${f.closed?'Xử lý sau ':'Đã chờ '}${elapsed}</b>${f.closed?'<small>'+time(f.closed)+'</small>':''}</div>
    <button data-flag="${index}">${f.closed||!can('resolve')?'Xem chi tiết':'Xem xét'}</button></article>`
   }).join('')||'<p class="queueEmpty">'+(rows.length?'Không có kết quả phù hợp. Thử xóa bộ lọc.':'Chưa có báo cáo vi phạm.')+'</p>'
 }
 for(const b of buttons)b.onclick=()=>{queue.mode=b.dataset.mode;draw()}
 input.oninput=()=>{queue.keyword=input.value;draw()}
 reason.onchange=()=>{queue.reason=reason.value;draw()}
 order.onchange=()=>{queue.order=order.value;draw()}
 reset.onclick=()=>{queue=freshQueue();sync();input.focus()}
 sync()
}
function leaseRows56(l){
 if(!l)return []
 const total=l.rented+l.passed+l.single+l.unknown
 return [['Theo ngày hẹn · 30 ngày','Đã xem','Đã thuê','Một bên xác nhận','Không thuê','Chưa trả lời','Tỷ lệ thuê'],['Lịch xem',total,l.rented,l.single,l.passed,l.unknown,total?pct(l.rented,total):'—'],['Thuê trong 7 ngày','Đủ 7 ngày','Thuê trong hạn','Tỷ lệ'],['Lịch xem',l.mature,l.week,l.mature?pct(l.week,l.mature):'—']]
}
function lease56(l){
 if(!l)return ''
 const [,row,,week]=leaseRows56(l)
 const groups=[['Đã thuê',l.rented],['Một bên xác nhận thuê',l.single],['Có bên báo không thuê',l.passed],['Chưa trả lời',l.unknown]]
 return '<section class="lease56"><h3>Từ xem phòng đến thuê phòng</h3><div><strong>'+row[6]+'</strong><span>'+l.rented+' / '+row[1]+' lịch đã xem có hai bên xác nhận thuê</span></div>'+groups.map(([label,n])=>'<div><span>'+label+'</span><b>'+n+'</b></div><progress max="'+(row[1]||1)+'" value="'+n+'" aria-label="'+label+'"></progress>').join('')+'<div><b>Thuê trong 7 ngày</b><b>'+week[3]+'</b></div><p>'+l.week+' / '+l.mature+' lịch đã đủ 7 ngày theo dõi.</p><small>Tính theo ngày hẹn trong 30 ngày qua. Mỗi lịch cần hai bên xác nhận đã xem. Chỉ tính thuê khi cả hai cùng xác nhận. Mốc 7 ngày dùng thời điểm xác nhận cuối cùng. Một phòng có thể có nhiều lịch. Đây là kết quả tự khai.</small></section>'
}
function overview55(d){
 const x=d.roomControl
 if(!x)return d.roomControl===null?'<p>Chưa tải được lịch xem phòng. Hãy làm mới.</p>':''
 const j=d.usage.journey,flow=d.usage.sourceTotal?.focus?.ops?.shared?.any
 const money=n=>n.toLocaleString('vi-VN')+' ₫'
 const fees=d.partnerFees,month=adminDate(d.s.now).slice(0,7)
 const net=fees?.reduce((n,r)=>n+(r.payments||[]).filter(p=>p.day.slice(0,7)===month).reduce((s,p)=>s+p.amount,0),0)
 const due=fees?.reduce((n,r)=>n+r.expected-r.received,0)
 const flagged=d.partnerRooms.filter(r=>r.metrics?.flags.some(Boolean)).length
 const rate=x.total?pct(x.visited,x.total):'—'
 const stats=[
  ['Tài khoản',j.registered+' / '+j.limit,j.hostAccounts+' tài khoản chủ trọ'],
  ['Tin còn chỗ',x.live,x.direct+' tin hẹn trực tiếp · '+x.slots+' chỗ'],
  ['Cặp đã kết nối',flow?.[0]??'—',(flow?.[6]??'—')+' cặp xác nhận ở chung'],
  ['Thu ròng tháng này',fees?money(net):'—',fees?'Còn thu '+money(due):'Chưa tải sổ phí']
 ]
 const stages=[['Đã gửi',x.total],['Chờ phản hồi',x.waiting],['Đã nhận lịch',x.accepted],['Hai bên đã xem',x.visited],['Từ chối',x.declined],['Đã hủy',x.cancelled],['Hết hạn hoặc tin đổi',x.stale+x.expired+x.past]]
 return '<section class="center55"><div class="head55"><h2>Điều hành RoommateMatch</h2><button data-tab="7">Quản lý nguồn phòng</button></div><div class="kpi55">'+stats.map(([k,n,t])=>'<article><small>'+k+'</small><b>'+n+'</b><span>'+t+'</span></article>').join('')+'</div><div class="head55"><h3>Lịch xem trực tiếp · 30 ngày</h3><b>'+rate+' xác nhận đã xem</b></div><div class="stages55">'+stages.map(([k,n])=>'<div><b>'+n+'</b><span>'+k+'</span></div>').join('')+'</div><p>Hiện có '+x.pending+' tin chờ duyệt và '+flagged+' tin có phản hồi cần kiểm tra.</p><small>Ảnh chụp hiện tại, độc lập với bộ lọc ngày. Tỷ lệ tính trên tất cả yêu cầu gửi trong 30 ngày, gồm cả lịch chưa đến hạn. Lịch đã xem cần cả hai bên xác nhận, không tính là ở chung. Chỉ tính các cặp còn kết nối.</small>'+lease56(x.lease)+'</section>'
}

function render(){
 const available=[0,8,1,2,3,4,9,5,6,7].filter(i=>i===9?!!D.admins:can(views[i]))
 if(!available.includes(tab))tab=available[0]??-1
 for(const key of ['excel','csv','print'])$('#'+key).hidden=!can(key)
 $('#backup').hidden=!can('archives')
 const {s,profiles,links,flags}=D,a=s.all,c=s.current;
 const pending=flags.filter(f=>!f.closed).length;
 $('nav').innerHTML=available.map(i=>`<button data-tab="${i}" aria-pressed="${tab===i}"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[i]}"/></svg>${titles[i]}${i===4&&pending?' ('+pending+')':''}</button>`).join('');
 $('h1').textContent=titles[tab]||'Quyền truy cập';range.hidden=![0,2,3,6,7,8].includes(tab);
 let jump=$('#adminJump')
 if(!jump){
   jump=document.createElement('select');jump.id='adminJump'
   jump.setAttribute('aria-label','Chuyển mục quản trị')
   $('nav').after(jump)
   jump.onchange=()=>$('nav [data-tab="'+jump.value+'"]')?.click()
 }
 jump.replaceChildren(...Array.from($('nav').children,b=>new Option(b.textContent,b.dataset.tab)))
 jump.hidden=tab<0
 if(tab<0){
  exportRows=[];view.innerHTML=card('Quyền quản trị đang tạm dừng','<p>Liên hệ chủ sở hữu để được cấp quyền. Bạn vẫn có thể quay lại website.</p>');return
 }
 jump.value=String(tab)
 const days=[['Ngày',...Object.values(dayLabels)],...s.daily.map(r=>[dt(r.date),...Object.keys(dayLabels).map(k=>r[k])])];
 exportRows=days;
 const note='<p class="hint">Kỳ báo cáo '+dt(s.from)+' đến '+dt(s.today)+' theo giờ Việt Nam. Dữ liệu theo ngày bắt đầu 22/12/2026, ngày đầu và hôm nay có thể chưa đủ.</p>';
 if(tab===9){showJournal();return}
 if(tab===8){growthPanel(note)}else if(tab===7){
 exportRows=[['Chưa có dữ liệu truy cập trong kỳ']]
 view.innerHTML=trafficPanel(false)
 bindBrief()
 bindHundred()
 channelControls()
 deviceControls()
 }else if(tab===0){
 const wasOpen=!!view.querySelector('.qbDetails[open]')
 const rooms=D.usage.rooms
 const inventory=[['Phòng hiển thị',rooms.total],['Chỗ còn trống',rooms.slots],['Ảnh phòng',rooms.photos],['Video phòng',rooms.videos],['Phòng có giá',rooms.withPrice]]
 const byArea=Object.entries(rooms.byArea).map(([i,n])=>[fields.area[1][i],n]).sort((a,b)=>b[1]-a[1])
 const delta=k=>s.previous&&s.today<adminDate(s.now)?(c[k]-s.previous[k]>0?'+':'')+(c[k]-s.previous[k])+' so với kỳ trước':'Trong kỳ';
 const max=Math.max(1,...s.daily.flatMap(r=>[r.sent,r.pairs]));
 const chart='<div class="legend">Lời mời <em>Cặp kết nối</em></div><div class="columns">'+s.daily.map(r=>`<div><span>${r.sent} / ${r.pairs}</span><div><i style="height:${134*r.sent/max}px"></i><i style="height:${134*r.pairs/max}px"></i></div><small>${dt(r.date).slice(0,5)}</small></div>`).join('')+'</div>';
 const rate=pct(c.accepted,c.sent);
 view.innerHTML=note+tiles(['joined','senders','sent','pairs'].map(k=>[dayLabels[k],c[k],delta(k)]))+
 '<div class="grid">'+card('Xu hướng kết nối',chart)+card('Tỷ lệ chấp nhận',`<div class="ring" style="--p:${c.sent?100*c.accepted/c.sent:0}%"><b>${rate}</b></div><p>${c.sent?c.accepted+' trong '+c.sent+' lời mời gửi trong kỳ được chấp nhận.':'Chưa có lời mời mới trong kỳ.'}</p>`)+'</div>'+
 tiles([['Thành viên',a.members,a.visible+' hồ sơ hiển thị'],['Có hoạt động 5 phút qua',D.growth?.recent[0]??profiles.filter(p=>p.seen&&p.seen<=s.now&&s.now-p.seen<300000).length,'Theo thao tác đã ghi'],['Đang kết nối',a.active,a.chatting+' cặp có trao đổi hai chiều'],...(can('flags')?[['Cần xem xét',pending,'Báo cáo chưa xử lý']]:[])])+
 '<div class="grid">'+card('Phòng hiện có',table(['Nội dung','Số lượng'],inventory))+card('Phòng theo khu vực',byArea.length?bars(byArea):'<p>Chưa có phòng hiển thị.</p>')+'</div>'+
 card('Tích lũy từ khi bật thống kê',table(['Người mời','Lời mời','Chấp nhận','Tỷ lệ','Cặp thành công','Lời mời chưa được nhận'],[[a.senders,a.invitations,a.accepted,pct(a.accepted,a.invitations),a.pairs,a.pending]]))+
 '<p>Người mời và cặp được đếm duy nhất trong kỳ. Tỷ lệ tính theo ngày gửi, cặp tính theo ngày chấp nhận. Có tính tài khoản quản trị, không gồm hồ sơ mẫu và tài khoản đã xóa.</p>';
 if(can('traffic'))view.insertAdjacentHTML('beforeend',trafficPanel(true))
 const brief=executive()
 view.innerHTML=overview55(D)+printOverview(brief)+brief.html+'<details class="qbDetails" '+(wasOpen?'open':'')+'><summary>Xem báo cáo chi tiết</summary>'+view.innerHTML+'</details>'
 view.querySelector('.qbFour')?.insertAdjacentHTML('afterend',actionPanel())
 view.querySelectorAll('[data-tab]').forEach(btn=>{if(!available.includes(+btn.dataset.tab))btn.remove()})
 exportRows=[...leaseRows56(D.roomControl?.lease),...(D.roomControl?[['Lịch trực tiếp trong 30 ngày','Tổng gửi','Chờ','Đã nhận','Đã xem'],['Yêu cầu',D.roomControl.total,D.roomControl.waiting,D.roomControl.accepted,D.roomControl.visited]]:[]),...brief.rows,...comparePeriods(s).rows,...days,['Tổng kỳ',...Object.keys(dayLabels).map(k=>c[k])],['Tổng thành viên',a.members],['Cặp hiện tại',a.active],['Tỷ lệ trong kỳ',rate],...inventory,['Khu vực','Số phòng'],...byArea];
 }else if(tab===1){
 view.innerHTML='<section><div class="controlsA"><input id="search" placeholder="Tìm tên, khu vực hoặc mã" aria-label="Tìm thành viên"><select id="state" aria-label="Trạng thái"><option value="">Tất cả trạng thái</option><option>Hiển thị</option><option>Tạm ẩn</option><option>Quản trị đã ẩn</option><option>Giới hạn lời mời</option><option>Tạm dừng</option><option>Đã khóa</option><option>Cần xem xét</option></select></div><div id="people"></div><p>Chọn tên để xem chi tiết. Cờ cần xem xét xuất hiện từ 10 lượt mời trong ngày, không tự động khóa.</p></section>';
 $('#search').value=search;$('#state').value=state;
 $('#search').oninput=$('#state').onchange=people;people();
 }else if(tab===2){
 const detailed=can('history')&&can('behavior')&&links.every(l=>l.path)
 if(!detailed)pairFilter=pairDefaults()
 const hist=[0,0,0,0]
 const recent=links.filter(l=>l.since&&adminDate(l.since)>=s.from&&adminDate(l.since)<=s.today)
 const {n,average,median,within}=waits(recent)
 const rows=links.map(l=>{
  hist[l.score>=90?3:l.score>=80?2:l.score>=70?1:0]++
  return [name(l.a),name(l.b),l.score+'%',time(l.since&&l.delay!=null?l.since-l.delay:null),time(l.since),duration(l.delay),l.chat?'Có':'Chưa']
 })
 const head=['Thành viên A','Thành viên B','Tương thích','Gửi lời mời','Chấp nhận','Thời gian đến khi đồng ý','Chat hai chiều']
 const summary=[[n===1?'Thời gian nhận lời':'Thời gian nhận lời trung bình',duration(average),n+' cặp có đủ dữ liệu'],['Trung vị',n>1?duration(median):'Chưa đủ mẫu','Một nửa số cặp nhận lời trong khoảng này hoặc nhanh hơn'],['Trong 24 giờ',pct(within,n),within+' trên '+n+' cặp'],['Ngắt kết nối',s.current?.ended??'—','Trong kỳ đã chọn']]
 view.innerHTML=note+(detailed?'<section id="pairBoard"></section>':'<p class="hint">Hành trình chi tiết cần quyền xem cặp ghép, lịch sử thành viên và hành vi.</p>')+tiles(summary)+
 card('Từ khi gửi lời mời đến khi đồng ý','<p>Tính trên các cặp nhận lời trong kỳ và hiện còn kết nối. Loại trừ lời mời đang chờ và cặp thiếu mốc thời gian. Đây là thời gian hai người phản hồi nhau.</p>')+
 card('Điểm của '+links.length+' cặp hiện còn kết nối',bars(hist.map((v,i)=>[['Dưới 70%','70% đến dưới 80%','80% đến dưới 90%','Từ 90%'][i],v])))+
 (detailed?'':card('Tất cả cặp hiện còn kết nối',table(head,rows)+'<p>Không gồm cặp bị chặn, tạm dừng hoặc khóa. Chat hai chiều dựa trên tin nhắn còn lưu.</p>'))
 exportRows=[['Từ ngày',s.from,'Đến ngày',s.today],...summary,head,...rows]
 if(detailed)pairBoard(links,s)
 }else if(tab===3){
 const ranked=(obj,titles)=>Object.entries(obj).sort((a,b)=>b[1]-a[1]).map(([k,n])=>[titles[k],n]);
 const h=Array.from({length:24},(_,i)=>[i+'h',D.hours[i]||0]);
 const groups=[['Khu vực tìm kiếm',ranked(D.areas,fields.area[1])],['Bộ lọc',ranked(D.filters,label)],['Theo giờ',h.filter(x=>x[1])]];
 const {windows,features,days:trend,frequency,sendersMatched}=D.usage;
 const o=D.usage.outcomes
 const outcomeHeads=['Mốc hiện tại','Số cặp','Tỷ lệ']
 const outcomeRows=[['Còn kết nối',o.pairs],['Nhắn tin hai chiều',o.chat],['Cùng duyệt thỏa thuận',o.agreement],['Có việc hoàn tất',o.chores],['Cùng xác nhận chi phí',o.ledger],['Cả hai xác nhận đang ở cùng',o.moved]].map(([label,count])=>[label,count,o.pairs?pct(count,o.pairs):'—'])
 const names=featureNames;
 const metrics=Object.entries(names).map(([k,t])=>{
   const {people=0,events=0}=features[k]||{};
   const repeat=D.usage.repeats?(D.usage.repeats[k]||0):null;
   const enough=trend.length>=2&&people&&repeat!=null;
   return [t,people,events,pct(people,D.active),people?(events/people).toLocaleString('vi-VN',{maximumFractionDigits:1}):'—',enough?repeat:'—',enough?pct(repeat,people):'—']
 }).sort((a,b)=>b[1]-a[1]||b[2]-a[2]);
 const heads=['Tính năng','Người dùng','Lượt','Độ phủ','Lượt/người','Dùng từ 2 ngày','Tỷ lệ dùng lại'];
 const bh=behavior(),bhHeads=['Nhóm gốc','Hành động khác','Số người','Có cả hai','Chưa ghi nhận cả hai','Tỷ lệ có cả hai']
 const gap=bh.rows[1]?.[4]
 const hint=gap?gap+' người xem hồ sơ chưa ghi nhận gửi lời mời trong kỳ. Hãy thử làm rõ điểm phù hợp trên hồ sơ rồi so sánh với kỳ có độ dài tương đương.':'Chọn kỳ dài hơn để đối chiếu mức sử dụng và số người dùng lại.'
 const compare=bh.html?card('Những hành động thường đi cùng nhau',bh.html+'<p>'+bhNote+'</p><p class="bhTip">'+hint+'</p><details><summary>Đối chiếu số người từng nhóm</summary>'+table(bhHeads,bh.rows)+'</details>'):'';
 const freq=frequency.map((n,i)=>[['1 ngày','2–3 ngày','4–6 ngày','Từ 7 ngày'][i],n]);
 const dailyRows=trend.map(r=>[dt(r.date),r.people,r.events]);
 const peak=Math.max(1,...trend.map(r=>r.people));
 const plot='<div class="columns activityPlot">'+trend.map(r=>'<div title="'+dt(r.date)+'"><span>'+r.people+'</span><div><i style="height:'+Math.round(124*r.people/peak)+'px"></i></div><small>'+dt(r.date).slice(0,5)+'</small></div>').join('')+'</div>';
 const windowsRows=windows.map((v,i)=>[['1 ngày','7 ngày','30 ngày'][i],v??'—']);
 const headStats=[['Có hoạt động',D.active,'Thành viên trong kỳ'],['Hoạt động từ 2 ngày',trend.length>=2?pct(D.returning,D.active):'—',D.returning+' người hoạt động từ 2 ngày'],['Mời thành công',pct(sendersMatched,c.senders),sendersMatched+' / '+c.senders+' người mời có phản hồi đồng ý'],['Tin nhắn',c.messages,'Trong kỳ báo cáo']];
 const adoptionReport=adoption(),journey=journeyReport()
 view.innerHTML=note+tiles(headStats)+sourceBoard()+featurePanel()+retentionPanel()+weekPanel()+journey.html+cohortPanel()+adoptionReport.html+
 comparePeriods(s).html+compare+
 card('Sau khi kết nối',table(outcomeHeads,outcomeRows)+'<p>Chỉ tính cặp bắt đầu trong kỳ và còn kết nối. Mỗi mốc tính độc lập theo dữ liệu còn lưu, gồm tối đa 40 tin mỗi người gửi. Ở cùng do hai bên tự khai, chưa kiểm chứng độc lập. Không phản hồi không có nghĩa là không ở cùng.</p>')+
 '<div class="grid">'+card('Thành viên hoạt động mỗi ngày',plot+'<details><summary>Xem số liệu từng ngày</summary>'+table(['Ngày','Thành viên','Thao tác'],dailyRows)+'</details>')+
 card('Hoạt động đến '+dt(s.today),table(['Khoảng thời gian','Thành viên'],windowsRows)+'<p>Đếm riêng từng tài khoản trong mỗi khoảng. Dấu — cho biết chưa đủ lịch sử.</p>')+'</div>'+
 card('Mức sử dụng tính năng',table(heads,metrics)+'<p>Độ phủ tính trên thành viên hoạt động trong kỳ. Tỷ lệ dùng lại tính trên người dùng từng tính năng, cần ít nhất hai ngày khác nhau trong kỳ. Nhiều lượt cùng ngày chỉ tính một ngày. Dấu — cho biết chưa đủ dữ liệu. Các mục mới tính từ khi cập nhật, không hồi tố.</p>')+
 '<div class="grid">'+card('Số ngày hoạt động mỗi người',bars(freq))+groups.map(([title,items])=>card(title,bars(items))).join('')+'</div>'+
 '<p>Chỉ tính thao tác ghi nhận được của thành viên, kể cả quản trị. Không tính khách, lần tự tải tin nhắn hay thời gian mở trang. Mời thành công tính theo người có ít nhất một lời mời gửi trong kỳ đã được chấp nhận. Báo cáo không chứa nội dung tìm kiếm và tin nhắn.</p>';
 exportRows=[['Kỳ',s.from,s.today],...headStats,...featureExport(),...retentionExport(),...weekRows(),...journey.rows,...adoptionReport.rows,...comparePeriods(s).rows,bhHeads,...bh.rows,[bhNote],outcomeHeads,...outcomeRows,['Số ngày đến cuối kỳ','Người'],...windowsRows,heads,...metrics,['Ngày','Thành viên','Thao tác'],...dailyRows,['Tần suất','Thành viên'],...freq,...groups.flatMap(([t,items])=>[[t,'Lượt'],...items])];
 setupFeatures()
 setupSources()
 setupRetention()
 setupWeeks()
 setupJourney()
 setupCohorts()
 }else if(tab===4){
 renderReports()
 }else if(tab===5){
 const head=['Thời gian','Thao tác','Hồ sơ','Lý do','Quản trị viên'];
 const rows=D.audit.sort((a,b)=>b.at-a.at).map(a=>[time(a.at),op[a.op],name(a.to),esc(a.reason),String(a.actor).startsWith('operator')?'Quản trị viên · '+esc(a.actor.slice(-6)):name(a.actor)]);
 view.innerHTML=card('50 thao tác gần nhất mỗi hồ sơ',table(head,rows));exportRows=[head,...rows];
 }else{
 const groups=[['Khu vực',s.areas,fields.area[1]],['Ngân sách tối đa',s.budgets,fields.budget[1]],['Giờ ngủ',s.sleep,fields.sleep[1]]];
 view.innerHTML=note+card('Hoạt động từng ngày',table(days[0],days.slice(1).reverse())+'<p>Không cộng số người và cặp giữa các ngày vì có thể trùng. Lượt ghép gồm cả kết nối lại.</p>')+tiles([['Hiển thị',a.visible],['Có ảnh',s.photos],['Có giới thiệu',s.bios],['Lượt lưu hiện có',s.saved]])+'<div class="grid">'+groups.map(([t,obj,labels])=>card(t+' hiện tại',bars(Object.entries(obj).map(([k,v])=>[labels[k],v])))).join('')+'</div>';
 exportRows=[...days,...groups.flatMap(([t,obj,labels])=>[[t,'Hồ sơ hiện tại'],...Object.entries(obj).map(([k,v])=>[labels[k],v])])];
 }
}
function people(){
 search=$('#search').value;state=$('#state').value;
 const norm=t=>t.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d');
 const head=['Thành viên','Khu vực','Trạng thái','Đăng ký','Hoạt động cuối','Gửi','Nhận','Cặp'];
 const rows=D.profiles.filter(p=>(!state||p.state===state||state==='Giới hạn lời mời'&&p.inviteLimited||state==='Quản trị đã ẩn'&&p.adminHidden||state==='Cần xem xét'&&p.alert)&&norm(p.name+' '+fields.area[1][p.area]+' '+p.id.slice(0,8)).includes(norm(search.trim()))).map(p=>[`<button data-user="${p.id}">${esc(p.name)} <small>#${p.id.slice(0,8)}</small></button>`,fields.area[1][p.area],p.state+(p.inviteLimited?' / Giới hạn lời mời':'')+(p.alert?' ⚑':''),time(p.joined),time(p.seen),p.sent,p.received,p.connected]);
 $('#people').innerHTML='<p>'+rows.length+' thành viên</p>'+table(head,rows);
 exportRows=[head,...rows.map(r=>[r[0].replace(/<[^>]+>/g,''),...r.slice(1)])];
}
function inspect(id,f){
 const p=D.profiles.find(x=>x.id===id);
 const visibility=p.adminHidden?'restore':'hide',invites=p.inviteLimited?'allow':'limit'
 const action=p.state==='Đã khóa'?'unlock':'lock';
 dlg.innerHTML='<button id="close">Đóng ×</button><h2>'+name(id)+'</h2><p>#'+id.slice(0,8)+' / '+p.state+'</p>'+
 (D.previewAdmin?'<p class="pvTip" role="status">Xem trước · '+esc(D.previewAdmin)+' · Chỉ đọc</p>':'')+
 (p.protected?'<p>Tài khoản được bảo vệ.</p>':'')+
 (f?'<p>Báo cáo từ '+name(f.by)+' · '+time(f.at)+'</p><p>'+esc(f.reason)+'</p><p>'+(f.closed?'Đã xử lý lúc '+time(f.closed):'Đã chờ '+waitText(f))+'</p><button id="resolve">Đánh dấu đã xử lý</button>':'')+
 (can('history')?'<h3>Lịch sử hoạt động</h3>'+table(['Ngày','Thao tác khác','Lọc','Homie AI'],(p.history||[]).map(([d,...v])=>[dt(d),...v])):'')+
 (id===D.self||p.protected||![visibility,invites,action].some(can)?'':'<h3>Quản lý tài khoản</h3><select id="reason" aria-label="Lý do"><option value="">Chọn lý do</option>'+[...D.reasons,...(p.adminHidden||p.inviteLimited?['Đã xác minh']:[])].map(r=>'<option>'+r+'</option>').join('')+'</select><p>Ẩn hồ sơ sẽ tạm dừng cả trò chuyện và xem phòng. Gỡ ẩn vẫn giữ lựa chọn riêng tư của thành viên.</p><div class="modTools"><button id="visibility">'+op[visibility]+'</button><button id="limit">'+op[invites]+'</button></div><button id="lock">'+op[action]+' tài khoản</button>')+'<p id="feedback" role="alert"></p>';
 dlg.showModal();$('#close').onclick=()=>dlg.close();
 async function submit(type){
  if(D?.previewAdmin)return previewHint(op[type])
  const reason=$('#reason')?.value;
  if(type!=='resolve'&&!reason){$('#feedback').textContent='Chọn lý do trước khi tiếp tục.';return}
  if(busy||!confirm(op[type]+'\n'+p.name+' #'+id.slice(0,8)+'?'))return;
  busy=true;
  try{await api('moderate',{op:type,to:id,reason,at:f?.at,by:f?.by});dlg.close()}
  catch(e){if($('#feedback'))$('#feedback').textContent=e.message;return}
  finally{busy=false}
  await load()
 }
 for(const [id,key] of [['visibility',visibility],['limit',invites],['lock',action],['resolve','resolve']])if(!can(key))$('#'+id)?.remove()
 if(id===D.self||p.protected||f?.closed)$('#resolve')?.remove()
 if($('#resolve'))$('#resolve').onclick=()=>submit('resolve');
 if($('#visibility'))$('#visibility').onclick=()=>submit(visibility)
 if($('#limit'))$('#limit').onclick=()=>submit(invites)
 if($('#lock'))$('#lock').onclick=()=>submit(action);
}
document.onclick=e=>{
 const b=e.target.closest('button');if(!b||!D)return;
 if(b.dataset.queue){
  if(b.dataset.queue==='alert'){search='';state='Cần xem xét';tab=1}
  else{queue={...freshQueue(),mode:b.dataset.queue};tab=4}
  render();view.scrollIntoView({block:'start'});return
 }
 if(b.dataset.window&&['1','2','7','14'].includes(b.dataset.window)){
   const day=n=>new Date(Date.parse(adminDate(D.s.now))-86400000*n).toISOString().slice(0,10)
   load({from:day(+b.dataset.window),until:day(1)})
   return
 }
 if(b.dataset.tab!=null){tab=+b.dataset.tab;render();scrollTo(0,0);$('nav [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})}
 if(b.dataset.user)inspect(b.dataset.user);
 if(b.dataset.flag!=null){const f=D.flags[b.dataset.flag];inspect(f.to,f)}
};
period.onchange=()=>{if(+period.value)load({period:+period.value});else start.focus()};
range.onsubmit=e=>{
 e.preventDefault();
 if(start.value>end.value){$('#notice').textContent='Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.';return}
 period.value='0';load({from:start.value,until:end.value});
};
$('#backup').onclick=async()=>{
  try{
    const source=D
    const {items}=await api('archives',{});
    if(source!==D||busy)return
    dlg.innerHTML='<button id="close">Đóng ×</button><h2>Bản sao báo cáo</h2><p>Tự lưu khi có thay đổi hoặc mở báo cáo, cách nhau ít nhất 6 giờ. Giữ tối đa 28 bản. Mỗi bản gồm số tổng hợp tại thời điểm lưu và hoạt động tối đa 30 ngày.</p>'+table(['Thời điểm','Tài khoản','Cặp hiện tại','Tải về'],items.map((x,i)=>[time(x.at),x.all.members,x.all.active,'<button data-copy="'+i+'">CSV</button>']));
    dlg.showModal();$('#close').onclick=()=>dlg.close();
    if(D.previewAdmin)dlg.insertAdjacentHTML('afterbegin','<p class="pvTip" role="status">Xem trước · Chỉ đọc</p>')
    if(!can('csv'))dlg.querySelectorAll('[data-copy]').forEach(btn=>btn.remove())
    dlg.querySelectorAll('[data-copy]').forEach(btn=>btn.onclick=()=>{
      const x=items[btn.dataset.copy];
      requestExport('backupCsv',()=>download([['Thời điểm',time(x.at)],['Thành viên',x.all.members],['Hiển thị',x.all.visible],['Lời mời tích lũy',x.all.invitations],['Người mời',x.all.senders],['Chấp nhận',x.all.accepted],['Cặp tích lũy',x.all.pairs],['Đang kết nối',x.all.active],['Chat hai chiều',x.all.chatting],['Chờ',x.all.pending],[],['Ngày',...Object.values(dayLabels)],...x.daily.map(r=>[dt(r.date),...Object.keys(dayLabels).map(k=>r[k])])],'Ban-sao-'+x.at));
    });
  }catch(e){$('#notice').textContent=e.message}
};
$('#sync').onclick=()=>load();
const excelButton=document.createElement('button')
excelButton.id='excel';excelButton.textContent='Xuất Excel';excelButton.onclick=()=>requestExport('excel',exportExcel)
$('#csv').before(excelButton)
$('#print').onclick=()=>requestExport('print',async()=>{await document.fonts.ready;if(D)window.print()});
$('#csv').onclick=()=>requestExport('csv',()=>download(exportRows,titles[tab]+'-'+D.s.today));
function download(rows,title){
 const quote=x=>{
  const t=document.createElement('textarea');t.innerHTML=String(x);
  const v=t.value;return '"'+(/^[\s]*[=+@-]/.test(v)?"'":'')+v.replaceAll('"','""')+'"';
 };
 const content=rows.map(row=>row.map(quote).join(',')).join('\r\n');
 const a=document.createElement('a');a.download='RoommateMatch-'+title+'.csv';
 a.href=URL.createObjectURL(new Blob(['\ufeff',content],{type:'text/csv;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};
window.addEventListener('pagehide',deny);
window.addEventListener('pageshow',e=>{if(e.persisted)load()});
function idleReport(){
 return D&&!document.hidden&&!dlg.open&&!view.querySelector(".gxEditor[open],#partner51[open]")&&!document.activeElement?.matches('input,textarea,select,[contenteditable]')&&
  !getSelection()?.toString()&&(+period.value!==0||(start.value===D.s.from&&end.value===D.s.today))
}
function refreshDue(){
 if(!D||document.hidden)return
 ageReport()
 if(interval&&performance.now()-Math.max(lastTry,receivedAt)>=interval*1000&&idleReport())load(query,true)
}
setInterval(refreshDue,1000)
document.addEventListener('visibilitychange',refreshDue)
load();

let backdropDown=false
const onBackdrop=e=>{
 const r=dlg.getBoundingClientRect()
 return e.target===dlg&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)
}
dlg.addEventListener('pointerdown',e=>backdropDown=onBackdrop(e))
dlg.addEventListener('click',e=>{if(backdropDown&&onBackdrop(e))dlg.close();backdropDown=false})

$('#signout').onclick=async()=>{
 try{await api('logout',{});location.replace('/')}
 catch{ $('#notice').textContent='Chưa đăng xuất được. Vui lòng thử lại.' }
};
