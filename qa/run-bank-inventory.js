/* Read-only production-source inventory in an isolated Chromium context.
   Usage: node qa/run-bank-inventory.js <local website checkout> <output directory> */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const {chromium}=require('playwright');
const {PNG}=require('pngjs');
const banks=[
 {name:'complexity',path:'computers/complexity/Complexity_Questions_Bank.html',root:'#host',cardSelector:'article[data-id]',navigation:'hash',json:'bankData'},
 {name:'recursion',path:'computers/recursion/Recursion_Bank.html',root:'#questionHost',cardSelector:'article.card',navigation:'hash',json:'bankData'},
 {name:'queue',path:'computers/queue/Queue_Questions_Bank.html',root:'body',cardSelector:'.question-card',navigation:'all',identityAttribute:'data-id'},
 {name:'linked-list',path:'computers/LinkedList/Linked_List_Questions_Bank.html',root:'#results',cardSelector:'article.question',navigation:'all',json:'questionData'},
 {name:'binary-tree',path:'computers/binaryTrees/Binary_Tree_Bank.html',root:'#questionHost',cardSelector:'article.card',navigation:'hash',json:'bankData'}
];
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const sourceIds=(b,source)=>{
 if(!b.json){
  const tags=[...source.matchAll(/<div\b[^>]*\bclass="question-card"[^>]*>/g)];
  const ids=tags.map(m=>m[0].match(/\bdata-id="([^"]+)"/)?.[1]);
  if(!ids.length||ids.some(x=>!x)||new Set(ids).size!==ids.length)throw Error('Invalid Queue source identities');
  return ids;
 }
 const m=source.match(new RegExp('<script[^>]*id=["\\\']'+b.json+'["\\\'][^>]*>([\\s\\S]*?)</script>','i'));
 if(!m)throw Error('Missing source JSON: '+b.name);
 const data=JSON.parse(m[1]),q=Array.isArray(data)?data:data.questions;
 if(!Array.isArray(q)||!q.length||q.some(x=>typeof x.id!=='string'||!x.id)||new Set(q.map(x=>x.id)).size!==q.length)throw Error('Invalid source question identities: '+b.name);
 return q.map(x=>x.id);
};
async function run(base,out){
 const profile=process.env.EDD_VIEWPORT||'desktop';
 const viewports={desktop:{width:1366,height:900},mobile:{width:390,height:844}};
 if(!Object.hasOwn(viewports,profile))throw Error('Unsupported viewport profile');
 const viewport=viewports[profile];
 fs.mkdirSync(out,{recursive:true});
 const server=http.createServer((req,res)=>{
  try{const file=path.resolve(base,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(base+path.sep)){res.writeHead(403).end();return;}
  const type={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'}[path.extname(file)]||'application/octet-stream';res.setHeader('Content-Type',type);res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;const summary=[];
 try{browser=await chromium.launch();
 for(const b of banks){
  const context=await browser.newContext({viewport,deviceScaleFactor:1}),page=await context.newPage(),errors=[],blocked=[];
  await context.route('**/*',route=>{const u=route.request().url();if(u.startsWith(origin+'/')||u.startsWith('data:')||u.startsWith('blob:'))return route.continue();blocked.push(u);return route.abort();});
  page.on('pageerror',e=>errors.push(e.message));
  try{
   const source=fs.readFileSync(path.join(base,b.path),'utf8'),expected=sourceIds(b,source);
   await page.goto(origin+'/'+b.path,{waitUntil:'domcontentloaded'});
   await page.locator(b.root+' '+b.cardSelector).first().waitFor({timeout:15000});
   await page.addScriptTag({path:path.join(__dirname,'rendered-semantics.js')});
   await page.addScriptTag({path:path.join(__dirname,'bank-inventory.js')});
   if(b.name==='queue')await page.addScriptTag({path:path.join(__dirname,'legacy-queue.js')});
   await page.evaluate(()=>document.fonts.ready);
   const states=[],visited=new Set(),identityErrors=[],visualEvidence=[];
   const capture=process.env.EDD_CAPTURE_VISUAL==='1';
   if(capture)fs.mkdirSync(path.join(out,'screenshots',b.name),{recursive:true});
   async function snapshot(name,currentQuestionId){
    const data=await page.evaluate(opts=>EducationalDiagramInventory.collect(document,opts),{root:b.root,cardSelector:b.cardSelector,currentQuestionId,identityAttribute:b.identityAttribute,captureMarkers:capture&&name==='expanded',capturePrefix:b.name,legacyLinked:b.name==='linked-list',legacyTree:b.name==='binary-tree',legacyRecursion:b.name==='recursion',legacyQueue:b.name==='queue'});
    for(const q of data.questions)if(q.id)visited.add(q.id);
    if(data.summary.missingQuestionIds||data.summary.duplicateQuestionIds.length)identityErrors.push({state:name,summary:data.summary});
    for(const d of [...data.records,...data.outside]){d.markupSha256=hash(d.markup);if(d.alternate)d.alternate.markupSha256=hash(d.alternate.markup);}
    if(capture&&name==='expanded'){
     for(const d of data.records){
      const identity=JSON.stringify([b.name,d.questionId,d.role,d.diagramId||d.ordinal]);
      const filename=hash(identity)+'.png';
      const relativePath='screenshots/'+b.name+'/'+filename;
      const entry={identity,questionId:d.questionId,role:d.role,diagramId:d.diagramId,ordinal:d.ordinal,markupSha256:d.markupSha256,status:'NEEDS_REVIEW'};
      try{
       if(d.hidden&&!d.alternate)throw Error('Diagram remains hidden in expanded state; no visible associated alternative');
       const kind=d.hidden?'responsive-alternate':'primary';
       entry.representation=kind;
       if(d.hidden){entry.alternateMarkupSha256=d.alternate.markupSha256;entry.alternateSemanticStatus=d.alternate.semanticStatus;}
       const target=page.locator('[data-inventory-capture='+JSON.stringify(d.captureKey+(d.hidden?'-alternate':''))+']');
       if(await target.count()!==1)throw Error('Nonunique capture locator');
       // Wait for fonts and painted frames after hash navigation and details expansion.
       // Keep strict pixel comparison; do not mask differences.
       await target.evaluate(async e=>{
        e.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
        await document.fonts.ready;
        await Promise.all(Array.from(e.querySelectorAll('img'),img=>img.decode().catch(()=>{})));
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
       });
       const box=await target.boundingBox();
       if(!box||box.width<=0||box.height<=0)throw Error('Empty capture bounds');
       entry.layout=await target.evaluate(e=>{const r=e.getBoundingClientRect(),width=document.documentElement.clientWidth;let clipping=[];for(let p=e.parentElement;p;p=p.parentElement){const s=getComputedStyle(p),b=p.getBoundingClientRect();if(['hidden','clip','auto','scroll'].includes(s.overflowX)&&p.clientWidth>0&&(r.left<b.left+p.clientLeft-1||r.right>b.left+p.clientLeft+p.clientWidth+1))clipping.push({tag:p.localName,overflowX:s.overflowX,id:p.id||null});}return {viewportWidth:width,diagramWidth:r.width,viewportOverflow:r.width>width+1,documentOverflow:document.documentElement.scrollWidth>width+1,clippingAncestors:clipping};});
       // Record fractional capture geometry for repeatability diagnosis.
       // Capture the entire element; do not crop or ignore its bottom edge.
       const captureGeometry=await target.evaluate(e=>{
        const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,scrollX:window.scrollX,scrollY:window.scrollY,devicePixelRatio:window.devicePixelRatio};
       });
       entry.captureGeometry=captureGeometry;
       // Crop an unchanged viewport raster, not a full-page screenshot: full-page
       // capture can relayout the document between measuring and painting.
       const rect=await target.evaluate(e=>{
        const r=e.getBoundingClientRect();
        const x=Math.floor(r.left),y=Math.floor(r.top);
        return {x,y,width:Math.ceil(r.right)-x,height:Math.ceil(r.bottom)-y};
       });
       const raster=PNG.sync.read(await page.screenshot({animations:'allow',caret:'initial',timeout:5000,scale:'css'}));
       const after=await target.evaluate(e=>{
        const r=e.getBoundingClientRect();
        const x=Math.floor(r.left),y=Math.floor(r.top);
        return {x,y,width:Math.ceil(r.right)-x,height:Math.ceil(r.bottom)-y};
       });
       if(JSON.stringify(rect)!==JSON.stringify(after))throw Error('Diagram moved during viewport capture');
       if(rect.x<0||rect.y<0||rect.x+rect.width>raster.width||rect.y+rect.height>raster.height)throw Error('Diagram does not fit fully inside viewport');
       const image=new PNG({width:rect.width,height:rect.height});
       PNG.bitblt(raster,image,rect.x,rect.y,rect.width,rect.height,0,0);
       const buffer=PNG.sync.write(image);
       entry.captureBounds={...rect,coordinateSpace:'viewport'};
       fs.writeFileSync(path.join(out,relativePath),buffer);
       Object.assign(entry,{status:'CAPTURED',path:relativePath,sha256:hash(buffer),width:box.width,height:box.height});
      }catch(e){entry.error=e.message;}
      visualEvidence.push(entry);
     }
     await page.evaluate(()=>document.querySelectorAll('[data-inventory-capture]').forEach(e=>e.removeAttribute('data-inventory-capture')));
    }
    states.push({state:name,...data});
   }
   async function setSolutions(open){await page.locator(b.root+' '+b.cardSelector).evaluateAll((cards,open)=>{for(const card of cards)for(const d of card.querySelectorAll('details.solution,details.solution-detail'))d.open=open;},open);}
   if(b.navigation==='hash'){
    for(const id of expected){
     // A mutation counter ensures the hashchange render is complete before assigning an ID.
     await page.evaluate(id=>new Promise(resolve=>{if(decodeURIComponent(location.hash.slice(1))===id){resolve();return;}window.addEventListener('hashchange',()=>requestAnimationFrame(()=>resolve()),{once:true});location.hash=encodeURIComponent(id);}),id);
     await page.locator(b.root+' '+b.cardSelector).first().waitFor();
     const actual=await page.locator(b.root+' '+b.cardSelector).first().evaluate(e=>e.dataset.id||e.dataset.questionId||e.querySelector('.questionhead + .small')?.textContent||e.textContent.slice(0,500));
     if(!(actual===id||actual.endsWith('· '+id)))throw Error('Question identity mismatch: '+id+' / '+actual.slice(0,150));
     await setSolutions(false);await snapshot('collapsed',id);await setSolutions(true);await snapshot('expanded',id);
    }
   }else{await setSolutions(false);await snapshot('collapsed');await setSolutions(true);await snapshot('expanded');}
   const missing=expected?expected.filter(id=>!visited.has(id)):[],unexpected=expected?[...visited].filter(id=>!expected.includes(id)):[];
   const report={profile,viewport,bank:b.name,sourcePath:b.path,sourceSha256:hash(source),expectedQuestionIds:expected,visitedQuestionIds:[...visited],missing,unexpected,errors,identityErrors,blockedExternalResources:[...new Set(blocked)],states,coverage:expected&&!missing.length&&!unexpected.length&&!errors.length&&!identityErrors.length?'PASS':'NEEDS_REVIEW',limitations:['Print, lazy content and non-details solution controls require separate coverage','External resources intentionally blocked; not visual certification']};
   const semanticCounts={EXTRACTED:0,FAIL:0,UNAVAILABLE:0};
   for(const snapshot of states.filter(s=>s.state==='expanded'))for(const d of snapshot.records)semanticCounts[d.semanticStatus]++;
   if(capture){report.visualEvidence=visualEvidence;report.visualStatus=visualEvidence.every(e=>e.status==='CAPTURED')?'CAPTURED_NEEDS_REVIEW':'NEEDS_REVIEW';}
   report.semanticCounts=semanticCounts;report.semanticStatus=semanticCounts.FAIL?'FAIL':semanticCounts.UNAVAILABLE?'NEEDS_REVIEW':'EXTRACTED';
   fs.writeFileSync(path.join(out,b.name+'.json'),JSON.stringify(report,null,2));summary.push({bank:b.name,visited:visited.size,expected:expected?.length??null,coverage:report.coverage,semanticCounts,semanticStatus:report.semanticStatus,visualStatus:report.visualStatus,visualCaptured:visualEvidence.filter(e=>e.status==='CAPTURED').length,visualExpected:visualEvidence.length,layoutReview:visualEvidence.filter(e=>e.layout&&(e.layout.viewportOverflow||e.layout.documentOverflow||e.layout.clippingAncestors.length)).length,errors});
  }catch(e){summary.push({bank:b.name,coverage:'FAIL',error:e.message});}finally{await context.close();}
 }
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
 fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify(summary,null,2));if(summary.some(s=>s.coverage!=='PASS'||s.semanticStatus==='FAIL'))process.exitCode=1;
}
module.exports={banks,sourceIds,hash};
if(require.main===module){if(!process.argv[2]||!process.argv[3])throw Error('Specify local website checkout and output directory');run(path.resolve(process.argv[2]),path.resolve(process.argv[3])).catch(e=>{console.error(e);process.exitCode=1});}
