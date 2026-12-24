import {leafletReady,interactiveMap,streetTiles} from './area-map.js'
// Public campus reference points, not routing destinations or gate surveys.
export const points=[
 ['Đại học Bách khoa Hà Nội – Thư viện Tạ Quang Bửu',21.00444,105.84414],
 ['Đại học Kinh tế Quốc dân',20.99972,105.84481],
 ['Học viện Công nghệ Bưu chính Viễn thông (PTIT) – Hà Đông',20.98096,105.78708],
 ['Trường Đại học Kiến trúc Hà Nội',20.98041,105.78963],
 ['Trường Đại học Sư phạm Hà Nội',21.03743,105.78333],
 ['Trường Đại học Ngoại ngữ – ĐHQGHN',21.03933,105.78168],
 ['Trường Đại học Ngoại thương – Chùa Láng',21.02259,105.80518],
 ['Học viện Ngoại giao',21.02265,105.80633],
 ['Trường Đại học Hà Nội',20.98928,105.79571],
 ['Trường Đại học Khoa học Tự nhiên – ĐHQGHN, 334 Nguyễn Trãi',20.99594,105.80801],
 ['Trường Đại học Khoa học Xã hội và Nhân văn – ĐHQGHN, 336 Nguyễn Trãi',20.99523,105.80783],
 ['Trường Đại học Dược Hà Nội – Lê Thánh Tông',21.02116,105.85875],
 ['Trường Đại học Thăng Long – Đại Kim',20.97623,105.81579],
 ['Học viện Nông nghiệp Việt Nam – Trâu Quỳ',21.00982,105.93241],
 ['Trường Đại học Thương mại – Hồ Tùng Mậu',21.03657,105.77501],
 ['Đại học Công nghiệp Hà Nội – Cơ sở 1',21.05425,105.73526],
 ['Trường Đại học FPT – Hòa Lạc',21.01354,105.52522],
 ['Trường Đại học Mỏ – Địa chất, khu A',21.07245,105.77385],
 ['Trường Đại học Xây dựng Hà Nội',21.00323,105.84308],
 ['Trường Đại học Y Hà Nội – Tôn Thất Tùng',21.00248,105.83047]
]
export function distance(a,b){
 return straight(points[a].slice(1),points[b].slice(1))
}
function straight([x,y],[u,v]){
 const r=Math.PI/180
 const h=Math.sin((x-u)*r/2)**2+Math.cos(x*r)*Math.cos(u*r)*Math.sin((y-v)*r/2)**2
 return 12742.0176*Math.asin(Math.sqrt(Math.min(1,h)))
}
let map
export function campus(host,id,signal=()=>{}){
 const [a,b]=({0:[4,5],1:[2,3],2:[9,10],3:[6,7],5:[14,15],6:[15,17],8:[13,0],9:[12,1],11:[11,0],12:[13,18],16:[16,0]})[id]||[0,1]
 const choose=(label,k)=>'<label>'+label+'<span class="campusChoice"><span aria-hidden="true"></span><select>'+points.map(([t],i)=>'<option value="'+i+'" '+(i===k?'selected':'')+'>'+t+'</option>').join('')+'</select></span></label>'
 host.innerHTML='<h3>Khoảng cách giữa hai trường</h3><div class="mapLayout"><div class="mapControls">'+choose('A – Điểm đầu',a)+choose('B – Điểm cuối',b)+'<button type="button" class="swap">Đổi chiều</button><output aria-live="polite"></output><small>Đo theo đường thẳng giữa hai mốc gần đúng. Kéo ghim A hoặc B đến cổng trường để đo lại.</small><button class="resetPins" type="button" hidden>Khôi phục mốc ban đầu</button><a class="route" target="_blank" rel="noopener noreferrer">Chỉ đường trên Google Maps</a><a class="middle" target="_blank" rel="noopener noreferrer">Xem điểm giữa hai trường</a></div><div class="mapCanvas" aria-label="Bản đồ hai trường và điểm giữa"></div></div>'
 const [from,to]=host.querySelectorAll('select'),canvas=host.querySelector('.mapCanvas'),link=host.querySelector('a')
 if(map)map.remove()
 let leaflet,layer,diagram=false
 const reset=host.querySelector('.resetPins')
 const original=()=>[points[from.value].slice(1),points[to.value].slice(1)]
 let pair=original()
 reset.onclick=()=>{pair=original();reset.hidden=true;update()}
 function update(){
 for(const sel of [from,to])sel.previousElementSibling.textContent=points[sel.value][0]
 const d=straight(...pair)
 host.querySelector('output').textContent=!d?'Chọn hai trường khác nhau':'Khoảng '+(d<1?Math.max(1,Math.round(d*1000))+' m':d.toLocaleString('vi-VN',{maximumFractionDigits:2})+' km')
 link.href='https://www.google.com/maps/dir/?'+new URLSearchParams({api:1,origin:pair[0].join(','),destination:pair[1].join(',')})
 const mid=pair[0].map((v,i)=>(v+pair[1][i])/2)
 const center=host.querySelector('.middle')
 center.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(mid.join(','))
 center.hidden=link.hidden=!d
 if(!leaflet)return
 layer.clearLayers()
 const line=L.polyline(pair,{color:'#00695f',weight:4,dashArray:'6 8'}).addTo(layer)
 if(d)L.circleMarker(mid,{radius:7,color:'#083734',fillColor:'#ffb567',fillOpacity:1}).bindTooltip('Điểm giữa theo đường thẳng').addTo(layer)
 pair.forEach((p,i)=>{
  if(!d&&i)return
  const name=i?'B':'A'
  const marker=L.marker(p,{draggable:true,title:name+' – '+points[[from,to][i].value][0],icon:L.divIcon({className:'campusPin pin'+name,iconSize:[44,44],html:'<span>'+name+'</span>'})}).addTo(layer)
  if(diagram){
    const label=reset.hidden?points[[from,to][i].value][0].replace(/^Trường Đại học /,'ĐH ').replace(/^Đại học /,'ĐH '):'Mốc '+name
    marker.bindTooltip(label,{permanent:true,direction:p[1]<=mid[1]?'right':'left',offset:[-2,0],className:'schoolCaption'})
  }
  marker.on('dragend',()=>{
    const {lat,lng}=marker.getLatLng()
    pair[i]=[lat,lng];reset.hidden=false
    requestAnimationFrame(()=>{if(canvas.isConnected)update()})
  })
 })
 leaflet.fitBounds(line.getBounds(),{padding:[48,64],maxZoom:18,animate:false})
 if(diagram&&d)line.bindTooltip(host.querySelector('output').textContent,{permanent:true,direction:'bottom',className:'measureCaption'})
 }
 from.onchange=to.onchange=()=>{reset.onclick();signal('compare')}
 host.querySelector('.swap').onclick=()=>{[from.value,to.value]=[to.value,from.value];pair.reverse();update()}
 link.onclick=()=>signal('route')
 update()
 leafletReady().then(()=>{
 if(!canvas.isConnected)return
 leaflet=map=interactiveMap(canvas)
 const tiles=streetTiles(leaflet)
 let loaded=false
 function fallback(){
  if(loaded||diagram||!canvas.isConnected||map!==leaflet)return
  diagram=true;leaflet.removeLayer(tiles);canvas.classList.add('areaDiagram')
  const hint=document.createElement('div')
  hint.className='diagramHint'
  hint.textContent='Sơ đồ khoảng cách khi không tải được bản đồ đường phố.'
  const retry=document.createElement('button')
  retry.type='button';retry.textContent='Tải lại bản đồ'
  retry.onclick=()=>{diagram=false;hint.remove();canvas.classList.remove('areaDiagram');tiles.addTo(leaflet);update();setTimeout(fallback,7000)}
  hint.append(retry);canvas.after(hint);update()
 }
 tiles.on('tileload',()=>{loaded=true})
 tiles.on('load',()=>{if(!loaded)requestAnimationFrame(fallback)})
 setTimeout(fallback,7000)
 layer=L.layerGroup().addTo(map);update()
 }).catch(()=>{canvas.textContent='Không tải được bản đồ. Bạn có thể xem tuyến đường trên Google Maps.'})
}
