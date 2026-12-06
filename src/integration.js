/* Educational Diagram Design 1.3.0 — dependency-free browser integration. */
(function(root){
'use strict';
const E=root.EducationalDiagrams;
if(!E) throw Error('Load the diagram renderer first.');
if(root.EducationalDiagramIntegration) return;
const version='1.3.0';
function svgFor(type,data,options={}){return E.render(type,data,options)}
function mount(target,type,data,options={}){
 if(typeof target==='string')target=document.querySelector(target);
 if(!target||typeof target.replaceChildren!=='function')throw Error('Invalid diagram target');
 const svg=svgFor(type,data,options);
 const doc=new DOMParser().parseFromString(svg,'image/svg+xml');
 if(doc.querySelector('parsererror')||doc.documentElement.localName!=='svg')throw Error('Invalid SVG');
 const node=document.importNode(doc.documentElement,true);
 // Screen sizing belongs to the viewport, never to exported SVG markup.
 if(!options.raw){
  const viewport=document.createElement('div');viewport.className='edd-mounted-viewport';viewport.tabIndex=0;
  viewport.setAttribute('role','region');viewport.setAttribute('aria-label',node.getAttribute('aria-label')||'Diagram');
  viewport.style.cssText='max-width:100%;min-width:0;overflow-x:auto;direction:ltr';
  node.style.cssText='display:block;width:100%;height:auto;min-width:'+Math.ceil(Number(node.getAttribute('viewBox').split(/\s+/)[2])*1.05)+'px';
  viewport.append(node);target.replaceChildren(viewport);
  if(!document.getElementById('edd-mount-print')){const style=document.createElement('style');style.id='edd-mount-print';style.textContent='@media print{.edd-mounted-viewport{overflow:visible!important;break-inside:avoid}.edd-mounted-viewport>svg{min-width:0!important;max-width:100%;max-height:245mm}}';document.head.append(style)}
 }else target.replaceChildren(node);
 return node;
}
function toSVG(element){
 const svg=element.localName==='svg'?element:(element.shadowRoot||element).querySelector('svg');
 if(!svg)throw Error('No rendered diagram');
 const copy=svg.cloneNode(true);copy.removeAttribute('style');return new XMLSerializer().serializeToString(copy);
}
async function toPNG(element,{scale=2}={}){
 if(!Number.isFinite(scale)||scale<1||scale>4)throw Error('Scale must be 1–4');
 const source=toSVG(element),doc=new DOMParser().parseFromString(source,'image/svg+xml');
 const v=doc.documentElement.getAttribute('viewBox').trim().split(/\s+/).map(Number);
 const w=Math.ceil(v[2]*scale),h=Math.ceil(v[3]*scale);
 if(w*h>32000000)throw Error('PNG exceeds pixel budget');
 const url=URL.createObjectURL(new Blob([source],{type:'image/svg+xml'}));
 try{const image=new Image();image.src=url;await image.decode();
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(image,0,0,w,h);
 return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG encoding failed')),'image/png'));
 }finally{URL.revokeObjectURL(url)}
}
function toHTML(element){return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Educational diagram</title><style>body{margin:16px}svg{display:block;width:100%;height:auto}@page{size:A4;margin:15mm}@media print{body{margin:0}svg{max-height:245mm}}</style></head><body>'+toSVG(element)+'</body></html>'}
class EduDiagram extends HTMLElement{
 static get observedAttributes(){return ['type','data','title','rtl','fit','lang','zoom','controls']}
 constructor(){super();const shadow=this.attachShadow({mode:'open'});const style=document.createElement('style');style.textContent=':host{display:block;min-width:0;max-width:100%;margin:1rem 0;color:#2d3142}figure{margin:0;min-width:0;max-width:100%;break-inside:avoid}figcaption{font:600 1rem system-ui,sans-serif;margin-bottom:.5rem;overflow-wrap:anywhere}.viewport{max-width:100%;overflow-x:auto;direction:ltr;background:#fff;outline-offset:2px}.viewport:focus-visible{outline:2px solid #4f5d75}svg{display:block;width:100%;height:auto;min-width:var(--edd-min-width,0px)}.toolbar{display:flex;gap:.4rem;flex-wrap:wrap;margin-bottom:.5rem;align-items:center}.toolbar[hidden]{display:none}.toolbar button{font:inherit;border:1px solid #4f5d75;background:#f5f5f5;color:#2d3142;border-radius:5px;padding:.35rem .65rem;min-height:40px;cursor:pointer}.toolbar button:focus-visible{outline:2px solid #4f5d75}.toolbar output{font:14px system-ui,sans-serif}.error{color:#9a2929;font:1rem system-ui,sans-serif}@media print{.toolbar{display:none!important}.viewport{overflow:visible}svg{min-width:0!important;max-width:100%;max-height:245mm}figure{break-inside:avoid}}';shadow.append(style);this.figure=document.createElement('figure');this.caption=document.createElement('figcaption');this.viewport=document.createElement('div');this.viewport.className='viewport';this.viewport.tabIndex=0;this.viewport.setAttribute('role','region');this.toolbar=document.createElement('div');this.toolbar.className='toolbar';this.buttons={};for(const key of ['fit','read','minus','plus']){const btn=document.createElement('button');btn.type='button';btn.dataset.action=key;this.buttons[key]=btn;this.toolbar.append(btn)}this.level=document.createElement('output');this.level.setAttribute('aria-live','polite');this.toolbar.append(this.level);this.buttons.fit.onclick=()=>this.setAttribute('fit','contain');this.buttons.read.onclick=()=>{this.removeAttribute('zoom');this.setAttribute('fit','readable')};const adjust=d=>{const z=this.getAttribute('fit')==='contain'?Math.min(2.5,Math.max(.5,this.viewport.clientWidth/this.diagramWidth)):this.zoomLevel;this.setAttribute('zoom',String(Math.min(2.5,Math.max(.5,z+d))));this.setAttribute('fit','readable')};this.buttons.minus.onclick=()=>adjust(-.25);this.buttons.plus.onclick=()=>adjust(.25);this.figure.append(this.caption,this.toolbar,this.viewport);shadow.append(this.figure)}
 connectedCallback(){this.draw()}
 attributeChangedCallback(){if(this.isConnected)this.draw()}
 draw(){const type=this.getAttribute('type')||'array',data=this.getAttribute('data')??E.defaults[type],title=this.getAttribute('title')||E.types[type]||type,rtl=this.hasAttribute('rtl'),he=this.getAttribute('lang')==='he'||rtl;
 this.toolbar.hidden=!this.hasAttribute('controls');this.toolbar.dir=he?'rtl':'ltr';for(const [key,en,heb] of [['fit','Fit','התאמה'],['read','Readable','קריא'],['minus','Zoom out','הקטנה'],['plus','Zoom in','הגדלה']])this.buttons[key].textContent=he?heb:en;this.caption.textContent=title;this.caption.dir=rtl?'rtl':'ltr';this.viewport.setAttribute('aria-label',title);this.removeAttribute('data-error');
 try{const svg=mount(this.viewport,type,data,{title,rtl,raw:true});const w=svg.viewBox.baseVal.width;this.diagramWidth=w;const z=Number(this.getAttribute('zoom')??1.05);this.zoomLevel=Number.isFinite(z)?Math.min(2.5,Math.max(.5,z)):1.05;const fit=this.getAttribute('fit')==='contain';this.viewport.style.setProperty('--edd-min-width',fit?'0px':Math.ceil(w*this.zoomLevel)+'px');this.level.textContent=fit?(he?'התאמה לרוחב':'Fit to width'):Math.round(this.zoomLevel*100)+'%';this.setAttribute('data-ready','true');this.dispatchEvent(new CustomEvent('edu-diagram-ready',{bubbles:true,detail:{type,version}}))}
 catch(error){this.toolbar.hidden=true;this.removeAttribute('data-ready');this.setAttribute('data-error','true');const msg=document.createElement('p');msg.className='error';msg.setAttribute('role','alert');msg.dir=he?'rtl':'ltr';msg.textContent=(he?'לא ניתן להציג את התרשים: ':'Cannot render diagram: ')+error.message;this.viewport.replaceChildren(msg);this.dispatchEvent(new CustomEvent('edu-diagram-error',{bubbles:true,detail:{message:error.message}}))}
 }
 exportSVG(){return toSVG(this)}
 exportPNG(options){return toPNG(this,options)}
 exportHTML(){return toHTML(this)}
}
if(!customElements.get('edu-diagram'))customElements.define('edu-diagram',EduDiagram);
root.EducationalDiagramIntegration=Object.freeze({version,mount,toSVG,toPNG,toHTML,render:svgFor});
})(globalThis);
