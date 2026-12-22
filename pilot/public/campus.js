const points=[
 ['Bách khoa Hà Nội',21.0038,105.8392],['Kinh tế Quốc dân',20.99972,105.84481],
 ['PTIT Hà Đông',20.98055,105.78714],['Kiến trúc Hà Nội',20.98067,105.78977],
 ['Sư phạm Hà Nội',21.03743,105.78333],['Ngoại ngữ ĐHQGHN',21.03933,105.78168],
 ['Ngoại thương',21.02259,105.80518],['Học viện Ngoại giao',21.023,105.806],
 ['Đại học Hà Nội',20.9897,105.7952],['Khoa học Tự nhiên Nguyễn Trãi',20.99587,105.80798],
 ['Khoa học Xã hội và Nhân văn',20.99523,105.80783],['Đại học Dược Hà Nội',21.0216,105.8581],
 ['Thăng Long',20.98875,105.80512],['Học viện Nông nghiệp Việt Nam',21.0046,105.93865],
 ['Thương mại',21.03657,105.77501],['Công nghiệp Hà Nội',21.05397,105.73438],
 ['FPT Hòa Lạc',21.01353,105.52526],['Mỏ Địa chất',21.0734,105.7738],
 ['Xây dựng Hà Nội',21.00323,105.84308],['Y Hà Nội',21.00278,105.83167]
]
export function distance(a,b){
 const [,x,y]=points[a], [,u,v]=points[b],r=Math.PI/180
 const h=Math.sin((x-u)*r/2)**2+Math.cos(x*r)*Math.cos(u*r)*Math.sin((y-v)*r/2)**2
 return 12742*Math.asin(Math.sqrt(h))
}
let lib,map
export function campus(host,id,signal=()=>{}){
 const [a,b]=({0:[4,5],1:[2,3],2:[9,10],3:[6,7],5:[14,15],6:[15,17],8:[13,0],9:[12,1],11:[11,0],12:[13,18],16:[16,0]})[id]||[0,1]
 const choose=(label,k)=>'<label>'+label+'<select>'+points.map(([t],i)=>'<option value="'+i+'" '+(i===k?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'
 host.innerHTML='<h3>Khoảng cách giữa hai trường</h3><div class="mapLayout"><div class="mapControls">'+choose('A – Điểm đầu',a)+choose('B – Điểm cuối',b)+'<button type="button" class="swap">Đổi chiều</button><output aria-live="polite"></output><small>Vị trí gần đúng của 20 cơ sở. Đường nối thể hiện khoảng cách thẳng, không phải lộ trình đi đường.</small><a class="route" target="_blank" rel="noopener noreferrer">Chỉ đường trên Google Maps</a><a class="middle" target="_blank" rel="noopener noreferrer">Xem điểm giữa hai trường</a></div><div class="mapCanvas" aria-label="Bản đồ hai trường và điểm giữa"></div></div>'
 const [from,to]=host.querySelectorAll('select'),canvas=host.querySelector('.mapCanvas'),link=host.querySelector('a')
 if(map)map.remove()
 let leaflet,layer
 function update(){
 const pair=[points[from.value].slice(1),points[to.value].slice(1)]
 const d=distance(from.value,to.value)
 host.querySelector('output').textContent=d===0?'Chọn hai trường khác nhau':(d<1?Math.round(d*1000)+' m':d.toLocaleString('vi-VN',{maximumFractionDigits:1})+' km')+' đường thẳng'
 link.href='https://www.google.com/maps/dir/?'+new URLSearchParams({api:1,origin:pair[0].join(','),destination:pair[1].join(',')})
 const mid=pair[0].map((v,i)=>(v+pair[1][i])/2)
 const center=host.querySelector('.middle')
 center.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(mid.join(','))
 center.hidden=link.hidden=!d
 if(!leaflet)return
 layer.clearLayers()
 const line=L.polyline(pair,{color:'#00695f',weight:4,dashArray:'6 8'}).addTo(layer)
 if(d)L.circleMarker(mid,{radius:7,color:'#083734',fillColor:'#ffb567',fillOpacity:1}).bindTooltip('Điểm giữa theo đường thẳng').addTo(layer)
 pair.forEach((p,i)=>L.circleMarker(p,{radius:12,fillColor:i?'#b44016':'#00695f',color:'white',fillOpacity:1}).bindTooltip(i?'B':'A',{permanent:true,direction:'center',className:'pinName'}).addTo(layer))
 leaflet.fitBounds(line.getBounds(),{padding:[35,35],maxZoom:18,animate:false})
 }
 from.onchange=to.onchange=()=>{update();signal('compare')}
 host.querySelector('.swap').onclick=()=>{[from.value,to.value]=[to.value,from.value];update()}
 link.onclick=()=>signal('route')
 update()
 lib??=new Promise((ok,fail)=>{const s=document.createElement('script');s.onload=ok;s.onerror=fail;s.src='/leaflet/leaflet.js';document.head.append(s)})
 lib.then(()=>{
 if(!canvas.isConnected)return
 leaflet=map=L.map(canvas,{scrollWheelZoom:false})
 const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(map)
 tiles.once('tileerror',()=>{const hint=document.createElement('small');hint.textContent='Một số ô bản đồ chưa tải được. Bạn có thể mở Google Maps.';canvas.after(hint)})
 layer=L.layerGroup().addTo(map);update()
 }).catch(()=>{lib=null;canvas.textContent='Không tải được bản đồ. Bạn có thể xem tuyến đường trên Google Maps.'})
}
