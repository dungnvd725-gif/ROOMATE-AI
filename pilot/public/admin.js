import {fields} from './model.js';
const $=q=>document.querySelector(q),view=$('#view'),dlg=$('dialog'),range=$('#range'),[period,start,end]=range.elements;
const titles=['Tổng quan','Thành viên','Ghép đôi','Hành vi','Báo cáo vi phạm','Nhật ký','Báo cáo chi tiết'];
const symbols=['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M3 21v-2a6 6 0 0112 0v2M9 11a4 4 0 100-8 4 4 0 100 8M17 5q6 3 0 6M18 14q4 1 4 6','M10 13a5 5 0 007 0l4-4a5 5 0 00-7-7l-2 2M14 11a5 5 0 00-7 0l-4 4a5 5 0 007 7l2-2','M2 13h5l4-10 4 18 3-8h4','M12 2l9 4v6q0 6-9 10-9-4-9-10V6zM12 7v5M12 16v.1','M4 5v5h5M4 10a9 9 0 119 11M13 7v6l3 2','M4 2h11l5 5v15H4zM8 12h8M8 16h8'];
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const time=t=>t?new Date(t).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'}):'Chưa ghi nhận';
const dt=d=>d.split('-').reverse().join('/');
const pct=(n,d)=>d?(100*n/d).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%':'—';
const card=(name,body)=>`<section><h3>${name}</h3>${body}</section>`;
const tiles=rows=>'<div class="kpis">'+rows.map(([k,v,n])=>`<section><span>${k}</span><strong>${v}</strong><small>${n||''}</small></section>`).join('')+'</div>';
const table=(head,rows)=>'<div class="scroll"><table><thead><tr>'+head.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+(rows.length?'':'<p>Chưa có dữ liệu phù hợp.</p>');
const bars=items=>{const max=Math.max(1,...items.map(x=>x[1]));return items.map(([k,v])=>`<div class="pair"><span>${k}</span><b>${v}</b></div><div class="track"><i style="width:${100*v/max}%"></i></div>`).join('')||'<p>Chưa có dữ liệu trong kỳ.</p>'};
let D,tab=0,exportRows=[],busy=false,query={period:7},search='',state='';
const adminDate=t=>new Date(t+25200000).toISOString().slice(0,10);
const name=id=>esc(D.profiles.find(p=>p.id===id)?.name||'Đã xóa');
const op={lock:'Khóa',unlock:'Mở khóa',resolve:'Đã xử lý'};
const label={area:'Khu vực',budget:'Ngân sách',gender:'Giới tính',score:'Điểm ghép',sleep:'Giờ ngủ',smoke:'Thuốc lá',school:'Trường',photo:'Ảnh',pets:'Thú cưng',age:'Tuổi',home:'Quê quán'};
const dayLabels={joined:'Đăng ký',senders:'Người mời',sent:'Lời mời',accepted:'Được nhận',pairs:'Cặp ghép',connections:'Lượt ghép',declines:'Từ chối',withdrawals:'Rút lời',ended:'Ngắt',messages:'Tin nhắn'};
function deny(){
 D=null;exportRows=[];view.replaceChildren();dlg.close();dlg.replaceChildren();$('#workspace').hidden=true;$('#gate').hidden=false;
 $('#gate h2').textContent='Cần đăng nhập Google bằng tài khoản quản trị';
}
async function api(action,data){
 const r=await fetch('/api/pilot',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,action})});
 if([401,403].includes(r.status)){deny();throw Error('Phiên quản trị không hợp lệ')}
 const d=await r.json();if(!r.ok)throw Error(d.error||'Không thể tải báo cáo');return d
}
async function load(q=query){
 if(busy)return;busy=true;
 $('#notice').textContent='Đang cập nhật…';
 try{
 const data=await api('overview',q);D=data;query=q;
 const s=D.s;
 start.min=end.min=[s.launch,adminDate(s.now-59*86400000)].sort().pop();
 end.max=start.max=adminDate(s.now);start.value=s.from;end.value=s.today;
 $('#backup').textContent=s && D.archivedAt?'Bản sao báo cáo lúc '+time(D.archivedAt)+'  ↗':'Kiểm tra bản sao báo cáo';
 $('#stamp').textContent='HÀ NỘI   /   Cập nhật '+time(s.now);
 $('#gate').hidden=true;$('#workspace').hidden=false;$('#notice').textContent=D.archiveFailed?'Chưa xác nhận được bản sao. Bấm Làm mới để thử lại.':'';render();
 }catch(e){if(D)$('#notice').textContent=e.message;else if(!$('#gate h2').textContent.includes('Google'))$('#gate h2').textContent='Không tải được báo cáo. Hãy tải lại trang.'}
 finally{busy=false}
}
function render(){
 const {s,profiles,links,flags}=D,a=s.all,c=s.current;
 const pending=flags.filter(f=>!f.closed).length;
 $('nav').innerHTML=titles.map((t,i)=>`<button data-tab="${i}" aria-pressed="${tab===i}"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[i]}"/></svg>${t}${i===4&&pending?' ('+pending+')':''}</button>`).join('');
 $('h1').textContent=titles[tab];range.hidden=![0,3,6].includes(tab);
 const days=[['Ngày',...Object.values(dayLabels)],...s.daily.map(r=>[dt(r.date),...Object.keys(dayLabels).map(k=>r[k])])];
 exportRows=days;
 const note='<p class="hint">Kỳ báo cáo '+dt(s.from)+' – '+dt(s.today)+' theo giờ Việt Nam. Dữ liệu theo ngày bắt đầu 22/12/2026, ngày đầu và hôm nay có thể chưa đủ.</p>';
 if(tab===0){
 const delta=k=>s.previous?(c[k]-s.previous[k]>0?'+':'')+(c[k]-s.previous[k])+' so với kỳ trước':'Trong kỳ';
 const max=Math.max(1,...s.daily.flatMap(r=>[r.sent,r.pairs]));
 const chart='<div class="legend">Lời mời <em>Cặp kết nối</em></div><div class="columns">'+s.daily.map(r=>`<div><span>${r.sent} / ${r.pairs}</span><div><i style="height:${134*r.sent/max}px"></i><i style="height:${134*r.pairs/max}px"></i></div><small>${dt(r.date).slice(0,5)}</small></div>`).join('')+'</div>';
 const rate=pct(c.accepted,c.sent);
 view.innerHTML=note+tiles(['joined','senders','sent','pairs'].map(k=>[dayLabels[k],c[k],delta(k)]))+
 '<div class="grid">'+card('Xu hướng kết nối',chart)+card('Tỷ lệ chấp nhận',`<div class="ring" style="--p:${c.sent?100*c.accepted/c.sent:0}%"><b>${rate}</b></div><p>${c.sent?c.accepted+' trong '+c.sent+' lời mời gửi trong kỳ được chấp nhận.':'Chưa có lời mời mới trong kỳ.'}</p>`)+'</div>'+
 tiles([['Thành viên',a.members,a.visible+' hồ sơ hiển thị'],['Có hoạt động 5 phút qua',profiles.filter(p=>p.seen&&s.now-p.seen<300000).length,'Theo thao tác đã ghi'],['Đang kết nối',a.active,a.chatting+' cặp có trao đổi hai chiều'],['Cần xem xét',pending,'Báo cáo chưa xử lý']])+
 card('Tích lũy từ khi bật thống kê',table(['Người mời','Lời mời','Chấp nhận','Tỷ lệ','Cặp thành công','Chờ hiển thị'],[[a.senders,a.invitations,a.accepted,pct(a.accepted,a.invitations),a.pairs,a.pending]]))+
 '<p>Người mời và cặp được đếm duy nhất trong kỳ. Tỷ lệ tính theo ngày gửi, cặp tính theo ngày chấp nhận. Có tính tài khoản quản trị, không gồm hồ sơ mẫu và tài khoản đã xóa.</p>';
 exportRows=[...days,['Tổng kỳ',...Object.keys(dayLabels).map(k=>c[k])],['Tổng thành viên',a.members],['Cặp hiện tại',a.active],['Tỷ lệ trong kỳ',rate]];
 }else if(tab===1){
 view.innerHTML='<section><div class="controlsA"><input id="search" placeholder="Tìm tên, khu vực hoặc mã" aria-label="Tìm thành viên"><select id="state" aria-label="Trạng thái"><option value="">Tất cả trạng thái</option><option>Hiển thị</option><option>Tạm ẩn</option><option>Tạm dừng</option><option>Đã khóa</option><option>Cần xem xét</option></select></div><div id="people"></div><p>Chọn tên để xem chi tiết. Cờ cần xem xét xuất hiện từ 10 lượt mời trong ngày, không tự động khóa.</p></section>';
 $('#search').value=search;$('#state').value=state;
 $('#search').oninput=$('#state').onchange=people;people();
 }else if(tab===2){
 const hist=[0,0,0,0],times=links.map(l=>l.delay).filter(n=>n!=null&&n>=0);
 const rows=links.map(l=>{hist[l.score>=90?3:l.score>=80?2:l.score>=70?1:0]++;return [name(l.a),name(l.b),l.score+'%',l.delay==null?'—':Math.round(l.delay/60000)+' phút',l.chat?'Có':'Chưa']});
 const head=['Thành viên A','Thành viên B','Tương thích','Chờ phản hồi','Chat hai chiều'];
 view.innerHTML=tiles([['Cặp hiện tại',links.length],['Trò chuyện',pct(a.chatting,a.active)],['Chờ trung bình',times.length?Math.round(times.reduce((a,b)=>a+b,0)/times.length)+' phút':'—',times.length+' cặp có thời gian'],['Ngắt trong kỳ',s.current.ended,dt(s.from)+' – '+dt(s.today)]])+card('Điểm theo hồ sơ hiện tại',bars(hist.map((v,i)=>[['Dưới 70%','70–79%','80–89%','90–100%'][i],v])))+card('Cặp đang kết nối',table(head,rows)+'<p>Không gồm cặp bị chặn, tạm dừng hoặc khóa. Trò chuyện hai chiều dựa trên tin nhắn còn lưu.</p>');
 exportRows=[head,...rows];
 }else if(tab===3){
 const ranked=(obj,titles)=>Object.entries(obj).sort((a,b)=>b[1]-a[1]).map(([k,n])=>[titles[k],n]);
 const h=Array.from({length:24},(_,i)=>[i+'h',D.hours[i]||0]);
 const groups=[['Khu vực tìm kiếm',ranked(D.areas,fields.area[1])],['Bộ lọc',ranked(D.filters,label)],['Theo giờ',h.filter(x=>x[1])]];
 const {windows,features,days:trend,frequency,sendersMatched}=D.usage;
 const o=D.usage.outcomes
 const outcomeHeads=['Mốc hiện tại','Số cặp','Tỷ lệ']
 const outcomeRows=[['Còn kết nối',o.pairs],['Nhắn tin hai chiều',o.chat],['Cùng duyệt thỏa thuận',o.agreement],['Có việc hoàn tất',o.chores],['Cùng xác nhận chi phí',o.ledger],['Cả hai xác nhận đang ở cùng',o.moved]].map(([label,count])=>[label,count,o.pairs?pct(count,o.pairs):'—'])
 const names={moveIn:'Cập nhật tình trạng ở cùng',fitVote:'Phản hồi gợi ý',fitSort:'Chọn xếp theo phản hồi',ledger:'Thao tác sổ chi',search:'Tìm và lọc',profile:'Xem hồ sơ',save:'Lưu hoặc bỏ lưu',inbox:'Mở hộp thư',message:'Gửi tin nhắn',district:'Xem khu vực',map:'Mở bản đồ riêng',compare:'Đổi trường trên bản đồ',route:'Mở chỉ đường',living:'Mở trang Sống chung',house:'Thao tác việc nhà',agreement:'Gửi thỏa thuận',agree:'Duyệt thỏa thuận',bill:'Mở chia chi phí',assistant:'Hỏi Mướp'};
 const metrics=Object.entries(names).map(([k,t])=>{
   const {people=0,events=0}=features[k]||{};
   return [t,people,events,pct(people,D.active),people?(events/people).toLocaleString('vi-VN',{maximumFractionDigits:1}):'—']
 }).sort((a,b)=>b[1]-a[1]||b[2]-a[2]);
 const heads=['Tính năng','Người dùng','Lượt','Độ phủ','Lượt/người'];
 const freq=frequency.map((n,i)=>[['1 ngày','2–3 ngày','4–6 ngày','Từ 7 ngày'][i],n]);
 const dailyRows=trend.map(r=>[dt(r.date),r.people,r.events]);
 const peak=Math.max(1,...trend.map(r=>r.people));
 const plot='<div class="columns activityPlot">'+trend.map(r=>'<div title="'+dt(r.date)+'"><span>'+r.people+'</span><div><i style="height:'+Math.round(124*r.people/peak)+'px"></i></div><small>'+dt(r.date).slice(0,5)+'</small></div>').join('')+'</div>';
 const windowsRows=windows.map((v,i)=>[['1 ngày','7 ngày','30 ngày'][i],v??'—']);
 const headStats=[['Có hoạt động',D.active,'Thành viên trong kỳ'],['Tỷ lệ quay lại',pct(D.returning,D.active),D.returning+' người hoạt động từ 2 ngày'],['Mời thành công',pct(sendersMatched,c.senders),sendersMatched+' / '+c.senders+' người mời có phản hồi đồng ý'],['Tin nhắn',c.messages,'Trong kỳ báo cáo']];
 view.innerHTML=note+tiles(headStats)+
 card('Sau khi kết nối',table(outcomeHeads,outcomeRows)+'<p>Chỉ tính cặp bắt đầu trong kỳ và còn kết nối. Mỗi mốc tính độc lập theo dữ liệu còn lưu, gồm tối đa 40 tin mỗi người gửi. Ở cùng do hai bên tự khai, chưa kiểm chứng độc lập. Không phản hồi không có nghĩa là không ở cùng.</p>')+
 '<div class="grid">'+card('Thành viên hoạt động mỗi ngày',plot+'<details><summary>Xem số liệu từng ngày</summary>'+table(['Ngày','Thành viên','Thao tác'],dailyRows)+'</details>')+
 card('Hoạt động đến '+dt(s.today),table(['Khoảng thời gian','Thành viên'],windowsRows)+'<p>Đếm riêng từng tài khoản trong mỗi khoảng. Dấu — cho biết chưa đủ lịch sử.</p>')+'</div>'+
 card('Mức sử dụng tính năng',table(heads,metrics)+'<p>Độ phủ tính trên thành viên hoạt động trong kỳ. Mỗi người chỉ tính một lần mỗi tính năng. Các mục mới tính từ khi cập nhật, không hồi tố.</p>')+
 '<div class="grid">'+card('Số ngày hoạt động mỗi người',bars(freq))+groups.map(([title,items])=>card(title,bars(items))).join('')+'</div>'+
 '<p>Chỉ tính thao tác ghi nhận được của thành viên, kể cả quản trị. Không tính khách, lần tự tải tin nhắn hay thời gian mở trang. Mời thành công tính theo người có ít nhất một lời mời gửi trong kỳ đã được chấp nhận. Báo cáo không chứa nội dung tìm kiếm và tin nhắn.</p>';
 exportRows=[['Kỳ',s.from,s.today],...headStats,outcomeHeads,...outcomeRows,['Số ngày đến cuối kỳ','Người'],...windowsRows,heads,...metrics,['Ngày','Thành viên','Thao tác'],...dailyRows,['Tần suất','Thành viên'],...freq,...groups.flatMap(([t,items])=>[[t,'Lượt'],...items])];
 }else if(tab===4){
 const head=['Thời gian','Người báo','Hồ sơ','Lý do','Trạng thái'];
 const rows=flags.sort((a,b)=>Number(!!a.closed)-Number(!!b.closed)||b.at-a.at).map((f,i)=>[time(f.at),name(f.by),name(f.to),esc(f.reason),f.closed?'Đã xử lý':`<button data-flag="${i}">Xem xét</button>`]);
 view.innerHTML=card(pending+' báo cáo đang chờ',table(head,rows));exportRows=[head,...rows.map((r,i)=>[...r.slice(0,4),flags[i].closed?'Đã xử lý':'Chờ'])];
 }else if(tab===5){
 const head=['Thời gian','Thao tác','Hồ sơ','Lý do','Quản trị viên'];
 const rows=D.audit.sort((a,b)=>b.at-a.at).map(a=>[time(a.at),op[a.op],name(a.to),esc(a.reason),name(a.actor)]);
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
 const rows=D.profiles.filter(p=>(!state||p.state===state||state==='Cần xem xét'&&p.alert)&&norm(p.name+' '+fields.area[1][p.area]+' '+p.id.slice(0,8)).includes(norm(search.trim()))).map(p=>[`<button data-user="${p.id}">${esc(p.name)} <small>#${p.id.slice(0,8)}</small></button>`,fields.area[1][p.area],p.state+(p.alert?' ⚑':''),time(p.joined),time(p.seen),p.sent,p.received,p.connected]);
 $('#people').innerHTML='<p>'+rows.length+' thành viên</p>'+table(head,rows);
 exportRows=[head,...rows.map(r=>[r[0].replace(/<[^>]+>/g,''),...r.slice(1)])];
}
function inspect(id,f){
 const p=D.profiles.find(x=>x.id===id);
 const action=p.state==='Đã khóa'?'unlock':'lock';
 dlg.innerHTML='<button id="close">Đóng ×</button><h2>'+name(id)+'</h2><p>#'+id.slice(0,8)+' / '+p.state+'</p>'+
 (f?'<p>Báo cáo từ '+name(f.by)+' — '+esc(f.reason)+'</p><button id="resolve">Đánh dấu đã xử lý</button>':'')+
 '<h3>Lịch sử hoạt động</h3>'+table(['Ngày','Thao tác khác','Lọc','Mướp'],p.history.map(([d,...v])=>[dt(d),...v]))+
 (id===D.self?'':'<h3>Quản lý tài khoản</h3><select id="reason" aria-label="Lý do"><option value="">Chọn lý do</option>'+D.reasons.map(r=>'<option>'+r+'</option>').join('')+'</select><button id="lock">'+op[action]+' tài khoản</button>')+'<p id="feedback" role="alert"></p>';
 dlg.showModal();$('#close').onclick=()=>dlg.close();
 async function submit(type){
  const reason=$('#reason')?.value;
  if(type!=='resolve'&&!reason){$('#feedback').textContent='Chọn lý do trước khi tiếp tục.';return}
  if(busy||!confirm(op[type]+' — '+p.name+' #'+id.slice(0,8)+'?'))return;
  busy=true;
  try{await api('moderate',{op:type,to:id,reason,at:f?.at,by:f?.by});dlg.close()}
  catch(e){if($('#feedback'))$('#feedback').textContent=e.message;return}
  finally{busy=false}
  await load()
 }
 if(f)$('#resolve').onclick=()=>submit('resolve');
 if($('#lock'))$('#lock').onclick=()=>submit(action);
}
document.onclick=e=>{
 const b=e.target.closest('button');if(!b||!D)return;
 if(b.dataset.tab!=null){tab=+b.dataset.tab;render();scrollTo(0,0)}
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
    const {items}=await api('archives',{});
    dlg.innerHTML='<button id="close">Đóng ×</button><h2>Bản sao báo cáo</h2><p>Tự lưu khi có thay đổi hoặc mở báo cáo, cách nhau ít nhất 6 giờ. Giữ tối đa 28 bản. Mỗi bản gồm số tổng hợp tại thời điểm lưu và hoạt động tối đa 30 ngày.</p>'+table(['Thời điểm','Tài khoản','Cặp hiện tại','Tải về'],items.map((x,i)=>[time(x.at),x.all.members,x.all.active,'<button data-copy="'+i+'">CSV</button>']));
    dlg.showModal();$('#close').onclick=()=>dlg.close();
    dlg.querySelectorAll('[data-copy]').forEach(btn=>btn.onclick=()=>{
      const x=items[btn.dataset.copy];
      download([['Thời điểm',time(x.at)],['Thành viên',x.all.members],['Hiển thị',x.all.visible],['Lời mời tích lũy',x.all.invitations],['Người mời',x.all.senders],['Chấp nhận',x.all.accepted],['Cặp tích lũy',x.all.pairs],['Đang kết nối',x.all.active],['Chat hai chiều',x.all.chatting],['Chờ',x.all.pending],[],['Ngày',...Object.values(dayLabels)],...x.daily.map(r=>[dt(r.date),...Object.keys(dayLabels).map(k=>r[k])])],'Ban-sao-'+x.at);
    });
  }catch(e){$('#notice').textContent=e.message}
};
$('#sync').onclick=()=>load();
$('#print').onclick=()=>window.print();
$('#csv').onclick=()=>download(exportRows,titles[tab]+'-'+D.s.today);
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
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&D&&!dlg.open&&Date.now()-D.s.now>60000)load()});
load();
