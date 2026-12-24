// Regularized logistic regression on voluntary, in-tab feedback.
// The adjustment is a ranking aid only, never a probability of successful cohabitation.
export function vector(m){
 const {acceptance,habits,budget,lifestyle}=m.parts
 return [acceptance,habits,budget,lifestyle].map(x=>((x??50)-50)/50)
}
export function train(samples){
 const n=samples.length, positives=samples.filter(s=>s.y).length
 if(n<4||!positives||positives===n)return null
 const weights=[0,0,0,0]
 const mean=weights.map((_,j)=>samples.reduce((sum,s)=>sum+s.x[j],0)/n)
 const dot=x=>weights.reduce((v,w,j)=>v+w*(x[j]-mean[j]),0)
 for(let step=0;step<60;step++){
  const grad=weights.map(w=>-0.12*w)
  for(const {x,y} of samples){
   const error=(y-1/(1+Math.exp(-dot(x)) ))/(2*(y?positives:n-positives))
   grad.forEach((_,j)=>grad[j]+=error*(x[j]-mean[j]))
  }
  weights.forEach((_,j)=>weights[j]+=0.35*grad[j])
 }
 const strength=weights.map(Math.abs), best=Math.max(...strength)
 if(best<0.01)return null
 const topic=['mức chấp nhận lẫn nhau','thói quen','ngân sách','tình huống sống chung'][strength.indexOf(best)]
 // Reduce ranking shifts when feedback is sparse or dominated by one response.
 const balanced=2*Math.min(positives,n-positives)
 const limit=6*balanced/(balanced+6)
 return {topic,adjust:m=>limit*Math.tanh(dot(vector(m)))}
}
export function compareFit(a,b,model){
 const group=m=>m.eligible?2:m.canInvite?1:0
 return group(b)-group(a)||b.score-a.score+(model&&group(a)?model.adjust(b)-model.adjust(a):0)
}
