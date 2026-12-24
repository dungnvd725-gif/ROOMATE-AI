export function duration(ms){
 if(!Number.isFinite(ms)||ms<0)return 'Chưa có dữ liệu'
 if(ms<60000)return 'Dưới 1 phút'
 const m=Math.floor(ms/60000)
 return [Math.floor(m/1440)+' ngày',Math.floor(m/60)%24+' giờ',m%60+' phút'].filter(x=>!x.startsWith('0 ')).join(' ')
}
export function waits(links){
 const values=links.map(l=>l.delay).filter(n=>Number.isFinite(n)&&n>=0).sort((a,b)=>a-b)
 const n=values.length
 return {n,average:n?values.reduce((a,b)=>a+b,0)/n:null,median:n?(values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2:null,within:values.filter(x=>x<=86400000).length}
}
