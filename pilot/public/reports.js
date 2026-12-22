import {fields} from './model.js';
const labels={joined:'Tài khoản mới',senders:'Người gửi',sent:'Lời mời',accepted:'Được chấp nhận',pairs:'Cặp kết nối',connections:'Lượt kết nối',messages:'Tin nhắn',declines:'Từ chối',withdrawals:'Rút lời',ended:'Ngắt kết nối'};
const date=d=>d.split('-').reverse().join('/');
const num=n=>n.toLocaleString('vi-VN');
const rate=(n,d)=>d?(100*n/d).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%':'—';
const bar=(n,d)=>`<span class="rail"><i style="width:${d?100*n/d:0}%"></i></span>`;
const line=(label,n)=>`<div class="rline"><span>${label}</span><b>${n}</b></div>`;
const options=(keys,sel)=>keys.map(k=>`<option value="${k}" ${k===sel?'selected':''}>${labels[k]}</option>`).join('');
function chart(data,key){
  const max=Math.max(1,...data.map(r=>r[key]));
  return `<div class="plot" aria-label="${labels[key]} theo ngày">${data.map(r=>
    `<div class="column" title="${date(r.date)} — ${num(r[key])}"><b>${num(r[key])}</b><i style="height:${115*r[key]/max}px"></i><small>${date(r.date).slice(0,5)}</small></div>`).join('')}</div>`;
}
function table(rows){
  return '<div class="rscroll" tabindex="0"><table><thead><tr>'+rows[0].map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(1).map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function save(rows,name){
  const csv=rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
  a.download='RoommateMatch-'+name+'.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
export function draw(root,s,refresh,tab=0,key='sent'){
  const a=s.all,c=s.current;
  const range=date(s.from)+' – '+date(s.today);
  const keys=Object.keys(labels);
  const rows=[['Ngày',...Object.values(labels),'Tỷ lệ chấp nhận'],...s.daily.slice().reverse().map(r=>[date(r.date),...keys.map(k=>r[k]),rate(r.accepted,r.sent)])];
  const present=[['Tài khoản',a.members],['Hồ sơ hiển thị',a.visible],['Tạm ẩn',a.members-a.visible-s.paused],['Tạm dừng',s.paused],['Có ảnh trong hồ sơ hiển thị',s.photos],['Có giới thiệu trong hồ sơ hiển thị',s.bios],['Lượt lưu hồ sơ hiện còn',s.saved],['Lời mời chờ hiển thị',a.pending],['Cặp còn kết nối hoạt động',a.active],['Cặp còn tin nhắn hai chiều',a.chatting]];
  const lifetime=[['Người chủ động mời',a.senders],['Lời mời đã gửi',a.invitations],['Lời mời được chấp nhận',a.accepted],['Tỷ lệ chấp nhận',rate(a.accepted,a.invitations)],['Cặp đã kết nối',a.pairs]];
  const groups=[['Khu vực','area',s.areas],['Ngân sách tối đa','budget',s.budgets],['Giờ ngủ','sleep',s.sleep]].map(([title,field,counts])=>[title,Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([id,n])=>[fields[field][1][id],n,rate(n,a.visible)])]);
  const card=k=>{
    const diff=s.previous?c[k]-s.previous[k]:null;
    return `<div><span>${labels[k]}</span><strong>${num(c[k])}</strong><small>${diff===null?'Trong kỳ':(diff>0?'+':'')+diff+' so với kỳ trước'}</small></div>`;
  };
  const list=arr=>arr.map(([name,n])=>line(name,n)).join('');
  const panel=(title,body)=>'<section><h3>'+title+'</h3>'+body+'</section>';
  const quick=`<div class="rkpis">${['senders','sent','pairs','messages'].map(card).join('')}</div>
  <div class="rsplit"><section><div class="rhead"><h3>Theo ngày</h3><select aria-label="Chỉ số biểu đồ" id="rmetric">${options(keys,key)}</select></div>
  ${chart(s.daily,key)}<small>${s.daily.every(r=>!r[key])?'Chưa ghi nhận hoạt động này trong kỳ.':'Số liệu theo giờ Việt Nam'}</small></section>
  ${panel('Tỷ lệ chấp nhận','<strong class="rrate">'+rate(c.accepted,c.sent)+'</strong>'+bar(c.accepted,c.sent)+'<p>'+(c.sent?c.accepted+' trong '+c.sent+' lời mời gửi trong kỳ đã được chấp nhận.':'Chưa có lời mời gửi trong kỳ.')+'</p>'+line('Tài khoản mới',c.joined)+line('Lượt kết nối',c.connections))}</div>
  <div class="rsplit">${panel('Hiện tại',list(present.slice(0,2).concat(present.slice(-3))))}${panel('Tích lũy từ bản thống kê đầu tiên',list(lifetime))}</div>`;
  const detail=panel('Bảng hoạt động từng ngày',table(rows)+'<p>Vuốt ngang để xem thêm cột. Không cộng số người hoặc số cặp từng ngày vì một người có thể xuất hiện nhiều ngày.</p>')+
    '<div class="rsplit">'+panel('Trong kỳ',list(keys.slice(0,5).map(k=>[labels[k],c[k]])))+panel('Phản hồi và trao đổi',list(keys.slice(5).map(k=>[labels[k],c[k]])))+'</div>';
  const profiles='<div class="rsplit">'+panel('Thành viên hiện tại',list(present))+groups.map(([title,items])=>panel(title,items.map(([n,v,p])=>line(n,v+' ('+p+')')+bar(v,a.visible)).join('')||'Chưa có hồ sơ hiển thị')).join('')+'</div>';
  root.innerHTML=`<header class="rhead"><div><small>ROOMMATEMATCH / QUẢN TRỊ</small><h2>Báo cáo hoạt động</h2><small>Cập nhật ${new Date(s.now).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</small></div>
  <div class="ractions"><button id="rrefresh">Làm mới</button><button id="rexport">Xuất CSV</button></div></header>
  <div class="rtabs">${['Tổng quan','Chi tiết','Hồ sơ'].map((v,i)=>`<button data-tab="${i}" aria-pressed="${i===tab}">${v}</button>`).join('')}</div>
  <div class="rhead">${tab===2?'Phân bố hồ sơ đang hiển thị, cập nhật theo trạng thái hiện tại.':`<select id="rperiod" aria-label="Kỳ báo cáo">${[1,7,14,30].map(n=>`<option value="${n}" ${n===s.size?'selected':''}>${n===1?'Hôm nay':n+' ngày qua'}</option>`).join('')}</select><small>${range} (GMT+7)</small>`}</div>
  ${tab!==2&&s.from===s.launch?'<p>Đo theo ngày từ '+date(s.launch)+'. Ngày đầu chỉ tính từ lúc cập nhật.</p>':''}
  ${[quick,detail,profiles][tab]}
  <details><summary>Cách đọc các chỉ số</summary><p>Mỗi người chủ động mời và mỗi cặp kết nối chỉ tính một lần trong kỳ. Gửi lại sau khi rút là lượt mới. Chấp nhận không phải là gửi lời mời. Lượt kết nối tính theo ngày chấp nhận, kể cả khi lời mời đến từ kỳ trước.</p><p>Tỷ lệ chấp nhận tính theo ngày gửi, cập nhật khi có phản hồi. Từ chối, rút và ngắt tính theo ngày thao tác. So sánh với số ngày liền trước khi đủ dữ liệu, hôm nay chưa kết thúc.</p><p>Cặp hoạt động không gồm cặp bị chặn hoặc tạm dừng. Tin nhắn hai chiều dựa trên lịch sử còn lưu. Có tính tài khoản quản trị và thử nghiệm thật, loại hồ sơ mẫu. Xóa tài khoản sẽ loại số liệu liên quan. Số liệu cũ chưa có ngày chỉ nằm ở phần tích lũy và hiện tại.</p></details>`;
  root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>draw(root,s,refresh,+b.dataset.tab,key));
  const find=id=>root.querySelector('#r'+id);
  if(find('metric'))find('metric').onchange=e=>draw(root,s,refresh,tab,e.target.value);
  if(find('period'))find('period').onchange=e=>refresh(+e.target.value,tab,key);
  find('refresh').onclick=()=>refresh(s.size,tab,key);
  find('export').onclick=()=>save(tab===2?[['Hiện tại',new Date(s.now).toISOString()],...present,...groups.flatMap(([title,items])=>[[title,'Hồ sơ','Tỷ trọng'],...items])]:[['Kỳ',range],...rows,['Cả kỳ',...keys.map(k=>c[k]),rate(c.accepted,c.sent)],[],['Hiện tại',new Date(s.now).toISOString()],...present,[],['Tích lũy'],...lifetime],(tab===2?'ho-so-':s.from+'-')+s.today);
}
