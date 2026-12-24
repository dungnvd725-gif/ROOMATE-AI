import {get,put,del} from '@vercel/blob'
const access='private'
export function visible(u,me){
 return u!==me&&!u.adminHidden&&!me.adminHidden&&!u.locked&&!u.paused&&!me.paused&&
 (!u.p.extra?.hidden||(u.sent.includes(me.id)&&me.sent.includes(u.id)))&&
 !u.blocked.includes(me.id)&&!me.blocked.includes(u.id)
}
export async function readAlbum(users,me,b,check){
 const owner=b.to==='self'?me:users.find(u=>u.id===b.to&&visible(u,me))
 check(owner?.album&&owner.room?.version===b.version,'Album đã thay đổi hoặc không còn hiển thị.',404)
 const obj=await get(owner.album,{access,useCache:false})
 check(obj,'Không tìm thấy album.',404)
 return {files:await new Response(obj.stream).json()}
}
function validateFile(file,check){
 check(typeof file==='string')
 const m=/^data:(image\/webp|image\/jpeg|video\/mp4|video\/webm);base64,([a-zA-Z0-9+/]+={0,2})$/.exec(file)
 check(m,'Định dạng tệp không được hỗ trợ.')
 const bytes=Buffer.from(m[2],'base64')
 const tag=(i,n)=>bytes.toString('latin1',i,i+n)
 check(bytes.length>32&&bytes.length<=2800000&&bytes.toString('base64')===m[2])
 switch(m[1]){
  case 'video/mp4':check(tag(4,4)==='ftyp'&&bytes.includes('moov')&&bytes.includes('mdat'));return 'video'
  case 'video/webm':check(bytes.readUInt32BE()===0x1a45dfa3&&bytes.subarray(0,128).includes('webm'));return 'video'
  case 'image/jpeg':check(bytes.readUInt16BE()===0xffd8&&bytes.readUInt16BE(bytes.length-2)===0xffd9);break
  default:check(tag(0,4)==='RIFF'&&tag(8,4)==='WEBP'&&tag(12,3)==='VP8'&&bytes.readUInt32LE(4)+8===bytes.length)
 }
 return 'photo'
}
export async function editRoom(me,b,path,check,str,id){
 check((me.room?.version??null)===b.version,'Phòng đã thay đổi. Hãy mở lại hồ sơ.',409)
 if(b.remove===true){delete me.album;delete me.room;return}
 check(!me.paused,'Bật lại ghép đôi trước khi đăng phòng.')
 const description=str(b.description,550)
 check(Number.isInteger(b.price)&&b.price>=0&&b.price<=100000000,'Kiểm tra tiền phòng mỗi người.')
 check(Number.isInteger(b.slots)&&b.slots>=1&&b.slots<=6)
 check(Number.isInteger(b.size)&&b.size>=0&&b.size<=500)
 check(Number.isInteger(b.area)&&b.area>=0&&b.area<20)
 const amenities=b.amenities??me.room?.amenities??[]
 check(Array.isArray(amenities)&&amenities.length<=8&&amenities.every(i=>Number.isInteger(i)&&i>=0&&i<8))
 const version=id()
 let {count=0,video=false}=me.room||{}
 if(b.files!==undefined){
  check(Array.isArray(b.files)&&b.files.length<=11)
  const types=b.files.map(f=>validateFile(f,check))
  video=types.includes('video')
  count=types.filter(t=>t==='photo').length
  check(count<=10&&types.length===count+Number(video),'Tối đa 10 ảnh và 1 video.')
  if(types.length){
   const key=path+'.rooms/'+version+'.json'
   await put(key,JSON.stringify(b.files),{access,contentType:'application/json',addRandomSuffix:false})
   me.album=key
  }else delete me.album
 }
 me.room={amenities:[...new Set(amenities)],version,description,price:b.price,area:b.area,size:b.size,slots:b.slots,count,video}
}
export async function discardAlbum(key){
 if(key)try{await del(key)}catch{console.warn('ALBUM_DELETE_DELAYED')}
}
