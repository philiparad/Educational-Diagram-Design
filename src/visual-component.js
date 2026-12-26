/* V2 candidate web component. Load after visual-foundation, visual-renderer and optional legacy integration. */
(function(root){
'use strict';
const R=root.EducationalVisualRenderer,F=root.EducationalVisualFoundation;
if(!R||!F)throw Error('Load V2 foundation and renderer first');
class EduVisual extends HTMLElement{
 static get observedAttributes(){return ['type','data','title','lang','mode','target','order','active-id','operations','word','solution-visibility']}
 constructor(){
 super();this.attachShadow({mode:'open'});this.step=0;this.revealed=false;
 const style=document.createElement('style');style.textContent=':host{display:block;min-width:0;color:#2d3142}figure{margin:0;break-inside:avoid}figcaption{font:600 18px system-ui;margin:.5rem 0}.viewport{overflow:auto;max-width:100%;direction:ltr}svg{display:block;width:100%;height:auto;min-width:0}.viewport[data-size="readable"] svg{min-width:var(--edd-width,0px)}.controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.size-toggle{margin:4px 0}.controls[hidden],button[hidden]{display:none}button{font:inherit;padding:8px;border:1px solid #4f5d75;border-radius:5px;background:white;color:#2d3142;cursor:pointer}button:disabled{opacity:.5}button:focus-visible{outline:2px solid #bf4520}@media print{:host{break-inside:avoid}figcaption{break-after:avoid}.size-toggle{display:none!important}.solution-toggle{display:none!important}.controls{display:none!important}.viewport{overflow:visible}.viewport svg,.viewport[data-size="readable"] svg{min-width:0;max-height:210mm;width:100%;height:auto}}';
 this.figure=document.createElement('figure');this.caption=document.createElement('figcaption');this.viewport=document.createElement('div');this.viewport.className='viewport';this.viewport.tabIndex=0;this.controls=document.createElement('div');this.controls.className='controls';
 this.prev=document.createElement('button');this.next=document.createElement('button');this.reset=document.createElement('button');for(const b of [this.prev,this.next,this.reset])b.type='button';
 this.status=document.createElement('output');this.status.setAttribute('aria-live','polite');this.controls.append(this.prev,this.next,this.reset,this.status);this.prev.onclick=()=>{this.step=Math.max(0,this.step-1);this.draw()};this.next.onclick=()=>{this.step++;this.draw()};this.reset.onclick=()=>{this.step=0;this.draw()};
 this.sizeToggle=document.createElement('button');this.sizeToggle.type='button';this.sizeToggle.className='size-toggle';this.sizeToggle.setAttribute('aria-pressed','false');this.viewport.dataset.size='fit';this.sizeToggle.onclick=()=>{const readable=this.viewport.dataset.size!=='readable';this.viewport.dataset.size=readable?'readable':'fit';this.sizeToggle.setAttribute('aria-pressed',String(readable));};
 this.reveal=document.createElement('button');this.reveal.type='button';this.reveal.className='solution-toggle';this.reveal.hidden=true;this.reveal.onclick=()=>{this.revealed=!this.revealed;this.step=0;this.draw()};this.figure.append(this.caption,this.reveal,this.controls,this.sizeToggle,this.viewport);this.shadowRoot.append(style,this.figure);
 }
 connectedCallback(){this.draw()}
 attributeChangedCallback(){this.step=0;this.revealed=false;if(this.isConnected)this.draw()}
 draw(){
 const type=this.getAttribute('type')||'array',he=this.getAttribute('lang')==='he',title=this.getAttribute('title')||type;
 this.sizeToggle.textContent=he?'גודל קריא':'Readable size';this.caption.textContent=title;this.caption.dir=he?'rtl':'ltr';this.controls.dir=he?'rtl':'ltr';this.prev.textContent=he?'הקודם':'Previous';this.next.textContent=he?'הבא':'Next';this.reset.textContent=he?'איפוס':'Reset';this.controls.hidden=true;this.status.textContent='';
 this.reveal.hidden=true;
 try{
 const visibility=this.getAttribute('solution-visibility')??'always';
 if(!['always','reveal'].includes(visibility))throw Error('Invalid solution visibility');
 this.reveal.hidden=visibility!=='reveal';this.reveal.textContent=this.revealed?(he?'הסתרת פתרון':'Hide solution'):(he?'בדיקת פתרון':'Reveal solution');this.reveal.setAttribute('aria-expanded',String(this.revealed));
 if(visibility==='reveal'&&!this.revealed){
 const message=he?'הפתרון מוסתר':'Solution hidden';
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 320 90');svg.setAttribute('role','img');svg.setAttribute('aria-label',message);svg.setAttribute('data-edd-style','gallery');
 const text=document.createElementNS(svg.namespaceURI,'text');text.setAttribute('x','160');text.setAttribute('y','50');text.setAttribute('text-anchor','middle');text.setAttribute('fill','#2d3142');text.textContent=message;svg.append(text);this.viewport.style.setProperty('--edd-width','320px');this.viewport.replaceChildren(svg);this.removeAttribute('data-error');this.setAttribute('data-ready','true');this.setAttribute('data-solution-state','hidden');return;
 }
 this.setAttribute('data-solution-state',visibility==='reveal'?'revealed':'always');
 const raw=this.getAttribute('data')||'[]',data=JSON.parse(raw),opts={title};if(this.hasAttribute('active-id'))opts.activeId=Number(this.getAttribute('active-id'));
 let trace=null,displayData=data,mode=this.getAttribute('mode');
 if(mode==='search'&&type==='array'){const target=JSON.parse(this.getAttribute('target')??'null');trace=F.linearSearch(data,target).steps.map(s=>({id:s.index,label:(he?'השוואה ':'Comparison ')+s.comparisons+(s.found?(he?' — נמצא':' — Found'):'')}));}
 if(mode==='traversal'&&type==='binary-tree')trace=F.traversal(data,this.getAttribute('order')||'inorder');
 if(mode==='operations'&&['queue','stack'].includes(type))trace=F.operations(type,data,JSON.parse(this.getAttribute('operations')||'[]'));
 if(type==='automata'&&mode==='simulation')trace=F.simulateAutomaton(data,this.getAttribute('word')??'').steps;
 if(type==='recursion-tree')trace=F.callTree(data).steps;
 if(mode==='steps'&&['sequence','layers'].includes(type)){const items=type==='sequence'?data.messages:data.layers;if(!Array.isArray(items)||!items.length)throw Error('Invalid steps');trace=items.map((item,i)=>({id:i,label:type==='sequence'?item.label:item.title}));}
 if(type==='recursion'){trace=F.recursion(data.kind,data.n).steps;}
 if(trace){this.step=Math.max(0,Math.min(this.step,trace.length-1));opts.step=this.step;opts.activeId=trace[this.step]?.id;opts.activeIds=trace[this.step]?.ids;displayData=trace[this.step]?.values??data;this.controls.hidden=false;this.prev.disabled=this.step===0;this.reset.disabled=this.step===0;this.next.disabled=this.step>=trace.length-1;this.status.textContent=trace.length?(this.step+1)+' / '+trace.length+' — '+trace[this.step].label:(he?'אין צעדים':'No steps');}
 const doc=new DOMParser().parseFromString(R.render(type,displayData,opts),'image/svg+xml');if(doc.querySelector('parsererror'))throw Error('Invalid SVG');
 const svg=document.importNode(doc.documentElement,true);this.viewport.style.setProperty('--edd-width',Math.ceil(svg.viewBox.baseVal.width)+'px');this.viewport.replaceChildren(svg);this.removeAttribute('data-error');this.setAttribute('data-ready','true');
 }catch(e){this.removeAttribute('data-solution-state');this.removeAttribute('data-ready');this.setAttribute('data-error','true');this.controls.hidden=true;const p=document.createElement('p');p.setAttribute('role','alert');p.textContent=e.message;this.viewport.replaceChildren(p);}
 }
 exportSVG(){const s=this.viewport.querySelector('svg');if(!s)throw Error('No rendered diagram');return new XMLSerializer().serializeToString(s);}
 exportPNG(options){if(!root.EducationalDiagramIntegration)throw Error('Load legacy integration for PNG');return root.EducationalDiagramIntegration.toPNG(this,options)}
 exportHTML(){if(!root.EducationalDiagramIntegration)throw Error('Load legacy integration for HTML');return root.EducationalDiagramIntegration.toHTML(this)}
}
if(!customElements.get('edu-visual'))customElements.define('edu-visual',EduVisual);
})(globalThis);
