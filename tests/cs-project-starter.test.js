'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const out=path.join(__dirname,'..','evidence');
const bundle=path.join(__dirname,'..','dist','v2.0.0-alpha.15','educational-diagrams.js');
const approved='https://philiparad.github.io/Educational-Diagram-Design/dist/v2.0.0-alpha.15/educational-diagrams.js';
(async()=>{
 const browser=await chromium.launch();
 try {
  fs.mkdirSync(out,{recursive:true});
  for (const width of [320,390,768,1366]) {
   const page=await browser.newPage({viewport:{width,height:900}});
   const failures=[];
   let requests=0;
   page.on('pageerror',error=>failures.push(error.message));
   await page.route('**/*',r=>{
    if(r.request().url()===approved){requests++;return r.fulfill({path:bundle,contentType:'application/javascript'});}
    if(/^http:\/\/127\.0\.0\.1:8765\//.test(r.request().url()) || r.request().url().startsWith('data:'))return r.continue();
    failures.push(r.request().url());
    return r.abort();
   });
   await page.goto('http://127.0.0.1:8765/examples/cs-project-starter.html');
   await page.locator('edu-diagram svg').first().waitFor();
   const model=await page.evaluate(()=>{
    const root=document.documentElement;
    const svgs=[...document.querySelectorAll('edu-diagram')].map(e=>e.shadowRoot?.querySelector('svg')||e.querySelector('svg'));
    const texts=node=>Array.from(node.querySelectorAll('text'),t=>[t.textContent,+t.getAttribute('x')]);
    const queue=new Map(texts(svgs[0])), array=new Map(Array.from(svgs[1].querySelectorAll('text')).filter(t=>!t.hasAttribute('letter-spacing')).map(t=>[t.textContent,+t.getAttribute('x')]));
    return {dir:root.dir,scroll:root.scrollWidth,width:root.clientWidth,count:svgs.length,
     gallery:svgs.every(s=>s.getAttribute('data-edd-style')==='gallery'),
     labeled:svgs.every(s=>s.hasAttribute('aria-label')||s.hasAttribute('aria-labelledby')||s.querySelector('title')),
     queueOrder:[queue.get('4'),queue.get('8'),queue.get('2')],head:queue.get('Head'),tail:queue.get('Tail'),
     arrayOrder:['7','3','9','2'].map(value=>array.get(value))};
   });
   assert.equal(requests,1);
   assert.deepEqual(failures,[]);
   assert.equal(model.dir,'rtl');
   assert.ok(model.scroll<=model.width+1);
   assert.equal(model.count,2);
   assert.ok(model.gallery&&model.labeled);
   assert.ok(model.head===model.queueOrder[0]&&model.tail===model.queueOrder[2]);
   assert.ok(model.queueOrder.every((v,i,a)=>i===0||v>a[i-1]));
   assert.equal(model.arrayOrder.length,4);
   assert.ok(model.arrayOrder.every(Number.isFinite));
   assert.ok(model.arrayOrder.every((v,i,a)=>i===0||v>a[i-1]));
   if (width===390) {
    await page.screenshot({path:path.join(out,'cs-starter-mobile.png'),fullPage:true});
    await page.pdf({path:path.join(out,'cs-starter-a4.pdf'),preferCSSPageSize:true,printBackground:true});
   }
   await page.close();
  }
  console.log('V2 starter: browser, RTL, FIFO direction, accessibility labels and 4 widths pass');
 } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
