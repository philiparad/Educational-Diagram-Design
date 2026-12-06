/* V2 candidate: reusable Gallery SVG renderer. */
(function(root){
'use strict';
const F=typeof module!=='undefined'?require('./visual-foundation.js'):root.EducationalVisualFoundation;
const T=F.tokens;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
let serial=0;
function frame(w,h,title,draw){
 const id='edd-v2-'+(++serial);
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(title)+'" data-edd-style="gallery" font-family="'+T.font+'" fill="'+T.ink+'"><title>'+esc(title)+'</title><defs><pattern id="'+id+'" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".9" fill="'+T.ink+'" opacity=".12"/></pattern><marker id="'+id+'-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8Z" fill="'+T.muted+'"/></marker></defs><rect width="100%" height="100%" fill="'+T.paper+'"/><rect width="100%" height="100%" fill="url(#'+id+')"/>'+draw(id)+'</svg>';
}
function label(x,y,s,size=16){return '<text x="'+x+'" y="'+y+'" text-anchor="middle" font-size="'+size+'" direction="ltr" unicode-bidi="plaintext">'+esc(s)+'</text>'}
function node(x,y,w,h,s,active){return '<rect x="'+(x-w/2)+'" y="'+(y-h/2)+'" width="'+w+'" height="'+h+'" rx="6" fill="'+(active?T.highlight:'white')+'" stroke="'+(active?T.active:T.ink)+'"/>'+label(x,y+5,s);}
function line(x,y,X,Y,marker){return '<path d="M'+x+' '+y+' L'+X+' '+Y+'" stroke="'+T.muted+'" fill="none"'+(marker?' marker-end="url(#'+marker+'-arrow)"':'')+'/>'}
function tree(data,o={}){
 const g=F.tree(data);
 return frame(g.width,g.height,o.title||'Binary tree',()=>g.edges.map(e=>{const a=g.nodes[e.from],b=g.nodes[e.to];return line(a.x,a.y+24,b.x,b.y-24)}).join('')+g.nodes.map(n=>node(n.x,n.y,n.width,48,n.label,n.id===o.activeId)).join(''));
}
function probability(data,o={}){
 const g=F.probability(data);
 const w=Math.max(100,...g.nodes.map(n=>Array.from(n.label).length*16+28)), step=w+140;
 const position=n=>({x:w/2+40+Math.round((n.x-100)/240)*step,y:n.y});
 const depth=Math.max(...g.nodes.map(n=>Math.round((n.x-100)/240)));
 return frame(w+80+depth*step,g.height,o.title||'Probability tree',()=>{
 let s='';
 for(const e of g.edges){const a=position(g.nodes[e.from]),b=position(g.nodes[e.to]);s+=line(a.x+w/2,a.y,b.x-w/2,b.y)+label((a.x+b.x)/2,(a.y+b.y)/2-9,e.p,14);}
 for(const n of g.nodes){const p=position(n);s+=node(p.x,p.y,w,42,n.label,n.id===o.activeId);if(!g.edges.some(e=>e.from===n.id))s+=label(p.x,p.y+36,'P = '+Number(n.weight.toPrecision(10)),14);}
 return s;
 });
}
function sequence(type,data,o={}){
 if(!Array.isArray(data)||data.length>60||data.some(x=>!['string','number','boolean'].includes(typeof x)||String(x).length>60))throw Error('Expected up to 60 scalar values');
 const w=Math.max(80,...data.map(x=>Array.from(String(x)).length*16+28)),vertical=type==='stack',gap=type==='linked'?64:28;
 const W=vertical?w+140:Math.max(320,80+data.length*(w+gap)),H=vertical?Math.max(160,100+data.length*76):180;
 return frame(W,H,o.title||type,id=>{
 let s='';
 if(!data.length)return label(W/2,H/2,'∅');
 for(let i=0;i<data.length;i++){
 const x=vertical?W/2:40+w/2+i*(w+gap),y=vertical?64+i*76:78;
 s+=node(x,y,w,48,data[i],i===o.activeId);
 if(type==='array')s+=label(x,y-34,'['+i+']',14);
 if(type==='linked'&&i<data.length-1)s+=line(x+w/2,y,x+w/2+gap-5,y,id);
 if(type==='queue'&&i===0)s+=label(x,y+45,'Head',14);
 if(type==='queue'&&i===data.length-1)s+=label(x,y+65,'Tail',14);
 if(type==='stack'&&i===0)s+=label(x,y-34,'Top',14);
 if(type==='linked'&&i===data.length-1)s+=label(x,y+46,'next = null',14);
 }return s;
 });
}
function linked(data,o={}){
 const values=Array.isArray(data)?data:data?.values,refs=Array.isArray(data)?{first:0}:data?.references??{first:0};
 if(!Array.isArray(values)||values.length>60||values.some(v=>!['string','number','boolean'].includes(typeof v)||String(v).length>60)||!refs||typeof refs!=='object'||Array.isArray(refs))throw Error('Invalid linked list');
 const entries=Object.entries(refs).filter(([k,i])=>!(values.length===0&&i===0&&k==='first'));
 if(entries.length>12||entries.some(([k,i])=>!k||k.length>32||!Number.isInteger(i)||i<0||i>=values.length))throw Error('Invalid named reference');
 const w=Math.max(80,...values.map(v=>Array.from(String(v)).length*16+28),...entries.map(([k])=>k.length*16+20)),total=w+36,gap=64;
 const X=i=>40+i*(total+gap),y=60+entries.length*32,W=Math.max(320,80+values.length*(total+gap)),H=y+100;
 return frame(W,H,o.title||'Linked list',id=>{
 let s='';if(!values.length)return label(W/2,H/2,'first = null');
 for(let i=0;i<values.length;i++){
 const x=X(i),active=i===o.activeId;
 s+='<rect x="'+x+'" y="'+y+'" width="'+total+'" height="48" rx="5" fill="'+(active?T.highlight:'white')+'" stroke="'+(active?T.active:T.ink)+'"/>'+line(x+w,y,x+w,y+48)+label(x+w/2,y+29,values[i]);
 if(i<values.length-1){s+='<circle cx="'+(x+w+18)+'" cy="'+(y+24)+'" r="3"/>'+line(x+w+18,y+24,X(i+1)-5,y+24,id);}
 else{s+=label(x+w+18,y+29,'∅',16)+label(x+total/2,y+72,'next = null',14);}
 }
 entries.forEach(([name,i],j)=>{const x=X(i)+w/2,yy=24+j*32;s+=label(x,yy,name,14)+line(x,yy+5,x,y-5,id);});
 return s;
 });
}
function render(type,data,o={}){if(type==='recursion')return sequence('stack',data,{...o,title:o.title||'Recursion call stack'});if(type==='linked')return linked(data,o);if(type==='binary-tree')return tree(data,o);if(type==='probability-tree')return probability(data,o);if(['array','stack','queue','linked'].includes(type))return sequence(type,data,o);throw Error('Unknown V2 type: '+type);}
const api={render,frame};
if(typeof module!=='undefined')module.exports=api;else root.EducationalVisualRenderer=api;
})(globalThis);
