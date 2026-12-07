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
 console.log('Rendered semantic regression passed');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
