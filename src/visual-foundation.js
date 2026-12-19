/* V2 experimental shared layout and Gallery design tokens. */
(function(root){
'use strict';
const tokens=Object.freeze({paper:'#f5f5f5',ink:'#2d3142',muted:'#4f5d75',active:'#bf4520',highlight:'#f6ded3',selected:'#e5edf8',visited:'#e1e4e9',error:'#b94747',font:'Geist, system-ui, sans-serif',mono:'Geist Mono, monospace',gap:28,minFont:16});
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function tree(data){
 const nodes=[],edges=[],seen=new Set();let leaf=0,maxDepth=0;
 function walk(n,depth,parent,side){
 if(n==null)return null;
 if(typeof n!=='object'||seen.has(n)||depth>30||nodes.length>=255||!Object.hasOwn(n,'value'))throw Error('Invalid or oversized tree');
 seen.add(n);const id=nodes.length,label=String(n.value);if(label.length>60)throw Error('Label too long');
 const p={id,label,value:n.value,depth,x:0,y:70+depth*100,width:Math.max(80,Array.from(label).length*16+28)};nodes.push(p);maxDepth=Math.max(maxDepth,depth);
 if(parent!=null)edges.push({from:parent,to:id,side});
 walk(n.left,depth+1,id,'L');
 p.x=leaf+p.width/2;leaf+=p.width+tokens.gap;
 walk(n.right,depth+1,id,'R');
 return p;
 }
 if(!walk(data,0,null,null))throw Error('Empty tree');
 const min=Math.min(...nodes.map(n=>n.x-n.width/2)),max=Math.max(...nodes.map(n=>n.x+n.width/2));
 nodes.forEach(n=>n.x+=100-min);
 return {nodes,edges,width:Math.max(320,max-min+200),height:160+maxDepth*100};
}
function treeLayout(data){
 const g=tree(data), rowSize=[];
 for(const n of g.nodes){
  if(!['string','number','boolean'].includes(typeof n.value)||(typeof n.value==='number'&&!Number.isFinite(n.value)))throw Error('Expected scalar tree values');
  n.radius=typeof n.value==='number'?Math.max(24,Math.ceil((n.label.length*10+18)/2)):0;
  rowSize[n.depth]=Math.max(rowSize[n.depth]||24,n.radius);
 }
 const centerY=[Math.max(70,rowSize[0]+22)];
 for(let i=1;i<rowSize.length;i++)centerY[i]=centerY[i-1]+rowSize[i-1]+52+rowSize[i];
 for(const n of g.nodes)n.y=centerY[n.depth];
 g.height=centerY.at(-1)+rowSize.at(-1)+66;
 return g;
}
// Clip each connector to the actual node boundary.
function treePort(a,b){
 const dx=b.x-a.x,dy=b.y-a.y;
 const t=a.radius?a.radius/Math.hypot(dx,dy):Math.min(dx?(a.width/2)/Math.abs(dx):Infinity,24/Math.abs(dy));
 return [a.x+dx*t,a.y+dy*t];
}
function renderTree(data,opts={}){
 const g=treeLayout(data);let svg='<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+escape(opts.title||'Binary tree')+'" viewBox="0 0 '+g.width+' '+g.height+'" data-edd-style="gallery" font-family="'+tokens.font+'"><rect width="100%" height="100%" fill="'+tokens.paper+'"/>';
 for(const e of g.edges){const a=g.nodes[e.from],b=g.nodes[e.to],[x,y]=treePort(a,b),[X,Y]=treePort(b,a);svg+='<path d="M'+x+' '+y+' L'+X+' '+Y+'" stroke="'+tokens.muted+'" fill="none"/>';}
 for(const n of g.nodes){const active=opts.activeId===n.id,fill=active?tokens.highlight:'white',stroke=active?tokens.active:tokens.ink;svg+=(n.radius?'<circle cx="'+n.x+'" cy="'+n.y+'" r="'+n.radius+'"':'<rect x="'+(n.x-n.width/2)+'" y="'+(n.y-24)+'" width="'+n.width+'" height="48" rx="6"')+' fill="'+fill+'" stroke="'+stroke+'"/><text x="'+n.x+'" y="'+(n.y+5)+'" text-anchor="middle" font-size="16" fill="'+tokens.ink+'" direction="ltr" unicode-bidi="plaintext">'+escape(n.label)+'</text>';}
 return svg+'</svg>';
}
function linearSearch(values,target){if(!Array.isArray(values))throw Error('Expected array');const steps=[];for(let i=0;i<values.length;i++){const found=Object.is(values[i],target);steps.push({index:i,value:values[i],found,comparisons:i+1});if(found) return {steps,index:i};}return {steps,index:-1};}
function probability(data){
 const nodes=[],edges=[];let leaf=0,depthMax=0;
 function visit(n,depth,parent,weight){
 if(!n||typeof n.label!=='string'||n.label.length>40||depth>8||nodes.length>=255)throw Error('Invalid probability node');
 const id=nodes.length,p={id,label:n.label,x:100+depth*240,y:0,weight};nodes.push(p);depthMax=Math.max(depthMax,depth);
 if(parent!==null)edges.push({from:parent,to:id,p:n.p});
 const kids=n.children||[];if(!Array.isArray(kids))throw Error('Invalid children');
 if(kids.length){if(kids.some(k=>!k||!Number.isFinite(k.p)||k.p<0||k.p>1)||Math.abs(kids.reduce((a,k)=>a+k.p,0)-1)>1e-9)throw Error('Branch probabilities must sum to 1');const children=kids.map(k=>visit(k,depth+1,id,weight*k.p));p.y=(children[0].y+children.at(-1).y)/2;}else p.y=60+leaf++*100;
 return p;
 }
 visit(data,0,null,1);return {nodes,edges,width:240+depthMax*240,height:Math.max(160,leaf*100+40)};
}
function traversal(data,order='inorder'){
 if(!['inorder','preorder','postorder'].includes(order))throw Error('Unknown traversal');
 const g=tree(data),children=new Map();for(const e of g.edges){if(!children.has(e.from))children.set(e.from,{});children.get(e.from)[e.side]=e.to;}
 const ids=[];function walk(id){if(id===undefined)return;const c=children.get(id)||{};if(order==='preorder')ids.push(id);walk(c.L);if(order==='inorder')ids.push(id);walk(c.R);if(order==='postorder')ids.push(id);}walk(0);return ids.map(id=>({id,label:g.nodes[id].label}));
}
function operations(type,initial,commands){
 if(!['queue','stack'].includes(type)||!Array.isArray(initial)||!Array.isArray(commands)||initial.length>60||commands.length>120)throw Error('Invalid operation trace');
 const scalar=x=>['string','number','boolean'].includes(typeof x)&&String(x).length<=60;
 if(!initial.every(scalar))throw Error('Invalid initial value');
 const a=initial.slice(),steps=[{values:a.slice(),label:'Initial',id:null}];
 for(const c of commands){
 if(!c||typeof c!=='object')throw Error('Invalid command');
 const op=c.op,insert=type==='queue'?'Insert':'Push',remove=type==='queue'?'Remove':'Pop',peek=type==='queue'?'Head':'Peek';
 let label,id=null;
 if(op===insert){if(!scalar(c.value)||a.length>=60)throw Error('Invalid insertion');if(type==='queue'){a.push(c.value);id=a.length-1;}else{a.unshift(c.value);id=0;}label=op+'('+String(c.value)+')';}
 else if(op===remove||op===peek){if(!a.length)throw Error(op+' on empty '+type);const v=op===remove?a.shift():a[0];label=op+'() = '+String(v);if(op===peek)id=0;}
 else throw Error('Unknown operation: '+op);
 steps.push({values:a.slice(),label,id});
 }return steps;
}
// Deterministic instructional traces, not arbitrary code execution.
function recursion(kind,n){
 if(!['factorial','sum','fibonacci'].includes(kind)||!Number.isInteger(n)||n<0||n>(kind==='fibonacci'?8:18))throw Error('Invalid recursion example');
 const stack=[],steps=[];let id=0;
 const name={factorial:'Factorial',sum:'Sum',fibonacci:'Fib'}[kind];
 function snap(phase,frame,result){steps.push({phase,id:0,values:stack.map(f=>f.call),label:phase==='call'?frame.call:phase==='base'?frame.call+' — base case':frame.call+' = '+result, result});}
 function visit(k){
 const frame={id:id++,call:name+'('+k+')'};stack.unshift(frame);snap('call',frame);
 let result;
 if(k===0||(kind==='fibonacci'&&k===1)){result=kind==='factorial'?1:k;snap('base',frame,result);}
 else if(kind==='factorial')result=k*visit(k-1);
 else if(kind==='sum')result=k+visit(k-1);
 else result=visit(k-1)+visit(k-2);
 snap('return',frame,result);stack.shift();return result;
 }
 const result=visit(n);steps.push({phase:'complete',id:null,values:[],label:name+'('+n+') = '+result,result});
 return {steps,result};
}
// DFA/NFA simulation with single-character symbols, no epsilon moves.
function simulateAutomaton(d,word){
 const states=d?.states,edges=d?.edges,accept=d?.accept;
 if(!Array.isArray(states)||!states.length||states.length>12||states.some(s=>typeof s!=='string'||!s||s.length>12)||new Set(states).size!==states.length||!states.includes(d.start)||!Array.isArray(accept)||accept.some(s=>!states.includes(s))||!Array.isArray(edges)||edges.length>60||typeof word!=='string'||Array.from(word).length>120)throw Error('Invalid automaton simulation');
 const transitions=new Map();
 for(const e of edges){
 if(!Array.isArray(e)||e.length!==3||!states.includes(e[0])||!states.includes(e[1])||typeof e[2]!=='string')throw Error('Invalid transition');
 const symbols=e[2].split(',').map(s=>s.trim());
 if(symbols.some(s=>Array.from(s).length!==1||/[εϵ]/.test(s)))throw Error('Use single-character transition symbols, separated by commas');
 if(!transitions.has(e[0]))transitions.set(e[0],new Map());
 const map=transitions.get(e[0]);
 for(const symbol of symbols){if(!map.has(symbol))map.set(symbol,new Set());map.get(symbol).add(e[1]);}
 }
 let active=new Set([d.start]),consumed='';
 const steps=[];
 const snap=symbol=>{const names=states.filter(s=>active.has(s));steps.push({ids:names.map(s=>states.indexOf(s)),states:names,symbol,consumed,label:(consumed||'∅')+' → '+(names.join(', ')||'∅')});};
 snap(null);
 for(const symbol of Array.from(word)){const next=new Set();for(const s of active)for(const t of transitions.get(s)?.get(symbol)||[])next.add(t);active=next;consumed+=symbol;snap(symbol);}
 const accepted=accept.some(s=>active.has(s));steps.at(-1).label+=' — '+(accepted?'Accepted':'Rejected');
 return {steps,accepted};
}
// Numerically centered least squares for bounded educational datasets.
function regression(points){
 if(!Array.isArray(points)||points.length<2||points.length>1000||points.some(p=>!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v)||Math.abs(v)>1e12)))throw Error('Invalid scatter data');
 const n=points.length,mx=points.reduce((s,p)=>s+p[0],0)/n,my=points.reduce((s,p)=>s+p[1],0)/n;
 let xx=0,yy=0,xy=0;for(const [x,y] of points){xx+=(x-mx)**2;yy+=(y-my)**2;xy+=(x-mx)*(y-my);}
 if(xx===0)throw Error('Regression requires distinct x values');
 const slope=xy/xx,intercept=my-slope*mx,r=yy===0?null:Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy)));
 return {slope,intercept,r,meanX:mx,meanY:my};
}
// Teacher-authored ordered call trees. Results are supplied, never inferred or executed.
function callTree(data){
 const nodes=[],edges=[],steps=[],seen=new Set(),stack=[],completed=new Set(),visited=new Set();
 const scalar=v=>v===null||(['string','number','boolean'].includes(typeof v)&&String(v).length<=60&&(typeof v!=='number'||Number.isFinite(v)));
 let leaf=0,maxDepth=0;
 function build(n,depth,parent){
  if(!n||typeof n!=='object'||Array.isArray(n)||seen.has(n)||depth>12||nodes.length>=80||typeof n.call!=='string'||!n.call.trim()||n.call.length>80||!Object.hasOwn(n,'result')||!scalar(n.result))throw Error('Invalid or oversized declared call tree');
  if(Object.keys(n).some(k=>!['call','result','children'].includes(k)))throw Error('Unknown call field');
  seen.add(n);
  const children=n.children??[];
  if(!Array.isArray(children)||children.length>8)throw Error('Invalid child calls');
  const p={id:nodes.length,call:n.call,result:n.result,depth,children:[],x:0,y:65+depth*110};
  nodes.push(p);maxDepth=Math.max(maxDepth,depth);
  if(parent!==null)edges.push({from:parent,to:p.id});
  p.children=children.map(c=>build(c,depth+1,p.id));
  p.x=p.children.length?(nodes[p.children[0]].x+nodes[p.children.at(-1)].x)/2:leaf++;
  return p.id;
 }
 build(data,0,null);
 const cell=Math.max(160,...nodes.map(n=>Math.max(n.call.length,String(n.result).length)*10+50));
 nodes.forEach(n=>{n.x=cell/2+40+n.x*(cell+32);n.width=cell;});
 function snap(phase,p){
  const result=phase==='return'?p.result:undefined;
  steps.push({phase,id:p?.id??null,stack:stack.slice(),visited:[...visited],completed:[...completed],label:phase==='call'?p.call:phase==='base'?p.call+' — base case':phase==='return'?p.call+' = '+String(result):'Complete: '+data.call+' = '+String(data.result)});
 }
 function visit(id){
  const p=nodes[id];stack.unshift(id);visited.add(id);snap('call',p);
  if(!p.children.length)snap('base',p);
  p.children.forEach(visit);completed.add(id);snap('return',p);stack.shift();
 }
 visit(0);snap('complete',null);
 return {nodes,edges,steps,width:Math.max(320,80+leaf*(cell+32)-32),height:140+maxDepth*110,result:data.result};
}
const api={tokens,tree,treeLayout,treePort,renderTree,linearSearch,probability,traversal,operations,recursion,callTree,simulateAutomaton,regression};if(typeof module!=='undefined')module.exports=api;else root.EducationalVisualFoundation=api;
})(globalThis);
