const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const {compareModels}=require('../qa/semantic-compare.js');
(async()=>{const browser=await chromium.launch();try{
 const page=await browser.newPage();await page.setContent('<main></main>');
 for(const name of ['src/visual-foundation.js','src/visual-renderer.js','qa/rendered-semantics.js'])await page.addScriptTag({path:path.resolve(__dirname,'..',name)});
 const data={nodes:[{id:'A',value:12,next:'C',row:0,col:0},{id:'B',value:'7',next:'C',row:1,col:0},{id:'C',value:9,next:null,row:0,col:1}],references:{first:'A',second:'B',empty:null}};
 const expected={schema:1,kind:'linked-graph',nodes:[{id:'A',value:12},{id:'B',value:'7'},{id:'C',value:9}],edges:[{from:'A',to:'C',role:'next'},{from:'B',to:'C',role:'next'}],references:{first:'A',second:'B',empty:null}};
 const render=()=>page.evaluate(d=>{document.querySelector('main').innerHTML=EducationalVisualRenderer.render('linked-graph',d)},data);
 const extract=()=>page.evaluate(()=>EducationalRenderedSemantics.extract(document.querySelector('main svg')));
 await render();const result=await extract();assert.equal(result.status,'EXTRACTED',JSON.stringify(result.errors));assert.equal(compareModels(expected,result.model).status,'MODEL_MATCH');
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
   assert.equal(compareModels({schema:1,kind,nodes,edges,references,ordered},got.model).status,'MODEL_MATCH');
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
 await renderTree();let treeResult=await extract();assert.equal(treeResult.status,'EXTRACTED',JSON.stringify(treeResult.errors));assert.equal(compareModels(expectedTree,treeResult.model).status,'MODEL_MATCH');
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
 await renderTree();await page.locator('[data-tree-to="2"]').evaluate(e=>e.remove());assert.ok((await extract()).errors.some(e=>e.code==='DISCONNECTED_TREE'));
 await renderTree();await page.locator('[data-tree-to="2"]').evaluate(e=>{const p=e.cloneNode(true);p.setAttribute('data-tree-from','3');e.parentNode.append(p)});assert.ok((await extract()).errors.some(e=>e.code==='MULTIPLE_PARENTS'));
 const mqData={queues:[{name:'q',values:[2,'4',true]},{name:'temp',values:[]},{name:'out',values:[9]}]};
 const renderMQ=()=>page.evaluate(d=>{document.querySelector('main').innerHTML=EducationalVisualRenderer.render('multi-queue',d)},mqData);
 const expectedMQ={schema:1,kind:'multi-queue',nodes:[{id:'q0:0',value:2},{id:'q0:1',value:'4'},{id:'q0:2',value:true},{id:'q2:0',value:9}],edges:[{from:'q0:0',to:'q0:1',role:'next'},{from:'q0:1',to:'q0:2',role:'next'}],references:{'q0:Head':'q0:0','q0:Tail':'q0:2','q1:Head':null,'q1:Tail':null,'q2:Head':'q2:0','q2:Tail':'q2:0'},ordered:['q0:0','q0:1','q0:2','q2:0'],labels:['q','temp','out']};
 await renderMQ();const mq=await extract();assert.equal(mq.status,'EXTRACTED',JSON.stringify(mq.errors));assert.equal(compareModels(expectedMQ,mq.model).status,'MODEL_MATCH');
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
  assert.equal(await page.locator('[data-call-result]').count(),done.length);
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
 console.log('Rendered semantic regression passed');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
