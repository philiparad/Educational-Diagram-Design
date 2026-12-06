/* Original educational renderer. No runtime dependencies. */
(function(root){
'use strict';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const types={array:'Array',matrix:'Matrix',linked:'Linked list',stack:'Stack',queue:'Queue',tree:'Binary tree',recursion:'Recursion',automata:'Finite automaton',uml:'UML class',probability:'Probability tree',venn:'Venn diagram',flow:'Flowchart'};
const defaults={array:'4, 8, 2, 9',matrix:'1,2,3\n4,5,6',linked:'12, 7, 9',stack:'10, 20, 30',queue:'10, 20, 30',tree:'8,4,12,2,6,10,14',recursion:'F(3),F(2),F(1),F(0)',automata:'{"states":["q0","q1"],"start":"q0","accept":["q1"],"edges":[["q0","q1","a"],["q1","q0","a"]]}',uml:'{"name":"Student","fields":["- name: string","- grade: int"],"methods":["+ GetGrade(): int"]}',probability:'{"branches":[["A",0.6],["B",0.4]]}',venn:'A,B,A∩B',flow:'Start,Read input,Process,End'};
let serial=0;
function render(type,input,opts={}){
 if(!Object.hasOwn(types,type))throw Error('Unknown diagram type');
 const marker='edd-arrow-'+(++serial);
 const rtl=!!opts.rtl, title=String(opts.title||types[type]); let parts=[],W=760,H=220;
 const list=s=>{let a=String(s).split(',').map(x=>x.trim());if(a.some(x=>!x||x.length>24)||a.length>12)throw Error('Use 1–12 nonempty labels, up to 24 characters.');return a};
 const txt=(x,y,s,size=18,anchor='middle')=>{if(type==='tree')size=Math.min(size,Math.max(5,Math.floor(78/Math.max(1,String(s).length))));parts.push(`<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" direction="${rtl?'rtl':'ltr'}" unicode-bidi="plaintext">${esc(s)}</text>`);};
 const box=(x,y,w,h,accent=false)=>parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${accent?'#f8dfd1':'#e5f1fa'}" stroke="#315b79" stroke-width="2"/>`);
 const line=(x,y,X,Y,arrow=false)=>parts.push(`<path d="M${x} ${y} L${X} ${Y}" fill="none" stroke="#315b79" stroke-width="2"${arrow?` marker-end="url(#${marker})"`:''}/>`);
 const circle=(x,y,r,fill='#e5f1fa')=>parts.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="#315b79" stroke-width="2"/>`);
 const json=()=>JSON.parse(input);const label=s=>{if(typeof s!=='string'||!s.trim()||s.length>60)throw Error('Invalid label');return s};
 if(['array','linked','queue','flow'].includes(type)){
 const a=list(input),step=type==='linked'||type==='flow'?235:220,w=type==='linked'?150:200;W=Math.max(760,a.length*step+70);H=230;
 a.forEach((v,i)=>{let x=35+i*step;box(x,75,w,65,type==='queue'&&i===0);txt(x+w/2,114,v,15);if(type==='array')txt(x+w/2,62,i,14);if((type==='linked'||type==='flow')&&i<a.length-1)line(x+w,107,x+step-5,107,true);});
 if(type==='queue'){txt(35+w/2,166,'Head',15);txt(35+(a.length-1)*step+w/2,192,'Tail',15)}if(type==='linked')txt(35+(a.length-1)*step+w/2,165,'next = null',14);
 }else if(type==='matrix'){
 const rows=String(input).trim().split(/\n/).map(list);if(rows.length>8||rows.some(r=>r.length!==rows[0].length))throw Error('Matrix must be rectangular, max 8 rows.');W=Math.max(760,rows[0].length*220+70);H=rows.length*65+100;rows.forEach((r,i)=>r.forEach((v,j)=>{box(35+j*220,60+i*65,210,55);txt(140+j*220,94+i*65,v,15)}));
 }else if(type==='stack'||type==='recursion'){
 const a=list(input);H=a.length*65+110; a.forEach((v,i)=>{let y=65+i*65;box(260,y,240,50,i===0);txt(380,y+31,v);if(type==='recursion'&&i<a.length-1)line(380,y+50,380,y+62,true)});txt(380,42,type==='stack'?'Top':'Call order',15);if(type==='recursion')txt(380,H-20,'Base case',15);
 }else if(type==='tree'){
 const a=list(input);if(a.length>7)throw Error('Binary tree supports up to 7 nodes.');W=1000;H=340;const p=a.map((v,i)=>{let d=Math.floor(Math.log2(i+1)),j=i-(2**d-1);return [(j+.5)*W/2**d,70+d*105]});p.forEach(([x,y],i)=>{if(i){let [X,Y]=p[Math.floor((i-1)/2)];line(X,Y+28,x,y-28)}});p.forEach(([x,y],i)=>{circle(x,y,28);txt(x,y+5,a[i],a[i].length>5?9:16)});
 }else if(type==='automata'){
 const d=json();if(!Array.isArray(d.states)||d.states.length<2||d.states.length>5||new Set(d.states).size!==d.states.length||!d.states.includes(d.start)||!Array.isArray(d.accept)||d.accept.some(s=>!d.states.includes(s))||!Array.isArray(d.edges))throw Error('Invalid states/start/accept/edges');d.states.forEach(s=>{label(s);if(s.length>8)throw Error('State label too long')});W=1000;H=290;const p=s=>100+d.states.indexOf(s)*180;line(p(d.start)-75,145,p(d.start)-37,145,true);let seen=new Set();d.edges.forEach(e=>{if(!Array.isArray(e)||e.length!==3||!d.states.includes(e[0])||!d.states.includes(e[1])||!label(e[2])||e[2].length>12||e[2]==='ε')throw Error('Invalid transition');let key=e[0]+'\0'+e[1];if(seen.has(key))throw Error('Combine parallel transition labels.');seen.add(key);let x=p(e[0]),X=p(e[1]);let path=x===X?`M${x-20} 118 C${x-65} 25 ${x+65} 25 ${x+20} 118`: `M${x+(X>x?30:-30)} ${X>x?130:160} Q${(x+X)/2} ${X>x?45:245} ${X+(X>x?-35:35)} ${X>x?130:160}`;parts.push(`<path d="${path}" stroke="#315b79" stroke-width="2" fill="none" marker-end="url(#${marker})"/>`);txt((x+X)/2,x===X?57:X>x?77:220,e[2],14)});d.states.forEach(s=>{circle(p(s),145,34);if(d.accept.includes(s))circle(p(s),145,28);txt(p(s),151,s,16)});
 }else if(type==='uml'){
 const d=json();label(d.name);if(!Array.isArray(d.fields)||!Array.isArray(d.methods)||d.fields.length>10||d.methods.length>10)throw Error('Invalid UML members');[...d.fields,...d.methods].forEach(label);H=140+30*(d.fields.length+d.methods.length);box(70,35,620,H-70);txt(380,65,d.name,21);line(70,80,690,80);d.fields.forEach((s,i)=>txt(rtl?670:90,105+i*30,s,16,'start'));let y=85+d.fields.length*30;line(70,y,690,y);d.methods.forEach((s,i)=>txt(rtl?670:90,y+25+i*30,s,16,'start'));
 }else if(type==='probability'){
 const d=json(),a=d.branches;if(!Array.isArray(a)||a.length<2||a.length>5||a.some(e=>!Array.isArray(e)||e.length!==2||typeof e[0]!=='string'||e[0].length>24||typeof e[1]!=='number'||e[1]<0||e[1]>1)||Math.abs(a.reduce((s,e)=>s+e[1],0)-1)>1e-9)throw Error('Branch probabilities must sum to 1.');H=80+a.length*75;a.forEach(([v,p],i)=>{let y=60+i*75;line(100,H/2,400,y);txt(265,(H/2+y)/2-8,p,15);box(400,y-25,280,50);txt(540,y+6,v,16)});circle(100,H/2,7);
 }else if(type==='venn'){
 const a=list(input);if(a.length!==3)throw Error('Provide A,B,intersection labels');H=350;circle(300,170,125,'#cce5f5');parts.push('<circle cx="460" cy="170" r="125" fill="#f8d4be" fill-opacity="0.65" stroke="#315b79" stroke-width="2"/>');txt(250,175,a[0],15);txt(510,175,a[1],15);txt(380,175,a[2],15);
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}" font-family="Arial, sans-serif" fill="#173b56"><title>${esc(title)}</title><defs><marker id="${marker}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8Z" fill="#315b79"/></marker></defs>${parts.join('')}</svg>`;
}
const api={types,defaults,render,esc};if(typeof module!=='undefined')module.exports=api;else root.EducationalDiagrams=api;
})(globalThis);

/* Educational Diagram Design 1.2.1 — dependency-free browser integration. */
(function(root){
'use strict';
const E=root.EducationalDiagrams;
if(!E) throw Error('Load the diagram renderer first.');
if(root.EducationalDiagramIntegration) return;
const version='1.2.1';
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
 constructor(){super();const shadow=this.attachShadow({mode:'open'});const style=document.createElement('style');style.textContent=':host{display:block;min-width:0;max-width:100%;margin:1rem 0;color:#173b56}figure{margin:0;min-width:0;max-width:100%;break-inside:avoid}figcaption{font:600 1rem Arial,sans-serif;margin-bottom:.5rem;overflow-wrap:anywhere}.viewport{max-width:100%;overflow-x:auto;direction:ltr;background:#fff;outline-offset:2px}.viewport:focus-visible{outline:2px solid #315b79}svg{display:block;width:100%;height:auto;min-width:var(--edd-min-width,0px)}.toolbar{display:flex;gap:.4rem;flex-wrap:wrap;margin-bottom:.5rem;align-items:center}.toolbar[hidden]{display:none}.toolbar button{font:inherit;border:1px solid #315b79;background:#e5f1fa;color:#173b56;border-radius:5px;padding:.35rem .65rem;min-height:40px;cursor:pointer}.toolbar button:focus-visible{outline:2px solid #315b79}.toolbar output{font:14px Arial,sans-serif}.error{color:#9a2929;font:1rem Arial,sans-serif}@media print{.toolbar{display:none!important}.viewport{overflow:visible}svg{min-width:0!important;max-width:100%;max-height:245mm}figure{break-inside:avoid}}';shadow.append(style);this.figure=document.createElement('figure');this.caption=document.createElement('figcaption');this.viewport=document.createElement('div');this.viewport.className='viewport';this.viewport.tabIndex=0;this.viewport.setAttribute('role','region');this.toolbar=document.createElement('div');this.toolbar.className='toolbar';this.buttons={};for(const key of ['fit','read','minus','plus']){const btn=document.createElement('button');btn.type='button';btn.dataset.action=key;this.buttons[key]=btn;this.toolbar.append(btn)}this.level=document.createElement('output');this.level.setAttribute('aria-live','polite');this.toolbar.append(this.level);this.buttons.fit.onclick=()=>this.setAttribute('fit','contain');this.buttons.read.onclick=()=>{this.removeAttribute('zoom');this.setAttribute('fit','readable')};const adjust=d=>{const z=this.getAttribute('fit')==='contain'?Math.min(2.5,Math.max(.5,this.viewport.clientWidth/this.diagramWidth)):this.zoomLevel;this.setAttribute('zoom',String(Math.min(2.5,Math.max(.5,z+d))));this.setAttribute('fit','readable')};this.buttons.minus.onclick=()=>adjust(-.25);this.buttons.plus.onclick=()=>adjust(.25);this.figure.append(this.caption,this.toolbar,this.viewport);shadow.append(this.figure)}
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
