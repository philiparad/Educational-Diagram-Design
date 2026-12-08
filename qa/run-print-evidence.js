/* Native print evidence. Intercept the print dialog, not the bank's preparation logic.
 Usage: node qa/run-print-evidence.js WEBSITE_CHECKOUT OUTPUT_DIRECTORY */
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const {PNG}=require('pngjs');
const mathjaxRoot=path.dirname(require.resolve('mathjax/package.json'));
const mathjaxPrefix='https://cdn.jsdelivr.net/npm/mathjax@3.2.2/';
async function routeResource(route,origin,blocked){
 const url=route.request().url();
 if(url.startsWith(origin+'/')||url.startsWith('data:')||url.startsWith('blob:'))return route.continue();
 if(url.startsWith(mathjaxPrefix)){
  const rel=decodeURIComponent(new URL(url).pathname.split('/mathjax@3.2.2/')[1]||'');
  const file=path.resolve(mathjaxRoot,rel);
  if(file.startsWith(mathjaxRoot+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file,contentType:file.endsWith('.js')?'application/javascript':undefined});
 }
 blocked.push(url);return route.abort();
}
function isA4(size){
 const m=String(size).match(/^(\d+(?:\.\d+)?)\s+x\s+(\d+(?:\.\d+)?)\s+pts(?:\s+\(.*\))?$/);
 if(!m)return false;
 const [w,h]=m.slice(1).map(Number);
 return Math.abs(w-210*72/25.4)<=1&&Math.abs(h-297*72/25.4)<=1;
}
function inspectPage(file){
 const png=PNG.sync.read(fs.readFileSync(file),{checkCRC:true});
 let ink=0,minX=png.width,minY=png.height,maxX=-1,maxY=-1;
 for(let y=0;y<png.height;y++)for(let x=0;x<png.width;x++){
  const i=(y*png.width+x)*4;
  if(png.data[i+3]>0&&Math.min(png.data[i],png.data[i+1],png.data[i+2])<180){ink++;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}
 }
 return {width:png.width,height:png.height,inkPixels:ink,inkRatio:ink/(png.width*png.height),nearBlank:ink<50,inkBounds:ink?{minX,minY,maxX,maxY}:null,edgeInk:ink>0&&(minX<3||minY<3||maxX>=png.width-3||maxY>=png.height-3)};
}
const {banks,sourceIds,hash}=require('./run-bank-inventory');
async function run(base,out){
 fs.mkdirSync(out,{recursive:true});
 const server=http.createServer((req,res)=>{try{
  const file=path.resolve(base,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(!file.startsWith(base+path.sep)){res.writeHead(403).end();return;}
  res.setHeader('Content-Type',{'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'}[path.extname(file)]||'application/octet-stream');
  res.end(fs.readFileSync(file));
 }catch(e){res.writeHead(404).end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;const report=[];
 try{
 browser=await chromium.launch();
 for(const bank of banks)for(const mode of ['questions','solutions']){
  const context=await browser.newContext({viewport:{width:794,height:1123},deviceScaleFactor:1});
  const page=await context.newPage(),errors=[],blocked=[];
  const entry={bank:bank.name,mode,status:'NEEDS_REVIEW',errors,limitations:['Native print control exercised with pinned local MathJax; other external resources blocked.','Page raster and semantic review remain mandatory.']};
  try{
   await context.route('**/*',route=>routeResource(route,origin,blocked));
   await page.addInitScript(()=>{window.__eddPrintCalls=0;window.print=()=>{window.__eddPrintCalls++;};});
   page.on('pageerror',e=>errors.push(e.message));
   page.on('dialog',d=>d.dismiss());
   const source=fs.readFileSync(path.join(base,bank.path),'utf8');
   entry.sourceSha256=hash(source);entry.expectedQuestionCount=sourceIds(bank,source).length;
   await page.goto(origin+'/'+bank.path,{waitUntil:'domcontentloaded'});
   await page.locator(bank.root+' '+bank.cardSelector).first().waitFor();
   await page.evaluate(async()=>{if(window.MathJax?.startup?.promise)await window.MathJax.startup.promise;await document.fonts.ready;});
   const button=bank.name==='queue'?(mode==='questions'?'#print-questions':'#print-solutions'):(mode==='questions'?'#printQ':'#printS');
   await page.locator(button).click({timeout:10000});
   await page.waitForFunction(()=>window.__eddPrintCalls===1,{},{timeout:15000});
   await page.emulateMedia({media:'print'});
   entry.layout=await page.evaluate(({name,mode})=>{
    const scope=name==='queue'?document.body:document.querySelector('#printHost');
    if(!scope)throw Error('Missing native print host');
    const visible=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none';
    const cards=[...scope.querySelectorAll(name==='queue'?'.question-card':'.printPage,.printQuestion,article.question')].filter(visible);
    const diagrams=[...scope.querySelectorAll('[data-edd-style="gallery"],figure[data-diagram-id]')].filter(e=>visible(e)&&!e.parentElement?.closest('[data-edd-style="gallery"],figure[data-diagram-id]'));
    return {cardCount:cards.length,diagramCount:diagrams.length,direction:getComputedStyle(scope).direction,unrenderedMath:cards.filter(e=>e.innerText.includes('\\(')||e.innerText.includes('\\[')).length,codeDirectionWarnings:[...scope.querySelectorAll('pre')].filter(e=>visible(e)&&getComputedStyle(e).direction!=='ltr').length};
   },{name:bank.name,mode});
   if(!entry.layout.cardCount)throw Error('Native print content is empty');
   const dir=path.join(out,bank.name,mode);fs.mkdirSync(dir,{recursive:true});
   const pdf=path.join(dir,'native.pdf');
   const buffer=await page.pdf({path:pdf,format:'A4',preferCSSPageSize:true,printBackground:true});
   entry.pdfSha256=hash(buffer);
   const info=execFileSync('pdfinfo',[pdf],{encoding:'utf8'});
   entry.pageCount=Number(info.match(/^Pages:\s+(\d+)/m)?.[1]);
   entry.pageSize=info.match(/^Page size:\s+(.+)$/m)?.[1]||null;
   if(!entry.pageCount||!entry.pageSize)throw Error('PDF page metadata unavailable');
   execFileSync('pdftoppm',['-png','-r','96',pdf,path.join(dir,'page')],{timeout:180000});
   entry.pages=fs.readdirSync(dir).filter(n=>/^page-\d+\.png$/.test(n)).sort().map(n=>({file:n,sha256:hash(fs.readFileSync(path.join(dir,n))),...inspectPage(path.join(dir,n))}));
   if(entry.pages.length!==entry.pageCount)throw Error('PDF raster coverage mismatch');
   entry.nearBlankPages=entry.pages.filter(p=>p.nearBlank).map(p=>p.file);
   entry.edgeInkPages=entry.pages.filter(p=>p.edgeInk).map(p=>p.file);
   entry.status='CAPTURED_NEEDS_REVIEW';
   entry.a4=isA4(entry.pageSize);
  }catch(e){entry.error=e.message;}
  finally{entry.blockedExternalResources=[...new Set(blocked)];report.push(entry);await context.close();}
 }
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
 fs.writeFileSync(path.join(out,'print-report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report.map(({pages,blockedExternalResources,...e})=>({...e,rasterPages:pages?.length??0,blockedCount:blockedExternalResources.length})),null,2));
 if(report.some(e=>e.status!=='CAPTURED_NEEDS_REVIEW'||!e.a4||e.errors.length||e.layout.cardCount!==e.expectedQuestionCount||e.layout.unrenderedMath||e.layout.codeDirectionWarnings||e.nearBlankPages.length||e.edgeInkPages.length))process.exitCode=1;
}
module.exports={inspectPage,isA4};
if(require.main===module){if(!process.argv[2]||!process.argv[3])throw Error('Specify website checkout and evidence directory');run(path.resolve(process.argv[2]),path.resolve(process.argv[3])).catch(e=>{console.error(e);process.exitCode=1;});}
