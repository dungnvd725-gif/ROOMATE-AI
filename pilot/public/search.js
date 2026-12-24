import {zones,zoneOf} from './localities.js'
import {fields,genders} from './model.js'
import {SCHOOL_CAMPUSES,HOMETOWNS} from './profile-catalog.js'
export const fold = s => String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d').replace(/\s+/g,' ').trim()
const labels={gender:genders,school:SCHOOL_CAMPUSES.map(c=>c.value),home:HOMETOWNS,pets:['Không nuôi thú cưng','Có nuôi thú cưng'],score:['Từ 70% phù hợp','Từ 80% phù hợp','Từ 90% phù hợp']}
export function describe(k,v){
 if(k==='school'&&SCHOOL_CAMPUSES[v])return SCHOOL_CAMPUSES[v].label
 if(k==='zone')return v
 if(k==='room')return 'Đã có phòng'
 if(k==='photo')return 'Có ảnh'
 if(k==='eligible')return 'Đạt điều kiện'
 if(k==='word')return 'Từ khóa “'+v+'”'
 const prefix={budget:'Tối đa ',home:'Quê ',age:'',clean:'Dọn ',sleep:'Ngủ ',guest:''}
 if(k==='age')return v+' tuổi'
 return (prefix[k]||'')+(labels[k]?.[v]??fields[k]?.[1][v]??'')
}
const aliases={
 sleep:[['ngu som'],['ngu 22h','ngu 23h'],['ngu muon','thuc khuya','ngu khuya']],
 smoke:[['khong hut thuoc la','khong hut thuoc','khong khoi thuoc'],[],[]],
 noise:[['yen lang','thich yen tinh'],[],['hoat bat']],
 guest:[['it khach'],[],['hay moi khach']],
 clean:[['sach se','don hang ngay','don dep hang ngay'],['don vai lan moi tuan'],['don cuoi tuan']],
 pets:[['khong nuoi','khong thu cung'],['nuoi thu cung','co thu cung']],
 gender:[['ban nu'],['ban nam'],[]],
 score:[['70%'],['80%'],['90%']]
}
const entries=[]
for(const key of ['area','school','home','gender','noise','smoke','sleep','pets','clean','guest','score']){
 const values=labels[key]||fields[key][1]
 values.forEach((name,i)=>{
 const campus=key==='school'?SCHOOL_CAMPUSES[i]:null
 const words=[describe(key,i),...(aliases[key]?.[i]||[])]
 if(!['clean','home','sleep'].includes(key))words.push(name)
 if(campus)words.push(campus.label,...campus.aliases,campus.value.replace(/^(Đại học |Học viện )/,'') )
 if(key==='home'&&name!=='Hà Nội')words.push(name)
 entries.push({key,value:String(i),label:describe(key,i),words:[...new Set(words.map(fold))]})
 })
}
entries.push({key:'room',value:'on',label:'Đã có phòng',words:['da co phong','co san phong']},{key:'photo',value:'on',label:'Có ảnh',words:['co anh','co hinh']},{key:'eligible',value:'on',label:'Đạt điều kiện',words:['dat dieu kien']})
for(const name of zones.flat())entries.push({key:'zone',value:name,label:'Khu vực '+name,words:[fold(name),'khu vuc '+fold(name),'pho '+fold(name),'duong '+fold(name)]})
const vocabulary=entries.flatMap(e=>e.words.map(word=>({...e,word}))).sort((a,b)=>b.word.length-a.word.length||Number(b.key==='zone')-Number(a.key==='zone'))
export function suggestions(term,member){
 const needle=fold(term)
 if(!needle)return []
 return entries.filter(e=>(member||!['school','home','eligible','pets','score','zone'].includes(e.key))&&e.words.some(w=>w.includes(needle))).slice(0,6)
}
export function parseSearch(text,member=true){
 let q=' '+fold(text).replace(/(\d),(\d)/g,'$1.$2').replace(/[,;!?]/g,' ').replace(/\s+/g,' ')+' '
 const result={}
 if(q.startsWith(' ten '))return {result:{word:q.slice(5).trim()}}
 q=q.replace(/ (\d{2}) tuoi /,(_,age)=>{result.age=age;return ' '})
 if(result.age&&+result.age<18)return {error:'Chỉ tìm thành viên từ đủ 18 tuổi.'}
 q=q.replace(/(\d+)tr(\d)\b/g,'$1.$2tr').replace(/\d{1,3}(?:\.\d{3})+(?!\d)/g,m=>m.replaceAll('.','')).replace(/\/thang\b/g,' ')
 const money=q.match(/(?:^| )(?:(duoi|<|<=|toi da|den)\s*)?(\d+(?:\.\d+)?)\s*(trieu dong|trieu|tr|cu|k|dong|d|₫)?(?= )/)
 if(money&&(money[1]||money[3]||+money[2]>=500000)){
 const units=+money[2]*(money[3]==='k'?0.002:['dong','d','₫'].includes(money[3])||+money[2]>=500000?0.000002:2)
 const index=(['duoi','<'].includes(money[1])?Math.ceil(units)-1:Math.floor(units))-1
 if(index<0||index>23||units>24)return {error:'Chọn mức từ 500 nghìn đến 12 triệu đồng mỗi tháng.'}
 result.budget=String(index);q=q.replace(money[0],' ')
 }
 for(const {key,value,word} of vocabulary){
 const full=' '+word+' '
 if(!q.includes(full))continue
 if(!member&&['school','home','eligible','pets','score','zone'].includes(key))return {error:'Tiêu chí này chỉ có trong hồ sơ thành viên. Đăng nhập để tìm thêm.'}
 if(result[key]!==undefined&&result[key]!==value)return {error:'Chọn một giá trị cho mỗi tiêu chí, ví dụ một khu vực.'}
 result[key]=value;q=q.replaceAll(full,' ')
 }
 if(result.zone){
  const district=String(zoneOf(result.zone))
  if(result.area!=null&&district!==result.area)return {error:'Khu vực nhỏ không thuộc quận đã chọn.'}
  result.area=district
 }
 const rest=q.replace(/\b(tim ban o ghep|tim ban|tim|khu vuc|toi muon|o ghep|tai|va|ngan sach|gio ngu|moi thang|ha noi|thang)\b/g,' ').replace(/\s+/g,' ').trim()
 if(rest&&!(rest==='quan'&&result.area!==undefined))result.word=rest
 return {result}
}
export function fits(p,criteria,match){
 return Object.entries(criteria).every(([key,v])=>{
 if(v==='')return true
 switch(key){
 case 'zone':return p.extra?.zone===v&&p.area===zoneOf(v)
 case 'word':return fold([p.name,p.bio,p.room?.description,p.room?fields.area[1][p.room.area]:'',p.extra?.school,p.extra?.hometown,fields.area[1][p.area]].join(' ')).includes(fold(v))
 case 'school':return p.extra?.school===labels.school[v]
 case 'home':return p.extra?.hometown===HOMETOWNS[v]
 case 'pets':return !!p.extra?.habits&&(+v===0?p.extra.habits.pets===1:p.extra.habits.pets>=4)
 case 'score':{const result=match(p);return result.canInvite!==false&&result.score>=70+10*Number(v)}
 case 'area':return (criteria.room?p.room?.area:p.area)===+v
 case 'room':return !!p.room
 case 'photo':return !!p.photo||p.i!=null
 case 'eligible':return match(p).eligible
 case 'budget':return criteria.room&&p.room?.price?p.room.price<=(+v+1)*500000:p.budget<=+v
 default:return p[key]===+v
 }
 })
}
