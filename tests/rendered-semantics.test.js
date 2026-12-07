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
 console.log('Rendered semantic regression passed');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
