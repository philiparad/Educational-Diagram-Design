const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const {compareModels}=require('../qa/semantic-compare.js');
(async()=>{const browser=await chromium.launch();try{
 const page=await browser.newPage();await page.setContent('<main></main>');
 for(const name of ['src/visual-foundation.js','src/visual-renderer.js','qa/rendered-semantics.js'])await page.addScriptTag({path:path.resolve(__dirname,'..',name)});
 const coverage=new Map();
 const unified=async(type,expected,selector='main svg')=>{
  const got=await page.locator(selector).evaluate((e,[type,expected])=>EducationalRenderedSemantics.validate(type,e,expected),[type,expected]);
  assert.equal(got.status,'EXTRACTED',JSON.stringify({type,errors:got.errors}));
  coverage.set(type,(coverage.get(type)||0)+1);return got;
 };
 const data={nodes:[{id:'A',value:12,next:'C',row:0,col:0},{id:'B',value:'7',next:'C',row:1,col:0},{id:'C',value:9,next:null,row:0,col:1}],references:{first:'A',second:'B',empty:null}};
 const expected={schema:1,kind:'linked-graph',nodes:[{id:'A',value:12},{id:'B',value:'7'},{id:'C',value:9}],edges:[{from:'A',to:'C',role:'next'},{from:'B',to:'C',role:'next'}],references:{first:'A',second:'B',empty:null}};
 const render=()=>page.evaluate(d=>{document.querySelector('main').innerHTML=EducationalVisualRenderer.render('linked-graph',d)},data);
 const extract=()=>page.evaluate(()=>EducationalRenderedSemantics.extract(document.querySelector('main svg')));
 await render();const result=await extract();assert.equal(result.status,'EXTRACTED',JSON.stringify(result.errors));assert.equal(compareModels(expected,result.model).status,'MODEL_MATCH');await unified('linked-graph',expected);
 for(const [selector,attr,value,code] of [
 ['[data-node-id="A"] text[data-semantic-value]','textContent','13','VISIBLE_VALUE_MISMATCH'],
 ['[data-next-from="A"]','data-next-to','B','POINTER_MISMATCH'],
 ['[data-next-from="B"]','marker-end',null,'INVALID_POINTER'],
 ['[data-node-id="C"]','data-node-next','"A"','POINTER_MISMATCH'],
 ['[data-reference-name="first"]','data-reference-target','"missing"','INVALID_REFERENCE'],
 ['[data-node-id="A"]','data-node-value',null,'METADATA_MISSING']
 ]){
  await render();await page.locator(selector).evaluate((e,[a,v])=>{if(a==='textContent')e.textContent=v;else if(v===null)e.removeAttribute(a);else e.setAttribute(a,v)},[attr,value]);
  const bad=await extract();assert.equal(bad.status,'FAIL');assert.ok(bad.errors.some(e=>e.code===code),JSON.stringify(bad.errors));
 }
 await render();await page.locator('[data-next-from="A"]').evaluate(e=>e.parentNode.append(e.cloneNode(true)));assert.ok((await extract()).errors.some(e=>e.code==='POINTER_MISMATCH'));
 await page.locator('main').evaluate(e=>e.innerHTML='<svg></svg>');assert.equal((await extract()).status,'UNAVAILABLE');
 const renderSequence=(kind,values)=>page.evaluate(([k,v])=>{document.querySelector('main').innerHTML=EducationalVisualRenderer.render(k,v)},[kind,values]);
 for(const kind of ['array','queue','stack','linked']){
  for(const values of [[],[12],[12,'7',true]]){
   await renderSequence(kind,values);
   const got=await extract();assert.equal(got.status,'EXTRACTED',JSON.stringify(got.errors));
   const ordered=values.map((_,i)=>String(i)),nodes=values.map((value,i)=>({id:String(i),value}));
   const references=values.length?(kind==='queue'?{Head:'0',Tail:String(values.length-1)}:kind==='stack'?{Top:'0'}:kind==='linked'?{first:'0'}:{}):{};
   const edges=kind==='linked'?ordered.slice(1).map((to,i)=>({from:String(i),to,role:'next'})):[];
   assert.equal(compareModels({schema:1,kind,nodes,edges,references,ordered},got.model).status,'MODEL_MATCH');await unified(kind,{schema:1,kind,nodes,edges,references,ordered});
  }
 }
 for(const [kind,selector,attr,value,code] of [
 ['array','[data-sequence-index="1"]','data-sequence-index','0','SEQUENCE_ORDER'],
 ['array','[data-sequence-index="1"] text[data-semantic-index]','textContent','[0]','INDEX_LABEL_MISMATCH'],
 ['queue','[data-semantic-reference="Head"]','textContent','Tail','REFERENCE_RENDER_MISMATCH'],
 ['stack','[data-sequence-index="1"] rect','y','0','VISIBLE_ORDER_MISMATCH'],
 ['linked','[data-sequence-from="0"]','data-sequence-to','2','POINTER_MISMATCH'],
 ['linked','[data-semantic-null]','textContent','next = 0','NULL_LABEL_MISMATCH'],
 ['queue','[data-semantic-value="true"]','textContent','99','VISIBLE_VALUE_MISMATCH'],
 ['array','svg','data-sequence-length','4','SEQUENCE_LENGTH']
 ]){
  await renderSequence(kind,[12,'7',true]);
  await page.locator(selector).first().evaluate((e,[a,v])=>{if(a==='textContent')e.textContent=v;else e.setAttribute(a,v)},[attr,value]);
  const bad=await extract();assert.equal(bad.status,'FAIL');assert.ok(bad.errors.some(e=>e.code===code),JSON.stringify(bad.errors));
 }
 await renderSequence('array',[]);await page.locator('[data-semantic-empty]').evaluate(e=>e.remove());assert.ok((await extract()).errors.some(e=>e.code==='EMPTY_MISMATCH'));
 const treeData={value:8,left:{value:'3',right:{value:6}},right:{value:10,right:{value:14}}};
 const renderTree=(data=treeData)=>page.evaluate(d=>{document.querySelector('main').innerHTML=EducationalVisualRenderer.render('binary-tree',d)},data);
 const expectedTree={schema:1,kind:'binary-tree',nodes:[{id:'0',value:8},{id:'1',value:'3'},{id:'2',value:6},{id:'3',value:10},{id:'4',value:14}],edges:[{from:'0',to:'1',role:'left'},{from:'1',to:'2',role:'right'},{from:'0',to:'3',role:'right'},{from:'3',to:'4',role:'right'}],references:{root:'0'},ordered:['1','2','0','3','4']};
 await renderTree();let treeResult=await extract();assert.equal(treeResult.status,'EXTRACTED',JSON.stringify(treeResult.errors));assert.equal(compareModels(expectedTree,treeResult.model).status,'MODEL_MATCH');await unified('binary-tree',expectedTree);
 await renderTree({value:true});treeResult=await extract();assert.equal(treeResult.status,'EXTRACTED',JSON.stringify(treeResult.errors));assert.equal(compareModels({schema:1,kind:'binary-tree',nodes:[{id:'0',value:true}],edges:[],references:{root:'0'},ordered:['0']},treeResult.model).status,'MODEL_MATCH');
 for(const [selector,attr,value,code] of [
 ['svg','data-tree-root','1','TREE_STRUCTURE'],
 ['svg','data-tree-size','6','TREE_SIZE'],
 ['[data-tree-id="1"] text','textContent','9','VISIBLE_VALUE_MISMATCH'],
 ['[data-tree-from="0"][data-tree-to="1"]','data-tree-side','R','TREE_POSITION_MISMATCH'],
 ['[data-tree-from="0"][data-tree-to="1"]','d','M0 0 L10 10','EDGE_ENDPOINT_MISMATCH'],
 ['[data-tree-from="0"][data-tree-to="1"]','data-tree-to','missing','INVALID_TREE_EDGE'],
 ['[data-tree-id="2"]','data-tree-id','1','NODE_ID']
 ]){
  await renderTree();await page.locator(selector).first().evaluate((e,[a,v])=>{if(a==='textContent')e.textContent=v;else e.setAttribute(a,v)},[attr,value]);
  const bad=await extract();assert.equal(bad.status,'FAIL');assert.ok(bad.errors.some(e=>e.code===code),JSON.stringify(bad.errors));
 }
 await renderTree();await page.locator('[data-tree-id="1"] rect').evaluate(e=>{const c=e.ownerDocument.createElementNS(e.namespaceURI,'circle');c.setAttribute('cx',String(+e.getAttribute('x')+40));c.setAttribute('cy',String(+e.getAttribute('y')+24));c.setAttribute('r','24');e.replaceWith(c);});assert.ok((await extract()).errors.some(e=>e.code==='TREE_NODE_SHAPE'));
 await renderTree();await page.locator('[data-tree-to="2"]').evaluate(e=>e.remove());assert.ok((await extract()).errors.some(e=>e.code==='DISCONNECTED_TREE'));
 await renderTree();await page.locator('[data-tree-to="2"]').evaluate(e=>{const p=e.cloneNode(true);p.setAttribute('data-tree-from','3');e.parentNode.append(p)});assert.ok((await extract()).errors.some(e=>e.code==='MULTIPLE_PARENTS'));
 const mqData={queues:[{name:'q',values:[2,'4',true]},{name:'temp',values:[]},{name:'out',values:[9]}]};
 const renderMQ=()=>page.evaluate(d=>{document.querySelector('main').innerHTML=EducationalVisualRenderer.render('multi-queue',d)},mqData);
 const expectedMQ={schema:1,kind:'multi-queue',nodes:[{id:'q0:0',value:2},{id:'q0:1',value:'4'},{id:'q0:2',value:true},{id:'q2:0',value:9}],edges:[{from:'q0:0',to:'q0:1',role:'next'},{from:'q0:1',to:'q0:2',role:'next'}],references:{'q0:Head':'q0:0','q0:Tail':'q0:2','q1:Head':null,'q1:Tail':null,'q2:Head':'q2:0','q2:Tail':'q2:0'},ordered:['q0:0','q0:1','q0:2','q2:0'],labels:['q','temp','out']};
 await renderMQ();const mq=await extract();assert.equal(mq.status,'EXTRACTED',JSON.stringify(mq.errors));assert.equal(compareModels(expectedMQ,mq.model).status,'MODEL_MATCH');await unified('multi-queue',expectedMQ);
 for(const [selector,attr,value,code] of [
 ['svg','data-queue-count','4','QUEUE_COUNT'],
 ['[data-queue="temp"]','data-queue','q','QUEUE_ID'],
 ['[data-queue="temp"] text[data-queue-label]','textContent','other','QUEUE_LABEL_MISMATCH'],
 ['[data-queue="q"]','data-queue-length','2','QUEUE_LENGTH'],
 ['[data-queue="q"] [data-sequence-index="1"]','data-sequence-index','0','SEQUENCE_ORDER'],
 ['[data-queue="q"] [data-sequence-index="1"] rect','x','0','VISIBLE_ORDER_MISMATCH'],
 ['[data-queue="q"] [data-sequence-index="0"] [data-semantic-value]','textContent','99','VISIBLE_VALUE_MISMATCH'],
 ['[data-queue="q"] [data-semantic-reference="Head"]','textContent','Tail','REFERENCE_RENDER_MISMATCH'],
 ['[data-queue="q"] [data-sequence-from="0"]','data-sequence-to','2','QUEUE_EDGE_MISMATCH'],
 ['[data-queue="temp"] [data-semantic-empty]','textContent','Full','EMPTY_MISMATCH']
 ]){
  await renderMQ();await page.locator(selector).first().evaluate((e,[a,v])=>{if(a==='textContent')e.textContent=v;else e.setAttribute(a,v)},[attr,value]);
  const bad=await extract();assert.equal(bad.status,'FAIL');assert.ok(bad.errors.some(e=>e.code===code),JSON.stringify(bad.errors));
 }
 await renderMQ();await page.locator('[data-queue="q"] [data-sequence-index="0"]').evaluate(e=>document.querySelector('[data-queue="temp"]').append(e));assert.equal((await extract()).status,'FAIL');
 const recData={call:'F(2)',result:2,children:[{call:'F(1)',result:1},{call:'F(0)',result:1}]};
 const renderRec=step=>page.evaluate(([d,s])=>{document.querySelector('main').innerHTML=EducationalVisualRenderer.render('recursion-tree',d,{step:s})},[recData,step]);
 const expectedFrames=[
 ['call','0',['0'],['0'],[]],
 ['call','1',['1','0'],['0','1'],[]],
 ['base','1',['1','0'],['0','1'],[]],
 ['return','1',['1','0'],['0','1'],['1']],
 ['call','2',['2','0'],['0','1','2'],['1']],
 ['base','2',['2','0'],['0','1','2'],['1']],
 ['return','2',['2','0'],['0','1','2'],['1','2']],
 ['return','0',['0'],['0','1','2'],['0','1','2']],
 ['complete',null,[],['0','1','2'],['0','1','2']]
 ];
 for(const [step,[phase,active,ordered,visited,done]] of expectedFrames.entries()){
  await renderRec(step);const got=await extract();assert.equal(got.status,'EXTRACTED',JSON.stringify({step,errors:got.errors}));
  const names=['F(2)','F(1)','F(0)'],values=[2,1,1];
  const nodes=visited.flatMap(id=>[{id,value:names[Number(id)],label:done.includes(id)?'returned':id===active?'active':'visited'},...(done.includes(id)?[{id:'result:'+id,value:values[Number(id)]}]:[])]);
  const edges=[...visited.filter(id=>id!=='0').map(id=>({from:'0',to:id,role:'call'})),...done.map(id=>({from:id,to:'result:'+id,role:'return'}))];
  assert.equal(compareModels({schema:1,kind:'recursion-tree',nodes,edges,references:{root:'0',active},ordered,labels:['step:'+step,'phase:'+phase]},got.model).status,'MODEL_MATCH');
  await unified('recursion-tree',{schema:1,kind:'recursion-tree',nodes,edges,references:{root:'0',active},ordered,labels:['step:'+step,'phase:'+phase]});assert.equal(await page.locator('[data-call-result]').count(),done.length);
 }
 for(const [step,selector,attr,value,code] of [
 [1,'[data-call-id="1"]','data-call-result','1','PREMATURE_RESULT'],
 [3,'[data-call-id="1"] [data-semantic-result]','textContent','return 99','RETURN_LABEL_MISMATCH'],
 [4,'[data-call-to="2"]','d','M0 0 L10 10','CALL_EDGE_ENDPOINT'],
 [4,'[data-stack-index="0"]','data-stack-call','0','ACTIVE_STACK_MISMATCH'],
 [4,'[data-stack-index="1"] [data-stack-label]','textContent','Other','STACK_LABEL_MISMATCH'],
 [8,'svg','data-recursion-active','0','COMPLETE_STATE']
 ]){
  await renderRec(step);await page.locator(selector).first().evaluate((e,[a,v])=>{if(a==='textContent')e.textContent=v;else e.setAttribute(a,v)},[attr,value]);
  const bad=await extract();assert.equal(bad.status,'FAIL');assert.ok(bad.errors.some(e=>e.code===code),JSON.stringify(bad.errors));
 }
 const autoData={states:['q0','q1','q2'],start:'q0',accept:['q2'],edges:[['q0','q0','0'],['q0','q1','1'],['q0','q1','0'],['q1','q0','1'],['q1','q2','0'],['q2','q2','1']]};
 const renderAuto=(activeIds=[0,1])=>page.evaluate(([d,ids])=>{document.querySelector('main').innerHTML=EducationalVisualRenderer.render('automata',d,{activeIds:ids})},[autoData,activeIds]);
 for(const active of [[],[0],[0,1],[2]]){
  await renderAuto(active);const got=await extract();assert.equal(got.status,'EXTRACTED',JSON.stringify(got.errors));
  const expected={schema:1,kind:'automata',nodes:[{id:'q0',value:'q0',label:'ordinary'},{id:'q1',value:'q1',label:'ordinary'},{id:'q2',value:'q2',label:'accepting'}],edges:[{from:'q0',to:'q0',role:'transition',label:'0'},{from:'q0',to:'q1',role:'transition',label:'1'},{from:'q0',to:'q1',role:'transition',label:'0'},{from:'q1',to:'q0',role:'transition',label:'1'},{from:'q1',to:'q2',role:'transition',label:'0'},{from:'q2',to:'q2',role:'transition',label:'1'}],references:{start:'q0'},ordered:['q0','q1','q2'],labels:active.map(i=>'active:q'+i)};
  assert.equal(compareModels(expected,got.model).status,'MODEL_MATCH');await unified('automata',expected);
 }
 const dfa={states:['even','odd'],start:'even',accept:['even'],edges:[['even','even','0'],['even','odd','1'],['odd','odd','0'],['odd','even','1']]};
 await page.evaluate(d=>{document.querySelector('main').innerHTML=EducationalVisualRenderer.render('automata',d,{activeId:0})},dfa);
 const dfaResult=await extract();assert.equal(dfaResult.status,'EXTRACTED',JSON.stringify(dfaResult.errors));
 assert.equal(compareModels({schema:1,kind:'automata',nodes:[{id:'even',value:'even',label:'accepting'},{id:'odd',value:'odd',label:'ordinary'}],edges:[{from:'even',to:'even',role:'transition',label:'0'},{from:'even',to:'odd',role:'transition',label:'1'},{from:'odd',to:'odd',role:'transition',label:'0'},{from:'odd',to:'even',role:'transition',label:'1'}],references:{start:'even'},ordered:['even','odd'],labels:['active:even']},dfaResult.model).status,'MODEL_MATCH');
 for(const [selector,attr,value,code] of [
 ['svg','data-state-count','4','STATE_COUNT'],
 ['[data-state-id="q1"]','data-state-id','q0','STATE_ID'],
 ['[data-state-id="q1"] [data-state-label]','textContent','other','STATE_LABEL_MISMATCH'],
 ['[data-state-id="q2"] [data-state-accept-ring]','r','4','ACCEPT_RING_MISMATCH'],
 ['[data-state-id="q0"] [data-state-boundary]','fill','white','ACTIVE_STYLE_MISMATCH'],
 ['[data-automaton-start]','data-automaton-start','q2','START_ENDPOINT'],
 ['[data-transition-from="q0"][data-transition-to="q1"] [data-transition-label]','textContent','2','TRANSITION_LABEL_MISMATCH'],
 ['[data-transition-from="q0"][data-transition-to="q1"] path','d','M0 0 L10 10','TRANSITION_ENDPOINT'],
 ['[data-transition-from="q0"][data-transition-to="q1"]','data-transition-labels','["ε"]','TRANSITION_METADATA'],
 ['svg','data-transition-count','99','TRANSITION_COUNT']
 ]){
  await renderAuto();await page.locator(selector).first().evaluate((e,[a,v])=>{if(a==='textContent')e.textContent=v;else e.setAttribute(a,v)},[attr,value]);
  const bad=await extract();assert.equal(bad.status,'FAIL');assert.ok(bad.errors.some(e=>e.code===code),JSON.stringify(bad.errors));
 }
 await renderAuto();await page.locator('[data-state-accept-ring]').first().evaluate(e=>e.remove());assert.ok((await extract()).errors.some(e=>e.code==='ACCEPT_RING_MISMATCH'));
 await renderAuto();await page.locator('[data-transition-from="q0"][data-transition-to="q1"] path').evaluate(e=>e.removeAttribute('marker-end'));assert.ok((await extract()).errors.some(e=>e.code==='TRANSITION_ARROW'));
 const probData={label:'Start',children:[{label:'A',p:0.5,children:[{label:'B',p:0.75},{label:'not B',p:0.25}]},{label:'not A',p:0.5,children:[{label:'B',p:0},{label:'not B',p:1}]}]};
 const renderProb=(data=probData)=>page.evaluate(d=>{document.querySelector('main').innerHTML=EducationalVisualRenderer.render('probability-tree',d)},data);
 await renderProb();const prob=await extract();assert.equal(prob.status,'EXTRACTED',JSON.stringify(prob.errors));
 const expectedProb={schema:1,kind:'probability-tree',nodes:[{id:'0',value:'Start',label:'event'},{id:'1',value:'A',label:'event'},{id:'2',value:'B',label:'terminal'},{id:'3',value:'not B',label:'terminal'},{id:'4',value:'not A',label:'event'},{id:'5',value:'B',label:'terminal'},{id:'6',value:'not B',label:'terminal'}],edges:[{from:'0',to:'1',role:'branch',label:0.5},{from:'1',to:'2',role:'branch',label:0.75},{from:'1',to:'3',role:'branch',label:0.25},{from:'0',to:'4',role:'branch',label:0.5},{from:'4',to:'5',role:'branch',label:0},{from:'4',to:'6',role:'branch',label:1}],references:{root:'0'},labels:['0:1','1:0.5','2:0.375','3:0.125','4:0.5','5:0','6:0.5']};
 assert.equal(compareModels(expectedProb,prob.model).status,'MODEL_MATCH');await unified('probability-tree',expectedProb);
 await renderProb({label:'Certain'});const singleton=await extract();assert.equal(singleton.status,'EXTRACTED',JSON.stringify(singleton.errors));
 assert.equal(compareModels({schema:1,kind:'probability-tree',nodes:[{id:'0',value:'Certain',label:'terminal'}],edges:[],references:{root:'0'},labels:['0:1']},singleton.model).status,'MODEL_MATCH');
 for(const [selector,attr,value,code] of [
 ['svg','data-prob-count','8','PROB_COUNT'],
 ['[data-prob-id="0"]','data-path-probability','0.9','PROB_ROOT'],
 ['[data-prob-id="2"]','data-path-probability','0.4','PATH_PROBABILITY_MISMATCH'],
 ['[data-prob-to="2"]','data-branch-probability','1.1','BRANCH_RANGE'],
 ['[data-prob-to="2"]','data-branch-probability','0.5','BRANCH_SUM'],
 ['[data-prob-to="2"]','data-branch-probability','0.5','TERMINAL_SUM'],
 ['[data-prob-to="2"] [data-branch-label]','textContent','0.6','BRANCH_LABEL_MISMATCH'],
 ['[data-prob-id="2"] [data-terminal-probability]','textContent','P = 0.9','TERMINAL_LABEL_MISMATCH'],
 ['[data-prob-to="2"] path','d','M0 0 L10 10','PROB_EDGE_ENDPOINT'],
 ['[data-prob-id="2"]','data-prob-terminal','false','TERMINAL_STATE_MISMATCH'],
 ['[data-prob-id="2"] [data-semantic-value]','textContent','C','PROB_EVENT_LABEL']
 ]){
  await renderProb();await page.locator(selector).first().evaluate((e,[a,v])=>{if(a==='textContent')e.textContent=v;else e.setAttribute(a,v)},[attr,value]);
  const bad=await extract();assert.equal(bad.status,'FAIL');assert.ok(bad.errors.some(e=>e.code===code),JSON.stringify(bad.errors));
 }
 await renderProb();await page.locator('[data-prob-to="2"]').evaluate(e=>e.remove());assert.ok((await extract()).errors.some(e=>e.code==='PROB_DISCONNECTED'));
 const gridCases=[
 ['cx-ws-13',['111','111','111'],[3,3,3]],
 ['cx-ws-18',['1111','0111','0011','0001'],[4,3,2,1]],
 ['cx-ws-19',['00000','10000','11000','11100','11110'],[0,1,2,3,4]],
 ['cx-ws-23',['01111','00111','00011','00001','00000'],[4,3,2,1,0]]
 ];
 const renderGrid=([id,rows,counts])=>page.evaluate(([rows,counts])=>{
  const grid=document.createElement('div');grid.className='diagram';grid.dataset.eddStyle='gallery';grid.style.gridTemplateColumns='repeat('+rows.length+',32px)';
  for(const bit of rows.join('')){const cell=document.createElement('span');cell.className=bit==='1'?'on':'';cell.textContent=bit==='1'?'✓':'·';grid.append(cell);}
  const p=document.createElement('p');p.className='small';p.textContent='מספר הפעולות בכל שורה: '+counts.join(', ');document.querySelector('main').replaceChildren(grid,p);
 },[rows,counts]);
 const extractGrid=id=>page.evaluate(id=>EducationalRenderedSemantics.complexityGrid(document.querySelector('.diagram'),id),id);
 for(const fixture of gridCases){
  await renderGrid(fixture);const [id,rows,counts]=fixture,got=await extractGrid(id);
  assert.equal(got.status,'EXTRACTED',JSON.stringify(got.errors));
  const nodes=rows.flatMap((row,i)=>[...row].map((v,j)=>({id:i+':'+j,value:v==='1'})));
  assert.equal(compareModels({schema:1,kind:'complexity-grid',nodes,edges:[],ordered:nodes.map(n=>n.id),labels:['n:'+rows.length,...counts.map((c,i)=>'row:'+i+':'+c),'total:'+counts.reduce((a,b)=>a+b,0)]},got.model).status,'MODEL_MATCH');
 }
 const fixture=gridCases[1];
 for(const [mutation,code] of [['size','GRID_SIZE'],['columns','GRID_COLUMNS'],['label','GRID_CELL_LABEL'],['predicate','GRID_PREDICATE'],['counts','GRID_ROW_COUNTS']]){
  await renderGrid(fixture);await page.evaluate(m=>{const g=document.querySelector('.diagram'),c=g.firstElementChild;if(m==='size')c.remove();if(m==='columns')g.style.gridTemplateColumns='repeat(3,32px)';if(m==='label')c.textContent='?';if(m==='predicate'){c.classList.remove('on');c.textContent='·';}if(m==='counts')g.nextElementSibling.textContent='wrong';},mutation);
  const bad=await extractGrid(fixture[0]);assert.equal(bad.status,'FAIL');assert.ok(bad.errors.some(e=>e.code===code),JSON.stringify(bad.errors));
 }
 assert.equal((await extractGrid('unknown')).status,'UNAVAILABLE');
 const legacyMarkup='<figure class="ll-visual"><svg data-edd-style="gallery" viewBox="0 0 312 88" aria-label="4 → 7 → null"><text x="12" y="16">head</text><path d="M30 20 V32 l-4 -5 m4 5 l4 -5"/><rect x="8" y="35" width="74" height="40"/><path d="M59 35 V75"/><text x="33" y="59">4</text><circle cx="71" cy="55" r="2.5"/><path d="M74 55 H110 l-6 -4 m6 4 l-6 4"/><rect x="112" y="35" width="74" height="40"/><path d="M163 35 V75"/><text x="137" y="59">7</text><circle cx="175" cy="55" r="2.5"/><path d="M178 55 H214 l-6 -4 m6 4 l-6 4"/><text x="216" y="59">null</text></svg></figure>';
 const sharedMarkup='<figure class="ll-visual"><svg data-edd-style="gallery" viewBox="0 0 420 155"><g><rect x="70" y="15" width="68" height="38"/><rect x="70" y="100" width="68" height="38"/><rect x="230" y="57" width="68" height="38"/></g><path d="M138 34 H180 V76 H230 l-7 -5 m7 5 l-7 5 M138 119 H180 V76 M298 76 H350 l-7 -5 m7 5 l-7 5"/><g><text x="12" y="38">a</text><text x="12" y="123">b</text><text x="104" y="39">A</text><text x="104" y="124">B</text><text x="264" y="81">C</text><text x="355" y="81">null</text></g><path d="M25 34 H70 l-6 -4 m6 4 l-6 4 M25 119 H70 l-6 -4 m6 4 l-6 4"/></svg></figure>';
 const mountLegacy=markup=>page.locator('main').evaluate((e,s)=>e.innerHTML=s,markup);
 const extractLegacy=expected=>page.evaluate(e=>EducationalRenderedSemantics.legacyLinked(document.querySelector('main svg'),e),expected);
 await mountLegacy(legacyMarkup);let legacy=await extractLegacy({values:['4','7']});
 assert.equal(legacy.status,'EXTRACTED',JSON.stringify(legacy.errors));
 assert.equal(compareModels({schema:1,kind:'linked',nodes:[{id:'0',value:'4'},{id:'1',value:'7'}],edges:[{from:'0',to:'1',role:'next'}],ordered:['0','1'],references:{head:'0'}},legacy.model).status,'MODEL_MATCH');
 for(const [selector,attr,value,code] of [['text[x="33"]','textContent','8','CHAIN_NODE'],['path[d^="M74"]','d','M74 55 H90','CHAIN_POINTER'],['text[x="216"]','textContent','end','CHAIN_NULL']]){
  await mountLegacy(legacyMarkup);await page.locator(selector).evaluate((e,[a,v])=>{if(a==='textContent')e.textContent=v;else e.setAttribute(a,v)},[attr,value]);
  assert.ok((await extractLegacy({values:['4','7']})).errors.some(e=>e.code===code));
 }
 // Long labels use the source-dependent padded layout, never a relaxed
 // geometry rule. Both content and edges must match exact expanded geometry.
 const wide='<figure class="ll-visual"><svg data-edd-style="gallery" viewBox="0 0 352 88" aria-label="Zurich → Rome → null"><text x="12" y="16">head</text><path d="M30 20 V32 l-4 -5 m4 5 l4 -5"/><rect x="8" y="35" width="94" height="40"/><path d="M79 35 V75"/><text x="43" y="59">Zurich</text><circle cx="91" cy="55" r="2.5"/><path d="M94 55 H130 l-6 -4 m6 4 l-6 4"/><rect x="132" y="35" width="94" height="40"/><path d="M203 35 V75"/><text x="167" y="59">Rome</text><circle cx="215" cy="55" r="2.5"/><path d="M218 55 H254 l-6 -4 m6 4 l-6 4"/><text x="256" y="59">null</text></svg></figure>';
 await mountLegacy(wide);assert.equal((await extractLegacy({values:['Zurich','Rome']})).status,'EXTRACTED');
 for(const [selector,attr,value,code] of [['rect[x="8"]','width','74','CHAIN_NODE'],['path[d^="M94"]','d','M94 55 H120','CHAIN_POINTER'],['text[x="43"]','textContent','Paris','CHAIN_NODE']]){
  await mountLegacy(wide);await page.locator(selector).evaluate((e,[a,v])=>{if(a==='textContent')e.textContent=v;else e.setAttribute(a,v)},[attr,value]);
  const bad=await extractLegacy({values:['Zurich','Rome']});assert.equal(bad.status,'FAIL');assert.ok(bad.errors.some(e=>e.code===code));
 }
 await mountLegacy(sharedMarkup);legacy=await extractLegacy({shared:true});
 assert.equal(legacy.status,'EXTRACTED',JSON.stringify(legacy.errors));
 assert.equal(compareModels({schema:1,kind:'linked-graph',nodes:['A','B','C'].map(id=>({id,value:id,label:'illustrative identity'})),edges:[{from:'A',to:'C',role:'next'},{from:'B',to:'C',role:'next'}],references:{a:'A',b:'B'}},legacy.model).status,'MODEL_MATCH');
 await page.locator('main svg > path').first().evaluate(e=>e.setAttribute('d','M138 34 H230'));
 assert.ok((await extractLegacy({shared:true})).errors.some(e=>e.code==='SHARED_POINTERS'));
 const treeMarkup='<svg data-edd-style="gallery" viewBox="0 0 280 160"><line x1="140" y1="25" x2="75" y2="78"/><line x1="140" y1="25" x2="205" y2="78"/><line x1="75" y1="78" x2="40" y2="131"/><circle cx="140" cy="25" r="16"/><text x="140" y="30">0</text><circle cx="75" cy="78" r="16"/><text x="75" y="83">1</text><circle cx="205" cy="78" r="16"/><text x="205" y="83">7</text><circle cx="40" cy="131" r="16"/><text x="40" y="136">7</text></svg>';
 const treeTuple=[0,[1,[7,null,null],null],[7,null,null]];
 const extractLegacyTree=()=>page.evaluate(m=>EducationalRenderedSemantics.legacyBinaryTree(document.querySelector('main svg'),m),treeTuple);
 await mountLegacy(treeMarkup);
 const legacyTree=await extractLegacyTree();
 assert.equal(legacyTree.status,'EXTRACTED',JSON.stringify(legacyTree.errors));
 assert.equal(compareModels({schema:1,kind:'binary-tree',nodes:[{id:'root',value:0},{id:'rootL',value:1},{id:'rootLL',value:7},{id:'rootR',value:7}],edges:[{from:'root',to:'rootL',role:'left'},{from:'rootL',to:'rootLL',role:'left'},{from:'root',to:'rootR',role:'right'}],references:{root:'root'},ordered:['rootLL','rootL','root','rootR']},legacyTree.model).status,'MODEL_MATCH');
 for(const [selector,attr,value,code] of [
 ['text[x="40"]','textContent','8','TREE_VALUE'],
 ['line[x1="75"]','x2','41','TREE_EDGE_GEOMETRY'],
 ['line[x1="75"]','x1','140','TREE_EDGE_GEOMETRY'],
 ['circle[cx="40"]','cx','75','TREE_EDGE_GEOMETRY'],
 ['text[x="140"]','x','150','TREE_NODE_LABEL']
 ]){
  await mountLegacy(treeMarkup);await page.locator(selector).evaluate((e,[a,v])=>{if(a==='textContent')e.textContent=v;else e.setAttribute(a,v)},[attr,value]);
  const bad=await extractLegacyTree();assert.equal(bad.status,'FAIL');assert.ok(bad.errors.some(e=>e.code===code),JSON.stringify(bad.errors));
 }
 await mountLegacy(treeMarkup);await page.locator('main svg line').first().evaluate(e=>e.parentNode.append(e.cloneNode(true)));
 assert.ok((await extractLegacyTree()).errors.some(e=>e.code==='TREE_EDGE_MULTIPLICITY'));
 await mountLegacy(treeMarkup);await page.locator('line[x1="75"]').evaluate(e=>e.remove());assert.equal((await extractLegacyTree()).status,'FAIL');
 // Scatter expected points are independent of the renderer's visible coordinates.
 const scatterData={points:[[1,3],[2,5],[3,7]],xLabel:'ציון',yLabel:'שעות'};
 const renderScatter=(d=scatterData)=>page.evaluate(d=>{document.querySelector('main').innerHTML=EducationalVisualRenderer.render('scatter',d)},d);
 const extractScatter=(d=scatterData)=>page.evaluate(d=>EducationalRenderedSemantics.scatter(document.querySelector('main svg'),d),d);
 await renderScatter();const initialScatter=await extractScatter();assert.equal(initialScatter.status,'EXTRACTED',JSON.stringify(initialScatter.errors));
 for(const [selector,attr,value,code] of [
 ['circle[data-point="1"]','cx','99','SCATTER_POINT'],
 ['circle[data-point="0"]','data-point','1','SCATTER_POINT'],
 ['text[y="387"]','textContent','100','SCATTER_AXIS'],
 ['text[y="415"]','textContent','wrong','SCATTER_LABEL'],
 ['text[y="442"]','textContent','r = 0','SCATTER_CORRELATION'],
 ['path[stroke-width="2"]','d','M90 40 L700 365','SCATTER_TREND']
 ]){
  await renderScatter();await page.locator(selector).first().evaluate((e,[a,v])=>{if(a==='textContent')e.textContent=v;else e.setAttribute(a,v)},[attr,value]);
  const bad=await extractScatter();assert.equal(bad.status,'FAIL');assert.ok(bad.errors.some(e=>e.code===code),JSON.stringify(bad.errors));
 }
 await renderScatter();await page.locator('circle[data-point="1"]').evaluate(e=>e.remove());assert.ok((await extractScatter()).errors.some(e=>e.code==='SCATTER_COUNT'));
 for(const d of [{points:[[1,2],[2,2]]},{points:[[-2,4],[0,0],[2,-4]]},{points:[[.1,.3],[.2,.6]],trend:false}]){await renderScatter(d);const got=await extractScatter(d);assert.equal(got.status,'EXTRACTED',JSON.stringify(got.errors));}
 // Independent bar values, category order, and scale mutation checks.
 const barData={items:[{label:'א',value:0},{label:'B',value:5},{label:'C',value:10}]};
 const renderBars=(d=barData)=>page.evaluate(d=>{document.querySelector('main').innerHTML=EducationalVisualRenderer.render('bar-chart',d)},d);
 const extractBars=(d=barData)=>page.evaluate(d=>EducationalRenderedSemantics.barChart(document.querySelector('main svg'),d),d);
 await renderBars();let barResult=await extractBars();assert.equal(barResult.status,'EXTRACTED',JSON.stringify(barResult.errors));
 assert.equal(compareModels({schema:1,kind:'bar-chart',nodes:[{id:'0',value:0,label:'א'},{id:'1',value:5,label:'B'},{id:'2',value:10,label:'C'}],edges:[],ordered:['0','1','2'],labels:['א','B','C']},barResult.model).status,'MODEL_MATCH');
 for(const [selector,attr,value,code] of [
 ['rect[height="142.5"]','height','150','BAR_GEOMETRY'],
 ['rect[height="285"]','y','40','BAR_GEOMETRY'],
 ['text[y="345"]','textContent','wrong','BAR_CATEGORY'],
 ['text[y="311"]','textContent','7','BAR_VALUE'],
 ['text[x="33"]','textContent','99','BAR_SCALE']
 ]){
  await renderBars();await page.locator(selector).first().evaluate((e,[a,v])=>{if(a==='textContent')e.textContent=v;else e.setAttribute(a,v)},[attr,value]);
  const bad=await extractBars();assert.equal(bad.status,'FAIL');assert.ok(bad.errors.some(e=>e.code===code),JSON.stringify(bad.errors));
 }
 await renderBars();await page.locator('rect[height="285"]').evaluate(e=>e.remove());assert.ok((await extractBars()).errors.some(e=>e.code==='BAR_COUNT'));
 for(const d of [{items:[{label:'zero',value:0}]},{items:[{label:'same',value:.25},{label:'same',value:.75}]}]){await renderBars(d);const got=await extractBars(d);assert.equal(got.status,'EXTRACTED',JSON.stringify(got.errors));}
 // UML fixture and negative mutations of visible content and inheritance.
 const umlData={classes:[{name:'Shape',fields:[],methods:['+ Area()']},{name:'Circle',fields:['- radius'],methods:['+ Area()']},{name:'Square',fields:['- side'],methods:[]}],relations:[{child:'Circle',parent:'Shape'},{child:'Square',parent:'Shape'}]};
 const renderUml=()=>page.evaluate(d=>{document.querySelector('main').innerHTML=EducationalVisualRenderer.render('uml',d)},umlData);
 const extractUml=()=>page.evaluate(d=>EducationalRenderedSemantics.uml(document.querySelector('main svg'),d),umlData);
 await renderUml();const umlResult=await extractUml();assert.equal(umlResult.status,'EXTRACTED',JSON.stringify(umlResult.errors));
 assert.equal(compareModels({schema:1,kind:'uml',nodes:umlData.classes.map(c=>({id:c.name,value:c.name})),edges:umlData.relations.map(r=>({from:r.child,to:r.parent,role:'inherits'}))},umlResult.model).status,'MODEL_MATCH');
 for(const [selector,attr,value,code] of [
 ['text','textContent','wrong','UML_CLASS'],
 ['text','y','0','UML_CLASS'],
 ['path[fill="white"]','d','M0 0 L10 10 Z','UML_INHERITANCE'],
 ['rect[rx="5"]','height','50','UML_COMPARTMENT']
 ]){
  await renderUml();await page.locator(selector).first().evaluate((e,[a,v])=>{if(a==='textContent')e.textContent=v;else e.setAttribute(a,v)},[attr,value]);
  const bad=await extractUml();assert.equal(bad.status,'FAIL');assert.ok(bad.errors.some(e=>e.code===code),JSON.stringify(bad.errors));
 }
 await renderUml();await page.locator('text').filter({hasText:'- radius'}).evaluate(e=>e.textContent='- diameter');assert.ok((await extractUml()).errors.some(e=>e.code==='UML_FIELD'));
 await renderUml();await page.locator('text').filter({hasText:'+ Area()'}).first().evaluate(e=>e.textContent='+ Perimeter()');assert.ok((await extractUml()).errors.some(e=>e.code==='UML_METHOD'));
 // Flowchart fixture: all five categories, decision branches and a reverse edge.
 const flowData={nodes:[{id:'s',kind:'start',label:'Start',row:0,col:0},{id:'i',kind:'io',label:'קלט',row:1,col:0},{id:'d',kind:'decision',label:'x > 0?',row:2,col:0},{id:'p',kind:'process',label:'Update',row:2,col:1},{id:'e',kind:'end',label:'End',row:3,col:0}],edges:[{from:'s',to:'i'},{from:'i',to:'d'},{from:'d',to:'p',label:'Yes'},{from:'d',to:'e',label:'No'},{from:'p',to:'i'}]};
 const renderFlow=()=>page.evaluate(d=>{document.querySelector('main').innerHTML=EducationalVisualRenderer.render('flowchart',d)},flowData);
 const extractFlow=()=>page.evaluate(d=>EducationalRenderedSemantics.flowchart(document.querySelector('main svg'),d),flowData);
 await renderFlow();const flowResult=await extractFlow();assert.equal(flowResult.status,'EXTRACTED',JSON.stringify(flowResult.errors));
 assert.equal(compareModels({schema:1,kind:'flowchart',nodes:flowData.nodes.map(n=>({id:n.id,value:n.label,label:n.kind})),edges:flowData.edges.map(e=>({from:e.from,to:e.to,role:'flow',label:e.label??''}))},flowResult.model).status,'MODEL_MATCH');
 for(const [selector,attr,value,code] of [
 ['rect[rx="38"]','rx','5','FLOW_NODE_SHAPE'],
 ['path[fill="white"]','d','M0 0 L10 10 Z','FLOW_NODE_SHAPE'],
 ['path[marker-end]','d','M0 0 L10 10','FLOW_EDGE'],
 ['path[marker-end]','marker-end','url(#missing)','FLOW_EDGE']
 ]){
  await renderFlow();await page.locator(selector).first().evaluate((e,[a,v])=>e.setAttribute(a,v),[attr,value]);
  const bad=await extractFlow();assert.equal(bad.status,'FAIL');assert.ok(bad.errors.some(e=>e.code===code),JSON.stringify(bad.errors));
 }
 await renderFlow();await page.locator('text').filter({hasText:'Yes'}).evaluate(e=>e.textContent='No');assert.ok((await extractFlow()).errors.some(e=>e.code==='FLOW_EDGE_LABEL'));
 await renderFlow();await page.locator('text').filter({hasText:'Update'}).evaluate(e=>e.textContent='Delete');assert.ok((await extractFlow()).errors.some(e=>e.code==='FLOW_NODE_LABEL'));
 await renderFlow();await page.locator('path[marker-end]').first().evaluate(e=>e.remove());assert.ok((await extractFlow()).errors.some(e=>e.code==='FLOW_EDGE'));
 // Trace worksheet fixture: given values, genuine empty strings, and unanswered cells.
 const traceData={columns:['פעולה','x','y'],rows:[['init','0',null],['update','', '5'],['end',null,'8']]};
 const renderTrace=()=>page.evaluate(d=>{document.querySelector('main').innerHTML=EducationalVisualRenderer.render('trace-table',d)},traceData);
 const extractTrace=()=>page.evaluate(d=>EducationalRenderedSemantics.traceTable(document.querySelector('main svg'),d),traceData);
 await renderTrace();const traceResult=await extractTrace();assert.equal(traceResult.status,'EXTRACTED',JSON.stringify(traceResult.errors));
 const traceNodes=traceData.rows.flatMap((row,j)=>row.map((value,i)=>({id:j+':'+i,value})));
 assert.equal(compareModels({schema:1,kind:'trace-table',nodes:traceNodes,edges:[],ordered:traceNodes.map(n=>n.id),labels:traceData.columns},traceResult.model).status,'MODEL_MATCH');
 for(const [selector,attr,value,code] of [
 ['text[y="45"]','textContent','wrong','TRACE_HEADER'],
 ['text[y="93"]','textContent','wrong','TRACE_VALUE'],
 ['rect[y="64"]','height','40','TRACE_GRID'],
 ['rect[data-worksheet-blank]','stroke-dasharray','none','TRACE_BLANK']
 ]){
  await renderTrace();await page.locator(selector).first().evaluate((e,[a,v])=>{if(a==='textContent')e.textContent=v;else e.setAttribute(a,v)},[attr,value]);
  const bad=await extractTrace();assert.equal(bad.status,'FAIL');assert.ok(bad.errors.some(e=>e.code===code),JSON.stringify(bad.errors));
 }
 await renderTrace();await page.locator('rect[data-worksheet-blank]').first().evaluate(e=>{const t=document.createElementNS(e.namespaceURI,'text');t.setAttribute('x',Number(e.getAttribute('x'))+20);t.setAttribute('y',Number(e.getAttribute('y'))+15);t.textContent='SECRET_ANSWER';e.parentNode.append(t);});assert.ok((await extractTrace()).errors.some(e=>e.code==='TRACE_ANSWER_LEAK'));
 await renderTrace();await page.locator('rect[data-worksheet-blank]').first().evaluate(e=>e.remove());assert.ok((await extractTrace()).errors.some(e=>e.code==='TRACE_BLANK'));
 await renderTrace();await page.locator('rect[y="64"]').first().evaluate(e=>e.parentNode.append(e.cloneNode(true)));assert.ok((await extractTrace()).errors.some(e=>e.code==='TRACE_CELL_COUNT'));
 await page.evaluate(d=>{let rejected=false;try{EducationalVisualRenderer.render('trace-table',{...d,answers:['SECRET_ANSWER']});}catch{rejected=true;}if(!rejected)throw Error('Worksheet accepted solution fields');},traceData);
 // Independently specified full execution snapshots, including call/return ordering.
 await page.addScriptTag({path:path.resolve(__dirname,'../src/visual-component.js')});
 const chainFixtures=[
 {kind:'factorial',n:2,frames:[
 [['Factorial(2)'],'Factorial(2)'],[['Factorial(1)','Factorial(2)'],'Factorial(1)'],[['Factorial(0)','Factorial(1)','Factorial(2)'],'Factorial(0)'],[['Factorial(0)','Factorial(1)','Factorial(2)'],'Factorial(0) — base case'],[['Factorial(0)','Factorial(1)','Factorial(2)'],'Factorial(0) = 1'],[['Factorial(1)','Factorial(2)'],'Factorial(1) = 1'],[['Factorial(2)'],'Factorial(2) = 2'],[[],'Factorial(2) = 2']]},
 {kind:'sum',n:1,frames:[
 [['Sum(1)'],'Sum(1)'],[['Sum(0)','Sum(1)'],'Sum(0)'],[['Sum(0)','Sum(1)'],'Sum(0) — base case'],[['Sum(0)','Sum(1)'],'Sum(0) = 0'],[['Sum(1)'],'Sum(1) = 1'],[[],'Sum(1) = 1']]},
 {kind:'fibonacci',n:2,frames:[
 [['Fib(2)'],'Fib(2)'],[['Fib(1)','Fib(2)'],'Fib(1)'],[['Fib(1)','Fib(2)'],'Fib(1) — base case'],[['Fib(1)','Fib(2)'],'Fib(1) = 1'],[['Fib(0)','Fib(2)'],'Fib(0)'],[['Fib(0)','Fib(2)'],'Fib(0) — base case'],[['Fib(0)','Fib(2)'],'Fib(0) = 0'],[['Fib(2)'],'Fib(2) = 1'],[[],'Fib(2) = 1']]}
 ];
 const mountChain=async fixture=>page.evaluate(({kind,n})=>{const e=document.createElement('edu-visual');e.setAttribute('type','recursion');e.setAttribute('data',JSON.stringify({kind,n}));document.querySelector('main').replaceChildren(e);},{kind:fixture.kind,n:fixture.n});
 const chain=page.locator('edu-visual');
 const auditChain=async(fixture,step)=>chain.evaluate((e,x)=>EducationalRenderedSemantics.recursionChain(e,x),{stack:fixture.frames[step][0],label:fixture.frames[step][1],step,total:fixture.frames.length});
 for(const fixture of chainFixtures){
  await mountChain(fixture);
  for(let step=0;step<fixture.frames.length;step++){
   const got=await auditChain(fixture,step);assert.equal(got.status,'EXTRACTED',JSON.stringify({kind:fixture.kind,step,errors:got.errors}));
   if(step<fixture.frames.length-1)await chain.getByRole('button',{name:'Next',exact:true}).click();
  }
  await chain.getByRole('button',{name:'Previous',exact:true}).click();assert.equal((await auditChain(fixture,fixture.frames.length-2)).status,'EXTRACTED');
  await chain.getByRole('button',{name:'Reset',exact:true}).click();assert.equal((await auditChain(fixture,0)).status,'EXTRACTED');
 }
 await mountChain(chainFixtures[0]);await chain.getByRole('button',{name:'Next',exact:true}).click();
 await chain.locator('[data-semantic-value]').first().evaluate(e=>e.textContent='Factorial(9)');assert.equal((await auditChain(chainFixtures[0],1)).status,'FAIL');
 await mountChain(chainFixtures[0]);await chain.locator('output').evaluate(e=>e.textContent='1 / 8 — Factorial(2) = 99');assert.ok((await auditChain(chainFixtures[0],0)).errors.some(e=>e.code==='RECURSION_CHAIN_STATUS'));
 await mountChain(chainFixtures[0]);await chain.locator('.controls button').first().evaluate(e=>e.disabled=false);assert.ok((await auditChain(chainFixtures[0],0)).errors.some(e=>e.code==='RECURSION_CHAIN_CONTROLS'));
 await renderScatter();await unified('scatter',scatterData);
 await renderBars();await unified('bar-chart',barData);
 await renderUml();await unified('uml',umlData);
 await renderFlow();await unified('flowchart',flowData);
 await renderTrace();await unified('trace-table',traceData);
 await mountChain(chainFixtures[0]);await unified('recursion',{stack:chainFixtures[0].frames[0][0],label:chainFixtures[0].frames[0][1],step:0,total:chainFixtures[0].frames.length},'edu-visual');
 await renderSequence('array',[1]);
 const rejected=await page.locator('main svg').evaluate(e=>{
  const v=EducationalRenderedSemantics.validate;
  return [v('unknown',e,{}),v('array',e,null),v('queue',e,{schema:1,kind:'queue',nodes:[],edges:[]}),v('array',e,{schema:1,kind:'array',nodes:[{id:'0',value:9}],edges:[],ordered:['0']})];
 });
 assert.deepEqual(rejected.map(r=>r.status),['UNAVAILABLE','UNAVAILABLE','FAIL','FAIL']);

 const fourFixtures=[
 ['sequence',{participants:['A','B'],messages:[{from:'A',to:'B',kind:'call',label:'Get()'},{from:'B',to:'A',kind:'return',label:'5'}]},'[data-message-index="0"] text'],
 ['layers',{layers:[{title:'Goal',lines:['Max(a)']},{title:'Loop',lines:['return max;']}]},'[data-layer-line="0"]'],
 ['heatmap',{rows:['r1','r2'],columns:['c1','c2'],values:[[0,1],[2,3]],min:0,max:3},'[data-cell-value="0"] text'],
 ['data-flow',{nodes:[{id:'a',label:'Input',kind:'source',stage:0,lane:0},{id:'b',label:'Filter',kind:'process',stage:1,lane:0},{id:'c',label:'Output',kind:'sink',stage:2,lane:0}],edges:[{from:'a',to:'b',label:'Input values'},{from:'b',to:'c',label:'Filtered values'}]},'[data-flow-from="a"] text']
 ];
 for(const [type,data,mutant] of fourFixtures){
  const render=()=>page.evaluate(([t,d])=>{document.querySelector('main').innerHTML=EducationalVisualRenderer.render(t,d)},[type,data]);
  await render();await unified(type,data);
  await page.locator(mutant).first().evaluate(e=>e.textContent='wrong value');
  assert.equal((await page.locator('main svg').evaluate((e,[t,d])=>EducationalRenderedSemantics.validate(t,e,d),[type,data])).status,'FAIL');
  await render();
 }

 const types=await page.evaluate(()=>EducationalRenderedSemantics.supportedTypes);
 assert.equal(types.length,20);assert.deepEqual([...coverage.keys()].sort(),[...types].sort());
 const fs=require('node:fs');fs.mkdirSync('evidence',{recursive:true});
 const report={schemaVersion:1,scope:'independent component regression fixtures',technicalStatus:'PASS',releaseStatus:'NEEDS_REVIEW',supported:types.length,verified:coverage.size,components:types.map(type=>({type,verifiedFixtures:coverage.get(type),status:'PASS'})),limitations:['Fixture coverage is not individual diagram or question-bank educational certification.','Visual inspection and independent question-specific expected data remain mandatory.']};
 fs.writeFileSync('evidence/semantic-coverage.json',JSON.stringify(report,null,2));
 console.log('Unified semantic coverage: '+coverage.size+'/'+types.length);
 console.log('Rendered semantic regression passed');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
