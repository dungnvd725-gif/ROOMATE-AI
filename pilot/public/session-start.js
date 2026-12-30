// Start one read while the main application modules load. Never persist the response.
const endpoint='/api/pilot'
const query=JSON.stringify({action:'read',pagedPhotos:true,discovery:{
  size:matchMedia('(max-width: 650px)').matches?4:12,index:0,sort:'match',filter:{}
}})
const started=Date.now()
function startRead(){
  const ctrl=new AbortController()
  const timer=setTimeout(()=>ctrl.abort(),18000)
  return fetch(endpoint,{method:'POST',cache:'no-store',credentials:'same-origin',
    headers:{'Content-Type':'application/json'},signal:ctrl.signal,body:query})
    .catch(error=>({error})).finally(()=>clearTimeout(timer))
}
let first=document.prerendering?null:startRead()
export function takeInitialRead(body){
  const pending=first
  first=null
  return body===query && Date.now()-started<18000 ? pending : null
}
