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
 const g=F.treeLayout(data);
 return frame(g.width,g.height,o.title||'Binary tree',()=>{
  const edges=g.edges.map(e=>{
   const a=g.nodes[e.from],b=g.nodes[e.to],start=F.treePort(a,b),end=F.treePort(b,a);
   return line(...start,...end).replace('<path ','<path data-tree-from="'+e.from+'" data-tree-to="'+e.to+'" data-tree-side="'+e.side+'" ');
  }).join('');
  const nodes=g.nodes.map(n=>{
   const active=n.id===o.activeId;
   const content=n.radius
    ? '<circle cx="'+n.x+'" cy="'+n.y+'" r="'+n.radius+'" fill="'+(active?T.highlight:'white')+'" stroke="'+(active?T.active:T.ink)+'"/>'+label(n.x,n.y+5,n.label)
    : node(n.x,n.y,n.width,48,n.label,active);
   return '<g data-tree-id="'+n.id+'" data-node-value="'+esc(JSON.stringify(n.value))+'">'+content.replace('<text ','<text data-semantic-value="true" ')+'</g>';
  }).join('');
  return edges+nodes;
 }).replace('<svg ','<svg data-semantic-kind="binary-tree" data-tree-node-style="typed" data-tree-root="0" data-tree-size="'+g.nodes.length+'" ');
}
function probability(data,o={}){
 const g=F.probability(data);
 const w=Math.max(100,...g.nodes.map(n=>Array.from(n.label).length*16+28)), step=w+140;
 const position=n=>({x:w/2+40+Math.round((n.x-100)/240)*step,y:n.y});
 const depth=Math.max(...g.nodes.map(n=>Math.round((n.x-100)/240)));
 return frame(w+80+depth*step,g.height,o.title||'Probability tree',()=>{
 let s='';
 for(const e of g.edges){const a=position(g.nodes[e.from]),b=position(g.nodes[e.to]);s+='<g data-prob-from="'+e.from+'" data-prob-to="'+e.to+'" data-branch-probability="'+e.p+'">'+line(a.x+w/2,a.y,b.x-w/2,b.y)+label((a.x+b.x)/2,(a.y+b.y)/2-9,e.p,14).replace('<text ','<text data-branch-label="true" ')+'</g>';}
 for(const n of g.nodes){const p=position(n),terminal=!g.edges.some(e=>e.from===n.id);s+='<g data-prob-id="'+n.id+'" data-prob-label="'+esc(n.label)+'" data-path-probability="'+n.weight+'" data-prob-terminal="'+terminal+'">'+node(p.x,p.y,w,42,n.label,n.id===o.activeId).replace('<text ','<text data-semantic-value="true" ');if(terminal)s+=label(p.x,p.y+36,'P = '+Number(n.weight.toPrecision(10)),14).replace('<text ','<text data-terminal-probability="true" ');s+='</g>';}
 return s;
 }).replace('<svg ','<svg data-semantic-kind="probability-tree" data-prob-root="0" data-prob-count="'+g.nodes.length+'" ');
}
function sequence(type,data,o={}){
 if(!Array.isArray(data)||data.length>60||data.some(x=>!['string','number','boolean'].includes(typeof x)||String(x).length>60||(typeof x==='number'&&!Number.isFinite(x))))throw Error('Expected up to 60 scalar values');
 const w=Math.max(80,...data.map(x=>Array.from(String(x)).length*16+28)),vertical=type==='stack',gap=type==='linked'?64:28;
 const W=vertical?w+140:Math.max(320,80+data.length*(w+gap)),H=vertical?Math.max(160,100+data.length*76):180;
 return frame(W,H,o.title||type,id=>{
 let s='';
 if(!data.length)return label(W/2,H/2,'∅').replace('<text ','<text data-semantic-empty="true" ');
 for(let i=0;i<data.length;i++){
 const x=vertical?W/2:40+w/2+i*(w+gap),y=vertical?64+i*76:78;
 s+='<g data-sequence-index="'+i+'" data-node-value="'+esc(JSON.stringify(data[i]))+'">'+node(x,y,w,48,data[i],i===o.activeId).replace('<text ','<text data-semantic-value="true" ');
 if(type==='array')s+=label(x,y-34,'['+i+']',14).replace('<text ','<text data-semantic-index="true" ');
 if(type==='linked'&&i<data.length-1)s+=line(x+w/2,y,x+w/2+gap-5,y,id).replace('<path ','<path data-sequence-from="'+i+'" data-sequence-to="'+(i+1)+'" ');
 if(type==='queue'&&i===0)s+=label(x,y+45,'Head',14).replace('<text ','<text data-semantic-reference="Head" ');
 if(type==='queue'&&i===data.length-1)s+=label(x,y+65,'Tail',14).replace('<text ','<text data-semantic-reference="Tail" ');
 if(type==='stack'&&i===0)s+=label(x,y-34,'Top',14).replace('<text ','<text data-semantic-reference="Top" ');
 if(type==='linked'&&i===data.length-1)s+=label(x,y+46,'next = null',14).replace('<text ','<text data-semantic-null="true" ');
 s+='</g>';
 }return s;
 }).replace('<svg ','<svg data-semantic-kind="'+type+'" data-sequence-length="'+data.length+'" ');
}
function linked(data,o={}){
 const values=Array.isArray(data)?data:data?.values,refs=Array.isArray(data)?{first:0}:data?.references??{first:0};
 if(!Array.isArray(values)||values.length>60||values.some(v=>!['string','number','boolean'].includes(typeof v)||String(v).length>60||(typeof v==='number'&&!Number.isFinite(v)))||!refs||typeof refs!=='object'||Array.isArray(refs))throw Error('Invalid linked list');
 const entries=Object.entries(refs).filter(([k,i])=>!(values.length===0&&i===0&&k==='first'));
 if(entries.length>12||entries.some(([k,i])=>!k||k.length>32||!Number.isInteger(i)||i<0||i>=values.length))throw Error('Invalid named reference');
 const w=Math.max(80,...values.map(v=>Array.from(String(v)).length*16+28),...entries.map(([k])=>k.length*16+20)),total=w+36,gap=64;
 const X=i=>40+i*(total+gap),y=60+entries.length*32,W=Math.max(320,80+values.length*(total+gap)),H=y+100;
 return frame(W,H,o.title||'Linked list',id=>{
 let s='';if(!values.length)return label(W/2,H/2,'first = null').replace('<text ','<text data-semantic-empty="true" ');
 for(let i=0;i<values.length;i++){
 const x=X(i),active=i===o.activeId;
 s+='<g data-sequence-index="'+i+'" data-node-value="'+esc(JSON.stringify(values[i]))+'"><rect x="'+x+'" y="'+y+'" width="'+total+'" height="48" rx="5" fill="'+(active?T.highlight:'white')+'" stroke="'+(active?T.active:T.ink)+'"/>'+line(x+w,y,x+w,y+48)+label(x+w/2,y+29,values[i]).replace('<text ','<text data-semantic-value="true" ');
 if(i<values.length-1){s+='<circle cx="'+(x+w+18)+'" cy="'+(y+24)+'" r="3"/>'+line(x+w+18,y+24,X(i+1)-5,y+24,id).replace('<path ','<path data-sequence-from="'+i+'" data-sequence-to="'+(i+1)+'" ');}
 else{s+=label(x+w+18,y+29,'∅',16)+label(x+total/2,y+72,'next = null',14).replace('<text ','<text data-semantic-null="true" ');}
 s+='</g>';
 }
 entries.forEach(([name,i],j)=>{const x=X(i)+w/2,yy=24+j*32;s+='<g data-linked-reference="'+esc(name)+'" data-linked-target="'+i+'">'+label(x,yy,name,14)+line(x,yy+5,x,y-5,id)+'</g>';});
 return s;
 }).replace('<svg ','<svg data-semantic-kind="linked" data-sequence-length="'+values.length+'" ');
}
// Explicit node identity and grid placement allow converging, cyclic and null references.
function linkedGraph(d,o={}){
 const ns=d?.nodes,refs=d?.references??{};
 if(!Array.isArray(ns)||ns.length>24||!refs||typeof refs!=='object'||Array.isArray(refs))throw Error('Invalid linked graph');
 const ids=new Map(),cells=new Set(),names=Object.entries(refs);
 for(const n of ns){
  if(!n||typeof n.id!=='string'||!n.id||n.id.length>32||ids.has(n.id)||!['string','number','boolean'].includes(typeof n.value)||String(n.value).length>32||!Number.isInteger(n.row)||!Number.isInteger(n.col)||n.row<0||n.row>7||n.col<0||n.col>7||cells.has(n.row+':'+n.col))throw Error('Invalid linked node');
  ids.set(n.id,n);cells.add(n.row+':'+n.col);
 }
 for(const n of ns)if(n.next!==null&&!ids.has(n.next))throw Error('Unknown next node');
 if(names.length>12||names.some(([k,v])=>!k||k.length>24||(v!==null&&!ids.has(v))))throw Error('Invalid named reference');
 const w=Math.max(80,...ns.map(n=>String(n.value).length*12+24)),total=w+36,dx=total+100,dy=130;
 const X=n=>170+n.col*dx,Y=n=>100+n.row*dy;
 const maxcol=Math.max(0,...ns.map(n=>n.col)),maxrow=Math.max(0,...ns.map(n=>n.row));
 const W=X({col:maxcol})+total+100,H=Math.max(Y({row:maxrow})+110,80+names.length*36);
 return frame(W,H,o.title||'Linked reference graph',id=>{
 let s='';
 // Named reference labels have separate rows. Explicit placement avoids duplicating shared nodes.
 names.forEach(([name,target],i)=>{const y=30+i*36;s+='<g data-reference-name="'+esc(name)+'" data-reference-target="'+esc(JSON.stringify(target))+'">'+label(80,y,name+(target===null?' = null':''),14);if(target!==null){const n=ids.get(target);s+='<path d="M130 '+(y-4)+' H'+(140+i*4)+' V'+(Y(n)+12)+' H'+(X(n)-5)+'" stroke="'+T.active+'" fill="none" marker-end="url(#'+id+'-arrow)"/>';}s+='</g>';});
 for(const n of ns){
  const x=X(n),y=Y(n),sx=x+w+18,sy=y+24;
  if(n.next!==null){
   const dest=ids.get(n.next),tx=X(dest),ty=Y(dest);
   let path;
   if(dest===n)path='M'+sx+' '+sy+' H'+(x+total+20)+' V'+(y-28)+' H'+(x+w/2)+' V'+(y-5);
   else if(dest.col>n.col&&dest.row===n.row&&dest.col===n.col+1)path='M'+sx+' '+sy+' H'+(tx-5);
   else if(dest.col>n.col){const rail=x+total+32;path='M'+sx+' '+sy+' H'+rail+' V'+(ty+24)+' H'+(tx-5);}
   else {const rail=y+70;path='M'+sx+' '+sy+' H'+(x+total+24)+' V'+rail+' H'+(tx-25)+' V'+(ty+24)+' H'+(tx-5);}
   s+='<path data-next-from="'+esc(n.id)+'" data-next-to="'+esc(n.next)+'" data-edge-role="next" d="'+path+'" fill="none" stroke="'+T.muted+'" marker-end="url(#'+id+'-arrow)"/>';
  }
 }
 for(const n of ns){const x=X(n),y=Y(n);s+='<g data-node-id="'+esc(n.id)+'" data-node-value="'+esc(JSON.stringify(n.value))+'" data-node-next="'+esc(JSON.stringify(n.next))+'"><rect x="'+x+'" y="'+y+'" width="'+total+'" height="48" rx="5" fill="'+(n.id===o.activeId?T.highlight:'white')+'" stroke="'+T.ink+'"/>'+line(x+w,y,x+w,y+48)+label(x+w/2,y+29,n.value).replace('<text ','<text data-semantic-value="true" ')+label(x+w/2,y-8,n.id,13)+(n.next===null?label(x+w+18,y+29,'∅'):('<circle cx="'+(x+w+18)+'" cy="'+(y+24)+'" r="3"/>'))+'</g>';}
 if(!ns.length&&!names.length)s+=label(W/2,H/2,'∅');
 return s;
 });
}
function automata(d,o={}){
 const states=d?.states,edges=d?.edges,accept=d?.accept;
 if(!Array.isArray(states)||!states.length||states.length>12||states.some(s=>typeof s!=='string'||!s||s.length>12)||new Set(states).size!==states.length||!states.includes(d.start)||!Array.isArray(accept)||accept.some(s=>!states.includes(s))||!Array.isArray(edges)||edges.length>60)throw Error('Invalid automaton');
 const groups=new Map();
 for(const e of edges){
 if(!Array.isArray(e)||e.length!==3||!states.includes(e[0])||!states.includes(e[1])||typeof e[2]!=='string'||!e[2].trim()||e[2].length>24||/[εϵ]/.test(e[2]))throw Error('Invalid transition');
 const a=states.indexOf(e[0]),b=states.indexOf(e[1]),key=a+':'+b;
 if(!groups.has(key))groups.set(key,{a,b,labels:[]});
 groups.get(key).labels.push(e[2]);
 }
 const radius=Math.max(32,...states.map(s=>s.length*6+12)),spacing=2*radius+160;
 const X=i=>radius+100+i*spacing;
 const routed=[...groups.values()].filter(e=>e.a!==e.b),loops=[...groups.values()].filter(e=>e.a===e.b);
 const upper=routed.filter(e=>e.a<e.b),lower=routed.filter(e=>e.a>e.b);
 const height=2*radius+250+(upper.length+lower.length)*42,Y=radius+125+upper.length*42,W=X(states.length-1)+radius+100;
 return frame(W,height,o.title||'Finite automaton',id=>{
 let s=line(X(states.indexOf(d.start))-radius-65,Y,X(states.indexOf(d.start))-radius-5,Y,id).replace('<path ','<path data-automaton-start="'+esc(d.start)+'" ');
 function transition(e,path,text){return '<g data-transition-from="'+esc(states[e.a])+'" data-transition-to="'+esc(states[e.b])+'" data-transition-labels="'+esc(JSON.stringify(e.labels))+'">'+path+text.replace('<text ','<text data-transition-label="true" ')+'</g>';}
 function route(e,i,sign){const a=X(e.a),b=X(e.b),y=Y+sign*radius,rail=Y+sign*(radius+110+i*42),text=e.labels.join(', ');return transition(e,'<path d="M'+a+' '+y+' V'+rail+' H'+b+' V'+(y+sign*5)+'" stroke="'+T.muted+'" fill="none" marker-end="url(#'+id+'-arrow)"/>',label((a+b)/2,rail-8,text,14));}
 upper.forEach((e,i)=>s+=route(e,i,-1));lower.forEach((e,i)=>s+=route(e,i,1));
 for(const e of loops){const x=X(e.a),y=Y-radius;s+=transition(e,'<path d="M'+(x-18)+' '+(y+5)+' C'+(x-85)+' '+(y-95)+' '+(x+85)+' '+(y-95)+' '+(x+18)+' '+(y+5)+'" fill="none" stroke="'+T.muted+'" marker-end="url(#'+id+'-arrow)"/>',label(x,y-76,e.labels.join(', '),14));}
 states.forEach((name,i)=>{const x=X(i),active=o.activeId===i||o.activeIds?.includes(i);s+='<g data-state-id="'+esc(name)+'" data-state-index="'+i+'" data-state-accept="'+accept.includes(name)+'" data-state-active="'+Boolean(active)+'"><circle data-state-boundary="true" cx="'+x+'" cy="'+Y+'" r="'+radius+'" fill="'+(active?T.highlight:'white')+'" stroke="'+(active?T.active:T.ink)+'"/>';if(accept.includes(name))s+='<circle data-state-accept-ring="true" cx="'+x+'" cy="'+Y+'" r="'+(radius-6)+'" fill="none" stroke="'+T.ink+'"/>';s+=label(x,Y+5,name).replace('<text ','<text data-state-label="true" ')+'</g>';});
 return s;
 }).replace('<svg ','<svg data-semantic-kind="automata" data-state-count="'+states.length+'" data-transition-count="'+edges.length+'" ');
}
function uml(d,o={}){
 const classes=d?.classes,relations=d?.relations??[];
 if(!Array.isArray(classes)||!classes.length||classes.length>12||!Array.isArray(relations)||relations.length>24)throw Error('Invalid UML model');
 const ids=new Set();
 for(const c of classes){if(!c||typeof c.name!=='string'||!c.name||c.name.length>40||ids.has(c.name)||!Array.isArray(c.fields)||!Array.isArray(c.methods)||[...c.fields,...c.methods].some(v=>typeof v!=='string'||v.length>80)||c.fields.length+c.methods.length>20)throw Error('Invalid UML class');ids.add(c.name);}
 const parent=new Map();
 for(const e of relations){if(!e||!ids.has(e.child)||!ids.has(e.parent)||e.child===e.parent||parent.has(e.child))throw Error('Invalid inheritance');parent.set(e.child,e.parent);}
 function depth(name){let n=0,seen=new Set();while(parent.has(name)){if(seen.has(name))throw Error('Inheritance cycle');seen.add(name);name=parent.get(name);n++;}return n;}
 const levels=new Map();classes.forEach(c=>{const k=depth(c.name);if(!levels.has(k))levels.set(k,[]);levels.get(k).push(c);});
 const w=Math.max(220,...classes.flatMap(c=>[c.name,...c.fields,...c.methods]).map(s=>Array.from(s).length*14+36));
 const compartment=n=>Math.max(1,n)*26+12;
 const classHeight=c=>40+compartment(c.fields.length)+compartment(c.methods.length);
 const rowH=Math.max(...classes.map(classHeight))+90;
 const W=Math.max(...[...levels.values()].map(a=>a.length))*(w+70)+70,H=(Math.max(...levels.keys())+1)*rowH+30;
 const positions=new Map();for(const [k,a] of levels)a.forEach((c,i)=>positions.set(c.name,{x:W/2+(i-(a.length-1)/2)*(w+70),y:40+k*rowH,h:classHeight(c)}));
 return frame(W,H,o.title||'UML inheritance',()=>{
 let s='';
 for(const e of relations){const a=positions.get(e.child),b=positions.get(e.parent),end=b.y+b.h,rail=end+45;s+='<path d="M'+a.x+' '+a.y+' V'+rail+' H'+b.x+' V'+(end+16)+'" fill="none" stroke="'+T.muted+'"/><path d="M'+b.x+' '+end+' l-10 16 h20 Z" fill="white" stroke="'+T.ink+'"/>';}
 classes.forEach((c,i)=>{const p=positions.get(c.name),x=p.x-w/2,y=p.y;s+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+p.h+'" rx="5" fill="white" stroke="'+T.ink+'"/><rect x="'+(x+1)+'" y="'+(y+1)+'" width="'+(w-2)+'" height="38" fill="'+(o.activeId===i?T.highlight:T.selected)+'"/>'+label(p.x,y+25,c.name,18)+line(x,y+40,x+w,y+40);let yy=y+62;for(const v of c.fields){s+=label(p.x,yy,v);yy+=26;}const divider=y+40+compartment(c.fields.length);s+=line(x,divider,x+w,divider);yy=divider+22;for(const v of c.methods){s+=label(p.x,yy,v);yy+=26;}});
 return s;
 });
}
function flow(d,o={}){
 const nodes=d?.nodes,edges=d?.edges;
 if(!Array.isArray(nodes)||!nodes.length||nodes.length>24||!Array.isArray(edges)||edges.length>48)throw Error('Invalid flowchart');
 const map=new Map();
 for(const n of nodes){
 if(!n||typeof n.id!=='string'||!n.id||map.has(n.id)||typeof n.label!=='string'||n.label.length>50||!['start','end','process','decision','io'].includes(n.kind)||!Number.isInteger(n.row)||n.row<0||n.row>24||!Number.isInteger(n.col)||n.col<0||n.col>8)throw Error('Invalid flowchart node');
 if([...map.values()].some(v=>v.row===n.row&&v.col===n.col))throw Error('Overlapping flowchart positions');
 map.set(n.id,n);
 }
 const w=Math.max(160,...nodes.map(n=>n.label.length*16+48)),h=76,dx=w+76,dy=136;
 const X=n=>50+w/2+n.col*dx,Y=n=>60+n.row*dy;
 const W=100+w+Math.max(...nodes.map(n=>n.col))*dx,H=120+Math.max(...nodes.map(n=>n.row))*dy;
 for(const e of edges)if(!e||!map.has(e.from)||!map.has(e.to)||e.from===e.to||(e.label!==undefined&&(typeof e.label!=='string'||e.label.length>20)))throw Error('Invalid flowchart edge');
 return frame(W,H,o.title||'Flowchart',id=>{
 let s='';
 for(const e of edges){const a=map.get(e.from),b=map.get(e.to),x=X(a),y=Y(a),xx=X(b),yy=Y(b);
 if(a.row===b.row){const sign=Math.sign(xx-x);s+=line(x+sign*w/2,y,xx-sign*(w/2+5),yy,id);if(e.label)s+=label((x+xx)/2,y-10,e.label,14);}
 else{const sign=Math.sign(yy-y),rail=y+sign*dy/2;s+='<path d="M'+x+' '+(y+sign*h/2)+' V'+rail+' H'+xx+' V'+(yy-sign*(h/2+5))+'" stroke="'+T.muted+'" fill="none" marker-end="url(#'+id+'-arrow)"/>';if(e.label)s+=label((x+xx)/2,rail-9,e.label,14);}
 }
 nodes.forEach((n,i)=>{const x=X(n),y=Y(n),active=o.activeId===i,fill=active?T.highlight:'white',stroke=active?T.active:T.ink;
 if(n.kind==='decision')s+='<path d="M'+x+' '+(y-h/2)+' L'+(x+w/2)+' '+y+' L'+x+' '+(y+h/2)+' L'+(x-w/2)+' '+y+' Z" fill="'+fill+'" stroke="'+stroke+'"/>';
 else if(n.kind==='io')s+='<path d="M'+(x-w/2+20)+' '+(y-h/2)+' H'+(x+w/2)+' L'+(x+w/2-20)+' '+(y+h/2)+' H'+(x-w/2)+' Z" fill="'+fill+'" stroke="'+stroke+'"/>';
 else s+='<rect x="'+(x-w/2)+'" y="'+(y-h/2)+'" width="'+w+'" height="'+h+'" rx="'+(['start','end'].includes(n.kind)?38:5)+'" fill="'+fill+'" stroke="'+stroke+'"/>';
 s+=label(x,y+5,n.label);
 });return s;
 });
}
// Rounded 1–2–5 intervals; keep the plotted domain enclosing every data point.
function axisTicks(min,max){
 const span=max-min,raw=span/5,power=10**Math.floor(Math.log10(raw));
 if(!Number.isFinite(raw)||raw<=0||!Number.isFinite(power)||power===0)throw Error('Invalid axis range');
 const step=([1,2,5,10].find(n=>n*power>=raw)||10)*power;
 const start=Math.floor(min/step),end=Math.ceil(max/step);
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||end-start>12)throw Error('Axis precision exceeds supported range');
 const ticks=Array.from({length:end-start+1},(_,i)=>Number(((start+i)*step).toPrecision(15)));
 if(ticks.length<2||ticks.some((v,i)=>!Number.isFinite(v)||(i&&v<=ticks[i-1])))throw Error('Invalid tick sequence');
 return ticks;
}
function scatter(d,o={}){
 const points=d?.points,fit=F.regression(points),W=760,H=460,L=90,R=700,U=40,B=365;
 let xmin=Math.min(...points.map(p=>p[0])),xmax=Math.max(...points.map(p=>p[0])),ymin=Math.min(...points.map(p=>p[1])),ymax=Math.max(...points.map(p=>p[1]));
 const xp=(xmax-xmin)*.08,yp=(ymax-ymin)*.1||Math.max(1,Math.abs(ymin)*.1);
 xmin-=xp;xmax+=xp;ymin-=yp;ymax+=yp;
 const xticks=axisTicks(xmin,xmax);xmin=xticks[0];xmax=xticks.at(-1);
 if(d.trend!==false){const ends=[fit.slope*xmin+fit.intercept,fit.slope*xmax+fit.intercept];ymin=Math.min(ymin,...ends);ymax=Math.max(ymax,...ends);}
 const yticks=axisTicks(ymin,ymax);ymin=yticks[0];ymax=yticks.at(-1);
 const X=x=>L+(x-xmin)/(xmax-xmin)*(R-L),Y=y=>B-(y-ymin)/(ymax-ymin)*(B-U),fmt=v=>String(Number(v.toPrecision(5)));
 return frame(W,H,o.title||'Scatter and regression',()=>{
 let s='';
 for(const x of xticks)s+='<path d="M'+X(x)+' '+U+' V'+B+'" stroke="#d5d8df" fill="none"/>'+label(X(x),B+22,String(x),13);
 for(const y of yticks)s+='<path d="M'+L+' '+Y(y)+' H'+R+'" stroke="#d5d8df" fill="none"/>'+label(L-40,Y(y)+4,String(y),13);
 s+=line(L,U,L,B)+line(L,B,R,B);
 if(d.trend!==false)s+='<path d="M'+X(xmin)+' '+Y(fit.slope*xmin+fit.intercept)+' L'+X(xmax)+' '+Y(fit.slope*xmax+fit.intercept)+'" stroke="'+T.active+'" stroke-width="2" fill="none"/>';
 points.forEach(([x,y],i)=>s+='<circle cx="'+X(x)+'" cy="'+Y(y)+'" r="4" fill="'+(i===o.activeId?T.active:T.muted)+'" data-point="'+i+'"/>');
 s+=label((L+R)/2,415,d.xLabel||'x',16)+label((L+R)/2,24,d.yLabel||'y',16);
 if(d.trend!==false)s+=label((L+R)/2,442,'r = '+(fit.r===null?'undefined':fmt(fit.r)),14);
 return s;
 });
}
function bars(d,o={}){
 const items=d?.items;
 if(!Array.isArray(items)||!items.length||items.length>20||items.some(i=>!i||typeof i.label!=='string'||i.label.length>30||!Number.isFinite(i.value)||i.value<0||i.value>1e12))throw Error('Invalid bar data');
 const w=Math.max(120,...items.map(i=>i.label.length*14+24)),W=120+w*items.length,H=400,B=320,U=35,max=Math.max(1,...items.map(i=>i.value));
 return frame(W,H,o.title||'Bar chart',()=>{
 let s=line(65,U,65,B)+line(65,B,W-30,B);
 for(let j=0;j<=4;j++){const v=max*j/4,y=B-(B-U)*j/4;s+='<path d="M65 '+y+' H'+(W-30)+'" stroke="#d5d8df" fill="none"/>'+label(33,y+4,Number(v.toPrecision(4)),12);}
 items.forEach((i,k)=>{const x=80+k*w,h=i.value/max*(B-U);s+='<rect x="'+(x+w*.2)+'" y="'+(B-h)+'" width="'+(w*.6)+'" height="'+h+'" fill="'+(k===o.activeId?T.highlight:T.selected)+'" stroke="'+(k===o.activeId?T.active:T.muted)+'"/>'+label(x+w/2,B+25,i.label,14)+label(x+w/2,B-h-9,i.value,13);});
 return s;
 });
}
function multiQueue(d,o={}){
 const qs=d?.queues;
 const scalar=v=>['string','number','boolean'].includes(typeof v)&&String(v).length<=40&&(typeof v!=='number'||Number.isFinite(v));
 if(!Array.isArray(qs)||!qs.length||qs.length>8||qs.some(q=>!q||typeof q.name!=='string'||!q.name.trim()||q.name.length>24||!Array.isArray(q.values)||q.values.length>24||!q.values.every(scalar))||new Set(qs.map(q=>q.name)).size!==qs.length)throw Error('Invalid multiple queues');
 const w=Math.max(64,...qs.flatMap(q=>q.values.map(v=>String(v).length*12+24))),left=Math.max(110,...qs.map(q=>q.name.length*12+30)),gap=28;
 const W=Math.max(340,left+Math.max(1,...qs.map(q=>q.values.length))*(w+gap)+32),H=40+qs.length*124;
 return frame(W,H,o.title||'Multiple queues',id=>qs.map((q,j)=>{
 const y=70+j*124;let s='<g data-queue="'+esc(q.name)+'" data-queue-index="'+j+'" data-queue-length="'+q.values.length+'">'+label(left/2,y+5,q.name,15).replace('<text ','<text data-queue-label="true" ');
 if(!q.values.length)s+='<rect x="'+left+'" y="'+(y-24)+'" width="'+Math.max(w,120)+'" height="48" rx="5" fill="white" stroke="'+T.muted+'" stroke-dasharray="5 4"/>'+label(left+Math.max(w,120)/2,y+5,'Empty',14).replace('<text ','<text data-semantic-empty="true" ');
 else q.values.forEach((v,i)=>{const x=left+w/2+i*(w+gap);s+='<g data-sequence-index="'+i+'" data-node-value="'+esc(JSON.stringify(v))+'">'+node(x,y,w,48,v,i===0).replace('<text ','<text data-semantic-value="true" ');if(i===0)s+=label(x,y-34,'Head',13).replace('<text ','<text data-semantic-reference="Head" ');if(i===q.values.length-1)s+=label(x,y+45,'Tail',13).replace('<text ','<text data-semantic-reference="Tail" ');if(i<q.values.length-1)s+=line(x+w/2,y,x+w/2+gap-5,y,id).replace('<path ','<path data-sequence-from="'+i+'" data-sequence-to="'+(i+1)+'" ');s+='</g>';});
 return s+'</g>';
 }).join('')).replace('<svg ','<svg data-semantic-kind="multi-queue" data-queue-count="'+qs.length+'" ');
}
function traceTable(d,o={}){
 // Worksheet data contains prompts and given cells only; no solution fields or answer computation.
 const cols=d?.columns,rows=d?.rows;
 const textOk=v=>typeof v==='string'&&v.length<=120&&!/[\r\n]/.test(v);
 if(!d||Object.keys(d).some(k=>!['columns','rows'].includes(k))||!Array.isArray(cols)||cols.length<2||cols.length>8||!cols.every(c=>textOk(c)&&c.trim())||!Array.isArray(rows)||!rows.length||rows.length>40||rows.some(row=>!Array.isArray(row)||row.length!==cols.length||row.some(v=>v!==null&&!textOk(v))))throw Error('Invalid worksheet table');
 const widths=cols.map((c,i)=>Math.max(130,c.length*10+30,...rows.map(row=>(row[i]?.length||0)*10+30))),W=32+widths.reduce((a,b)=>a+b,0),H=32+48*(rows.length+1);
 return frame(W,H,o.title||'Operation tracing worksheet',()=>{
 let s='',x=16;
 cols.forEach((c,i)=>{const w=widths[i];s+='<rect x="'+x+'" y="16" width="'+w+'" height="48" fill="'+T.selected+'" stroke="'+T.muted+'"/>'+label(x+w/2,45,c,15);x+=w;});
 rows.forEach((row,j)=>{let x=16;const y=64+j*48;row.forEach((v,i)=>{const w=widths[i];s+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="48" fill="white" stroke="'+T.muted+'"/>';if(v===null)s+='<rect data-worksheet-blank="true" x="'+(x+12)+'" y="'+(y+10)+'" width="'+(w-24)+'" height="28" rx="3" fill="none" stroke="'+T.muted+'" stroke-dasharray="4 3"/>';else s+=label(x+w/2,y+29,v,15);x+=w;});});
 return s;
 });
}
function recursionTree(data,o={}){
 const g=F.callTree(data),step=o.step??g.steps.length-1,s=g.steps[step];
 if(!s)throw Error('Invalid recursion step');
 const visited=new Set(s.visited),done=new Set(s.completed),sw=Math.max(220,...g.nodes.map(n=>n.width)),sx=g.width+24;
 return frame(g.width+sw+64,Math.max(g.height,100+s.stack.length*64),o.title||'Recursive call tree',()=>{
 let out='';
 for(const e of g.edges){const a=g.nodes[e.from],b=g.nodes[e.to];if(visited.has(b.id))out+=line(a.x,a.y+28,b.x,b.y-28).replace('<path ','<path data-call-from="'+e.from+'" data-call-to="'+e.to+'" ');}
 for(const n of g.nodes){if(!visited.has(n.id))continue;const active=n.id===s.id,returned=done.has(n.id);
 out+='<g data-call-id="'+n.id+'" data-phase="'+(returned?'returned':active?'active':'visited')+'" data-call-label="'+esc(n.call)+'"'+(returned?' data-call-result="'+esc(JSON.stringify(n.result))+'"':'')+'><rect x="'+(n.x-n.width/2)+'" y="'+(n.y-28)+'" width="'+n.width+'" height="56" rx="5" fill="'+(active?T.highlight:returned?T.visited:'white')+'" stroke="'+(active?T.active:T.ink)+'"/>'+label(n.x,n.y-4,n.call,15).replace('<text ','<text data-semantic-call="true" ')+label(n.x,n.y+17,returned?'return '+String(n.result):'…',13).replace('<text ','<text data-semantic-result="true" ')+'</g>';
 }
 out+=label(sx+sw/2,28,'Call stack',16);
 if(!s.stack.length)out+=label(sx+sw/2,75,'Empty',14).replace('<text ','<text data-stack-empty="true" ');
 s.stack.forEach((id,i)=>{out+='<g data-stack-index="'+i+'" data-stack-call="'+id+'">'+node(sx+sw/2,65+i*64,sw,48,g.nodes[id].call,i===0).replace('<text ','<text data-stack-label="true" ')+'</g>';});
 return out;
 }).replace('<svg ','<svg data-semantic-kind="recursion-tree" data-recursion-step="'+step+'" data-recursion-phase="'+s.phase+'" data-recursion-active="'+(s.id??'')+'" data-call-count="'+visited.size+'" data-stack-length="'+s.stack.length+'" ');
}

const shortText=(v,n=60)=>typeof v==='string'&&v.trim().length>0&&Array.from(v).length<=n&&!/[\r\n\u0000-\u001f]/.test(v);
const textWidth=s=>Array.from(s).length*13;
const mixedLabel=(x,y,s,size=16)=>label(x,y,s,size).replace('direction="ltr"','direction="'+(/^[\s\u0590-\u05ff]*[\u0590-\u05ff]/.test(s)?'rtl':'ltr')+'"');
function sequenceDiagram(d,o={}){
 const ps=d?.participants,ms=d?.messages;
 if(!Array.isArray(ps)||ps.length<2||ps.length>6||!ps.every(p=>shortText(p,32))||new Set(ps).size!==ps.length||!Array.isArray(ms)||!ms.length||ms.length>20||ms.some(m=>!m||!ps.includes(m.from)||!ps.includes(m.to)||m.from===m.to||!shortText(m.label,48)||!['call','return'].includes(m.kind)))throw Error('Invalid sequence diagram');
 const step=o.step??ms.length-1;if(!Number.isInteger(step)||step<0||step>=ms.length)throw Error('Invalid sequence step');
 const gap=Math.max(170,...ps.map(p=>textWidth(p)+40),...ms.map(m=>textWidth(m.label)+40)),W=gap*ps.length+24,H=96+ms.length*68;
 const X=p=>12+gap*(ps.indexOf(p)+.5);
 return frame(W,H,o.title||'Sequence diagram',id=>{
 let s=ps.map(p=>'<g data-participant="'+esc(p)+'">'+node(X(p),38,gap-38,44,p,false)+'<path d="M'+X(p)+' 60 V'+(H-24)+'" stroke="'+T.muted+'" stroke-dasharray="5 5"/></g>').join('');
 for(let i=0;i<=step;i++){const m=ms[i],x=X(m.from),xx=X(m.to),y=100+i*68,sg=Math.sign(xx-x),active=i===step;
 s+='<g data-message-index="'+i+'" data-message-from="'+esc(m.from)+'" data-message-to="'+esc(m.to)+'" data-message-kind="'+m.kind+'"><path d="M'+(x+sg*3)+' '+y+' H'+(xx-sg*6)+'" fill="none" stroke="'+(active?T.active:T.muted)+'" stroke-width="'+(active?2:1.3)+'"'+(m.kind==='return'?' stroke-dasharray="6 4"':'')+' marker-end="url(#'+id+'-arrow)"/>'+mixedLabel((x+xx)/2,y-12,m.label,15)+'</g>';}
 return s;
 }).replace('<svg ','<svg data-semantic-kind="sequence" data-step="'+step+'" ');
}
function layersDiagram(d,o={}){
 const ls=d?.layers;
 if(!Array.isArray(ls)||!ls.length||ls.length>8||ls.some(l=>!l||!shortText(l.title,40)||!Array.isArray(l.lines)||!l.lines.length||l.lines.length>8||!l.lines.every(v=>shortText(v,65))))throw Error('Invalid layers');
 const step=o.step??ls.length-1;if(!Number.isInteger(step)||step<0||step>=ls.length)throw Error('Invalid layer step');
 const W=Math.max(380,...ls.flatMap(l=>[textWidth(l.title)+100,...l.lines.map(x=>textWidth(x)+100)]));
 const heights=ls.map(l=>54+26*l.lines.length),H=36+heights.reduce((a,b)=>a+b+18,0);
 return frame(W,H,o.title||'Progressive code layers',()=>{
 let y=18,s='';
 ls.forEach((l,i)=>{const h=heights[i];if(i<=step){const current=i===step;
 s+='<g data-layer-index="'+i+'" data-layer-title="'+esc(l.title)+'"><rect x="20" y="'+y+'" width="'+(W-40)+'" height="'+h+'" rx="7" fill="'+(current?T.highlight:'white')+'" stroke="'+(current?T.active:T.muted)+'"/>'+mixedLabel(W/2,y+24,(i+1)+'. '+l.title,17);
 l.lines.forEach((v,j)=>s+='<text data-layer-line="'+j+'" x="38" y="'+(y+49+j*26)+'" font-family="'+T.mono+'" font-size="15" direction="ltr" unicode-bidi="plaintext" xml:space="preserve">'+esc(v)+'</text>');s+='</g>';
 }else{s+='<rect x="20" y="'+y+'" width="'+(W-40)+'" height="'+h+'" rx="7" fill="none" stroke="'+T.muted+'" stroke-dasharray="5 5"/>'+label(W/2,y+h/2,String(i+1),'16');}y+=h+18;});
 return s;
 }).replace('<svg ','<svg data-semantic-kind="layers" data-step="'+step+'" ');
}
function heatmapDiagram(d,o={}){
 const rs=d?.rows,cs=d?.columns,v=d?.values;
 if(!Array.isArray(rs)||!rs.length||rs.length>12||!rs.every(x=>shortText(x,24))||new Set(rs).size!==rs.length||!Array.isArray(cs)||!cs.length||cs.length>12||!cs.every(x=>shortText(x,24))||new Set(cs).size!==cs.length||!Array.isArray(v)||v.length!==rs.length||v.some(row=>!Array.isArray(row)||row.length!==cs.length||row.some(x=>!Number.isFinite(x)||Math.abs(x)>1e9)))throw Error('Invalid heatmap');
 const min=d.min??Math.min(...v.flat()),max=d.max??Math.max(...v.flat());
 if(!Number.isFinite(min)||!Number.isFinite(max)||min>max||v.flat().some(x=>x<min||x>max)||Math.abs(min)>1e9||Math.abs(max)>1e9)throw Error('Invalid heatmap range');
 const colors=['#f5f5f5','#e5edf8','#c8d9ef','#f6ded3','#edb59f'],bin=x=>min===max?2:Math.min(4,Math.floor(5*(x-min)/(max-min)));
 const w=Math.max(78,...cs.map(x=>textWidth(x)+24),...v.flat().map(x=>textWidth(String(x))+16)),left=Math.max(80,...rs.map(x=>textWidth(x)+28)),W=Math.max(420,left+w*cs.length+22),H=102+rs.length*48;
 return frame(W,H,o.title||'Heatmap',()=>{
 let s=cs.map((c,i)=>mixedLabel(left+(i+.5)*w,27,c,15).replace('<text ','<text data-heatmap-column="'+i+'" ')).join('');
 rs.forEach((r,i)=>{s+=mixedLabel(left/2,60+i*48,r,15).replace('<text ','<text data-heatmap-row="'+i+'" ');v[i].forEach((x,j)=>{const x0=left+j*w,y=36+i*48; s+='<g data-cell-row="'+i+'" data-cell-column="'+j+'" data-cell-value="'+x+'"><title>'+esc(r+' / '+cs[j]+': '+x)+'</title><rect x="'+x0+'" y="'+y+'" width="'+(w-4)+'" height="44" rx="4" fill="'+colors[bin(x)]+'" stroke="'+T.muted+'"/>'+label(x0+(w-4)/2,y+27,String(x),15)+'</g>';});});
 const yy=50+rs.length*48,sw=40;
 if(min===max)return s+'<rect x="'+(W/2-20)+'" y="'+yy+'" width="40" height="15" fill="'+colors[2]+'" stroke="'+T.muted+'"/>'+label(W/2,yy+35,String(min),14);
 for(let i=0;i<5;i++)s+='<rect x="'+(W/2-100+i*sw)+'" y="'+yy+'" width="40" height="15" fill="'+colors[i]+'" stroke="'+T.muted+'"/>';
 return s+label(W/2-100,yy+35,String(min),14)+label(W/2+100,yy+35,String(max),14);
 }).replace('<svg ','<svg data-semantic-kind="heatmap" data-min="'+min+'" data-max="'+max+'" ');
}
function dataFlowDiagram(d,o={}){
 const ns=d?.nodes,es=d?.edges;
 if(!Array.isArray(ns)||ns.length<2||ns.length>15||!Array.isArray(es)||!es.length||es.length>24||ns.some(n=>!n||!shortText(n.id,24)||!shortText(n.label,35)||!['source','process','store','sink'].includes(n.kind)||!Number.isInteger(n.stage)||n.stage<0||n.stage>5||!Number.isInteger(n.lane)||n.lane<0||n.lane>2))throw Error('Invalid data flow');
 const by=new Map(ns.map(n=>[n.id,n])),cells=new Set(ns.map(n=>n.stage+':'+n.lane));
 if(by.size!==ns.length||cells.size!==ns.length||es.some(e=>!e||!by.has(e.from)||!by.has(e.to)||by.get(e.to).stage!==by.get(e.from).stage+1||!shortText(e.label,35))||new Set(es.map(e=>e.from+'\u0000'+e.to)).size!==es.length)throw Error('Invalid data flow edge');
 if(es.some(e=>by.get(e.from).kind==='sink'||by.get(e.to).kind==='source'))throw Error('Invalid source or sink direction');
 const w=Math.max(160,...ns.map(n=>textWidth(n.label)+30)),gap=Math.max(w+70,...es.map(e=>textWidth(e.label)+90)),cols=1+Math.max(...ns.map(n=>n.lane)),W=Math.max(420,cols*gap+40);
 const stages=1+Math.max(...ns.map(n=>n.stage)),rows=[56],X=n=>W/2+(n.lane-(cols-1)/2)*gap;
 for(let i=0;i<stages-1;i++)rows.push(rows[i]+130+es.filter(e=>by.get(e.from).stage===i).length*34);
 const H=rows.at(-1)+58;
 return frame(W,H,o.title||'Data flow',id=>{
 let s='';
 for(let st=0;st<stages-1;st++){
 const group=es.filter(e=>by.get(e.from).stage===st);
 group.forEach((e,j)=>{const a=by.get(e.from),b=by.get(e.to),aa=X(a),bb=X(b),y=rows[st],yy=rows[st+1],rail=y+66+j*34;
 const dx=bb;
 s+='<g data-flow-from="'+esc(e.from)+'" data-flow-to="'+esc(e.to)+'" data-flow-label="'+esc(e.label)+'"><path d="M'+aa+' '+(y+24)+' V'+rail+' H'+dx+' V'+(yy-29)+'" stroke="'+T.muted+'" fill="none" marker-end="url(#'+id+'-arrow)"/>'+mixedLabel(aa===bb?Math.min(aa+Math.max(85,textWidth(e.label)/2+12),W-textWidth(e.label)/2-12):(aa+bb)/2,rail-9,e.label,14)+'</g>';
 });
 }
 ns.forEach(n=>{const x=X(n),y=rows[n.stage],fill=n.kind==='process'?T.selected:n.kind==='store'?T.highlight:'white';
 s+='<g data-flow-node="'+esc(n.id)+'" data-flow-kind="'+n.kind+'"><rect x="'+(x-w/2)+'" y="'+(y-24)+'" width="'+w+'" height="48" rx="'+(n.kind==='source'||n.kind==='sink'?24:5)+'" fill="'+fill+'" stroke="'+T.ink+'"/>'+mixedLabel(x,y+5,n.label,16)+'</g>';});
 return s;
 }).replace('<svg ','<svg data-semantic-kind="data-flow" ');
}

function render(type,data,o={}){if(type==="sequence")return sequenceDiagram(data,o);if(type==="layers")return layersDiagram(data,o);if(type==="heatmap")return heatmapDiagram(data,o);if(type==="data-flow")return dataFlowDiagram(data,o);if(type==='recursion-tree')return recursionTree(data,o);if(type==='multi-queue')return multiQueue(data,o);if(type==='trace-table')return traceTable(data,o);if(type==='linked-graph')return linkedGraph(data,o);if(type==='scatter')return scatter(data,o);if(type==='bar-chart')return bars(data,o);if(type==='flowchart')return flow(data,o);if(type==='automata')return automata(data,o);if(type==='uml')return uml(data,o);if(type==='recursion')return sequence('stack',data,{...o,title:o.title||'Recursion call stack'});if(type==='linked')return linked(data,o);if(type==='binary-tree')return tree(data,o);if(type==='probability-tree')return probability(data,o);if(['array','stack','queue','linked'].includes(type))return sequence(type,data,o);throw Error('Unknown V2 type: '+type);}
const api={render,frame};
if(typeof module!=='undefined')module.exports=api;else root.EducationalVisualRenderer=api;
})(globalThis);
