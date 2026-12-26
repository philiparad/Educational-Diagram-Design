/* Extract linked-graph semantics from rendered SVG, not component input.
 * Metadata and visible labels must agree; geometry remains a separate visual gate. */
(function(root){
'use strict';
function sequence(svg,kind){
 const errors=[],nodes=[],edges=[],references=Object.create(null),ordered=[];
 const fail=(code,detail)=>errors.push({code,detail});
 const raw=svg.getAttribute('data-sequence-length'),length=Number(raw);
 const groups=[...svg.querySelectorAll('g[data-sequence-index]')];
 if(raw===null||!/^(0|[1-9][0-9]*)$/.test(raw)||!Number.isInteger(length)||length>60||groups.length!==length)fail('SEQUENCE_LENGTH',raw);
 const empty=svg.querySelectorAll('[data-semantic-empty]');
 if(length===0?(empty.length!==1||empty[0].textContent!==(kind==='linked'?'first = null':'∅')):empty.length!==0)fail('EMPTY_MISMATCH',kind);
 let last=-Infinity;
 for(const [i,g] of groups.entries()){
  const index=g.getAttribute('data-sequence-index'),id=String(i);
  if(index!==id)fail('SEQUENCE_ORDER',index);
  if(!g.hasAttribute('data-node-value')){fail('METADATA_MISSING',id);continue;}
  try{
   const value=JSON.parse(g.getAttribute('data-node-value'));
   if(!['string','number','boolean'].includes(typeof value)||(typeof value==='number'&&!Number.isFinite(value)))throw Error('Invalid scalar');
   const labels=g.querySelectorAll('text[data-semantic-value="true"]');
   if(labels.length!==1||labels[0].textContent!==String(value))fail('VISIBLE_VALUE_MISMATCH',id);
   const rect=g.querySelector('rect'),position=Number(rect?.getAttribute(kind==='stack'?'y':'x'));
   if(!rect||!Number.isFinite(position)||position<=last)fail('VISIBLE_ORDER_MISMATCH',id);
   last=position;nodes.push({id,value});ordered.push(id);
  }catch(e){fail('INVALID_NODE_METADATA',id+': '+e.message);}
  const indexes=g.querySelectorAll('[data-semantic-index]');
  if(kind==='array'?(indexes.length!==1||indexes[0].textContent!=='['+i+']'):indexes.length!==0)fail('INDEX_LABEL_MISMATCH',id);
  const expected=kind==='queue'?[...(i===0?['Head']:[]),...(i===length-1?['Tail']:[])]:kind==='stack'&&i===0?['Top']:[];
  const refs=[...g.querySelectorAll('[data-semantic-reference]')];
  if(refs.length!==expected.length||refs.some((e,j)=>e.getAttribute('data-semantic-reference')!==expected[j]||e.textContent!==expected[j]))fail('REFERENCE_RENDER_MISMATCH',id);
  for(const name of expected)references[name]=id;
  const nulls=g.querySelectorAll('[data-semantic-null]');
  if(kind==='linked'&&i===length-1?(nulls.length!==1||nulls[0].textContent!=='next = null'):nulls.length!==0)fail('NULL_LABEL_MISMATCH',id);
  const paths=[...g.querySelectorAll('[data-sequence-from],[data-sequence-to]')];
  const needsEdge=kind==='linked'&&i<length-1;
  if(paths.length!==(needsEdge?1:0)||paths.some(p=>p.localName!=='path'||p.getAttribute('data-sequence-from')!==id||p.getAttribute('data-sequence-to')!==String(i+1)||!p.getAttribute('marker-end')))fail('POINTER_MISMATCH',id);
  if(needsEdge)edges.push({from:id,to:String(i+1),role:'next'});
 }
 if(kind==='linked'){
  for(const g of svg.querySelectorAll('[data-linked-reference]')){
   const name=g.getAttribute('data-linked-reference'),target=g.getAttribute('data-linked-target');
   if(!name||Object.hasOwn(references,name)||!ordered.includes(target)||g.querySelector('text')?.textContent!==name||g.querySelectorAll('path[marker-end]').length!==1)fail('REFERENCE_RENDER_MISMATCH',name);
   else references[name]=target;
  }
 }
 if(svg.querySelectorAll('[data-semantic-value]').length!==groups.length)fail('UNASSOCIATED_VALUE',kind);
 if(svg.querySelectorAll('[data-sequence-from],[data-sequence-to]').length!==edges.length)fail('UNASSOCIATED_POINTER',kind);
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind,nodes,edges,references,ordered},errors};
}
function binaryTree(svg){
 const errors=[],nodes=[],edges=[],positions=new Map(),children=new Map(),parents=new Map();
 const fail=(code,detail)=>errors.push({code,detail});
 const root=svg.getAttribute('data-tree-root'),size=svg.getAttribute('data-tree-size');
 const groups=[...svg.querySelectorAll('g[data-tree-id]')];
 const typed=svg.getAttribute('data-tree-node-style')==='typed'||
   svg.getAttribute('data-edd-version')==='2.0.0-alpha.15';
 if(!/^[1-9][0-9]*$/.test(size||'')||Number(size)!==groups.length||groups.length>255)fail('TREE_SIZE',size);
 for(const g of groups){
  const id=g.getAttribute('data-tree-id');
  if(!id||positions.has(id)){fail('NODE_ID',id);continue;}
  const shape=g.querySelector('rect,circle'),circle=shape?.localName==='circle',labels=g.querySelectorAll('text[data-semantic-value="true"]');
  const attrs=circle?['cx','cy','r']:['x','y','width','height'];
  const a=shape?attrs.map(k=>shape.hasAttribute(k)?Number(shape.getAttribute(k)):NaN):[];
  if(a.length!==attrs.length||!a.every(Number.isFinite)||a.slice(2).some(v=>v<=0)||shape.hasAttribute('transform')){fail('NODE_GEOMETRY',id);continue;}
  positions.set(id,circle?{x:a[0],y:a[1]-a[2],bottom:a[1]+a[2],cy:a[1],rx:a[2],ry:a[2],circle}:{x:a[0]+a[2]/2,y:a[1],bottom:a[1]+a[3],cy:a[1]+a[3]/2,rx:a[2]/2,ry:a[3]/2,circle});
  try{
   if(!g.hasAttribute('data-node-value'))throw Error('Missing value');
   const value=JSON.parse(g.getAttribute('data-node-value'));
   if(!['string','number','boolean'].includes(typeof value)||(typeof value==='number'&&!Number.isFinite(value)))throw Error('Invalid scalar');
   if((typed||circle)&&circle!==(typeof value==='number'))fail('TREE_NODE_SHAPE',id);
   nodes.push({id,value});
   if(labels.length!==1||labels[0].textContent!==String(value))fail('VISIBLE_VALUE_MISMATCH',id);
  }catch(e){fail('INVALID_NODE_METADATA',id);}
 }
 if(!positions.has(root))fail('TREE_ROOT',root);
 if(svg.querySelectorAll('[data-semantic-value]').length!==groups.length)fail('UNASSOCIATED_VALUE','binary-tree');
 for(const p of svg.querySelectorAll('[data-tree-from],[data-tree-to],[data-tree-side]')){
  const from=p.getAttribute('data-tree-from'),to=p.getAttribute('data-tree-to'),side=p.getAttribute('data-tree-side');
  const a=positions.get(from),b=positions.get(to);
  if(p.localName!=='path'||!a||!b||from===to||!['L','R'].includes(side)){fail('INVALID_TREE_EDGE',from+' → '+to);continue;}
  if(!children.has(from))children.set(from,new Map());
  const map=children.get(from);
  if(map.has(side))fail('DUPLICATE_CHILD_SIDE',from+':'+side);
  map.set(side,to);
  if(parents.has(to))fail('MULTIPLE_PARENTS',to);
  parents.set(to,from);
  if(b.y<=a.bottom||(side==='L'?b.x>=a.x:b.x<=a.x))fail('TREE_POSITION_MISMATCH',from+' → '+to);
  try{
   const length=p.getTotalLength(),start=p.getPointAtLength(0),end=p.getPointAtLength(length);
   const near=(p,x,y)=>Math.hypot(p.x-x,p.y-y)<=.5;
   const atClip=(p,m,n)=>{
    const dx=n.x-m.x,dy=n.cy-m.cy;
    const fraction=m.circle?m.rx/Math.hypot(dx,dy):Math.min(m.rx/Math.abs(dx),m.ry/Math.abs(dy));
    return near(p,m.x+fraction*dx,m.cy+fraction*dy);
   };
   const clipped=atClip(start,a,b)&&atClip(end,b,a);
   // Old rectangle-only assets used vertical entry/exit; a circle always requires radial clipping.
   const axial=!a.circle&&!b.circle&&near(start,a.x,a.bottom)&&near(end,b.x,b.y);
   if(length<=0||!(clipped||axial)||p.hasAttribute('transform'))fail('EDGE_ENDPOINT_MISMATCH',from+' → '+to);
  }catch(e){fail('EDGE_GEOMETRY',from+' → '+to);}
  edges.push({from,to,role:side==='L'?'left':'right'});
 }
 if(parents.has(root)||edges.length!==groups.length-1)fail('TREE_STRUCTURE','Root or edge count');
 for(const id of positions.keys())if(id!==root&&!parents.has(id))fail('MISSING_PARENT',id);
 const seen=new Set(),active=new Set(),ordered=[];
 function visit(id){
  if(active.has(id)||seen.has(id)){fail('TREE_CYCLE_OR_REUSE',id);return;}
  if(!positions.has(id))return;
  active.add(id);seen.add(id);
  const c=children.get(id);
  if(c?.has('L'))visit(c.get('L'));
  ordered.push(id);
  if(c?.has('R'))visit(c.get('R'));
  active.delete(id);
 }
 if(positions.has(root))visit(root);
 if(seen.size!==positions.size)fail('DISCONNECTED_TREE','Unreachable nodes');
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:'binary-tree',nodes,edges,references:{root},ordered},errors};
}
function multiQueue(svg){
 const errors=[],nodes=[],edges=[],references=Object.create(null),ordered=[],labels=[];
 const fail=(code,detail)=>errors.push({code,detail});
 const rows=[...svg.querySelectorAll('g[data-queue]')],names=new Set();
 const count=svg.getAttribute('data-queue-count');
 if(!/^[1-8]$/.test(count||'')||Number(count)!==rows.length)fail('QUEUE_COUNT',count);
 let previousY=-Infinity,elementCount=0;
 for(const [j,row] of rows.entries()){
  const name=row.getAttribute('data-queue'),prefix='q'+j+':';
  if(!name?.trim()||name.length>24||names.has(name))fail('QUEUE_ID',name);
  names.add(name);labels.push(name);
  if(row.getAttribute('data-queue-index')!==String(j))fail('QUEUE_ORDER',name);
  const nameLabels=row.querySelectorAll('text[data-queue-label="true"]');
  const y=Number(nameLabels[0]?.getAttribute('y'));
  if(nameLabels.length!==1||nameLabels[0].textContent!==name)fail('QUEUE_LABEL_MISMATCH',name);
  if(!Number.isFinite(y)||y<=previousY)fail('QUEUE_POSITION_MISMATCH',name);
  previousY=y;
  const len=row.getAttribute('data-queue-length'),n=Number(len),groups=[...row.querySelectorAll('g[data-sequence-index]')];
  elementCount+=groups.length;
  if(!/^(0|[1-9][0-9]*)$/.test(len||'')||n>24||n!==groups.length)fail('QUEUE_LENGTH',name);
  const empty=row.querySelectorAll('[data-semantic-empty]');
  if(n===0?(empty.length!==1||empty[0].textContent!=='Empty'):empty.length!==0)fail('EMPTY_MISMATCH',name);
  references[prefix+'Head']=n?prefix+'0':null;
  references[prefix+'Tail']=n?prefix+String(n-1):null;
  let lastX=-Infinity,expectedEdges=0;
  for(const [i,g] of groups.entries()){
   const id=prefix+i;
   if(g.getAttribute('data-sequence-index')!==String(i))fail('SEQUENCE_ORDER',id);
   try{
    if(!g.hasAttribute('data-node-value'))throw Error('Missing value');
    const value=JSON.parse(g.getAttribute('data-node-value'));
    if(!['number','string','boolean'].includes(typeof value)||(typeof value==='number'&&!Number.isFinite(value)))throw Error('Invalid value');
    const visible=g.querySelectorAll('text[data-semantic-value="true"]');
    if(visible.length!==1||visible[0].textContent!==String(value))fail('VISIBLE_VALUE_MISMATCH',id);
    nodes.push({id,value});ordered.push(id);
   }catch(e){fail('INVALID_NODE_METADATA',id);}
   const rect=g.querySelector('rect'),x=Number(rect?.getAttribute('x')),ry=Number(rect?.getAttribute('y')),h=Number(rect?.getAttribute('height'));
   if(!rect||!Number.isFinite(x)||!Number.isFinite(ry)||!Number.isFinite(h)||h<=0||x<=lastX||Math.abs(ry+h/2-(y-5))>.5)fail('VISIBLE_ORDER_MISMATCH',id);
   lastX=x;
   const expected=[...(i===0?['Head']:[]),...(i===n-1?['Tail']:[])],refs=[...g.querySelectorAll('[data-semantic-reference]')];
   if(refs.length!==expected.length||refs.some((e,k)=>e.getAttribute('data-semantic-reference')!==expected[k]||e.textContent!==expected[k]))fail('REFERENCE_RENDER_MISMATCH',id);
   const paths=[...g.querySelectorAll('[data-sequence-from],[data-sequence-to]')],need=i<n-1;
   if(paths.length!==(need?1:0)||paths.some(p=>p.localName!=='path'||p.getAttribute('data-sequence-from')!==String(i)||p.getAttribute('data-sequence-to')!==String(i+1)||!p.getAttribute('marker-end')))fail('QUEUE_EDGE_MISMATCH',id);
   if(need){expectedEdges++;edges.push({from:id,to:prefix+(i+1),role:'next'});}
  }
  if(row.querySelectorAll('[data-sequence-from],[data-sequence-to]').length!==expectedEdges)fail('UNASSOCIATED_POINTER',name);
 }
 if(svg.querySelectorAll('[data-semantic-value]').length!==elementCount)fail('UNASSOCIATED_VALUE','multi-queue');
 if(svg.querySelectorAll('[data-sequence-from],[data-sequence-to]').length!==edges.length)fail('UNASSOCIATED_POINTER','multi-queue');
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:'multi-queue',nodes,edges,references,ordered,labels},errors};
}
function recursionTree(svg){
 const errors=[],nodes=[],edges=[],references=Object.create(null),ordered=[],labels=[];
 const fail=(code,detail)=>errors.push({code,detail});
 const phase=svg.getAttribute('data-recursion-phase'),step=svg.getAttribute('data-recursion-step'),active=svg.getAttribute('data-recursion-active');
 const groups=[...svg.querySelectorAll('g[data-call-id]')],calls=new Map(),parents=new Map(),children=new Map();
 const count=svg.getAttribute('data-call-count'),stackLength=svg.getAttribute('data-stack-length');
 if(!/^(0|[1-9][0-9]*)$/.test(step||'')||!['call','base','return','complete'].includes(phase))fail('RECURSION_PHASE',phase);
 if(!/^[1-9][0-9]*$/.test(count||'')||Number(count)!==groups.length||groups.length>80)fail('CALL_COUNT',count);
 labels.push('step:'+step,'phase:'+phase);
 for(const g of groups){
  const id=g.getAttribute('data-call-id'),call=g.getAttribute('data-call-label'),state=g.getAttribute('data-phase');
  if(!/^(0|[1-9][0-9]*)$/.test(id||'')||calls.has(id)){fail('CALL_ID',id);continue;}
  const rect=g.querySelector('rect'),a=rect?['x','y','width','height'].map(k=>rect.hasAttribute(k)?Number(rect.getAttribute(k)):NaN):[];
  if(a.length!==4||!a.every(Number.isFinite)||a[2]<=0||a[3]<=0){fail('CALL_GEOMETRY',id);continue;}
  const callText=g.querySelectorAll('[data-semantic-call]'),resultText=g.querySelectorAll('[data-semantic-result]');
  if(!call?.trim()||callText.length!==1||callText[0].textContent!==call)fail('CALL_LABEL_MISMATCH',id);
  if(!['active','visited','returned'].includes(state)||state==='active'&&id!==active)fail('CALL_STATE',id);
  let result=null;
  if(state==='returned'){
   try{
    if(!g.hasAttribute('data-call-result'))throw Error('Missing result');
    result=JSON.parse(g.getAttribute('data-call-result'));
    if(result!==null&&!['string','number','boolean'].includes(typeof result)||typeof result==='number'&&!Number.isFinite(result))throw Error('Invalid result');
   }catch(e){fail('CALL_RESULT_METADATA',id);}
  }else if(g.hasAttribute('data-call-result'))fail('PREMATURE_RESULT',id);
  if(resultText.length!==1||resultText[0].textContent!==(state==='returned'?'return '+String(result):'…'))fail('RETURN_LABEL_MISMATCH',id);
  nodes.push({id,value:call,label:state});
  if(state==='returned')nodes.push({id:'result:'+id,value:result});
  calls.set(id,{call,state,x:a[0]+a[2]/2,y:a[1],bottom:a[1]+a[3]});
 }
 if(!calls.has('0'))fail('CALL_ROOT','0');
 references.root='0';references.active=phase==='complete'?null:active;
 for(const p of svg.querySelectorAll('[data-call-from],[data-call-to]')){
  const from=p.getAttribute('data-call-from'),to=p.getAttribute('data-call-to'),a=calls.get(from),b=calls.get(to);
  if(p.localName!=='path'||!a||!b||from===to){fail('INVALID_CALL_EDGE',from+' → '+to);continue;}
  if(parents.has(to))fail('MULTIPLE_CALL_PARENTS',to);
  parents.set(to,from);
  if(!children.has(from))children.set(from,[]);
  children.get(from).push(to);
  if(b.y<=a.bottom)fail('CALL_POSITION_MISMATCH',to);
  try{const len=p.getTotalLength(),start=p.getPointAtLength(0),end=p.getPointAtLength(len);
   if(len<=0||Math.hypot(start.x-a.x,start.y-a.bottom)>.5||Math.hypot(end.x-b.x,end.y-b.y)>.5||p.hasAttribute('transform'))fail('CALL_EDGE_ENDPOINT',from+' → '+to);
  }catch(e){fail('CALL_EDGE_GEOMETRY',to);}
  edges.push({from,to,role:'call'});
 }
 if(parents.has('0')||edges.length!==calls.size-1)fail('CALL_STRUCTURE','Invalid root or edge count');
 const seen=new Set();
 function visit(id){
  if(seen.has(id)){fail('CALL_CYCLE',id);return;}
  seen.add(id);for(const child of children.get(id)||[])visit(child);
 }
 if(calls.has('0'))visit('0');
 if(seen.size!==calls.size)fail('DISCONNECTED_CALL','Unreachable call');
 for(const [id,c] of calls){
  if(c.state==='returned'){
   edges.push({from:id,to:'result:'+id,role:'return'});
   if((children.get(id)||[]).some(k=>calls.get(k).state!=='returned'))fail('PREMATURE_PARENT_RETURN',id);
  }
 }
 const stack=[...svg.querySelectorAll('g[data-stack-index]')],stackIds=new Set();
 if(!/^(0|[1-9][0-9]*)$/.test(stackLength||'')||Number(stackLength)!==stack.length)fail('STACK_LENGTH',stackLength);
 const empty=svg.querySelectorAll('[data-stack-empty]');
 if(stack.length?empty.length!==0:empty.length!==1||empty[0].textContent!=='Empty')fail('STACK_EMPTY_MISMATCH',phase);
 let prevY=-Infinity;
 for(const [i,g] of stack.entries()){
  const id=g.getAttribute('data-stack-call'),c=calls.get(id),label=g.querySelectorAll('[data-stack-label]'),rect=g.querySelector('rect'),y=Number(rect?.getAttribute('y'));
  if(g.getAttribute('data-stack-index')!==String(i)||!c||stackIds.has(id))fail('STACK_IDENTITY',id);
  stackIds.add(id);ordered.push(id);
  if(!c||label.length!==1||label[0].textContent!==c.call)fail('STACK_LABEL_MISMATCH',id);
  if(!rect||!Number.isFinite(y)||y<=prevY)fail('STACK_POSITION_MISMATCH',id);
  prevY=y;
  if(i>0&&parents.get(ordered[i-1])!==id)fail('STACK_PARENT_MISMATCH',id);
  if(c?.state==='returned'&&!(i===0&&phase==='return'))fail('RETURNED_CALL_ON_STACK',id);
 }
 if(phase==='complete'){
  if(active!==''||stack.length||[...calls.values()].some(c=>c.state!=='returned'))fail('COMPLETE_STATE',active);
 }else{
  if(!calls.has(active)||ordered[0]!==active||ordered.at(-1)!=='0')fail('ACTIVE_STACK_MISMATCH',active);
  if(calls.get(active)?.state!==(phase==='return'?'returned':'active'))fail('ACTIVE_PHASE_MISMATCH',active);
  if(phase==='base'&&(children.get(active)||[]).length)fail('BASE_CASE_CHILDREN',active);
  for(const [id,c] of calls)if(c.state!=='returned'&&!stackIds.has(id))fail('UNRETURNED_CALL_OFF_STACK',id);
 }
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:'recursion-tree',nodes,edges,references,ordered,labels},errors};
}
function automata(svg){
 const errors=[],nodes=[],edges=[],references=Object.create(null),ordered=[],labels=[],states=new Map(),pairs=new Set();
 const fail=(code,detail)=>errors.push({code,detail});
 const groups=[...svg.querySelectorAll('g[data-state-id]')],count=svg.getAttribute('data-state-count'),edgeCount=svg.getAttribute('data-transition-count');
 if(!/^(?:[1-9]|1[0-2])$/.test(count||'')||Number(count)!==groups.length)fail('STATE_COUNT',count);
 let lastX=-Infinity;
 function circle(el){if(!el||el.localName!=='circle')return null;const a=['cx','cy','r'].map(k=>el.hasAttribute(k)?Number(el.getAttribute(k)):NaN);return a.every(Number.isFinite)&&a[2]>0?{x:a[0],y:a[1],r:a[2]}:null;}
 for(const [i,g] of groups.entries()){
  const id=g.getAttribute('data-state-id'),accept=g.getAttribute('data-state-accept'),active=g.getAttribute('data-state-active');
  if(!id||states.has(id)||g.getAttribute('data-state-index')!==String(i)){fail('STATE_ID',id);continue;}
  if(!['true','false'].includes(accept)||!['true','false'].includes(active))fail('STATE_STATUS',id);
  const boundaries=g.querySelectorAll('[data-state-boundary]'),c=circle(boundaries[0]),rings=g.querySelectorAll('[data-state-accept-ring]'),ring=circle(rings[0]),texts=g.querySelectorAll('[data-state-label]');
  if(!c||boundaries.length!==1){fail('STATE_GEOMETRY',id);continue;}
  if(c.x<=lastX)fail('STATE_ORDER',id);lastX=c.x;
  if(texts.length!==1||texts[0].textContent!==id)fail('STATE_LABEL_MISMATCH',id);
  if(accept==='true'?(rings.length!==1||!ring||Math.abs(ring.x-c.x)>.5||Math.abs(ring.y-c.y)>.5||Math.abs(ring.r-(c.r-6))>.5||rings[0].getAttribute('fill')!=='none'):rings.length!==0)fail('ACCEPT_RING_MISMATCH',id);
  const fill=boundaries[0].getAttribute('fill');
  if(active==='true'?fill===null||fill==='white':fill!=='white')fail('ACTIVE_STYLE_MISMATCH',id);
  states.set(id,c);nodes.push({id,value:id,label:accept==='true'?'accepting':'ordinary'});ordered.push(id);
  if(active==='true')labels.push('active:'+id);
 }
 const marker=svg.querySelectorAll('[data-automaton-start]'),start=marker[0]?.getAttribute('data-automaton-start');
 if(marker.length!==1||!states.has(start)||marker[0].localName!=='path'||!marker[0].getAttribute('marker-end'))fail('START_STATE',start);
 else{
  references.start=start;const c=states.get(start),p=marker[0];
  try{const n=p.getTotalLength(),a=p.getPointAtLength(0),b=p.getPointAtLength(n);if(n<=0||a.x>=b.x||Math.abs(b.x-(c.x-c.r-5))>.5||Math.abs(b.y-c.y)>.5||p.hasAttribute('transform'))fail('START_ENDPOINT',start);}catch(e){fail('START_GEOMETRY',start);}
 }
 for(const g of svg.querySelectorAll('[data-transition-from],[data-transition-to],[data-transition-labels]')){
  const from=g.getAttribute('data-transition-from'),to=g.getAttribute('data-transition-to'),a=states.get(from),b=states.get(to),key=JSON.stringify([from,to]);
  if(g.localName!=='g'||!a||!b||pairs.has(key)){fail('TRANSITION_ID',key);continue;}pairs.add(key);
  try{
   const symbols=JSON.parse(g.getAttribute('data-transition-labels'));
   if(!Array.isArray(symbols)||!symbols.length||symbols.some(v=>typeof v!=='string'||!v.trim()||v.length>24||/[εϵ]/.test(v)))throw Error('Invalid symbols');
   const text=g.querySelectorAll('[data-transition-label]'),paths=g.querySelectorAll('path[marker-end]');
   if(text.length!==1||text[0].textContent!==symbols.join(', '))fail('TRANSITION_LABEL_MISMATCH',key);
   if(paths.length!==1)fail('TRANSITION_ARROW',key);
   else{
    const p=paths[0],n=p.getTotalLength(),s=p.getPointAtLength(0),e=p.getPointAtLength(n);
    if(n<=0||p.hasAttribute('transform')||Math.abs(Math.hypot(s.x-a.x,s.y-a.y)-a.r)>8||Math.abs(Math.hypot(e.x-b.x,e.y-b.y)-b.r)>8)fail('TRANSITION_ENDPOINT',key);
   }
   for(const symbol of symbols)edges.push({from,to,role:'transition',label:symbol});
  }catch(e){fail('TRANSITION_METADATA',key);}
 }
 if(!/^(0|[1-9][0-9]*)$/.test(edgeCount||'')||Number(edgeCount)!==edges.length||edges.length>60)fail('TRANSITION_COUNT',edgeCount);
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:'automata',nodes,edges,references,ordered,labels},errors};
}
function probabilityTree(svg){
 const errors=[],nodes=[],edges=[],positions=new Map(),children=new Map(),parents=new Map(),labels=[];
 const fail=(code,detail)=>errors.push({code,detail});
 const root=svg.getAttribute('data-prob-root'),count=svg.getAttribute('data-prob-count');
 const groups=[...svg.querySelectorAll('g[data-prob-id]')];
 const numeric=(el,key)=>{const s=el.getAttribute(key);return s!==null&&s.trim()!==''?Number(s):NaN;};
 const valid=p=>Number.isFinite(p)&&p>=0&&p<=1;
 const near=(a,b)=>Math.abs(a-b)<=1e-9;
 if(!/^[1-9][0-9]*$/.test(count||'')||Number(count)!==groups.length||groups.length>255)fail('PROB_COUNT',count);
 for(const g of groups){
  const id=g.getAttribute('data-prob-id'),label=g.getAttribute('data-prob-label'),weight=numeric(g,'data-path-probability'),terminal=g.getAttribute('data-prob-terminal');
  if(!id||positions.has(id)){fail('PROB_ID',id);continue;}
  const rect=g.querySelector('rect'),a=rect?['x','y','width','height'].map(k=>numeric(rect,k)):[];
  if(a.length!==4||!a.every(Number.isFinite)||a[2]<=0||a[3]<=0){fail('PROB_NODE_GEOMETRY',id);continue;}
  if(!valid(weight)||!['true','false'].includes(terminal))fail('PROB_NODE_METADATA',id);
  const visible=g.querySelectorAll('[data-semantic-value]');
  if(label===null||visible.length!==1||visible[0].textContent!==label)fail('PROB_EVENT_LABEL',id);
  const terminalLabels=g.querySelectorAll('[data-terminal-probability]');
  if(terminal==='true'?(terminalLabels.length!==1||terminalLabels[0].textContent!=='P = '+Number(weight.toPrecision(10))):terminalLabels.length!==0)fail('TERMINAL_LABEL_MISMATCH',id);
  positions.set(id,{left:a[0],right:a[0]+a[2],y:a[1]+a[3]/2,weight,terminal:terminal==='true'});
  nodes.push({id,value:label,label:terminal==='true'?'terminal':'event'});
  labels.push(id+':'+weight);
 }
 if(!positions.has(root)||!near(positions.get(root)?.weight,1))fail('PROB_ROOT',root);
 for(const g of svg.querySelectorAll('[data-prob-from],[data-prob-to],[data-branch-probability]')){
  const from=g.getAttribute('data-prob-from'),to=g.getAttribute('data-prob-to'),p=numeric(g,'data-branch-probability'),a=positions.get(from),b=positions.get(to);
  if(g.localName!=='g'||!a||!b||from===to){fail('PROB_EDGE',from+' → '+to);continue;}
  if(!valid(p))fail('BRANCH_RANGE',from+' → '+to);
  if(parents.has(to))fail('PROB_MULTIPLE_PARENTS',to);
  parents.set(to,from);
  if(!children.has(from))children.set(from,[]);
  children.get(from).push({to,p});
  const text=g.querySelectorAll('[data-branch-label]'),paths=g.querySelectorAll('path');
  if(text.length!==1||text[0].textContent!==String(p))fail('BRANCH_LABEL_MISMATCH',to);
  if(b.left<=a.right)fail('PROB_POSITION',to);
  if(paths.length!==1)fail('PROB_EDGE_GEOMETRY',to);
  else try{
   const path=paths[0],length=path.getTotalLength(),s=path.getPointAtLength(0),e=path.getPointAtLength(length);
   if(length<=0||Math.hypot(s.x-a.right,s.y-a.y)>.5||Math.hypot(e.x-b.left,e.y-b.y)>.5||path.hasAttribute('transform'))fail('PROB_EDGE_ENDPOINT',to);
  }catch(e){fail('PROB_EDGE_GEOMETRY',to);}
  edges.push({from,to,role:'branch',label:p});
 }
 if(parents.has(root)||edges.length!==positions.size-1)fail('PROB_STRUCTURE',root);
 const seen=new Set();let terminalTotal=0;
 function visit(id,weight){
  if(seen.has(id)){fail('PROB_CYCLE',id);return;}
  seen.add(id);
  const n=positions.get(id);if(!n)return;
  if(!near(n.weight,weight))fail('PATH_PROBABILITY_MISMATCH',id);
  const kids=children.get(id)||[];
  if(n.terminal!==(kids.length===0))fail('TERMINAL_STATE_MISMATCH',id);
  if(!kids.length){terminalTotal+=weight;return;}
  if(!near(kids.reduce((sum,k)=>sum+k.p,0),1))fail('BRANCH_SUM',id);
  for(const k of kids)visit(k.to,weight*k.p);
 }
 if(positions.has(root))visit(root,1);
 if(seen.size!==positions.size)fail('PROB_DISCONNECTED','Unreachable events');
 if(!near(terminalTotal,1))fail('TERMINAL_SUM',String(terminalTotal));
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:'probability-tree',nodes,edges,references:{root},labels},errors};
}
/* Legacy Complexity bank adapter. Compare rendered cells to an independently
 specified question-specific loop predicate; never infer the predicate from the cells. */
function complexityGrid(grid,questionId){
 const rules={'cx-ws-13':{n:3,test:()=>true},'cx-ws-18':{n:4,test:(i,j)=>j>=i},'cx-ws-19':{n:5,test:(i,j)=>j<i},'cx-ws-23':{n:5,test:(i,j)=>j>i}};
 if(!Object.hasOwn(rules,questionId)||!grid?.matches('div.diagram[data-edd-style="gallery"]'))return {status:'UNAVAILABLE',model:null,errors:[]};
 const {n,test}=rules[questionId],errors=[],nodes=[],ordered=[],labels=[],counts=Array(n).fill(0);
 const fail=(code,detail)=>errors.push({code,detail});
 const cells=[...grid.children];
 if(cells.length!==n*n)fail('GRID_SIZE',String(cells.length));
 if(grid.style.gridTemplateColumns.replace(/\s+/g,'')!=='repeat('+n+',32px)')fail('GRID_COLUMNS',grid.style.gridTemplateColumns);
 for(const [k,cell] of cells.entries()){
  const i=Math.floor(k/n),j=k%n,id=i+':'+j,on=cell.classList.contains('on');
  if(cell.localName!=='span'||cell.children.length||cell.textContent!==(on?'✓':'·'))fail('GRID_CELL_LABEL',id);
  if(i>=n||on!==test(i,j))fail('GRID_PREDICATE',id);
  if(i<n&&on)counts[i]++;
  nodes.push({id,value:on});ordered.push(id);
 }
 const summary=grid.nextElementSibling;
 const expected='מספר הפעולות בכל שורה: '+counts.join(', ');
 if(!summary?.matches('p.small')||summary.textContent.trim()!==expected)fail('GRID_ROW_COUNTS',summary?.textContent||'');
 labels.push('n:'+n,...counts.map((c,i)=>'row:'+i+':'+c),'total:'+counts.reduce((a,b)=>a+b,0));
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:'complexity-grid',nodes,edges:[],ordered,labels},errors};
}
/* Legacy Linked List adapter: independently compare visible geometry and labels
 against the bank's original questionData, without trusting aria-label alone. */
function legacyLinked(svg,expected){
 if(!svg?.matches('figure.ll-visual > svg[data-edd-style="gallery"]')||!expected)return {status:'UNAVAILABLE',model:null,errors:[]};
 const errors=[],nodes=[],edges=[],ordered=[],references={};
 const fail=(code,detail)=>errors.push({code,detail});
 const direct=tag=>[...svg.children].filter(e=>e.localName===tag&&!e.hasAttribute('data-gg-artboard'));
 const attrs=(e,a)=>!!e&&Object.entries(a).every(([k,v])=>e.getAttribute(k)===String(v));
 const text=(e,v,a)=>attrs(e,a)&&e.textContent===String(v);
 if(expected.shared===true){
  const groups=direct('g'),paths=direct('path');
  if(groups.length!==2||paths.length!==2||svg.getAttribute('viewBox')!=='0 0 420 155')fail('SHARED_STRUCTURE','group/path count or bounds');
  const rects=[...(groups[0]?.children||[])],labels=[...(groups[1]?.children||[])];
  const positions=[[70,15],[70,100],[230,57]];
  if(rects.length!==3||rects.some((e,i)=>e.localName!=='rect'||!attrs(e,{x:positions[i]?.[0],y:positions[i]?.[1],width:68,height:38})))fail('SHARED_NODES','geometry');
  const wanted=[['a',12,38],['b',12,123],['A',104,39],['B',104,124],['C',264,81],['null',355,81]];
  if(labels.length!==wanted.length||wanted.some(([v,x,y],i)=>!text(labels[i],v,{x,y})))fail('SHARED_LABELS','visible identities');
  if(!attrs(paths[0],{d:'M138 34 H180 V76 H230 l-7 -5 m7 5 l-7 5 M138 119 H180 V76 M298 76 H350 l-7 -5 m7 5 l-7 5'})||!attrs(paths[1],{d:'M25 34 H70 l-6 -4 m6 4 l-6 4 M25 119 H70 l-6 -4 m6 4 l-6 4'}))fail('SHARED_POINTERS','path geometry');
  for(const id of ['A','B','C'])nodes.push({id,value:id,label:'illustrative identity'});
  edges.push({from:'A',to:'C',role:'next'},{from:'B',to:'C',role:'next'});
  Object.assign(references,{a:'A',b:'B'});
 }else if(Array.isArray(expected.values)){
  const a=expected.values,n=a.length,rects=direct('rect'),labels=direct('text'),paths=direct('path'),dots=direct('circle');
  // Width is defined by source values (including Unicode code points), not by SVG claims.
  const pad=Math.max(0,...a.map(v=>(Array.from(String(v)).length-4)*10)),step=104+pad;
  if(svg.getAttribute('viewBox')!=='0 0 '+(step*n+104)+' 88'||rects.length!==n||labels.length!==n+2||paths.length!==2*n+1||dots.length!==n)fail('CHAIN_STRUCTURE','element count or bounds');
  if(!text(labels[0],'head',{x:12,y:16})||!attrs(paths[0],{d:'M30 20 V32 l-4 -5 m4 5 l4 -5'}))fail('CHAIN_HEAD','head label or arrow');
  if(!text(labels[n+1],'null',{x:8+n*step,y:59}))fail('CHAIN_NULL','terminal label');
  if(svg.getAttribute('aria-label')!==a.join(' → ')+' → null')fail('CHAIN_DESCRIPTION','accessible sequence');
  for(let j=0;j<n;j++){
   const x=8+j*step,id=String(j),value=a[j];
   if(!attrs(rects[j],{x,y:35,width:74+pad,height:40})||!text(labels[j+1],value,{x:x+25+pad/2,y:59})||!attrs(dots[j],{cx:x+63+pad,cy:55,r:2.5}))fail('CHAIN_NODE',id);
   if(!attrs(paths[2*j+1],{d:'M'+(x+51+pad)+' 35 V75'})||!attrs(paths[2*j+2],{d:'M'+(x+66+pad)+' 55 H'+(x+102+pad)+' l-6 -4 m6 4 l-6 4'}))fail('CHAIN_POINTER',id);
   nodes.push({id,value});ordered.push(id);if(j+1<n)edges.push({from:id,to:String(j+1),role:'next'});
  }
  references.head=n?'0':null;
 }else return {status:'UNAVAILABLE',model:null,errors:[]};
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:expected.shared?'linked-graph':'linked',nodes,edges,references,ordered},errors};
}
/* Recover binary tree topology from visible circle centers and line endpoints,
 then compare to independent nested source tuples. */
function legacyBinaryTree(svg,expected){
 if(!svg?.matches('svg[data-edd-style="gallery"]')||!Array.isArray(expected))return {status:'UNAVAILABLE',model:null,errors:[]};
 const errors=[],nodes=[],edges=[],ordered=[];
 const fail=(code,detail)=>errors.push({code,detail});
 const direct=t=>[...svg.children].filter(e=>e.localName===t);
 const num=(e,k)=>e.hasAttribute(k)?Number(e.getAttribute(k)):NaN;
 const circles=direct('circle'),texts=direct('text'),lines=direct('line'),points=new Map();
 const near=(a,b)=>Math.abs(a-b)<.01;
 for(const c of circles){
  const x=num(c,'cx'),y=num(c,'cy'),r=num(c,'r'),key=x+','+y;
  if(![x,y,r].every(Number.isFinite)||r<=0||points.has(key)){fail('TREE_NODE_GEOMETRY',key);continue;}
  const labels=texts.filter(t=>near(num(t,'x'),x)&&Math.abs(num(t,'y')-y)<=r);
  if(labels.length!==1)fail('TREE_NODE_LABEL',key);
  points.set(key,{x,y,label:labels[0]?.textContent??'',children:{},parents:0});
 }
 if(texts.length!==circles.length)fail('TREE_LABEL_COUNT',String(texts.length));
 for(const l of lines){
  const a=points.get(num(l,'x1')+','+num(l,'y1')),b=points.get(num(l,'x2')+','+num(l,'y2'));
  if(!a||!b||b.y<=a.y||b.x===a.x){fail('TREE_EDGE_GEOMETRY',l.outerHTML);continue;}
  const side=b.x<a.x?'L':'R';
  if(a.children[side]||++b.parents>1)fail('TREE_EDGE_MULTIPLICITY',side);
  a.children[side]=b;
 }
 const roots=[...points.values()].filter(p=>!p.parents),visited=new Set();
 if(roots.length!==1)fail('TREE_ROOT_COUNT',String(roots.length));
 function visit(p,m,id,parent,side){
  if(!p||!Array.isArray(m)||m.length!==3){if(p||m!==null)fail('TREE_STRUCTURE',id);return;}
  if(visited.has(p)){fail('TREE_CYCLE',id);return;}visited.add(p);
  if(p.label!==String(m[0]))fail('TREE_VALUE',id+': '+p.label);
  nodes.push({id,value:m[0]});if(parent)edges.push({from:parent,to:id,role:side==='L'?'left':'right'});
  visit(p.children.L,m[1],id+'L',id,'L');ordered.push(id);visit(p.children.R,m[2],id+'R',id,'R');
 }
 if(roots.length===1)visit(roots[0],expected,'root',null,null);
 if(visited.size!==points.size||lines.length!==circles.length-1)fail('TREE_COVERAGE','unmatched nodes or edges');
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:'binary-tree',nodes,edges,references:{root:'root'},ordered},errors};
}
/* Legacy Recursion array and matrix source model comparison. */
function legacyRecursionCells(svg,kind,model){
 if(!svg?.matches('svg[data-edd-style="gallery"]')||!['indexed-array','matrix'].includes(kind)||!Array.isArray(model?.values))return {status:'UNAVAILABLE',model:null,errors:[]};
 const matrix=kind==='matrix',rows=matrix?model.values:[model.values],n=rows.length,m=rows[0]?.length??0,errors=[],nodes=[],ordered=[],labels=[];
 const fail=(code,detail)=>errors.push({code,detail});
 if(!n||!m||rows.some(r=>!Array.isArray(r)||r.length!==m)||!Array.isArray(model.highlight))return {status:'FAIL',model:null,errors:[{code:'CELL_SOURCE_MODEL',detail:'Invalid dimensions or highlight data'}]};
 const highlights=new Set(model.highlight.map(v=>matrix?Array.isArray(v)?v.join(':'):'invalid':String(v)));
 const rects=[...svg.children].filter(e=>e.localName==='rect'&&!e.hasAttribute('data-gg-artboard')),texts=[...svg.children].filter(e=>e.localName==='text');
 const num=(e,k)=>e?.hasAttribute(k)?Number(e.getAttribute(k)):NaN;
 const same=(e,a)=>!!e&&Object.entries(a).every(([k,v])=>typeof v==='number'?Math.abs(num(e,k)-v)<.01:e.getAttribute(k)===v);
 const checkText=(x,y,v,code)=>{const found=texts.filter(t=>same(t,{x,y}));if(found.length!==1||found[0].textContent!==String(v))fail(code,x+','+y);};
 if(rects.length!==n*m||texts.length!==n*m+m+(matrix?n:0))fail('CELL_COUNT','geometry or label count');
 for(let j=0;j<m;j++)checkText(matrix?58+j*48:39+(j%5)*60,matrix?15:20+Math.floor(j/5)*76,j,'CELL_COLUMN_INDEX');
 for(let i=0;i<n;i++){
  if(matrix)checkText(14,58+i*48,i,'CELL_ROW_INDEX');
  for(let j=0;j<m;j++){
   const id=matrix?i+':'+j:String(j),x=matrix?34+j*48:12+(j%5)*60,y=matrix?34+i*48:34+Math.floor(j/5)*76,w=matrix?45:54,h=matrix?45:40,on=highlights.has(id);
   const matches=rects.filter(e=>same(e,{x,y,width:w,height:h}));
   if(matches.length!==1)fail('CELL_GEOMETRY',id);
   else if(!same(matches[0],{fill:on?'#f3e2da':'#ffffff',stroke:on?'#bf4520':'#4f5d75','stroke-width':on?2:1.4}))fail('CELL_HIGHLIGHT',id);
   checkText(x+w/2,y+h/2,rows[i][j],'CELL_VALUE');
   nodes.push({id,value:rows[i][j]});ordered.push(id);if(on)labels.push('highlight:'+id);
  }
 }
 if(highlights.size!==labels.length)fail('CELL_HIGHLIGHT_SOURCE','Unknown highlighted cell');
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:matrix?'matrix':'array',nodes,edges:[],ordered,labels:['rows:'+n,'columns:'+m,...labels]},errors};
}
/* Legacy recursion call trace: validate frame positions, direction and return visibility. */
function legacyCallTrace(svg,model){
 if(!svg?.matches('svg[data-edd-style="gallery"]')||!Array.isArray(model?.calls))return {status:'UNAVAILABLE',model:null,errors:[]};
 const calls=model.calls,returns=model.returns_by_frame,show=Array.isArray(returns),n=calls.length,errors=[],nodes=[],edges=[],ordered=[],labels=[];
 const fail=(code,detail)=>errors.push({code,detail});
 if(!n||(!show&&returns!==null)||(show&&returns.length!==n))return {status:'FAIL',model:null,errors:[{code:'TRACE_SOURCE',detail:'Invalid call/return model'}]};
 const direct=t=>[...svg.children].filter(e=>e.localName===t&&!e.hasAttribute('data-gg-artboard'));
 const rects=direct('rect'),texts=direct('text'),lines=direct('line'),arrows=direct('polygon');
 const num=(e,k)=>e?.hasAttribute(k)?Number(e.getAttribute(k)):NaN;
 const same=(e,a)=>!!e&&Object.entries(a).every(([k,v])=>typeof v==='number'?Math.abs(num(e,k)-v)<.01:e.getAttribute(k)===v);
 const check=(list,a,code)=>{const found=list.filter(e=>same(e,a));if(found.length!==1)fail(code,JSON.stringify(a));return found[0];};
 const label=(x,y,v)=>{const t=check(texts,{x,y},'TRACE_LABEL_POSITION');if(t?.textContent!==String(v))fail('TRACE_LABEL_VALUE',String(v));};
 const cx=show?112:160,columns=show?2:1;
 if(rects.length!==n*columns||texts.length!==(n+1)*columns||lines.length!==(n-1)*columns||arrows.length!==lines.length)fail('TRACE_ELEMENT_COUNT','Call/return visibility or count');
 if(svg.getAttribute('viewBox')!=='0 0 320 '+(48+46*n))fail('TRACE_BOUNDS',svg.getAttribute('viewBox'));
 label(cx,15,show?'CALL':'CALL ORDER');if(show)label(256,15,'RETURN');
 function arrow(x,start,end,reverse){
  const l=check(lines,{x1:x,y1:start,x2:x,y2:end},'TRACE_EDGE_DIRECTION');
  if(reverse?l?.getAttribute('stroke-dasharray')!=='5 4':l?.hasAttribute('stroke-dasharray'))fail('TRACE_EDGE_STYLE',String(x));
  const want=[x,end,x+(reverse?-3.5:3.5),end+(reverse?7:-7),x+(reverse?3.5:-3.5),end+(reverse?7:-7)];
  const match=arrows.filter(p=>{const a=(p.getAttribute('points')||'').trim().split(/[ ,]+/).map(Number);return a.length===6&&a.every((v,i)=>Math.abs(v-want[i])<.01);});
  if(match.length!==1)fail('TRACE_ARROWHEAD',x+','+end);
 }
 for(let i=0;i<n;i++){
  const y=30+46*i,id=String(i),base=i===n-1;
  check(rects,{x:cx-74,y,width:148,height:32,fill:base?'#f3e2da':'#ffffff',stroke:base?'#bf4520':'#4f5d75'},'TRACE_FRAME');
  label(cx,y+16,calls[i]);nodes.push({id,value:calls[i]});ordered.push(id);
  if(show){check(rects,{x:218,y,width:76,height:32},'TRACE_RETURN_FRAME');label(256,y+16,returns[i]);nodes.push({id:'return:'+id,value:returns[i]});edges.push({from:id,to:'return:'+id,role:'return-value'});}
  if(!base){arrow(cx,y+32,y+46,false);edges.push({from:id,to:String(i+1),role:'call'});if(show){arrow(256,y+46,y+32,true);edges.push({from:'return:'+String(i+1),to:'return:'+id,role:'return'});}}
 }
 labels.push(show?'returns:visible':'returns:omitted');
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:'call-trace',nodes,edges,ordered,labels},errors};
}
// Scatter audit: reconstruct values from visible tick text and circle geometry.
function scatter(svg,expected){
 const errors=[],fail=(code,detail)=>errors.push({code,detail});
 const near=(a,b,t=0.001)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=t;
 const num=(e,k)=>e?.hasAttribute(k)?Number(e.getAttribute(k)):NaN;
 const texts=[...svg.querySelectorAll('text')];
 const ticks=(axis)=>texts.filter(e=>axis==='x'?near(num(e,'y'),387):near(num(e,'x'),50)).map(e=>({v:Number(e.textContent),p:num(e,axis==='x'?'x':'y')-(axis==='y'?4:0),text:e.textContent})).sort((a,b)=>a.v-b.v);
 const xs=ticks('x'),ys=ticks('y');
 function scale(a,start,end){
  if(a.length<2||a.some(t=>!t.text.trim()||!Number.isFinite(t.v)||!Number.isFinite(t.p)))return null;
  const lo=a[0].v,hi=a.at(-1).v;
  if(!(hi>lo)||!near(a[0].p,start)||!near(a.at(-1).p,end))return null;
  const step=a[1].v-lo;
  if(!(step>0)||a.some((t,i)=>!near(t.v,lo+i*step,Math.max(Math.abs(step)*1e-8,Number.EPSILON*Math.abs(hi)*4))||!near(t.p,start+(t.v-lo)/(hi-lo)*(end-start))))return null;
  return {value:p=>lo+(p-start)/(end-start)*(hi-lo),pixel:v=>start+(v-lo)/(hi-lo)*(end-start),lo,hi};
 }
 const X=scale(xs,90,700),Y=scale(ys,365,40);
 if(!X||!Y)fail('SCATTER_AXIS','Missing or inconsistent visible scale');
 if(!expected||!Array.isArray(expected.points)||expected.points.length<2||expected.points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))throw Error('Independent expected scatter data required');
 const points=expected.points,marks=[...svg.querySelectorAll('circle[data-point]')],nodes=[],ordered=[];
 if(marks.length!==points.length||svg.querySelectorAll('circle:not(defs circle)').length!==points.length)fail('SCATTER_COUNT','Point inventory');
 marks.forEach((e,i)=>{
  const x=num(e,'cx'),y=num(e,'cy'),p=points[i];
  if(e.getAttribute('data-point')!==String(i)||!p||!X||!Y||!near(x,X.pixel(p[0]))||!near(y,Y.pixel(p[1]))||x<89.999||x>700.001||y<39.999||y>365.001||!(num(e,'r')>0)||e.hasAttribute('transform'))fail('SCATTER_POINT',String(i));
  if(p&&X&&Y){nodes.push({id:String(i)+':x',value:X.value(x)},{id:String(i)+':y',value:Y.value(y)});ordered.push(String(i)+':x',String(i)+':y');}
 });
 for(const [y,want] of [[415,expected.xLabel||'x'],[24,expected.yLabel||'y']]){
  const matches=texts.filter(e=>near(num(e,'y'),y)&&near(num(e,'x'),395));
  if(matches.length!==1||matches[0].textContent!==want)fail('SCATTER_LABEL',want);
 }
 // Pairwise centered sums computed independently of renderer regression function.
 let xx=0,yy=0,xy=0;
 for(let i=0;i<points.length;i++)for(let j=0;j<i;j++){const dx=points[i][0]-points[j][0],dy=points[i][1]-points[j][1];xx+=dx*dx;yy+=dy*dy;xy+=dx*dy;}
 const slope=xy/xx,mx=points.reduce((s,p)=>s+p[0],0)/points.length,my=points.reduce((s,p)=>s+p[1],0)/points.length;
 const r=yy===0?null:Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy)));
 const trend=[...svg.querySelectorAll('path[stroke-width="2"]:not(defs path)')],rlabels=texts.filter(e=>near(num(e,'y'),442));
 if(expected.trend===false){if(trend.length||rlabels.length)fail('SCATTER_UNEXPECTED_TREND','Trend disabled');}
 else{
  const want='r = '+(r===null?'undefined':String(Number(r.toPrecision(5))));
  if(rlabels.length!==1||rlabels[0].textContent!==want)fail('SCATTER_CORRELATION',want);
  if(trend.length!==1||!X||!Y||!Number.isFinite(slope))fail('SCATTER_TREND','Missing trend');
  else try{const e=trend[0],a=e.getPointAtLength(0),b=e.getPointAtLength(e.getTotalLength());if(e.hasAttribute('transform')||!near(a.x,90)||!near(b.x,700)||!near(a.y,Y.pixel(my+slope*(X.lo-mx)))||!near(b.y,Y.pixel(my+slope*(X.hi-mx))))fail('SCATTER_TREND','Regression endpoints');}catch(e){fail('SCATTER_TREND',e.message);}
 }
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:'scatter',nodes,edges:[],ordered,labels:[expected.xLabel||'x',expected.yLabel||'y']},errors};
}
// Independently check bar chart values against visible labels, heights and baseline.
function barChart(svg,expected){
 const errors=[],fail=(code,detail)=>errors.push({code,detail});
 if(!Array.isArray(expected?.items)||!expected.items.length||expected.items.some(i=>typeof i.label!=='string'||!Number.isFinite(i.value)||i.value<0))throw Error('Independent expected bar data required');
 const items=expected.items,near=(a,b,t=.001)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=t;
 const num=(e,k)=>e?.hasAttribute(k)?Number(e.getAttribute(k)):NaN;
 const texts=[...svg.querySelectorAll('text')],bars=[...svg.querySelectorAll('rect:not(defs rect)')].filter(e=>e.getAttribute('width')!=='100%'||e.getAttribute('height')!=='100%');
 const vb=svg.viewBox.baseVal,w=(vb.width-120)/items.length,max=Math.max(1,...items.map(i=>i.value));
 if(!near(vb.height,400)||!near(vb.x,0)||!near(vb.y,0)||!(w>0))fail('BAR_BOUNDS','Invalid plot domain');
 if(bars.length!==items.length)fail('BAR_COUNT','Bar inventory');
 const nodes=[],ordered=[],labels=[];
 for(const [i,item] of items.entries()){
  const b=bars[i],x=80+i*w,center=x+w/2,height=item.value/max*285;
  if(!b||!near(num(b,'x'),x+w*.2)||!near(num(b,'width'),w*.6)||!near(num(b,'height'),height)||!near(num(b,'y')+num(b,'height'),320)||b.hasAttribute('transform'))fail('BAR_GEOMETRY',String(i));
  const category=texts.filter(e=>near(num(e,'x'),center)&&near(num(e,'y'),345));
  if(category.length!==1||category[0].textContent!==item.label)fail('BAR_CATEGORY',String(i));
  const values=texts.filter(e=>near(num(e,'x'),center)&&near(num(e,'y'),311-height));
  if(values.length!==1||values[0].textContent!==String(item.value))fail('BAR_VALUE',String(i));
  nodes.push({id:String(i),value:num(b,'height')/285*max,label:category[0]?.textContent??''});ordered.push(String(i));labels.push(item.label);
 }
 const ticks=texts.filter(e=>near(num(e,'x'),33));
 if(ticks.length!==5)fail('BAR_SCALE','Tick count');
 for(let j=0;j<=4;j++){
  const pos=324-285*j/4,want=String(Number((max*j/4).toPrecision(4))),matches=ticks.filter(e=>near(num(e,'y'),pos));
  if(matches.length!==1||matches[0].textContent!==want)fail('BAR_SCALE',String(j));
 }
 if(texts.length!==5+2*items.length)fail('BAR_LABEL_COUNT','Unexpected visible labels');
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:'bar-chart',nodes,edges:[],ordered,labels},errors};
}
// Audit visible UML class boxes, compartment content, and inheritance endpoints.
function uml(svg,expected){
 const errors=[],fail=(code,detail)=>errors.push({code,detail});
 if(!Array.isArray(expected?.classes)||!expected.classes.length)throw Error('Independent UML model required');
 const near=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<.01;
 const num=(e,k)=>e?.hasAttribute(k)?Number(e.getAttribute(k)):NaN;
 const rects=[...svg.querySelectorAll('rect:not(defs rect)')].filter(e=>e.getAttribute('width')!=='100%'||e.getAttribute('height')!=='100%');
 const boxes=rects.filter(e=>e.getAttribute('rx')==='5'),texts=[...svg.querySelectorAll('text')],paths=[...svg.querySelectorAll('path:not(defs path)')];
 const positions=new Map(),used=new Set(),usedPaths=new Set(),nodes=[],edges=[];
 if(boxes.length!==expected.classes.length||rects.length!==2*expected.classes.length)fail('UML_COUNT','Class boxes');
 function endpoints(p){try{return [p.getPointAtLength(0),p.getPointAtLength(p.getTotalLength())];}catch{return [{x:NaN,y:NaN},{x:NaN,y:NaN}];}}
 function divider(x,y,w){return paths.find(p=>{const [a,b]=endpoints(p);return !usedPaths.has(p)&&!p.hasAttribute('transform')&&near(a.x,x)&&near(a.y,y)&&near(b.x,x+w)&&near(b.y,y);});}
 for(const c of expected.classes){
  const match=boxes.filter(b=>texts.some(t=>t.textContent===c.name&&near(num(t,'x'),num(b,'x')+num(b,'width')/2)&&near(num(t,'y'),num(b,'y')+25)));
  if(match.length!==1){fail('UML_CLASS',c.name);continue;}
  const b=match[0],x=num(b,'x'),y=num(b,'y'),w=num(b,'width'),h=num(b,'height'),cx=x+w/2;
  const split=y+40+Math.max(1,c.fields.length)*26+12;
  if(b.hasAttribute('transform')||!near(h,40+Math.max(1,c.fields.length)*26+12+Math.max(1,c.methods.length)*26+12))fail('UML_COMPARTMENT',c.name);
  const header=rects.filter(r=>near(num(r,'x'),x+1)&&near(num(r,'y'),y+1)&&near(num(r,'width'),w-2)&&near(num(r,'height'),38));
  if(header.length!==1)fail('UML_HEADER',c.name);
  for(const dy of [y+40,split]){const p=divider(x,dy,w);if(!p)fail('UML_COMPARTMENT',c.name);else usedPaths.add(p);}
  const check=(value,ty,code)=>{const matches=texts.filter(t=>near(num(t,'x'),cx)&&near(num(t,'y'),ty));if(matches.length!==1||matches[0].textContent!==value||used.has(matches[0]))fail(code,c.name+': '+value);else used.add(matches[0]);};
  check(c.name,y+25,'UML_CLASS');
  c.fields.forEach((v,i)=>check(v,y+62+i*26,'UML_FIELD'));
  c.methods.forEach((v,i)=>check(v,split+22+i*26,'UML_METHOD'));
  positions.set(c.name,{x:cx,y,bottom:y+h});nodes.push({id:c.name,value:c.name});
 }
 for(const r of expected.relations??[]){
  const a=positions.get(r.child),b=positions.get(r.parent);
  if(!a||!b||a.y<=b.bottom){fail('UML_INHERITANCE',r.child);continue;}
  const connector=paths.find(p=>{const [s,e]=endpoints(p);return !usedPaths.has(p)&&!p.hasAttribute('transform')&&near(s.x,a.x)&&near(s.y,a.y)&&near(e.x,b.x)&&near(e.y,b.bottom+16);});
  const arrow=paths.find(p=>!usedPaths.has(p)&&p.getAttribute('d')==='M'+b.x+' '+b.bottom+' l-10 16 h20 Z'&&p.getAttribute('fill')==='white'&&!p.hasAttribute('transform'));
  if(!connector||!arrow)fail('UML_INHERITANCE',r.child+' → '+r.parent);
  if(connector)usedPaths.add(connector);if(arrow)usedPaths.add(arrow);
  edges.push({from:r.child,to:r.parent,role:'inherits'});
 }
 if(used.size!==texts.length)fail('UML_LABEL_COUNT','Unexpected visible labels');
 if(usedPaths.size!==paths.length)fail('UML_EDGE_COUNT','Unexpected paths');
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:'uml',nodes,edges},errors};
}
// Validate flowchart against an independently provided graph and visible SVG geometry.
function flowchart(svg,expected){
 const errors=[],fail=(code,detail)=>errors.push({code,detail});
 if(!Array.isArray(expected?.nodes)||!expected.nodes.length||!Array.isArray(expected.edges))throw Error('Independent expected flowchart required');
 const near=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<.01;
 const num=(e,k)=>e?.hasAttribute(k)?Number(e.getAttribute(k)):NaN;
 const nodes=expected.nodes,edges=expected.edges,map=new Map(nodes.map(n=>[n.id,n]));
 const maxCol=Math.max(...nodes.map(n=>n.col)),maxRow=Math.max(...nodes.map(n=>n.row)),vb=svg.viewBox.baseVal,w=(vb.width-100-76*maxCol)/(1+maxCol);
 const cx=n=>50+w/2+n.col*(w+76),cy=n=>60+n.row*136;
 if(!(w>=160)||!near(vb.height,120+maxRow*136)||!near(vb.x,0)||!near(vb.y,0))fail('FLOW_BOUNDS','Invalid diagram bounds');
 const rects=[...svg.querySelectorAll('rect:not(defs rect)')].filter(e=>e.getAttribute('width')!=='100%'||e.getAttribute('height')!=='100%');
 const paths=[...svg.querySelectorAll('path:not(defs path)')],connectors=paths.filter(p=>p.hasAttribute('marker-end')),shapes=paths.filter(p=>!p.hasAttribute('marker-end'));
 const texts=[...svg.querySelectorAll('text')],usedText=new Set(),usedShapes=new Set(),usedEdges=new Set(),resultNodes=[],resultEdges=[];
 function textAt(x,y,value,code){const t=texts.find(e=>!usedText.has(e)&&near(num(e,'x'),x)&&near(num(e,'y'),y)&&e.textContent===value&&!e.hasAttribute('transform'));if(!t)fail(code,value);else usedText.add(t);}
 function polygon(p,points){
  if(p.hasAttribute('transform'))return false;
  try{let at=0;const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);for(let i=0;i<=points.length;i++){const a=points[i%points.length];if(i)at+=dist(points[i-1],a);const q=p.getPointAtLength(at);if(!near(q.x,a[0])||!near(q.y,a[1]))return false;}return near(p.getTotalLength(),at)&&/z\s*$/i.test(p.getAttribute('d')||'');}catch{return false;}
 }
 for(const n of nodes){
  const x=cx(n),y=cy(n);let shape;
  if(n.kind==='decision'||n.kind==='io'){
   const pts=n.kind==='decision'?[[x,y-38],[x+w/2,y],[x,y+38],[x-w/2,y]]:[[x-w/2+20,y-38],[x+w/2,y-38],[x+w/2-20,y+38],[x-w/2,y+38]];
   shape=shapes.find(p=>!usedShapes.has(p)&&polygon(p,pts));
  }else shape=rects.find(e=>!usedShapes.has(e)&&!e.hasAttribute('transform')&&near(num(e,'x'),x-w/2)&&near(num(e,'y'),y-38)&&near(num(e,'width'),w)&&near(num(e,'height'),76)&&near(num(e,'rx'),n.kind==='process'?5:38));
  if(!shape)fail('FLOW_NODE_SHAPE',n.id);else usedShapes.add(shape);
  textAt(x,y+5,n.label,'FLOW_NODE_LABEL');
  resultNodes.push({id:n.id,value:n.label,label:n.kind});
 }
 for(const e of edges){
  const a=map.get(e.from),b=map.get(e.to);
  if(!a||!b){fail('FLOW_EDGE',String(e.from));continue;}
  const x=cx(a),y=cy(a),X=cx(b),Y=cy(b),horizontal=a.row===b.row,sign=Math.sign(horizontal?X-x:Y-y),rail=y+sign*68;
  const start=horizontal?[x+sign*w/2,y]:[x,y+sign*38],end=horizontal?[X-sign*(w/2+5),Y]:[X,Y-sign*43];
  const path=connectors.find(p=>{if(usedEdges.has(p)||p.hasAttribute('transform'))return false;try{const s=p.getPointAtLength(0),t=p.getPointAtLength(p.getTotalLength());const id=p.getAttribute('marker-end')?.match(/^url\(#(.+)\)$/)?.[1],marker=[...svg.querySelectorAll('marker')].find(m=>m.id===id);return marker?.getAttribute('orient')==='auto'&&near(s.x,start[0])&&near(s.y,start[1])&&near(t.x,end[0])&&near(t.y,end[1]);}catch{return false;}});
  if(!path)fail('FLOW_EDGE',e.from+' → '+e.to);else usedEdges.add(path);
  if(e.label)textAt((x+X)/2,horizontal?y-10:rail-9,e.label,'FLOW_EDGE_LABEL');
  resultEdges.push({from:e.from,to:e.to,role:'flow',label:e.label??''});
 }
 if(usedShapes.size!==rects.length+shapes.length)fail('FLOW_NODE_COUNT','Unexpected shapes');
 if(usedEdges.size!==connectors.length)fail('FLOW_EDGE_COUNT','Unexpected connections');
 if(usedText.size!==texts.length)fail('FLOW_LABEL_COUNT','Unexpected text');
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:'flowchart',nodes:resultNodes,edges:resultEdges},errors};
}
// Trace worksheet: audit visible cells and blanks against independently supplied prompts.
function traceTable(svg,expected){
 const errors=[],fail=(code,detail)=>errors.push({code,detail});
 if(!Array.isArray(expected?.columns)||!expected.columns.length||!Array.isArray(expected.rows)||!expected.rows.length||expected.rows.some(r=>!Array.isArray(r)||r.length!==expected.columns.length))throw Error('Independent trace worksheet required');
 const cols=expected.columns,rows=expected.rows,near=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<.01;
 const num=(e,k)=>e?.hasAttribute(k)?Number(e.getAttribute(k)):NaN;
 const rects=[...svg.querySelectorAll('rect:not(defs rect)')].filter(e=>e.getAttribute('width')!=='100%'||e.getAttribute('height')!=='100%');
 const texts=[...svg.querySelectorAll('text')],blanks=rects.filter(e=>e.hasAttribute('data-worksheet-blank')),cells=rects.filter(e=>!e.hasAttribute('data-worksheet-blank'));
 const headers=cells.filter(e=>near(num(e,'y'),16)).sort((a,b)=>num(a,'x')-num(b,'x'));
 const usedCells=new Set(),usedBlanks=new Set(),usedTexts=new Set(),nodes=[],ordered=[],labels=[],widths=[];
 if(headers.length!==cols.length||cells.length!==cols.length*(rows.length+1))fail('TRACE_CELL_COUNT','Grid inventory');
 function checkText(x,y,value,code){const matches=texts.filter(t=>near(num(t,'x'),x)&&near(num(t,'y'),y));if(matches.length!==1||matches[0].textContent!==value||matches[0].hasAttribute('transform')||usedTexts.has(matches[0]))fail(code,value);else usedTexts.add(matches[0]);}
 let x=16;
 for(let i=0;i<cols.length;i++){
  const cell=headers[i],w=num(cell,'width');
  if(!cell||!near(num(cell,'x'),x)||!(w>=130)||!near(num(cell,'height'),48)||cell.hasAttribute('transform'))fail('TRACE_GRID','Header '+i);
  widths.push(w);if(cell)usedCells.add(cell);checkText(x+w/2,45,cols[i],'TRACE_HEADER');labels.push(cols[i]);x+=w;
 }
 const vb=svg.viewBox.baseVal;if(!near(vb.width,x+16)||!near(vb.height,32+48*(rows.length+1))||!near(vb.x,0)||!near(vb.y,0))fail('TRACE_BOUNDS','ViewBox');
 for(const [j,row] of rows.entries()){
  let x=16;const y=64+j*48;
  for(const [i,value] of row.entries()){
   const w=widths[i],id=j+':'+i;
   const matches=cells.filter(e=>near(num(e,'x'),x)&&near(num(e,'y'),y));
   if(matches.length!==1||!near(num(matches[0],'width'),w)||!near(num(matches[0],'height'),48)||matches[0].getAttribute('fill')!=='white'||matches[0].hasAttribute('transform')||usedCells.has(matches[0]))fail('TRACE_GRID',id);else usedCells.add(matches[0]);
   const blank=blanks.filter(e=>near(num(e,'x'),x+12)&&near(num(e,'y'),y+10));
   if(value===null){
    if(blank.length!==1||!near(num(blank[0],'width'),w-24)||!near(num(blank[0],'height'),28)||blank[0].getAttribute('fill')!=='none'||blank[0].getAttribute('data-worksheet-blank')!=='true'||blank[0].getAttribute('stroke-dasharray')!=='4 3'||blank[0].hasAttribute('transform'))fail('TRACE_BLANK',id);else usedBlanks.add(blank[0]);
    if(texts.some(t=>num(t,'x')>=x&&num(t,'x')<x+w&&num(t,'y')>=y&&num(t,'y')<y+48))fail('TRACE_ANSWER_LEAK',id);
   }else{if(blank.length)fail('TRACE_UNEXPECTED_BLANK',id);checkText(x+w/2,y+29,value,'TRACE_VALUE');}
   nodes.push({id,value});ordered.push(id);x+=w;
  }
 }
 if(usedCells.size!==cells.length||usedBlanks.size!==blanks.length)fail('TRACE_CELL_COUNT','Unassociated cell or blank');
 if(usedTexts.size!==texts.length)fail('TRACE_LABEL_COUNT','Unexpected text');
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:'trace-table',nodes,edges:[],ordered,labels},errors};
}
// Audit the actual component's stack and status against independent execution snapshots.
function recursionChain(component,expected){
 const errors=[],fail=(code,detail)=>errors.push({code,detail});
 if(!Array.isArray(expected?.stack)||typeof expected.label!=='string'||!Number.isInteger(expected.step)||!Number.isInteger(expected.total)||expected.step<0||expected.step>=expected.total)throw Error('Independent recursion snapshot required');
 const root=component.shadowRoot,svg=root?.querySelector('svg');
 if(!svg||component.getAttribute('data-ready')!=='true')return {status:'FAIL',model:null,errors:[{code:'RECURSION_CHAIN_INIT',detail:'Missing ready stack'}]};
 if(svg.getAttribute('data-semantic-kind')!=='stack')fail('RECURSION_CHAIN_KIND','Expected stack');
 const extracted=sequence(svg,'stack');
 if(extracted.status!=='EXTRACTED')errors.push(...extracted.errors);
 const values=extracted.model?.nodes.map(n=>n.value);
 if(!values||JSON.stringify(values)!==JSON.stringify(expected.stack))fail('RECURSION_CHAIN_STACK','Call order or argument mismatch');
 const status=root.querySelector('output');
 if(status?.textContent!==(expected.step+1)+' / '+expected.total+' — '+expected.label)fail('RECURSION_CHAIN_STATUS','Call, base case or return mismatch');
 const buttons=root.querySelectorAll('.controls button');
 if(buttons.length!==3||buttons[0].disabled!==(expected.step===0)||buttons[1].disabled!==(expected.step===expected.total-1)||buttons[2].disabled!==(expected.step===0)||root.querySelector('.controls')?.hidden)fail('RECURSION_CHAIN_CONTROLS','Invalid execution navigation');
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:extracted.model,errors};
}
function extract(svg){
 if(!svg||svg.localName!=='svg')throw Error('Expected rendered SVG');
 const kind=svg.getAttribute('data-semantic-kind');
 if(kind==='binary-tree')return binaryTree(svg);
 if(kind==='multi-queue')return multiQueue(svg);
 if(kind==='recursion-tree')return recursionTree(svg);
 if(kind==='automata')return automata(svg);
 if(kind==='probability-tree')return probabilityTree(svg);
 if(['array','queue','stack','linked'].includes(kind))return sequence(svg,kind);
 const nodes=[],edges=[],references=Object.create(null),errors=[];
 const fail=(code,detail)=>errors.push({code,detail});
 const groups=[...svg.querySelectorAll('g[data-node-id]')];
 if(!groups.length&&!svg.querySelector('[data-reference-name]'))return {status:'UNAVAILABLE',model:null,errors:[]};
 const ids=new Set(),next=new Map();
 for(const g of groups){
  const id=g.getAttribute('data-node-id');
  if(!id||ids.has(id)){fail('NODE_ID',id);continue;}ids.add(id);
  if(!g.hasAttribute('data-node-value')||!g.hasAttribute('data-node-next')){fail('METADATA_MISSING',id);continue;}
  try{
   const value=JSON.parse(g.getAttribute('data-node-value')),target=JSON.parse(g.getAttribute('data-node-next'));
   if(!['number','string','boolean'].includes(typeof value)||(typeof value==='number'&&!Number.isFinite(value)))throw Error('Invalid value');
   if(target!==null&&typeof target!=='string')throw Error('Invalid target');
   nodes.push({id,value});next.set(id,target);
   const labels=g.querySelectorAll('text[data-semantic-value="true"]');
   if(labels.length!==1||labels[0].textContent!==String(value))fail('VISIBLE_VALUE_MISMATCH',id);
   if(target===null&&!Array.from(g.querySelectorAll('text')).some(t=>t.textContent==='∅'))fail('NULL_LABEL_MISSING',id);
  }catch(e){fail('INVALID_NODE_METADATA',id+': '+e.message);}
 }
 for(const p of svg.querySelectorAll('[data-next-from],[data-next-to]')){
  const from=p.getAttribute('data-next-from'),to=p.getAttribute('data-next-to');
  if(p.localName!=='path'||!ids.has(from)||!ids.has(to)||p.getAttribute('data-edge-role')!=='next'||!p.getAttribute('marker-end'))fail('INVALID_POINTER',String(from)+' → '+String(to));
  edges.push({from,to,role:'next'});
 }
 for(const [id,target] of next){
  const out=edges.filter(e=>e.from===id);
  if(target===null?out.length!==0:out.length!==1||out[0].to!==target)fail('POINTER_MISMATCH',id);
 }
 for(const g of svg.querySelectorAll('[data-reference-name]')){
  const name=g.getAttribute('data-reference-name');
  if(!name||Object.hasOwn(references,name)||!g.hasAttribute('data-reference-target')){fail('INVALID_REFERENCE',name);continue;}
  try{
   const target=JSON.parse(g.getAttribute('data-reference-target'));
   if(target!==null&&!ids.has(target))throw Error('Unknown target');
   references[name]=target;
   const label=g.querySelector('text'),paths=g.querySelectorAll('path[marker-end]');
   if(label?.textContent!==name+(target===null?' = null':'')||paths.length!==(target===null?0:1))fail('REFERENCE_RENDER_MISMATCH',name);
  }catch(e){fail('INVALID_REFERENCE',name+': '+e.message);}
 }
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:'linked-graph',nodes,edges,references},errors};
}

function newEducational(svg,expected,type){
 const errors=[],fail=(code,detail)=>errors.push({code,detail}),groups=s=>[...svg.querySelectorAll(s)],attr=(e,k)=>e?.getAttribute(k),num=(e,k)=>Number(attr(e,k)),eq=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<.5;
 const center=g=>{const r=g?.querySelector('rect');return r?[num(r,'x')+num(r,'width')/2,num(r,'y')+num(r,'height')/2]:[NaN,NaN]};
 const text=g=>g?.querySelector('text')?.textContent;
 const check=(condition,code,detail)=>{if(!condition)fail(code,detail)};
 if(attr(svg,'data-semantic-kind')!==type)fail('NEW_KIND',type);
 if(type==='sequence'){
  const ps=expected.participants,ms=expected.messages,step=expected.step??ms?.length-1;
  if(!Array.isArray(ps)||!Array.isArray(ms)||!Number.isInteger(step)||step<0||step>=ms.length)throw Error('Independent sequence model required');
  const pg=groups('[data-participant]'),mg=groups('[data-message-index]'),centers=new Map();
  check(pg.length===ps.length&&mg.length===step+1&&num(svg,'data-step')===step,'SEQUENCE_MESSAGE_COUNT',type);
  pg.forEach((g,i)=>{const p=ps[i];check(attr(g,'data-participant')===p&&text(g)===p,'PARTICIPANT_LABEL',i);centers.set(p,center(g)[0])});
  let last=-Infinity;
  mg.forEach((g,i)=>{const m=ms[i],p=g.querySelector('path');if(!m||!p){fail('MESSAGE_MISSING',i);return;}
   check(num(g,'data-message-index')===i&&attr(g,'data-message-from')===m.from&&attr(g,'data-message-to')===m.to&&attr(g,'data-message-kind')===m.kind&&text(g)===m.label,'MESSAGE_VALUE',i);
   check(!!attr(p,'marker-end')&&!!attr(p,'stroke-dasharray')===(m.kind==='return'),'MESSAGE_STYLE',i);
   const a=p.getPointAtLength(0),b=p.getPointAtLength(p.getTotalLength()),sg=Math.sign(centers.get(m.to)-centers.get(m.from));
   check(eq(a.x,centers.get(m.from)+sg*3)&&eq(b.x,centers.get(m.to)-sg*6)&&eq(a.y,b.y)&&a.y>last,'MESSAGE_DIRECTION',i);last=a.y;
  });
 }else if(type==='layers'){
  const ls=expected.layers,step=expected.step??ls?.length-1;
  if(!Array.isArray(ls)||!Number.isInteger(step)||step<0||step>=ls.length)throw Error('Independent layers model required');
  const gs=groups('[data-layer-index]');check(gs.length===step+1&&num(svg,'data-step')===step,'LAYER_COUNT',type);
  gs.forEach((g,i)=>{const l=ls[i],lines=[...g.querySelectorAll('[data-layer-line]')];
   check(!!l&&num(g,'data-layer-index')===i&&attr(g,'data-layer-title')===l.title&&text(g)===(i+1)+'. '+l.title,'LAYER_TITLE',i);
   check(!!l&&lines.length===l.lines.length&&lines.every((e,j)=>num(e,'data-layer-line')===j&&e.textContent===l.lines[j]),'LAYER_LINES',i);
  });
 }else if(type==='heatmap'){
  const {rows,columns,values}=expected;
  if(!Array.isArray(rows)||!Array.isArray(columns)||!Array.isArray(values)||values.length!==rows.length||values.some(v=>v.length!==columns.length))throw Error('Independent heatmap model required');
  const min=expected.min??Math.min(...values.flat()),max=expected.max??Math.max(...values.flat()),palette=['#f5f5f5','#e5edf8','#c8d9ef','#f6ded3','#edb59f'];
  const rowLabels=groups('[data-heatmap-row]'),colLabels=groups('[data-heatmap-column]'),cells=groups('[data-cell-value]');
  check(num(svg,'data-min')===min&&num(svg,'data-max')===max,'HEATMAP_RANGE',type);
  check(rowLabels.length===rows.length&&rowLabels.every((e,i)=>num(e,'data-heatmap-row')===i&&e.textContent===rows[i]),'HEATMAP_ROW_LABELS',type);
  check(colLabels.length===columns.length&&colLabels.every((e,i)=>num(e,'data-heatmap-column')===i&&e.textContent===columns[i]),'HEATMAP_COLUMN_LABELS',type);
  check(cells.length===rows.length*columns.length,'HEATMAP_CELL_COUNT',type);
  cells.forEach((g,k)=>{const i=Math.floor(k/columns.length),j=k%columns.length,v=values[i]?.[j],c=center(g),b=min===max?2:Math.min(4,Math.floor(5*(v-min)/(max-min)));
   check(num(g,'data-cell-row')===i&&num(g,'data-cell-column')===j&&num(g,'data-cell-value')===v&&text(g)===String(v),'HEATMAP_VALUE',k);
   check(attr(g.querySelector('rect'),'fill')===palette[b],'HEATMAP_COLOR',k);
   check(eq(c[0],num(colLabels[j],'x')-2)&&eq(c[1],num(rowLabels[i],'y')-2),'HEATMAP_POSITION',k);
  });
 }else if(type==='data-flow'){
  const ns=expected.nodes,es=expected.edges;
  if(!Array.isArray(ns)||!Array.isArray(es))throw Error('Independent data flow model required');
  const gs=groups('[data-flow-node]'),arrows=groups('[data-flow-from]'),map=new Map();
  check(gs.length===ns.length&&arrows.length===es.length,'DATA_FLOW_COUNT',type);
  gs.forEach((g,i)=>{const n=ns[i];if(!n){fail('DATA_FLOW_NODE',i);return;}check(attr(g,'data-flow-node')===n.id&&attr(g,'data-flow-kind')===n.kind&&text(g)===n.label,'DATA_FLOW_NODE',i);map.set(n.id,center(g));});
  for(const n of ns)for(const m of ns){if(n.stage<m.stage)check(map.get(n.id)?.[1]<map.get(m.id)?.[1],'DATA_FLOW_STAGE',n.id);if(n.lane<m.lane)check(map.get(n.id)?.[0]<map.get(m.id)?.[0],'DATA_FLOW_LANE',n.id);}
  const seen=new Set();
  arrows.forEach((g,i)=>{const from=attr(g,'data-flow-from'),to=attr(g,'data-flow-to'),key=from+'\u0000'+to,edge=es.find(e=>e.from===from&&e.to===to),p=g.querySelector('path');
   check(!!edge&&!seen.has(key)&&attr(g,'data-flow-label')===edge?.label&&text(g)===edge?.label&&!!attr(p,'marker-end'),'DATA_FLOW_EDGE',i);seen.add(key);
   if(p&&map.has(from)&&map.has(to)){const a=p.getPointAtLength(0),b=p.getPointAtLength(p.getTotalLength()),u=map.get(from),v=map.get(to);check(eq(a.x,u[0])&&eq(a.y,u[1]+24)&&eq(b.x,v[0])&&eq(b.y,v[1]-29)&&a.y<b.y,'DATA_FLOW_DIRECTION',i);}
  });
 }
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:type},errors};
}

// Explicit coverage registry; unsupported or unreviewed cases fail closed.
const supportedTypes=Object.freeze(['array','queue','stack','linked','linked-graph','binary-tree','multi-queue','recursion-tree','automata','probability-tree','scatter','bar-chart','uml','flowchart','trace-table','recursion','sequence','layers','heatmap','data-flow']);
function validate(type,target,expected){
 if(!supportedTypes.includes(type))return {status:'UNAVAILABLE',model:null,errors:[{code:'SEM_UNSUPPORTED',detail:String(type)}]};
 if(!expected||typeof expected!=='object')return {status:'UNAVAILABLE',model:null,errors:[{code:'SEM_EXPECTED_REQUIRED',detail:type}]};
 try{
  if(type==='recursion')return recursionChain(target,expected);
  const svg=target?.localName==='svg'?target:target?.shadowRoot?.querySelector('svg');
  if(!svg)return {status:'FAIL',model:null,errors:[{code:'SEM_MISSING_SVG',detail:type}]};
  if(['sequence','layers','heatmap','data-flow'].includes(type))return newEducational(svg,expected,type);
  const direct={scatter, 'bar-chart':barChart,uml,flowchart,'trace-table':traceTable};
  if(Object.hasOwn(direct,type))return direct[type](svg,expected);
  const got=extract(svg);
  if(got.status!=='EXTRACTED')return got;
  if(got.model.kind!==type||expected.schema!==1||expected.kind!==type)return {status:'FAIL',model:null,errors:[{code:'SEM_KIND_MISMATCH',detail:type}]};
  const canon=m=>JSON.stringify([m.kind,m.nodes.map(n=>[n.id,n.value,n.label??null]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))),m.edges.map(e=>[e.from,e.to,e.role,e.label??null]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))),Object.entries(m.references??{}).sort(([a],[b])=>a.localeCompare(b)),m.ordered??[],m.labels??[]]);
  if(canon(got.model)!==canon(expected))return {status:'FAIL',model:null,errors:[{code:'SEM_MODEL_MISMATCH',detail:type}]};
  return got;
 }catch(e){return {status:'FAIL',model:null,errors:[{code:'SEM_VALIDATOR_ERROR',detail:String(e.message)}]};}
}

// Recursion bank uses a distinct legacy format, not the linked-list bank template.
function legacyRecursionTree(svg,model){
 if(!svg?.matches('svg[data-edd-style="gallery"]')||!Array.isArray(model?.nodes)||!Array.isArray(model?.edges))return {status:'UNAVAILABLE',model:null,errors:[]};
 const errors=[],fail=(code,detail)=>errors.push({code,detail}),direct=tag=>[...svg.children].filter(e=>e.localName===tag&&!e.hasAttribute('data-gg-artboard'));
 const boxes=direct('rect'),texts=direct('text'),paths=direct('path'),n=model.nodes.length;
 const attr=(e,k)=>Number(e.getAttribute(k)),eq=(a,b)=>Math.abs(a-b)<.01;
 const coords=boxes.map(r=>({x:attr(r,'x')+43,y:attr(r,'y')+18}));
 if(!n||boxes.length!==n||texts.length!==n||paths.length!==model.edges.length||model.edges.length!==n-1)fail('RECURSION_TREE_COUNT','Element count');
 const parents=new Set();
 for(let i=0;i<n;i++){
  const b=boxes[i],c=coords[i];
  if(!b||!c){fail('RECURSION_TREE_NODE',String(i));continue;}
  if(attr(b,'width')!==86||attr(b,'height')!==36||!Number.isFinite(c.x)||!Number.isFinite(c.y)||boxes.filter(r=>eq(attr(r,'x'),c.x-43)&&eq(attr(r,'y'),c.y-18)).length!==1)fail('RECURSION_TREE_BOX',String(i));
  const matches=texts.filter(t=>eq(attr(t,'x'),c.x)&&eq(attr(t,'y'),c.y));
  if(matches.length!==1||matches[0].textContent!==String(model.nodes[i]))fail('RECURSION_TREE_VALUE',String(i));
  if(i===0?b.getAttribute('fill')!=='#f3e2da':b.getAttribute('fill')!=='#ffffff')fail('RECURSION_TREE_FOCUS',String(i));
 }
 const edges=[];
 for(const [a,b] of model.edges){
  const u=coords[a],v=coords[b];
  if(!u||!v||a>=b||parents.has(b)||v.y-u.y!==76){fail('RECURSION_TREE_TOPOLOGY',a+':'+b);continue;}
  parents.add(b);
  const want=[u.x,u.y+18,(u.y+18+v.y-18)/2,v.x,v.y-18];
  const matches=paths.filter(p=>{const m=p.getAttribute('d')?.match(/^M([-\d.]+) ([-\d.]+) V([-\d.]+) H([-\d.]+) V([-\d.]+)$/);return m&&m.slice(1).every((v,i)=>eq(Number(v),want[i]));});
  if(matches.length!==1)fail('RECURSION_TREE_EDGE',a+':'+b);
  edges.push({from:String(a),to:String(b),role:'call'});
 }
 if(parents.size!==n-1)fail('RECURSION_TREE_CONNECTIVITY','Missing parent');
 for(let i=0;i<coords.length;i++)for(let j=i+1;j<coords.length;j++)if(eq(coords[i].y,coords[j].y)&&Math.abs(coords[i].x-coords[j].x)<86)fail('RECURSION_TREE_OVERLAP',i+':'+j);
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:'recursion-tree',nodes:model.nodes.map((value,i)=>({id:String(i),value})),edges,references:{root:'0'}},errors};
}
function legacyRecursionLinked(svg,model){
 if(!svg?.matches('svg[data-edd-style="gallery"]')||!Array.isArray(model?.values))return {status:'UNAVAILABLE',model:null,errors:[]};
 const errors=[],fail=(code,detail)=>errors.push({code,detail}),direct=tag=>[...svg.children].filter(e=>e.localName===tag&&!e.hasAttribute('data-gg-artboard'));
 const values=model.values,n=values.length,boxes=direct('rect'),texts=direct('text'),lines=direct('line'),arrows=direct('polygon');
 const attrs=(e,a)=>!!e&&Object.entries(a).every(([k,v])=>Number(e.getAttribute(k))===v);
 if(!n||boxes.length!==n||texts.length!==n+1||lines.length!==n||arrows.length!==n)fail('RECURSION_LINKED_COUNT','Element count');
 for(let i=0;i<n;i++){
  const x=8+i*62,end=x+60;
  if(!attrs(boxes[i],{x,y:12,width:42,height:38})||!attrs(texts[i],{x:x+21,y:31})||texts[i]?.textContent!==String(values[i]))fail('RECURSION_LINKED_NODE',String(i));
  const points=arrows[i]?.getAttribute('points')?.trim().split(/[ ,]+/).map(Number),want=[end,31,end-7,27.5,end-7,34.5];
  if(!attrs(lines[i],{x1:x+42,y1:31,x2:end,y2:31})||points?.length!==6||!points.every((v,j)=>v===want[j]))fail('RECURSION_LINKED_POINTER',String(i));
 }
 if(texts[n]?.textContent!=='null'||!attrs(texts[n],{x:26+n*62,y:31}))fail('RECURSION_LINKED_NULL','Terminal label');
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:'linked',nodes:values.map((value,i)=>({id:String(i),value})),edges:values.slice(1).map((_,i)=>({from:String(i),to:String(i+1),role:'next'})),ordered:values.map((_,i)=>String(i))},errors};
}

root.EducationalRenderedSemantics=Object.freeze({supportedTypes,validate,extract,scatter,barChart,uml,flowchart,traceTable,recursionChain,complexityGrid,legacyLinked,legacyBinaryTree,legacyRecursionCells,legacyCallTrace,legacyRecursionTree,legacyRecursionLinked});
})(globalThis);
