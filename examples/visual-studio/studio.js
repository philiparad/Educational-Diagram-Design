'use strict';
window.addEventListener('DOMContentLoaded',()=>{
 const $=id=>document.getElementById(id),templates=window.EducationalStudioTemplates;
 const allowed=new Set(['mode','target','order','active-id','operations','word']);
 let chosen=templates[0],current=null,valid=false;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 function status(msg,error=false){$('status').textContent=msg;$('status').classList.toggle('error',error);}
 function enable(ok){valid=ok;for(const id of ['svg','png','html','print','copy'])$(id).disabled=!ok;}
 function render(){
  try{
   const data=JSON.stringify(JSON.parse($('data').value)),extra=JSON.parse($('extra').value||'{}');
   if(!extra||Array.isArray(extra)||typeof extra!=='object'||Object.keys(extra).some(k=>!allowed.has(k)))throw Error('Invalid interaction attributes');
   const attrs={type:chosen.type,title:$('title').value,lang:$('lang').value,data};
   for(const [k,v] of Object.entries(extra)){if(v===null||typeof v==='object')throw Error('Interaction attributes must be scalar strings or numbers');attrs[k]=String(v);}
   const node=document.createElement('edu-visual');for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
   $('preview').replaceChildren(node);
   if(node.getAttribute('data-ready')!=='true')throw Error(node.shadowRoot.querySelector('[role=alert]')?.textContent||'Rendering failed');
   current=node;$('embed').value='<edu-visual '+Object.entries(attrs).map(([k,v])=>k+'="'+esc(v)+'"').join(' ')+'></edu-visual>';
   enable(true);status(he?'התרשים הוצג בהצלחה':'Rendered successfully');
  }catch(e){enable(false);$('embed').value='';status(e.message,true);}
 }
 let he=false;
 const translations={heading:'סטודיו לתרשימים לימודיים',subtitle:'גרסת פיתוח V2 · סגנון הגלריה',math:'גלריה מתמטית',templates:'תבניות',search:'חיפוש רכיב',preview:'תצוגה מקדימה',copy:'העתקת קוד הטמעה',fullscreen:'מסך מלא',exit:'יציאה ממסך מלא',compare:'השוואה למקור',original:'תבנית מקורית',properties:'מאפיינים',title:'כותרת',language:'שפת התרשים',fields:'עריכת נתונים חזותית',advanced:'עריכת JSON מתקדמת',data:'נתוני רכיב (JSON)',extra:'מאפייני אינטראקציה (JSON)',render:'הצגה',reset:'איפוס תבנית',embed:'קוד הטמעה',print:'הדפסה / PDF'};
 const english=new Map([...document.querySelectorAll('[data-i18n]')].map(e=>[e,e.textContent]));
 function localize(){document.documentElement.lang=he?'he':'en';document.documentElement.dir=he?'rtl':'ltr';for(const [e,t] of english)e.textContent=he?translations[e.dataset.i18n]:t;$('ui-language').textContent=he?'English':'עברית';$('search').placeholder=he?'חיפוש תבניות':'Search templates';buildFields();}
 function buildFields(){
  const host=$('fields');host.replaceChildren();let model;try{model=JSON.parse($('data').value)}catch{return}
  function save(){ $('data').value=JSON.stringify(model,null,2);render(); }
  function field(parent,key,value,set,remove){
   const row=document.createElement('div');row.className='field-row';
   if(value!==null&&typeof value==='object'){
    const group=document.createElement('fieldset');group.className='field-group';const legend=document.createElement('legend');legend.textContent=key;group.append(legend);parent.append(group);
    Object.entries(value).forEach(([k,v])=>field(group,k,v,x=>value[k]=x,Array.isArray(value)?()=>{value.splice(Number(k),1);save();buildFields()}:null));
    if(Array.isArray(value)&&value.every(v=>v===null||typeof v!=='object')){const b=document.createElement('button');b.type='button';b.textContent=he?'הוספת ערך':'Add value';b.onclick=()=>{value.push(typeof value[0]==='number'?0:typeof value[0]==='boolean'?false:'');save();buildFields()};group.append(b);}
    return;
   }
   const lab=document.createElement('label');lab.textContent=key;const input=document.createElement('input');input.type=typeof value==='boolean'?'checkbox':typeof value==='number'?'number':'text';if(input.type==='number')input.step='any';if(input.type==='checkbox')input.checked=value;else input.value=value??'null';input.setAttribute('aria-label',key);input.onchange=()=>{if(input.type==='number'&&input.value==='')return;set(input.type==='checkbox'?input.checked:input.type==='number'?Number(input.value):input.value);save()};lab.append(input);row.append(lab);
   if(remove){const b=document.createElement('button');b.type='button';b.textContent='−';b.setAttribute('aria-label',(he?'הסרת ':'Remove ')+key);b.onclick=remove;row.append(b);}parent.append(row);
  }
  field(host,he?'נתונים':'Data',model,x=>model=x,null);
 }
 function original(){const n=document.createElement('edu-visual');for(const [k,v] of Object.entries(chosen))n.setAttribute(k,v);$('original-preview').replaceChildren(n);}
 $('ui-language').onclick=()=>{he=!he;localize()};
 $('fullscreen').onclick=async()=>{try{await $('stage').requestFullscreen()}catch(e){status(e.message,true)}};
 $('exit-fullscreen').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen()};
 $('compare').onclick=()=>{const box=$('comparison');box.hidden=!box.hidden;if(!box.hidden)original();};
 function select(t){
  chosen=t;$('title').value=t.title||t.type;$('lang').value=t.lang||'en';$('data').value=JSON.stringify(JSON.parse(t.data),null,2);
  $('extra').value=JSON.stringify(Object.fromEntries(Object.entries(t).filter(([k])=>allowed.has(k))),null,2);list();buildFields();render();if(!$('comparison').hidden)original();
 }
 function list(){const q=$('search').value.trim().toLowerCase();$('templates').replaceChildren();for(const t of templates){if(!(t.type+' '+t.title).toLowerCase().includes(q))continue;const b=document.createElement('button');b.type='button';b.textContent=t.type+' — '+t.title;b.setAttribute('aria-pressed',String(chosen===t));b.onclick=()=>select(t);$('templates').append(b);}}
 function download(data,type,ext){const blob=data instanceof Blob?data:new Blob([data],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='educational-visual.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 $('search').oninput=list;$('render').onclick=()=>{render();buildFields()};$('reset').onclick=()=>select(chosen);$('lang').onchange=render;$('title').onchange=render;
 $('svg').onclick=()=>{if(valid)download(current.exportSVG(),'image/svg+xml','svg')};
 $('html').onclick=()=>{if(valid)download(current.exportHTML(),'text/html','html')};
 $('png').onclick=async()=>{if(valid)try{download(await current.exportPNG(),'image/png','png')}catch(e){status(e.message,true)}};
 $('print').onclick=()=>{if(valid)window.print()};
 $('copy').onclick=async()=>{if(!valid)return;try{await navigator.clipboard.writeText($('embed').value);status('Embed copied')}catch(e){$('embed').select();status('Select and copy the embed manually')}};
 select(chosen);
});
