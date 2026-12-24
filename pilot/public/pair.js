import {defaults,habits,prompts} from './model.js'
// Fit two 1D k-means centroids to this pair only. Never infer missing answers.
function split(values){
 let low=Math.min(...values),high=Math.max(...values)
 if(low===high)return low
 for(let i=0;i<20;i++){
  const cut=(low+high)/2
  const avg=xs=>xs.reduce((a,b)=>a+b,0)/xs.length
  const a=avg(values.filter(x=>x<=cut)),b=avg(values.filter(x=>x>cut))
  if(a===low&&b===high)break
  low=a;high=b
 }
 return (low+high)/2
}
export function analyze(a,b){
 const x=defaults(a),y=defaults(b),items=[]
 const questions={sleep:'Buổi tối mình thống nhất tắt đèn chính lúc mấy giờ?',guests:'Nếu có bạn ghé chơi thì mình báo trước bao lâu?',pets:'Hai bạn có thể thống nhất khu vực nào dành cho thú cưng?',clean:'Mỗi tuần mình chia lịch dọn phòng và bếp thế nào?'}
 if(a.extra&&b.extra)for(const [k,[topic,opts]] of Object.entries(habits)){
  const v=x.habits[k],w=y.habits[k]
  const outside=([lo,hi],n)=>n<lo||n>hi
  const conflict=outside(x.tolerances[k],w)||outside(y.tolerances[k],v)
  items.push({topic,question:questions[k],one:opts[v-1],two:opts[w-1],gap:Math.abs(v-w)/4+Number(conflict),conflict})
 }
 for(const q of prompts){
  const v=x.answers[q.id],w=y.answers[q.id]
  if(!v||!w)continue
  const gap=q.scale?Math.abs(v-w)/(q.options.length-1):Number(v!==w)
  items.push({topic:q.topic,question:q.discussion,one:q.options[v-1],two:q.options[w-1],gap,conflict:q.scale?Math.abs(v-w)>1:v!==w})
 }
 const clustered=items.length>=4&&new Set(items.map(i=>i.gap)).size>1
 const cut=clustered?split(items.map(i=>i.gap)):0
 const different=items.filter(i=>i.conflict||i.gap>0&&i.gap>=cut).sort((a,b)=>Number(b.conflict)-Number(a.conflict)||b.gap-a.gap)
 const shared=items.filter(i=>!i.gap)
 const lo=(Math.max(x.min,y.min)+1)*500000,hi=(Math.min(a.budget,b.budget)+1)*500000
 return {different,shared,clustered,n:items.length,lo,hi}
}

// Suggestions from the profile catalogue; no network or personal information.
export function pairAdvice(facts){
 const shared=facts.chung?.[0],topic=facts.canBan?.[0]
 const agreement=topic?'Hãy thống nhất một quy tắc cụ thể về '+topic.toLocaleLowerCase('vi-VN')+' trước khi chuyển vào.':shared?'Hai bạn có điểm chung về '+shared.toLocaleLowerCase('vi-VN')+'. Hãy thống nhất cách duy trì thói quen này.':'Hãy trao đổi về nếp sinh hoạt và ngày chuyển vào trước khi quyết định.'
 const question=!facts.nganSachGiaoNhau?'Mỗi người có thể dành tối đa bao nhiêu cho tiền thuê và các chi phí hằng tháng?':!facts.cungKhuVuc?'Khu vực nào thuận tiện cho cả hai, xét theo đường đi học hoặc đi làm?':topic?'Bạn mong muốn thỏa thuận về '+topic.toLocaleLowerCase('vi-VN')+' như thế nào?':'Mình cùng thống nhất cách chia tiền nhà và việc chung nhé?'
 return agreement+'\n\n'+question
}
export function pairFacts(left,right){
 const {different,shared,lo,hi}=analyze(left,right)
 return {chung:shared.slice(0,3).map(x=>x.topic),canBan:different.slice(0,3).map(x=>x.topic),cungKhuVuc:left.area===right.area,nganSachGiaoNhau:lo<=hi}
}
