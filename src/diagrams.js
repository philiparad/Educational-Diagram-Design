/* Original educational renderer. No runtime dependencies. */
(function(root){
'use strict';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const media=typeof module!=='undefined'?require('./gallery-assets.js'):root.EddGalleryAssets;
if(!media)throw Error('Load the Gallery Style assets first.');
const paper='#f5f5f5',ink='#2d3142',muted='#4f5d75',accent='#bf4520',normal='rgba(45,49,66,0.04)',focal='rgba(191,69,32,0.04)',warm='rgba(191,69,32,0.10)';
const types={array:'Array',matrix:'Matrix',linked:'Linked list',stack:'Stack',queue:'Queue',tree:'Binary tree',recursion:'Recursion',automata:'Finite automaton',uml:'UML class',probability:'Probability tree',venn:'Venn diagram',flow:'Flowchart'};
const defaults={array:'4, 8, 2, 9',matrix:'1,2,3\n4,5,6',linked:'12, 7, 9',stack:'10, 20, 30',queue:'10, 20, 30',tree:'8,4,12,2,6,10,14',recursion:'F(3),F(2),F(1),F(0)',automata:'{"states":["q0","q1"],"start":"q0","accept":["q1"],"edges":[["q0","q1","a"],["q1","q0","a"]]}',uml:'{"name":"Student","fields":["- name: string","- grade: int"],"methods":["+ GetGrade(): int"]}',probability:'{"branches":[["A",0.6],["B",0.4]]}',venn:'A,B,A∩B',flow:'Start,Read input,Process,End'};
let serial=0;
function render(type,input,opts={}){
 if(!Object.hasOwn(types,type))throw Error('Unknown diagram type');
 const seq=++serial,marker='edd-arrow-'+seq,dots='edd-paper-'+seq;
 const rtl=!!opts.rtl, title=String(opts.title||types[type]); let parts=[],W=760,H=220;
 const list=s=>{let a=String(s).split(',').map(x=>x.trim());if(a.some(x=>!x||x.length>24)||a.length>12)throw Error('Use 1–12 nonempty labels, up to 24 characters.');return a};
 const txt=(x,y,s,size=18,anchor='middle',kind='code')=>{if(type==='tree')size=Math.min(size,Math.max(5,Math.floor(78/Math.max(1,String(s).length))));parts.push(`<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" font-family="${kind==='heading'?'Geist, system-ui, sans-serif':'Geist Mono, ui-monospace, monospace'}" font-weight="${kind==='heading'?600:400}"${kind==='caption'?' fill="#4f5d75" letter-spacing=".08em"':''} direction="${rtl?'rtl':'ltr'}" unicode-bidi="plaintext">${esc(s)}</text>`);};
 const box=(x,y,w,h,accent=false)=>parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${accent?focal:'#ffffff'}" stroke="${accent?'#bf4520':ink}" stroke-width="1"/>`);
 const line=(x,y,X,Y,arrow=false)=>parts.push(`<path d="M${x} ${y} L${X} ${Y}" fill="none" stroke="${muted}" stroke-width="1"${arrow?` marker-end="url(#${marker})"`:''}/>`);
 const circle=(x,y,r,fill='#ffffff')=>parts.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${muted}" stroke-width="1"/>`);
 const json=()=>JSON.parse(input);const label=s=>{if(typeof s!=='string'||!s.trim()||s.length>60)throw Error('Invalid label');return s};
 if(['array','linked','queue','flow'].includes(type)){
 const a=list(input),step=type==='linked'||type==='flow'?235:220,w=type==='linked'?150:200;W=Math.max(760,a.length*step+70);H=230;
 a.forEach((v,i)=>{let x=35+i*step;box(x,75,w,65,(type==='queue'&&i===0)||(type==='flow'&&i===0));txt(x+w/2,114,v,15);if(type==='array')txt(x+w/2,62,i,12,'middle','caption');if((type==='linked'||type==='flow')&&i<a.length-1)line(x+w,107,x+step-5,107,true);});
 if(type==='queue'){txt(35+w/2,166,'Head',15);txt(35+(a.length-1)*step+w/2,192,'Tail',15)}if(type==='linked')txt(35+(a.length-1)*step+w/2,165,'next = null',14);
 }else if(type==='matrix'){
 const rows=String(input).trim().split(/\n/).map(list);if(rows.length>8||rows.some(r=>r.length!==rows[0].length))throw Error('Matrix must be rectangular, max 8 rows.');W=Math.max(760,rows[0].length*220+70);H=rows.length*65+100;rows.forEach((r,i)=>r.forEach((v,j)=>{box(35+j*220,60+i*65,210,55);txt(140+j*220,94+i*65,v,15)}));
 }else if(type==='stack'||type==='recursion'){
 const a=list(input);H=a.length*65+110; a.forEach((v,i)=>{let y=65+i*65;box(260,y,240,50,i===0);txt(380,y+31,v);if(type==='recursion'&&i<a.length-1)line(380,y+50,380,y+62,true)});txt(380,42,type==='stack'?'Top':'Call order',13,'middle','caption');if(type==='recursion')txt(380,H-20,'Base case',13,'middle','caption');
 }else if(type==='tree'){
 const a=list(input);
 if(a.length>7)throw Error('Binary tree supports up to 7 nodes.');
 W=1000;H=340;
 // The classic comma-separated input is untyped; only finite decimal numeric tokens are numbers.
 const p=a.map((v,i)=>{const d=Math.floor(Math.log2(i+1)),j=i-(2**d-1),numeric=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(v)&&Number.isFinite(Number(v));return {x:(j+.5)*W/2**d,y:70+d*105,numeric,w:Math.min(160,Math.max(66,v.length*8+24))};});
 const port=(a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,t=a.numeric?28/Math.hypot(dx,dy):Math.min(dx?a.w/2/Math.abs(dx):Infinity,24/Math.abs(dy));return [a.x+t*dx,a.y+t*dy]};
 p.forEach((b,i)=>{if(i){const a=p[Math.floor((i-1)/2)];line(...port(a,b),...port(b,a));}});
 p.forEach(({x,y,numeric,w},i)=>{if(numeric)circle(x,y,28,i===0?warm:'#ffffff');else box(x-w/2,y-24,w,48,i===0);txt(x,y+5,a[i],a[i].length>6?12:16);});
 }else if(type==='automata'){
 const d=json();if(!Array.isArray(d.states)||d.states.length<2||d.states.length>5||new Set(d.states).size!==d.states.length||!d.states.includes(d.start)||!Array.isArray(d.accept)||d.accept.some(s=>!d.states.includes(s))||!Array.isArray(d.edges))throw Error('Invalid states/start/accept/edges');d.states.forEach(s=>{label(s);if(s.length>8)throw Error('State label too long')});W=1000;H=290;const p=s=>100+d.states.indexOf(s)*180;line(p(d.start)-75,145,p(d.start)-37,145,true);let seen=new Set();d.edges.forEach(e=>{if(!Array.isArray(e)||e.length!==3||!d.states.includes(e[0])||!d.states.includes(e[1])||!label(e[2])||e[2].length>12||e[2]==='ε')throw Error('Invalid transition');let key=e[0]+'\0'+e[1];if(seen.has(key))throw Error('Combine parallel transition labels.');seen.add(key);let x=p(e[0]),X=p(e[1]);let path=x===X?`M${x-20} 118 C${x-65} 25 ${x+65} 25 ${x+20} 118`: `M${x+(X>x?30:-30)} ${X>x?130:160} Q${(x+X)/2} ${X>x?45:245} ${X+(X>x?-35:35)} ${X>x?130:160}`;parts.push(`<path d="${path}" stroke="${muted}" stroke-width="1" fill="none" marker-end="url(#${marker})"/>`);txt((x+X)/2,x===X?57:X>x?77:220,e[2],14)});d.states.forEach(s=>{circle(p(s),145,34);if(d.accept.includes(s))circle(p(s),145,28);txt(p(s),151,s,16)});
 }else if(type==='uml'){
 const d=json();label(d.name);if(!Array.isArray(d.fields)||!Array.isArray(d.methods)||d.fields.length>10||d.methods.length>10)throw Error('Invalid UML members');[...d.fields,...d.methods].forEach(label);H=140+30*(d.fields.length+d.methods.length);box(70,35,620,H-70);parts.push(`<rect x="71" y="36" width="618" height="44" rx="5" fill="${warm}"/>`);txt(380,65,d.name,21,'middle','heading');line(70,80,690,80);d.fields.forEach((s,i)=>txt(rtl?670:90,105+i*30,s,16,'start'));let y=85+d.fields.length*30;line(70,y,690,y);d.methods.forEach((s,i)=>txt(rtl?670:90,y+25+i*30,s,16,'start'));
 }else if(type==='probability'){
 const d=json(),a=d.branches;if(!Array.isArray(a)||a.length<2||a.length>5||a.some(e=>!Array.isArray(e)||e.length!==2||typeof e[0]!=='string'||e[0].length>24||typeof e[1]!=='number'||e[1]<0||e[1]>1)||Math.abs(a.reduce((s,e)=>s+e[1],0)-1)>1e-9)throw Error('Branch probabilities must sum to 1.');H=80+a.length*75;a.forEach(([v,p],i)=>{let y=60+i*75;line(100,H/2,400,y);txt(265,(H/2+y)/2-8,p,15);box(400,y-25,280,50);txt(540,y+6,v,16)});circle(100,H/2,7,warm);
 }else if(type==='venn'){
 const a=list(input);if(a.length!==3)throw Error('Provide A,B,intersection labels');H=350;circle(300,170,125,'rgba(79,93,117,0.12)');parts.push(`<circle cx="460" cy="170" r="125" fill="${warm}" stroke="${accent}" stroke-width="1"/>`);txt(250,175,a[0],15);txt(510,175,a[1],15);txt(380,175,a[2],15);
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" data-edd-style="gallery" aria-label="${esc(title)}" font-family="Geist, system-ui, sans-serif" fill="${ink}"><title>${esc(title)}</title><metadata>${esc(media.notices)}</metadata><defs><style>${media.fonts}</style><pattern id="${dots}" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".9" fill="${ink}" opacity=".1"/></pattern><marker id="${marker}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8Z" fill="${muted}"/></marker></defs><rect width="100%" height="100%" fill="${paper}"/><rect width="100%" height="100%" fill="url(#${dots})" opacity=".55"/>${parts.join('')}</svg>`;
}
const api={types,defaults,render,esc};if(typeof module!=='undefined')module.exports=api;else root.EducationalDiagrams=api;
})(globalThis);
