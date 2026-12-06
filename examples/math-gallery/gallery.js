'use strict';
window.addEventListener('DOMContentLoaded',async()=>{
 const configs={quadratic:{a:1,b:-4,c:3,boundingbox:[-2,6,6,-3]},integral:{a:1,b:0,c:0,lower:0,upper:3,boundingbox:[-1,11,5,-2]},'unit-circle':{angle:Math.PI/3}};
 for(const section of document.querySelectorAll('[data-type]')){
 const type=section.dataset.type,out=section.querySelector('output');
 try{
 const h=EducationalMathComponents.mount(section.querySelector('.jxgbox'),type,configs[type]);
 const m=h.model;
 out.textContent=type==='quadratic'?'Vertex: ('+m.vertex.join(', ')+'); Roots: '+m.roots.join(', '):type==='integral'?'Definite integral = '+m.value:'cos θ = '+m.x.toFixed(3)+'; sin θ = '+m.y.toFixed(3);
 for(const button of section.querySelectorAll('button[data-action]'))button.addEventListener('click',()=>h[button.dataset.action]());
 section.dataset.ready='true';
 }catch(e){section.dataset.error='true';out.className='error';out.textContent='שגיאה: '+e.message;}
 }
});
