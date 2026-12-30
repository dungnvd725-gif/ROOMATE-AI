import {areas} from './model.js'
// Approximate district reference points; never derived from member addresses.
export const centers=[[21.034,105.791],[20.970,105.775],[20.994,105.807],[21.021,105.830],[21.010,105.856],[21.014,105.759],[21.065,105.75],[21.068,105.818],[21.046,105.898],[20.972,105.856],[21.035,105.823],[21.029,105.852],[21.016,105.948],[21.017,105.702],[20.947,105.840],[21.135,105.850],[21.052,105.587],[21.139,105.505],[21.255,105.850]]
export function areaCounts(list){
 const counts=new Map()
 for(const p of list){if(Number.isInteger(p.area)&&p.area>=0&&p.area<areas.length)counts.set(p.area,(counts.get(p.area)||0)+1)}
 return [...counts].sort((a,b)=>b[1]-a[1]||a[0]-b[0])
}
let loading,mapStyles
function leafletStyles(){
 if(document.querySelector('link[href="/leaflet/leaflet.css"]')?.sheet)return Promise.resolve()
 return mapStyles??=new Promise((resolve,reject)=>{
   const link=document.createElement('link')
   link.rel='stylesheet'
   link.href='/leaflet/leaflet.css'
   link.onload=()=>resolve()
   link.onerror=()=>{mapStyles=null;link.remove();reject(Error('map styles'))}
   const base=document.querySelector('link[href="/style.css"]')
   if(base)base.before(link)
   else document.head.append(link)
 })
}
export async function leafletReady(){
 const [library]=await Promise.all([leafletScript(),leafletStyles()])
 return library
}
function leafletScript(){
 if(globalThis.L)return Promise.resolve(globalThis.L)
 loading??=new Promise((resolve,reject)=>{
  const s=document.createElement('script')
  s.src='/leaflet/leaflet.js';s.onload=()=>resolve(globalThis.L);s.onerror=()=>{loading=null;s.remove();reject(Error('map'))}
  document.head.append(s)
 })
 return loading
}
export function interactiveMap(canvas){
 const m=L.map(canvas,{minZoom:8,maxZoom:19,scrollWheelZoom:true,touchZoom:true,doubleClickZoom:true,zoomSnap:0.5,wheelPxPerZoomLevel:92,zoomAnimation:!window.matchMedia('(prefers-reduced-motion: reduce)').matches})
 L.control.scale({imperial:false,maxWidth:96}).addTo(m)
 const fit=()=>{if(canvas.isConnected)m.invalidateSize({pan:false})}
 if(typeof ResizeObserver!=='undefined'){
  const observer=new ResizeObserver(fit);observer.observe(canvas)
  m.once('unload',()=>observer.disconnect())
 }
 requestAnimationFrame(fit)
 return m
}
export function streetTiles(m){
 return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{referrerPolicy:'origin',maxZoom:19,updateWhenIdle:true,keepBuffer:2,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(m)
}
let active
export function stopAreaMap(){if(active){active.remove();active=null}}
export async function drawAreaMap(host,list,select){
 stopAreaMap()
 const canvas=host.querySelector('.areaMapCanvas')
 try{
  const L=await leafletReady()
  if(!canvas.isConnected)return
  active=interactiveMap(canvas)
  const tiles=streetTiles(active)
  const note=host.querySelector('.mapNote')
  const current=active
  let loaded=0
  function diagram(){
   if(!canvas.isConnected||active!==current||!current.hasLayer(tiles))return
   current.removeLayer(tiles)
   canvas.classList.add('areaDiagram')
   note.textContent='Sơ đồ vị trí tương đối tại Hà Nội. Chọn một số để xem hồ sơ.'
   L.polyline([[21.18,105.73],[21.095,105.79],[21.07,105.825],[21.04,105.864],[21.00,105.878],[20.98,105.902],[20.89,105.9]],{color:'#91c8db',weight:9,interactive:false}).addTo(current)
   L.polygon([[21.069,105.81],[21.058,105.831],[21.044,105.832],[21.05,105.81]],{color:'#91c8db',fillOpacity:.7,interactive:false}).addTo(current)
  }
  tiles.on('tileload',()=>loaded++)
  tiles.on('load',()=>{if(!loaded)diagram()})
  setTimeout(()=>{if(!loaded)diagram()},5500)
  const pins=[]
  for(const [id,count] of areaCounts(list)){
   if(!centers[id])continue
   const marker=L.marker(centers[id],{title:areas[id]+': '+count+' hồ sơ',icon:L.divIcon({className:'areaPin',html:'<span>'+count+'</span>',iconSize:[40,40],iconAnchor:[20,20]})}).addTo(active)
   marker.bindTooltip(areas[id],{permanent:areaCounts(list).length<=4,direction:'bottom',offset:[0,14],className:'districtLabel'})
   marker.getElement().setAttribute('aria-label',areas[id]+', xem '+count+' hồ sơ')
   marker.on('click',()=>select(id));pins.push(centers[id])
  }
  if(!pins.length)active.setView([21.034,105.82],11)
  else active.fitBounds(L.latLngBounds(pins),{padding:[68,64],maxZoom:12,animate:false})
 }catch{if(canvas.isConnected){canvas.textContent='Không tải được bản đồ. Bạn vẫn có thể chọn khu vực bên dưới.'}}
}
