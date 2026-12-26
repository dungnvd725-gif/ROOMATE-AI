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
function deny(){
 D=null;exportRows=[];view.replaceChildren();dlg.close();dlg.replaceChildren();$('#workspace').hidden=true;$('#gate').hidden=false;
 $('#gate h2').textContent='Cần đăng nhập Google bằng tài khoản quản trị';
}
async function api(action,data){
 const r=await fetch('/api/pilot',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,action})});
 if([401,403].includes(r.status)){deny();throw Error('Phiên quản trị không hợp lệ')}
 const d=await r.json();if(!r.ok)throw Error(d.error||'Không thể tải báo cáo');return d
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
rateSelect.onchange=()=>{interval=Number(rateSelect.value);ageReport()}
async function load(q=query,auto=false){
 if(busy){if(!auto)nextQuery=q;return}busy=true;lastTry=performance.now();
 $('#notice').textContent='Đang cập nhật…';
 try{
 const data=await api('overview',q);
 if(auto&&(!idleReport()||!interval)){$('#notice').textContent='';return}
 const positions=auto?[...view.querySelectorAll('.scroll,.columns')].map(el=>el.scrollLeft):[]
 const navX=$('nav').scrollLeft
 D=data;query=q;receivedAt=performance.now()
 period.value=String(q.period||0);
 const s=D.s;
 start.min=end.min=[s.launch,adminDate(s.now-59*86400000)].sort().pop();
 end.max=start.max=adminDate(s.now);start.value=s.from;end.value=s.today;
 $('#backup').textContent=s && D.archivedAt?'Bản sao báo cáo lúc '+time(D.archivedAt):'Kiểm tra bản sao báo cáo';
 ageReport()
 $('#gate').hidden=true;$('#workspace').hidden=false;$('#notice').textContent=D.archiveFailed?'Chưa xác nhận được bản sao. Bấm Làm mới để thử lại.':'';render();
 if(auto){$('nav').scrollLeft=navX;view.querySelectorAll('.scroll,.columns').forEach((el,i)=>el.scrollLeft=positions[i]||0)}
 }catch(e){if(D){period.value=String(query.period||0);start.value=D.s.from;end.value=D.s.today;$('#notice').textContent='Đang giữ báo cáo cũ. '+e.message;}else if(!$('#gate h2').textContent.includes('Google'))$('#gate h2').textContent='Không tải được báo cáo. Hãy tải lại trang.'}
 finally{busy=false;if(nextQuery){const next=nextQuery;nextQuery=null;load(next)}}
}
titles.push('Lượt truy cập')
symbols.push('M3 3v18h18M7 16v-4m5 4V6m5 10V9')
function trafficPanel(compact){
 const t=D.traffic
 if(!t)return card('Lượt truy cập','<p>Chưa tải được thống kê. Hãy thử Làm mới.</p>')
 const rows=t.rows.filter(r=>r.opens)
 if(!rows.length)return card('Lượt truy cập','<p>Chưa có lượt mở đồng ý thống kê trong kỳ. Số đăng ký thực tế nằm ở Tổng quan.</p>')
 const sum=k=>rows.reduce((a,r)=>a+r[k],0)
 const opens=sum('opens'), guests=sum('guests'), starts=sum('starts'), joined=sum('joined'), clicks=sum('clicks')
 const summary=tiles([['Lượt mở trang',opens,sum('mobile')+' trên màn hình nhỏ'],['Khách chưa đăng ký',guests-joined,'Lượt mở chưa tạo tài khoản'],['Khách đã đăng ký',joined,'Lượt mở có tạo tài khoản'],['Tỷ lệ đăng ký',pct(joined,guests),'Trên '+guests+' lượt mở của khách']])
 const info='<p class="hint">Chỉ tính lượt mở đồng ý thống kê từ '+time(t.since)+'. Tải lại trang tính lượt mới. Một người có thể mở nhiều lần.</p>'
 if(compact)return '<button class="trafficLink" data-tab="7">Lượt truy cập và đăng ký ›</button>'+summary+info
 const head=['Ngày mở','Lượt mở','Khách','Đã đăng nhập','Mở đăng ký','Đăng ký xong','Chưa đăng ký','Tỷ lệ','Lượt bấm','Có tương tác','Màn hình nhỏ']
 const daily=rows.map(r=>[dt(r.date),r.opens,r.guests,r.opens-r.guests,r.starts,r.joined,r.guests-r.joined,pct(r.joined,r.guests),r.clicks,r.engaged,r.mobile])
 exportRows=[head,...daily,['Tổng kỳ',opens,guests,opens-guests,starts,joined,guests-joined,pct(joined,guests),clicks,sum('engaged'),sum('mobile')]]
 return summary+info+'<div class="grid">'+card('Từ truy cập đến đăng ký',bars([['Khách mở trang',guests],['Mở mẫu đăng ký',starts],['Tạo tài khoản thành công',joined]])+'<p>'+ (starts-joined)+' lượt mở mẫu chưa hoàn tất. Tỷ lệ hoàn tất '+pct(joined,starts)+'.</p>')+
 card('Tương tác',table(['Chỉ số','Trong kỳ'],[['Bấm nút và liên kết',clicks],['Lượt mở có bấm',sum('engaged')],['Số lần bấm / lượt mở',(clicks/opens).toLocaleString('vi-VN',{maximumFractionDigits:1})],['Đã đăng nhập khi mở',opens-guests],['Màn hình đến 760 px',pct(sum('mobile'),opens)]]))+'</div>'+
 card('Theo ngày có dữ liệu',table(head,daily.reverse())+'<p>Khách là lượt mở khi chưa đăng nhập. Đăng ký được tính theo ngày mở trang, khi máy chủ tạo tài khoản thành công trong cùng lượt. Khách đăng nhập tài khoản cũ vẫn thuộc nhóm chưa tạo tài khoản mới. Lượt bấm đo thao tác trong trang, không đo lượt nhấp quảng cáo bên ngoài.</p><p>Không gồm lượt từ chối thống kê. Có thể thiếu lượt khi đóng trang nhanh hoặc mất mạng. Tổng quan hiển thị số tài khoản thực tế theo ngày đăng ký.</p>')
}
titles.push('Tăng trưởng')
symbols.push('M3 18L9 11L13 15L21 5M14 5H21V12')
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
 const cohortHead=['Ngày quay lại','Có hoạt động','Đủ thời gian','Đang chờ','Tỷ lệ']
 const cohorts=g.cohorts.map(c=>['Ngày '+c.day,c.returned,c.eligible,c.waiting,ratio(c.returned,c.eligible)])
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
 view.innerHTML='<div class="grDash"><h2>Hiện tại</h2><p class="hint">Số liệu tại lần tải gần nhất, độc lập với kỳ báo cáo. Hoạt động gần đây không đồng nghĩa đang trực tuyến.</p>'+tiles(summary)+
 '<div class="grid">'+card('Hồ sơ còn thiếu thông tin',bars(missing)+'<p>Chỉ tính hồ sơ hiển thị. Một người có thể thiếu nhiều mục. Ảnh đại diện là tùy chọn.</p>')+
 card('Thời gian chờ phản hồi',bars(wait)+'<p>Không tính tài khoản bị khóa, bị quản trị ẩn, tạm dừng hoặc cặp đã chặn nhau.</p>')+'</div>'+
 '<h2>Phân tích theo kỳ</h2>'+note+tiles(performanceRows)+
 card('Tỷ lệ quay lại sau đăng ký',table(cohortHead,cohorts)+'<p>Chọn người đăng ký trong kỳ và kiểm tra hoạt động đúng ngày thứ 1, 7 hoặc 14 sau ngày đăng ký, kể cả ngoài kỳ. Chỉ tính ngày đã kết thúc theo giờ Việt Nam. Nhóm đang chờ chưa vào mẫu số.</p>')+
 card('Hoạt động theo giờ Việt Nam',chart+'<p>Mỗi tài khoản được tính một lần trong từng khung giờ của cả kỳ. Ví dụ, 08h gồm các hoạt động từ 08:00 đến trước 09:00.</p>')+
 (ideas.length?card('Gợi ý thử nghiệm','<ul>'+ideas.map(t=>'<li>'+t+'</li>').join('')+'</ul><p>Đây là gợi ý để kiểm chứng. Mẫu nhỏ và ngày chưa đủ có thể làm thay đổi thứ hạng.</p>'):'')+
 card('Tìm kiếm và nguồn phòng',table(areaHead,rows)+'<p>Lượt tìm theo khu vực có thể lặp lại. Hồ sơ được nhóm theo nơi muốn ở, phòng theo nơi đăng. Các cột hiện tại không phải số liệu lịch sử.</p>')+
 '<p class="hint">Tính cả tài khoản quản trị có hoạt động, không gồm tài khoản đã xóa. Kết quả của cặp phản ánh trạng thái hiện tại, kể cả sau kỳ đã chọn.</p></div>'
 exportRows=[['Giờ Việt Nam',stamp],['Hiện tại'],...summary,['Mục còn thiếu','Hồ sơ'],...missing,['Chờ phản hồi','Lời mời'],...wait,['Kỳ',s.from,s.today],...performanceRows,cohortHead,...cohorts,['Giờ Việt Nam','Tài khoản','Lượt'],...slots,['Ngày','Tài khoản','Lượt'],...series,areaHead,...rows]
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
 const measuring=s.today===adminDate(s.now)
 const trend=u.days.map(d=>d.people),max=Math.max(1,...trend)
 const highlight=trend.length>1?'<div class="qbPlot" role="img" aria-label="Tài khoản hoạt động theo ngày, cao nhất '+max+'">'+trend.map((v,i)=>'<i title="'+dt(u.days[i].date)+', '+v+' tài khoản" style="height:'+Math.max(3,v*100/max)+'%"></i>').join('')+'</div>':''
 const summary=[['Đăng ký',c.joined],['Người gửi lời mời',c.senders],['Cặp kết nối',c.pairs],['Tin nhắn',c.messages]]
 const bars=[['Gửi lời mời',c.sent,c.sent],['Được chấp nhận',c.accepted,c.sent],['Cặp còn kết nối',o.pairs,o.pairs],['Đã trò chuyện hai chiều',o.chat,o.pairs]]
 const flow=bars.map(([label,v,base],i)=>'<div class="qbStep"><div><span>'+label+'</span><b>'+v+'</b></div><progress aria-label="'+label+'" max="'+Math.max(1,base)+'" value="'+v+'"></progress></div>').join('')
 const warning=g?.pending[2]?['Có '+g.pending[2]+' lời mời đã chờ ít nhất 72 giờ. Kiểm tra khả năng phản hồi trước khi tăng lượt mời.',8,'Xem thời gian chờ']:
  o.pairs>o.chat?[o.pairs-o.chat+' cặp còn kết nối chưa ghi nhận trò chuyện hai chiều. Thử cải thiện gợi ý mở lời.',6,'Xem kết quả kết nối']:
  g&&g.complete<g.visible?[g.visible-g.complete+' hồ sơ hiển thị còn thiếu thông tin cơ bản. Xem mục nào thường bị bỏ qua.',8,'Xem chất lượng hồ sơ']:
  ['Theo dõi số người quay lại sau đăng ký để đánh giá mức độ gắn bó.',8,'Xem tỷ lệ quay lại']
 const head=['Chỉ số','Kết quả','Cách đọc']
 const first=dt(s.from),last=dt(s.today)
 const html='<div class="qb"><div class="qbTop"><div><small>RoommateMatch &nbsp; / &nbsp; '+first+' đến '+last+'</small><h2>'+active+' tài khoản hoạt động</h2><p>'+(measuring?'Hôm nay chưa kết thúc. ':'')+'Theo giờ Việt Nam'+(s.from===s.launch?', ngày đầu thu thập chưa đủ.':'.')+'</p></div>'+(highlight?'<div class="qbTrend">'+highlight+'<small>Hoạt động theo ngày, cao nhất '+Math.max(...trend)+'</small></div>':'')+'</div>'+
 '<div class="qbFour">'+summary.map(([k,n])=>'<div><span>'+k+'</span><strong>'+n+'</strong></div>').join('')+'</div>'+
 '<div class="qbSplit"><section><h3>Từ lời mời đến trò chuyện</h3>'+flow+'<p>Hai thanh đầu tính theo ngày gửi. Hai thanh sau tính theo ngày kết nối và trạng thái hiện tại.</p></section>'+
 '<section><h3>Điểm cần chú ý</h3><p>'+warning[0]+'</p><button data-tab="'+warning[1]+'">'+warning[2]+'</button><p>Hồ sơ và lời mời đang chờ phản ánh thời điểm tải báo cáo.</p></section></div>'+
 card('Bảng chỉ số nhanh',table(head,rates)+'<p>Tần suất tính theo ngày lịch Việt Nam. “Chưa đủ” khi thiếu lịch sử, kỳ quá ngắn hoặc mẫu số bằng 0. Trò chuyện dựa trên tin nhắn còn lưu. Việc ở ghép do hai bên tự khai.</p>')+'</div>'
 return {html,rows:[['Báo cáo nhanh',s.from,s.today],['Thời điểm tải',time(s.now)],['Tài khoản hoạt động',active],...summary,head,...rates,['Gợi ý',warning[0]],['Ngày','Tài khoản hoạt động'],...u.days.map(d=>[dt(d.date),d.people])]}
}
function render(){
 const {s,profiles,links,flags}=D,a=s.all,c=s.current;
 const pending=flags.filter(f=>!f.closed).length;
 $('nav').innerHTML=[0,8,1,2,3,4,5,6,7].map(i=>`<button data-tab="${i}" aria-pressed="${tab===i}"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[i]}"/></svg>${titles[i]}${i===4&&pending?' ('+pending+')':''}</button>`).join('');
 $('h1').textContent=titles[tab];range.hidden=![0,3,6,7,8].includes(tab);
 const days=[['Ngày',...Object.values(dayLabels)],...s.daily.map(r=>[dt(r.date),...Object.keys(dayLabels).map(k=>r[k])])];
 exportRows=days;
 const note='<p class="hint">Kỳ báo cáo '+dt(s.from)+' đến '+dt(s.today)+' theo giờ Việt Nam. Dữ liệu theo ngày bắt đầu 22/12/2026, ngày đầu và hôm nay có thể chưa đủ.</p>';
 if(tab===8){growthPanel(note)}else if(tab===7){
 exportRows=[['Chưa có dữ liệu truy cập trong kỳ']]
 view.innerHTML=trafficPanel(false)
 }else if(tab===0){
 const wasOpen=!!view.querySelector('.qbDetails[open]')
 const rooms=D.usage.rooms
 const inventory=[['Phòng hiển thị',rooms.total],['Chỗ còn trống',rooms.slots],['Ảnh phòng',rooms.photos],['Video phòng',rooms.videos],['Phòng có giá',rooms.withPrice]]
 const byArea=Object.entries(rooms.byArea).map(([i,n])=>[fields.area[1][i],n]).sort((a,b)=>b[1]-a[1])
 const delta=k=>s.previous?(c[k]-s.previous[k]>0?'+':'')+(c[k]-s.previous[k])+' so với kỳ trước':'Trong kỳ';
 const max=Math.max(1,...s.daily.flatMap(r=>[r.sent,r.pairs]));
 const chart='<div class="legend">Lời mời <em>Cặp kết nối</em></div><div class="columns">'+s.daily.map(r=>`<div><span>${r.sent} / ${r.pairs}</span><div><i style="height:${134*r.sent/max}px"></i><i style="height:${134*r.pairs/max}px"></i></div><small>${dt(r.date).slice(0,5)}</small></div>`).join('')+'</div>';
 const rate=pct(c.accepted,c.sent);
 view.innerHTML=note+tiles(['joined','senders','sent','pairs'].map(k=>[dayLabels[k],c[k],delta(k)]))+
 '<div class="grid">'+card('Xu hướng kết nối',chart)+card('Tỷ lệ chấp nhận',`<div class="ring" style="--p:${c.sent?100*c.accepted/c.sent:0}%"><b>${rate}</b></div><p>${c.sent?c.accepted+' trong '+c.sent+' lời mời gửi trong kỳ được chấp nhận.':'Chưa có lời mời mới trong kỳ.'}</p>`)+'</div>'+
 tiles([['Thành viên',a.members,a.visible+' hồ sơ hiển thị'],['Có hoạt động 5 phút qua',D.growth?.recent[0]??profiles.filter(p=>p.seen&&p.seen<=s.now&&s.now-p.seen<300000).length,'Theo thao tác đã ghi'],['Đang kết nối',a.active,a.chatting+' cặp có trao đổi hai chiều'],['Cần xem xét',pending,'Báo cáo chưa xử lý']])+
 '<div class="grid">'+card('Phòng hiện có',table(['Nội dung','Số lượng'],inventory))+card('Phòng theo khu vực',byArea.length?bars(byArea):'<p>Chưa có phòng hiển thị.</p>')+'</div>'+
 card('Tích lũy từ khi bật thống kê',table(['Người mời','Lời mời','Chấp nhận','Tỷ lệ','Cặp thành công','Lời mời chưa được nhận'],[[a.senders,a.invitations,a.accepted,pct(a.accepted,a.invitations),a.pairs,a.pending]]))+
 '<p>Người mời và cặp được đếm duy nhất trong kỳ. Tỷ lệ tính theo ngày gửi, cặp tính theo ngày chấp nhận. Có tính tài khoản quản trị, không gồm hồ sơ mẫu và tài khoản đã xóa.</p>';
 view.insertAdjacentHTML('beforeend',trafficPanel(true))
 const brief=executive()
 view.innerHTML=brief.html+'<details class="qbDetails" '+(wasOpen?'open':'')+'><summary>Xem báo cáo chi tiết</summary>'+view.innerHTML+'</details>'
 exportRows=[...brief.rows,...days,['Tổng kỳ',...Object.keys(dayLabels).map(k=>c[k])],['Tổng thành viên',a.members],['Cặp hiện tại',a.active],['Tỷ lệ trong kỳ',rate],...inventory,['Khu vực','Số phòng'],...byArea];
 }else if(tab===1){
 view.innerHTML='<section><div class="controlsA"><input id="search" placeholder="Tìm tên, khu vực hoặc mã" aria-label="Tìm thành viên"><select id="state" aria-label="Trạng thái"><option value="">Tất cả trạng thái</option><option>Hiển thị</option><option>Tạm ẩn</option><option>Quản trị đã ẩn</option><option>Giới hạn lời mời</option><option>Tạm dừng</option><option>Đã khóa</option><option>Cần xem xét</option></select></div><div id="people"></div><p>Chọn tên để xem chi tiết. Cờ cần xem xét xuất hiện từ 10 lượt mời trong ngày, không tự động khóa.</p></section>';
 $('#search').value=search;$('#state').value=state;
 $('#search').oninput=$('#state').onchange=people;people();
 }else if(tab===2){
 const hist=[0,0,0,0]
 const recent=links.filter(l=>l.since&&adminDate(l.since)>=s.from&&adminDate(l.since)<=s.today)
 const {n,average,median,within}=waits(recent)
 const rows=links.map(l=>{
  hist[l.score>=90?3:l.score>=80?2:l.score>=70?1:0]++
  return [name(l.a),name(l.b),l.score+'%',time(l.since&&l.delay!=null?l.since-l.delay:null),time(l.since),duration(l.delay),l.chat?'Có':'Chưa']
 })
 const head=['Thành viên A','Thành viên B','Tương thích','Gửi lời mời','Chấp nhận','Thời gian đến khi đồng ý','Chat hai chiều']
 const summary=[[n===1?'Thời gian nhận lời':'Thời gian nhận lời trung bình',duration(average),n+' cặp có đủ dữ liệu'],['Trung vị',n>1?duration(median):'Chưa đủ mẫu','Một nửa số cặp nhận lời trong khoảng này hoặc nhanh hơn'],['Trong 24 giờ',pct(within,n),within+' trên '+n+' cặp'],['Ngắt kết nối',s.current.ended,'Trong kỳ đã chọn']]
 view.innerHTML=note+tiles(summary)+
 card('Từ khi gửi lời mời đến khi đồng ý','<p>Tính trên các cặp nhận lời trong kỳ và hiện còn kết nối. Loại trừ lời mời đang chờ và cặp thiếu mốc thời gian. Đây là thời gian hai người phản hồi nhau.</p>')+
 card('Điểm của '+links.length+' cặp hiện còn kết nối',bars(hist.map((v,i)=>[['Dưới 70%','70% đến dưới 80%','80% đến dưới 90%','Từ 90%'][i],v])))+
 card('Tất cả cặp hiện còn kết nối',table(head,rows)+'<p>Không gồm cặp bị chặn, tạm dừng hoặc khóa. Chat hai chiều dựa trên tin nhắn còn lưu.</p>')
 exportRows=[['Từ ngày',s.from,'Đến ngày',s.today],...summary,head,...rows]
 }else if(tab===3){
 const ranked=(obj,titles)=>Object.entries(obj).sort((a,b)=>b[1]-a[1]).map(([k,n])=>[titles[k],n]);
 const h=Array.from({length:24},(_,i)=>[i+'h',D.hours[i]||0]);
 const groups=[['Khu vực tìm kiếm',ranked(D.areas,fields.area[1])],['Bộ lọc',ranked(D.filters,label)],['Theo giờ',h.filter(x=>x[1])]];
 const {windows,features,days:trend,frequency,sendersMatched}=D.usage;
 const o=D.usage.outcomes
 const outcomeHeads=['Mốc hiện tại','Số cặp','Tỷ lệ']
 const outcomeRows=[['Còn kết nối',o.pairs],['Nhắn tin hai chiều',o.chat],['Cùng duyệt thỏa thuận',o.agreement],['Có việc hoàn tất',o.chores],['Cùng xác nhận chi phí',o.ledger],['Cả hai xác nhận đang ở cùng',o.moved]].map(([label,count])=>[label,count,o.pairs?pct(count,o.pairs):'—'])
 const names={flash:'Yêu cầu Gemini Flash',room:'Cập nhật phòng',pairAnalysis:'Phân tích hai hồ sơ',moveIn:'Cập nhật tình trạng ở cùng',fitVote:'Phản hồi gợi ý',fitSort:'Chọn xếp theo phản hồi',ledger:'Thao tác sổ chi',search:'Tìm và lọc',profile:'Xem hồ sơ',save:'Lưu hoặc bỏ lưu',inbox:'Mở hộp thư',message:'Gửi tin nhắn',district:'Xem khu vực',map:'Mở bản đồ riêng',compare:'Đổi trường trên bản đồ',route:'Mở chỉ đường',living:'Mở trang Sống chung',house:'Thao tác việc nhà',agreement:'Gửi thỏa thuận',agree:'Duyệt thỏa thuận',bill:'Mở chia chi phí',assistant:'Trò chuyện với Homie AI'};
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
 const rows=D.profiles.filter(p=>(!state||p.state===state||state==='Giới hạn lời mời'&&p.inviteLimited||state==='Quản trị đã ẩn'&&p.adminHidden||state==='Cần xem xét'&&p.alert)&&norm(p.name+' '+fields.area[1][p.area]+' '+p.id.slice(0,8)).includes(norm(search.trim()))).map(p=>[`<button data-user="${p.id}">${esc(p.name)} <small>#${p.id.slice(0,8)}</small></button>`,fields.area[1][p.area],p.state+(p.inviteLimited?' / Giới hạn lời mời':'')+(p.alert?' ⚑':''),time(p.joined),time(p.seen),p.sent,p.received,p.connected]);
 $('#people').innerHTML='<p>'+rows.length+' thành viên</p>'+table(head,rows);
 exportRows=[head,...rows.map(r=>[r[0].replace(/<[^>]+>/g,''),...r.slice(1)])];
}
function inspect(id,f){
 const p=D.profiles.find(x=>x.id===id);
 const visibility=p.adminHidden?'restore':'hide',invites=p.inviteLimited?'allow':'limit'
 const action=p.state==='Đã khóa'?'unlock':'lock';
 dlg.innerHTML='<button id="close">Đóng ×</button><h2>'+name(id)+'</h2><p>#'+id.slice(0,8)+' / '+p.state+'</p>'+
 (f?'<p>Báo cáo từ '+name(f.by)+'</p><p>'+esc(f.reason)+'</p><button id="resolve">Đánh dấu đã xử lý</button>':'')+
 '<h3>Lịch sử hoạt động</h3>'+table(['Ngày','Thao tác khác','Lọc','Homie AI'],p.history.map(([d,...v])=>[dt(d),...v]))+
 (id===D.self?'':'<h3>Quản lý tài khoản</h3><select id="reason" aria-label="Lý do"><option value="">Chọn lý do</option>'+[...D.reasons,...(p.adminHidden||p.inviteLimited?['Đã xác minh']:[])].map(r=>'<option>'+r+'</option>').join('')+'</select><p>Ẩn hồ sơ sẽ tạm dừng cả trò chuyện và xem phòng. Gỡ ẩn vẫn giữ lựa chọn riêng tư của thành viên.</p><div class="modTools"><button id="visibility">'+op[visibility]+'</button><button id="limit">'+op[invites]+'</button></div><button id="lock">'+op[action]+' tài khoản</button>')+'<p id="feedback" role="alert"></p>';
 dlg.showModal();$('#close').onclick=()=>dlg.close();
 async function submit(type){
  const reason=$('#reason')?.value;
  if(type!=='resolve'&&!reason){$('#feedback').textContent='Chọn lý do trước khi tiếp tục.';return}
  if(busy||!confirm(op[type]+'\n'+p.name+' #'+id.slice(0,8)+'?'))return;
  busy=true;
  try{await api('moderate',{op:type,to:id,reason,at:f?.at,by:f?.by});dlg.close()}
  catch(e){if($('#feedback'))$('#feedback').textContent=e.message;return}
  finally{busy=false}
  await load()
 }
 if(f)$('#resolve').onclick=()=>submit('resolve');
 if($('#visibility'))$('#visibility').onclick=()=>submit(visibility)
 if($('#limit'))$('#limit').onclick=()=>submit(invites)
 if($('#lock'))$('#lock').onclick=()=>submit(action);
}
document.onclick=e=>{
 const b=e.target.closest('button');if(!b||!D)return;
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
function idleReport(){
 return D&&!document.hidden&&!dlg.open&&!document.activeElement?.matches('input,textarea,select,[contenteditable]')&&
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
