// Per-account drafts live only in this browser tab.
import {zones} from './localities.js'
const prefix='rm:draft:';
const safe=/^(name|age|housing|gender|preferred|bio|school|hometown|area|zone|move|min|budget|smoke|noise|noSmoking|noPets|hidden|(?:h|w|lo|hi|q)_[a-zA-Z0-9_.-]+)$/;
export function forget(key){
  try{sessionStorage.removeItem(prefix+key)}catch{}
}
export function bindDraft(f,key,photo){
  if(!f||!key||f.dataset.draft)return;
  f.dataset.draft=key;
  for(const name of ['gender','area','min','budget'])f.elements[name].required=true
  for(const field of f.querySelectorAll('input:required,select:required')){
    if(field.type==='radio'||!field.closest('label'))continue
    const mark=document.createElement('sup')
    mark.className='requiredMark'
    mark.textContent='*'
    mark.setAttribute('aria-hidden','true')
    if(field.type==='checkbox')field.closest('label').append(mark)
    else field.before(mark)
  }
  const box=document.createElement('div');
  box.className='draftBar';
  box.innerHTML='<small role="status"></small><button type="button">Bỏ bản nháp</button>';
  f.querySelector('.progress').after(box);
  const [label,discard]=box.children;
  const fields=Array.from(f.elements).filter(el=>safe.test(el.name));
  const read=()=>Object.fromEntries(fields.map(el=>[el.name,el.type==='radio'?f.elements[el.name].value:el.type==='checkbox'?el.checked:el.value]));
  const initial=read();
  const apply=values=>{
    for(const el of fields)if(!el.disabled&&(Object.hasOwn(values,el.name)||el.name==='zone')){
      if(el.name==='zone')el.replaceChildren(new Option('Chưa chọn',''),...(zones[f.elements.area.value]||[]).map(z=>new Option(z,z)))
      if(el.type==='radio')el.checked=el.value===values[el.name];
      else if(el.type==='checkbox')el.checked=!!values[el.name];
      else el.value=values[el.name]??'';
    }
  };
  const hint=()=>{label.textContent='';discard.hidden=true};
  hint();
  function save(){
    if(!f.isConnected||f.dataset.done)return;
    try{
      const data={values:read(),avatar:f.avatar,at:Date.now(),version:f.dataset.version};
      sessionStorage.setItem(prefix+key,JSON.stringify(data));
      label.textContent='Đã lưu nháp trong tab lúc '+new Date().toLocaleTimeString('vi-VN');
      discard.hidden=false;
    }catch{label.textContent='Không lưu được bản nháp. Hãy giữ tab này mở.'}
  }
  f.saveDraft=save;
  try{
    const draft=JSON.parse(sessionStorage.getItem(prefix+key));
    if(draft && Date.now()-draft.at<86400000 && draft.version===f.dataset.version){
      // Honour a prior choice in an unfinished registration from the earlier form.
      if(key==='join'&&draft.values?.hidden===true&&!f.querySelector('[name="hidden"]')){
        const label=document.createElement('label')
        label.innerHTML='<input type="checkbox" name="hidden"> Giữ hồ sơ ở chế độ ẩn như bản nháp trước'
        f.querySelector('#review').after(label)
        fields.push(label.firstElementChild)
        initial.hidden=true
      }
      apply(draft.values);
      if(draft.values?.hidden&&f.querySelector('.visibilityOptions'))f.querySelector('.visibilityOptions').open=true
      if(draft.avatar!==undefined)photo(f,draft.avatar,false);
      label.textContent='Đã khôi phục bản nháp. Vui lòng kiểm tra trước khi lưu.';
      discard.hidden=false;
    }else if(draft)forget(key);
  }catch{label.textContent='Trình duyệt không hỗ trợ lưu nháp.'}
  discard.onclick=()=>{
    if(!confirm('Bỏ các thay đổi chưa gửi và quay lại bước đầu?'))return;
    forget(key);apply(initial);photo(f,undefined,false);hint();
    f.querySelector('.progress button').click();
  };
  for(const event of ['input','change'])f.addEventListener(event,e=>{
    if(safe.test(e.target.name))save();
  });
}
