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
   enable(true);status('Rendered successfully');
  }catch(e){enable(false);$('embed').value='';status(e.message,true);}
 }
 function select(t){
  chosen=t;$('title').value=t.title||t.type;$('lang').value=t.lang||'en';$('data').value=JSON.stringify(JSON.parse(t.data),null,2);
  $('extra').value=JSON.stringify(Object.fromEntries(Object.entries(t).filter(([k])=>allowed.has(k))),null,2);list();render();
 }
 function list(){const q=$('search').value.trim().toLowerCase();$('templates').replaceChildren();for(const t of templates){if(!(t.type+' '+t.title).toLowerCase().includes(q))continue;const b=document.createElement('button');b.type='button';b.textContent=t.type+' — '+t.title;b.setAttribute('aria-pressed',String(chosen===t));b.onclick=()=>select(t);$('templates').append(b);}}
 function download(data,type,ext){const blob=data instanceof Blob?data:new Blob([data],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='educational-visual.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 $('search').oninput=list;$('render').onclick=render;$('reset').onclick=()=>select(chosen);$('lang').onchange=render;$('title').onchange=render;
 $('svg').onclick=()=>{if(valid)download(current.exportSVG(),'image/svg+xml','svg')};
 $('html').onclick=()=>{if(valid)download(current.exportHTML(),'text/html','html')};
 $('png').onclick=async()=>{if(valid)try{download(await current.exportPNG(),'image/png','png')}catch(e){status(e.message,true)}};
 $('print').onclick=()=>{if(valid)window.print()};
 $('copy').onclick=async()=>{if(!valid)return;try{await navigator.clipboard.writeText($('embed').value);status('Embed copied')}catch(e){$('embed').select();status('Select and copy the embed manually')}};
 select(chosen);
});
