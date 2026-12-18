'use strict';
// Exercise the actual student page and its native print preparation, not a mock layout.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const BANK='computers/Classes_and_Objects/Classes_And_Objects_Questions_Bank.html';
const SOURCE='9bcd918ff5207206b6c455c42dff27a4d6589cd1b7ca95e5aeab3f5bb1988bac';
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
async function run(base,out){
 fs.mkdirSync(out,{recursive:true});
 const source=fs.readFileSync(path.join(base,BANK),'utf8');
 if(sha(source)!==SOURCE)throw Error('Pinned source mismatch');
 const expected=JSON.parse(source.match(/<script[^>]*id=["']bankData["'][^>]*>([\s\S]*?)<\/script>/i)[1]).questions;
 if(expected.length!==314||new Set(expected.map(q=>q.id)).size!==314)throw Error('Invalid question inventory');
 const server=http.createServer((req,res)=>{try{
  const file=path.resolve(base,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(!file.startsWith(base+path.sep)){res.writeHead(403).end();return;}
  res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream');
  res.end(fs.readFileSync(file));
 }catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let browser; const report={sourceSha256:SOURCE,studentPath:BANK,profiles:[],print:[],errors:[],releaseStatus:'BLOCKED',visualStatus:'NEEDS_REVIEW'};
 try{
  browser=await chromium.launch();
  for(const width of [1366,390,320]){
   const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1});
   const page=await context.newPage(),records=[],failures=[];
   page.on('pageerror',e=>failures.push(e.message));page.on('requestfailed',r=>failures.push(r.url()+': '+r.failure()?.errorText));
   await context.route('**/*',r=>r.request().url().startsWith(origin+'/')||/^(data|blob):/.test(r.request().url())?r.continue():r.abort());
   try{
    await page.goto(origin+'/'+BANK,{waitUntil:'domcontentloaded'});await page.locator('#host article[data-id]').waitFor();
    for(const q of expected){
     const card=page.locator('#host article[data-id='+JSON.stringify(q.id)+']');
     await page.evaluate(id=>location.hash=id,q.id);await card.waitFor();
     await card.locator('details.solution').evaluate(e=>e.open=true);
     await page.evaluate(()=>document.fonts.ready);
     const check=await card.evaluate(c=>{
      const visible=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden'};
      const figs=[...c.querySelectorAll('figure')].filter(visible);
      return {id:c.dataset.id,solution:c.querySelector('details.solution')?.open,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+1,figures:figs.map(f=>{
       const r=f.getBoundingClientRect(),svg=f.querySelector('svg'),table=f.querySelector('table');
       const b=svg?.getBoundingClientRect();
       return {width:r.width,viewport:document.documentElement.clientWidth,overflow:r.right>document.documentElement.clientWidth+1||r.left< -1,svg:!!svg,accessible:!!(svg?.getAttribute('aria-label')||svg?.getAttribute('aria-labelledby')||svg?.querySelector('title')),visibleSvg:!!svg&&visible(svg),visibleTable:!!table&&visible(table),svgWidth:b?.width||0};
      })};
     });
     const expectedAssets=q.assets.filter(a=>a.placement==='solution'&&a.mime_type==='image/svg+xml').length;
     check.expectedSolutionAssets=expectedAssets;check.renderedSolutionAssets=await card.locator('.solution-diagram svg').count();
     if(!check.solution||check.overflow||check.renderedSolutionAssets!==expectedAssets||check.figures.some(f=>f.overflow||f.svg&&!f.accessible))failures.push('Layout/asset check '+q.id);
     records.push(check);
     const figures=card.locator('figure:visible');
     for(let n=0;n<await figures.count();n++){
      const file=path.join(out,'screen-'+width,q.id+'-'+n+'.png');fs.mkdirSync(path.dirname(file),{recursive:true});
      await figures.nth(n).screenshot({path:file,animations:'disabled',timeout:10000});
     }
    }
    if(width===1366){
     // Use actual UI confirmation flow. Intercept only the native dialog; PDF
     // is generated from the resulting production print DOM using Chromium.
     await page.evaluate(()=>{window.print=()=>{window.__eddPrintCalls=(window.__eddPrintCalls||0)+1;};});
     for(const [button,kind] of [['printQ','questions'],['printS','solutions'],['printBoth','both']]){
      await page.locator('#'+button).click();await page.locator('#printReviewConfirm').click();
      const ids=await page.locator('#printHost .printPage').evaluateAll(es=>es.map(e=>e.dataset.id));
      if(JSON.stringify(ids)!==JSON.stringify(expected.map(q=>q.id)))failures.push('Print identities '+kind);
      const calls=await page.evaluate(()=>window.__eddPrintCalls);
      await page.emulateMedia({media:'print'});await page.evaluate(()=>document.fonts.ready);
      const file=path.join(out,kind+'.pdf');
      await page.pdf({path:file,format:'A4',preferCSSPageSize:true,printBackground:true});
      const info=execFileSync('pdfinfo',[file],{encoding:'utf8'});
      const pages=Number(info.match(/^Pages:\s+(\d+)/m)?.[1]);
      const dimensions=execFileSync('pdfinfo',['-f','1','-l',String(pages),file],{encoding:'utf8'});
      const sizes=[...dimensions.matchAll(/^Page\s+\d+ size:\s+([\d.]+) x ([\d.]+) pts/mg)].map(m=>[Number(m[1]),Number(m[2])]);
      const a4=sizes.length===pages&&sizes.every(([w,h])=>Math.abs(w-595.28)<2&&Math.abs(h-841.89)<2);
      const text=execFileSync('pdftotext',['-layout',file,'-'],{encoding:'utf8',maxBuffer:32*1024*1024});
      const markers=new Set([...text.matchAll(/\bQ(\d{3})\b/g)].map(m=>Number(m[1])));
      const missingMarkers=expected.filter(q=>!markers.has(q.display_order)).map(q=>q.id);
      if(!a4||missingMarkers.length||calls!==report.print.length+1)failures.push('Native A4 size/coverage '+kind);
      report.print.push({mode:kind,questions:ids.length,ids,printCalls:calls,file:path.basename(file),sha256:sha(fs.readFileSync(file)),pages,a4,missingMarkers,status:'CAPTURED_NEEDS_REVIEW'});
      await page.emulateMedia({media:'screen'});
     }
    }
   }catch(e){failures.push(e.message);}finally{
    report.profiles.push({width,visited:records.length,records,failures,status:records.length===314&&!failures.length?'PASS':'FAIL'});await context.close();
   }
  }
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));}
 if(report.profiles.some(p=>p.status!=='PASS')||report.print.length!==3)process.exitCode=1;
}
if(require.main===module)run(path.resolve(process.argv[2]),path.resolve(process.argv[3])).catch(e=>{console.error(e);process.exitCode=1;});
