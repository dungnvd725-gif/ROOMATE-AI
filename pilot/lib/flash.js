import {pairFacts,pairAdvice} from '../public/pair.js'
export const topics=pairFacts
export const localAdvice=pairAdvice
// No paid Gateway fallback. The operator must verify this API key belongs to an unbilled Free Tier project.
export function freeKey(env=process.env){
 return env.GEMINI_FREE_TIER==='1'&&env.GEMINI_API_KEY?.trim()||null
}
export function reserve(users,me,now,check){
 const day=new Date(now+25200000).toISOString().slice(0,10)
 const count=u=>u.flash?.day===day?u.flash.count:0
 check(count(me)<3&&users.reduce((sum,u)=>sum+count(u),0)<15,'Đã hết lượt Gemini hôm nay. Bạn vẫn xem được phân tích tại chỗ.',429)
 me.flash={day,count:count(me)+1}
}
export async function flash(key,facts,transport=fetch){
 if(!key)return null
 try{
  const result=await transport('https://generativelanguage.googleapis.com/v1beta/interactions',{
   method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key,'Api-Revision':'2026-05-20'},
   body:JSON.stringify({model:'gemini-3.5-flash-lite',store:false,input:'Viết tiếng Việt tự nhiên cho hai người tìm bạn ở ghép. Chỉ dựa trên tên chủ đề tương đồng, khác biệt và hai chỉ báo. Gợi ý một thỏa thuận cụ thể và một câu hỏi mở lời. Tối đa 85 từ, hai đoạn, không markdown. Không suy diễn thông tin cá nhân. Dữ liệu: '+JSON.stringify(facts),generation_config:{max_output_tokens:512,thinking_level:'minimal'}}),
   signal:AbortSignal.timeout(12000)
  })
  if(!result.ok)return null
  const body=await result.json()
  if(body.status!=='completed')return null
  const value=body.steps?.filter(x=>x.type==='model_output').flatMap(x=>x.content||[]).filter(x=>x.type==='text').map(x=>x.text).join(' ')
  return typeof value==='string'?value.trim().slice(0,1100)||null:null
 }catch{return null}
}
