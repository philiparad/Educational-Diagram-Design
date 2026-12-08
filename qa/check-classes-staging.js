/* Hosted smoke check for the separately verified, pinned Classes & Objects HTML. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const {digest}=require('./semantic-compare');
const [base,out]=process.argv.slice(2);
const bank='computers/Classes_and_Objects/Classes_And_Objects_Questions_Bank.html';
const vendor='assets/diagram-gallery/edd-2.0.0-alpha.14.js';
const origin='http://classes-staging.local/';
(async()=>{
 const html=fs.readFileSync(path.join(base,bank),'utf8');
 assert.equal(digest(html),'9f577bfe221e9abf7b989841d8b517e5375bfb8daadcb01e2026c886409deb5a');
 assert.equal(digest(fs.readFileSync(path.join(base,vendor))),'6a1c584d07aac8a8f503a5bb99b6a235bced94bb9c314f796412f28687a9bb12');
 const data=JSON.parse(html.match(/<script type="application\/json" id="bankData">([\s\S]*?)<\/script>/)[1]);
 assert.equal(data.questions.length,314);
 assert.equal(new Set(data.questions.map(q=>q.id)).size,314);
 assert.equal(data.questions.reduce((n,q)=>n+q.assets.length,0),241);
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:390,height:930}}),errors=[],missing=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const u=route.request().url();
   if(!u.startsWith(origin))return route.abort();
   const p=path.resolve(base,decodeURIComponent(new URL(u).pathname).slice(1));
   if(!p.startsWith(path.resolve(base)+path.sep)||!fs.existsSync(p)){if(!u.endsWith('/favicon.ico'))missing.push(u);return route.fulfill({status:404,body:''});}
   const contentType={'.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8'}[path.extname(p)];
   return route.fulfill({path:p,contentType});
  });
  await page.goto(origin+bank+'#co-workshop-08-22');
  assert.equal(await page.locator('html').getAttribute('data-edd-compatibility'),'2.0.0-alpha.14');
  await page.evaluate(()=>document.fonts.ready);
  for(const width of [390,1366]){
   await page.setViewportSize({width,height:930});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));
  }
  const pdf=await page.pdf({path:out,format:'A4',preferCSSPageSize:true,printBackground:true});
  assert.ok(pdf.length>1000);
  const info=execFileSync('pdfinfo',[out],{encoding:'utf8'});
  assert.match(info,/Page size:.*\(A4\)/);
  assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
  console.log('Classes & Objects pinned candidate: 314 questions; 241 authored SVGs; mobile, desktop, A4 smoke passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
