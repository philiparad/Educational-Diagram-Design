/* Read-only production-source inventory in an isolated Chromium context.
   Usage: node qa/run-bank-inventory.js <local website checkout> <output directory> */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const {chromium}=require('playwright');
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
  const context=await browser.newContext({viewport:{width:1366,height:900}}),page=await context.newPage(),errors=[],blocked=[];
  await context.route('**/*',route=>{const u=route.request().url();if(u.startsWith(origin+'/')||u.startsWith('data:')||u.startsWith('blob:'))return route.continue();blocked.push(u);return route.abort();});
  page.on('pageerror',e=>errors.push(e.message));
  try{
   const source=fs.readFileSync(path.join(base,b.path),'utf8'),expected=sourceIds(b,source);
   await page.goto(origin+'/'+b.path,{waitUntil:'domcontentloaded'});
   await page.locator(b.root+' '+b.cardSelector).first().waitFor({timeout:15000});
   await page.addScriptTag({path:path.join(__dirname,'rendered-semantics.js')});
   await page.addScriptTag({path:path.join(__dirname,'bank-inventory.js')});
   const states=[],visited=new Set(),identityErrors=[];
   async function snapshot(name,currentQuestionId){
    const data=await page.evaluate(opts=>EducationalDiagramInventory.collect(document,opts),{root:b.root,cardSelector:b.cardSelector,currentQuestionId,identityAttribute:b.identityAttribute});
    for(const q of data.questions)if(q.id)visited.add(q.id);
    if(data.summary.missingQuestionIds||data.summary.duplicateQuestionIds.length)identityErrors.push({state:name,summary:data.summary});
    for(const d of [...data.records,...data.outside])d.markupSha256=hash(d.markup);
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
   const report={bank:b.name,sourcePath:b.path,sourceSha256:hash(source),expectedQuestionIds:expected,visitedQuestionIds:[...visited],missing,unexpected,errors,identityErrors,blockedExternalResources:[...new Set(blocked)],states,coverage:expected&&!missing.length&&!unexpected.length&&!errors.length&&!identityErrors.length?'PASS':'NEEDS_REVIEW',limitations:['Print, lazy content and non-details solution controls require separate coverage','External resources intentionally blocked; not visual certification']};
   const semanticCounts={EXTRACTED:0,FAIL:0,UNAVAILABLE:0};
   for(const snapshot of states.filter(s=>s.state==='expanded'))for(const d of snapshot.records)semanticCounts[d.semanticStatus]++;
   report.semanticCounts=semanticCounts;report.semanticStatus=semanticCounts.FAIL?'FAIL':semanticCounts.UNAVAILABLE?'NEEDS_REVIEW':'EXTRACTED';
   fs.writeFileSync(path.join(out,b.name+'.json'),JSON.stringify(report,null,2));summary.push({bank:b.name,visited:visited.size,expected:expected?.length??null,coverage:report.coverage,semanticCounts,semanticStatus:report.semanticStatus,errors});
  }catch(e){summary.push({bank:b.name,coverage:'FAIL',error:e.message});}finally{await context.close();}
 }
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
 fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify(summary,null,2));if(summary.some(s=>s.coverage!=='PASS'||s.semanticStatus==='FAIL'))process.exitCode=1;
}
module.exports={banks,sourceIds,hash};
if(require.main===module){if(!process.argv[2]||!process.argv[3])throw Error('Specify local website checkout and output directory');run(path.resolve(process.argv[2]),path.resolve(process.argv[3])).catch(e=>{console.error(e);process.exitCode=1});}
