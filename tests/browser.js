const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async()=>{const browser=await chromium.launch({headless:true});try{
const page=await browser.newPage({acceptDownloads:true,viewport:{width:1200,height:900}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:8765/');
await page.waitForURL('**/examples/v2-gallery/index.html');
await page.locator('edu-visual[data-ready="true"]').last().waitFor();
assert.equal(await page.locator('edu-visual[data-ready="true"]').count(),21);
const galleryTree=page.locator('edu-visual[type="binary-tree"]');
assert.equal(await galleryTree.locator('g[data-tree-id] > circle').count(),5);
await galleryTree.getByRole('button',{name:'הבא',exact:true}).click();
assert.equal(await galleryTree.locator('g[data-tree-id] > circle[fill="#f6ded3"]').count(),1);
await galleryTree.getByRole('button',{name:'איפוס',exact:true}).click();

assert.equal(await page.locator('script[src*="v2.0.0-alpha.16"]').count(),1);
await page.getByRole('link',{name:'סטודיו SVG קלאסי (V2)'}).click();
await page.waitForURL('**/studio-classic.html');
await page.goto('http://127.0.0.1:8765/studio-v1.3.0.html?bookmark=1#preview');
await page.waitForURL('**/studio-classic.html?bookmark=1#preview');
await page.locator('#preview svg').waitFor();
assert.equal(await page.locator('script[src*="dist/v2.0.0-alpha.15/"]').count(),1);
assert.equal(await page.locator('script[src$="src/diagrams.js"]').count(),0);
for(const type of await page.locator('#type option').evaluateAll(xs=>xs.map(x=>x.value))){
await page.selectOption('#type',type);assert.equal(await page.locator('#preview svg').count(),1);
assert.equal(await page.locator('#preview svg').getAttribute('data-edd-style'),'gallery');
assert.equal(await page.locator('#preview svg pattern').count(),1);
assert.ok(await page.locator('#preview svg metadata').textContent().then(t=>t.includes('SIL OPEN FONT LICENSE')));
assert.equal(await page.locator('#error').textContent(),'');
await page.locator('#preview svg').screenshot({path:'evidence/'+type+'.png'});
}
await page.selectOption('#language','he');await page.selectOption('#type','array');
assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
await page.fill('#data','שלום,עולם');await page.click('#generate');
assert.equal(await page.locator('#preview svg text').first().getAttribute('direction'),'rtl');
for(const [id,ext] of [['svg','svg'],['png','png'],['html','html']]){
const download=page.waitForEvent('download');await page.click('#'+id);const d=await download;assert.equal(d.suggestedFilename(),'diagram.'+ext);await d.saveAs('evidence/diagram.'+ext);assert.ok(fs.statSync('evidence/diagram.'+ext).size>50);
}
assert.ok(fs.readFileSync('evidence/diagram.png').subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
await page.click('#embed');
const classicEmbed=await page.locator('#embed-code').inputValue();
assert.match(classicEmbed,/dist\/v2\.0\.0-alpha\.15\/educational-diagrams\.js/);
assert.doesNotMatch(classicEmbed,/dist\/v1\.3\.0\//);
await page.screenshot({path:'evidence/hebrew-desktop.png',fullPage:true});await page.emulateMedia({media:'print'});assert.equal(await page.locator('#controls').isVisible(),false);await page.pdf({path:'evidence/a4.pdf',preferCSSPageSize:true});await page.emulateMedia({media:'screen'});
await page.setViewportSize({width:375,height:812});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.ok(await page.locator('#preview').evaluate(e=>e.scrollWidth>e.clientWidth));await page.click('#fit');assert.ok(await page.locator('#preview').evaluate(e=>e.scrollWidth<=e.clientWidth+1));await page.click('#readable');assert.ok(await page.locator('#preview').evaluate(e=>e.scrollWidth>e.clientWidth));await page.screenshot({path:'evidence/mobile-hebrew.png',fullPage:true});
await page.fill('#data','');await page.click('#generate');assert.ok(await page.locator('#svg').isDisabled());assert.deepEqual(errors,[]);console.log('Browser QA passed');

await page.setViewportSize({width:1200,height:900});
await page.goto('http://127.0.0.1:8765/examples/integration.html');
await page.locator('#array[data-ready="true"]').waitFor();
assert.equal(await page.locator('edu-diagram[data-ready="true"]').count(),4);
assert.equal(await page.locator('script[src*="/dist/v2.0.0-alpha.15/educational-diagrams.js"]').count(),1);
assert.equal(await page.locator('script[src*="/dist/v1.3.0/"]').count(),0);
assert.equal(await page.evaluate(()=>typeof customElements.get('edu-visual')),'function');
assert.equal(await page.evaluate(()=>EducationalDiagramIntegration.version),'1.3.0'); // compatibility API, not bundle version
assert.equal(await page.locator('#manual svg[data-edd-style="gallery"]').count(),1);
assert.equal(await page.getByRole('link',{name:'סטודיו התרשימים V2'}).getAttribute('href'),'visual-studio/');
assert.equal(await page.locator('#array svg').getAttribute('data-edd-style'),'gallery');
assert.equal(await page.locator('#array svg text').first().getAttribute('direction'),'rtl');
await page.fill('#values','21,42');await page.click('#update');
assert.ok(await page.locator('#array svg').textContent().then(t=>t.includes('42')));
await page.fill('#values','');await page.click('#update');assert.equal(await page.locator('#array').getAttribute('data-error'),'true');
await page.fill('#values','4,8,2,9');await page.click('#update');assert.equal(await page.locator('#array').getAttribute('data-ready'),'true');
assert.ok(await page.evaluate(()=>document.querySelector('#array').exportSVG().includes('<svg')));
assert.ok(await page.evaluate(()=>document.querySelector('#array').exportHTML().includes('<!doctype html>')));
const dlp=page.waitForEvent('download');await page.click('#download');const dl=await dlp;await dl.saveAs('evidence/integration.png');
assert.ok(fs.readFileSync('evidence/integration.png').subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
await page.addScriptTag({url:'http://127.0.0.1:8765/qa/diagram-audit.js'});
assert.equal(await page.evaluate(()=>EducationalDiagramQA.audit().status),'PASS');
await page.screenshot({path:'evidence/integration-desktop.png',fullPage:true});
await page.setViewportSize({width:375,height:812});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
assert.ok(await page.locator('#array .viewport').evaluate(e=>e.scrollWidth>e.clientWidth));
await page.locator('#array [data-action="fit"]').click();assert.ok(await page.locator('#array .viewport').evaluate(e=>e.scrollWidth<=e.clientWidth+1));await page.locator('#array [data-action="read"]').click();assert.ok(await page.locator('#array .viewport').evaluate(e=>e.scrollWidth>e.clientWidth));await page.locator('#array [data-action="plus"]').click();assert.ok(Number(await page.locator('#array').getAttribute('zoom'))>1.05);await page.locator('#array [data-action="read"]').click();assert.ok(await page.locator('#manual .edd-mounted-viewport').evaluate(e=>e.scrollWidth>e.clientWidth));await page.screenshot({path:'evidence/integration-mobile.png',fullPage:true});
await page.emulateMedia({media:'print'});assert.equal(await page.locator('label[for="values"]').isVisible(),false);assert.equal(await page.locator('#status').isVisible(),false);assert.equal(await page.locator('#array .toolbar').isVisible(),false);await page.pdf({path:'evidence/integration-a4.pdf',preferCSSPageSize:true});await page.emulateMedia({media:'screen'});
await page.goto('file://'+process.cwd()+'/examples/integration.html');await page.locator('#array[data-ready="true"]').waitFor();assert.equal(await page.locator('edu-diagram[data-ready="true"]').count(),4);
assert.deepEqual(errors,[]);console.log('V2 integration demo compatibility QA passed');

await page.setViewportSize({width:1200,height:900});
await page.goto('http://127.0.0.1:8765/examples/gallery-style/');
await page.locator('#stage svg').waitFor();
await page.evaluate(()=>document.fonts.ready);
assert.equal(await page.locator('#stage [data-slot="enrollment-name"]').textContent(),'Enrollment');
assert.equal(await page.locator('#stage svg').getAttribute('data-edd-style'),'gallery');
assert.ok(await page.evaluate(()=>document.fonts.check('10px Geist Mono')));
await page.locator('#stage svg').screenshot({path:'evidence/gallery-er.png'});
await page.selectOption('#type','scatter');
assert.equal(await page.locator('#stage [data-point]').count(),12);
assert.ok(await page.locator('#stage [data-trend]').evaluate(e=>Number(e.getAttribute('y1'))>Number(e.getAttribute('y2'))));
await page.locator('#stage svg').screenshot({path:'evidence/gallery-scatter.png'});
await page.setViewportSize({width:375,height:812});
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await page.click('#fit');
assert.ok(await page.locator('#stage').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
await page.locator('summary', {hasText:'Edit the example data'}).click();
const edited=JSON.parse(await page.locator('#data').inputValue());
edited.points=[[0,0],[20,100]];
await page.fill('#data',JSON.stringify(edited));await page.click('#render');
assert.equal(await page.locator('#stage [data-trend]').getAttribute('y2'),'40');
edited.points=[[5,0],[25,100]];
await page.fill('#data',JSON.stringify(edited));await page.click('#render');
assert.ok((await page.locator('#error').textContent()).includes('ranges'));
assert.equal(await page.locator('#stage [data-point]').count(),2);
const galleryDownload=page.waitForEvent('download');await page.click('#save');
await (await galleryDownload).saveAs('evidence/gallery-export.svg');
assert.ok(fs.readFileSync('evidence/gallery-export.svg','utf8').includes('Copyright (c) 2025 Cathryn Lavery'));
assert.deepEqual(errors,[]);console.log('Upstream gallery-style templates passed');


await page.emulateMedia({media:'screen'});
await page.setViewportSize({width:1280,height:900});
await page.goto('http://127.0.0.1:8765/examples/v2-gallery/');
await page.locator('edu-visual[data-ready="true"]').last().waitFor();
assert.equal(await page.locator('edu-visual[data-ready="true"]').count(),21);
for(const type of ['array','binary-tree','probability-tree','linked','queue','stack','recursion','automata','uml','flowchart','scatter','bar-chart','linked-graph','multi-queue','trace-table','recursion-tree','sequence','layers','heatmap','data-flow']){
 const el=page.locator('edu-visual[type="'+type+'"]:not(#solution-example)');
 assert.equal(await el.locator('svg').getAttribute('data-edd-style'),'gallery');
 assert.equal(await el.locator('svg pattern').count(),1);
 assert.ok(await el.evaluate(e=>e.exportSVG().includes('<svg')));
 assert.ok(await el.evaluate(e=>e.exportHTML().includes('<!doctype html>')));
 assert.ok(await el.evaluate(async e=>(await e.exportPNG()).size>100));
 await el.locator('svg').screenshot({path:'evidence/v2-'+type+'.png'});
}
const solution=page.locator('#solution-example');
assert.equal(await solution.getAttribute('data-solution-state'),'hidden');
assert.equal(await solution.locator('.controls').isVisible(),false);
assert.equal(await solution.locator('.solution-toggle').getAttribute('aria-expanded'),'false');
assert.ok(!(await solution.evaluate(e=>e.exportSVG())).includes('SOLUTION_TOKEN_739'));
assert.ok(!(await solution.evaluate(e=>e.exportHTML())).includes('SOLUTION_TOKEN_739'));
assert.ok(await solution.evaluate(async e=>(await e.exportPNG()).size>0));
await solution.locator('.solution-toggle').click();
assert.equal(await solution.getAttribute('data-solution-state'),'revealed');
await solution.getByRole('button',{name:'הבא',exact:true}).click();
assert.match(await solution.evaluate(e=>e.exportSVG()),/SOLUTION_TOKEN_739/);
assert.match(await solution.evaluate(e=>e.exportHTML()),/SOLUTION_TOKEN_739/);
await solution.locator('.solution-toggle').click();
assert.equal(await solution.getAttribute('data-solution-state'),'hidden');
assert.ok(!(await solution.evaluate(e=>e.exportHTML())).includes('SOLUTION_TOKEN_739'));
await solution.locator('.solution-toggle').click();
assert.ok(!(await solution.evaluate(e=>e.exportSVG())).includes('SOLUTION_TOKEN_739'));
await solution.evaluate(e=>e.setAttribute('title','Updated solution'));
assert.equal(await solution.getAttribute('data-solution-state'),'hidden');
const worksheet=page.locator('edu-visual[type="trace-table"]');
assert.equal(await worksheet.locator('[data-worksheet-blank="true"]').count(),8);
assert.equal(await worksheet.locator('.controls').isVisible(),false);
assert.ok(!(await worksheet.evaluate(e=>e.exportSVG())).includes('data-answer'));
const mq=page.locator('edu-visual[type="multi-queue"]');
assert.equal(await mq.locator('[data-queue]').count(),2);
assert.match(await mq.locator('svg').textContent(),/Empty/);
const shared=page.locator('edu-visual[type="linked-graph"]');
assert.equal(await shared.locator('[data-node-id="C"]').count(),1);
assert.equal(await shared.locator('[data-next-to="C"]').count(),2);
const callTree=page.locator('edu-visual[type="recursion-tree"]');
assert.equal(await callTree.locator('[data-call-id]').count(),1);
assert.ok(!(await callTree.evaluate(e=>e.exportSVG())).includes('return 2'));
const callNext=callTree.getByRole('button',{name:'הבא',exact:true});
for(let i=0;i<40&&await callNext.isEnabled();i++)await callNext.click();
assert.equal(await callNext.isDisabled(),true);
assert.equal(await callTree.locator('[data-phase="returned"]').count(),5);
assert.match(await callTree.locator('output').textContent(),/Complete: Fib\(3\) = 2/);
await callTree.locator('svg').screenshot({path:'evidence/v2-recursion-tree-complete.png'});
await callTree.getByRole('button',{name:'איפוס',exact:true}).click();
assert.equal(await callTree.locator('[data-call-id]').count(),1);
const rec=page.locator('edu-visual[type="recursion"]');
const next=rec.getByRole('button',{name:'הבא',exact:true});
for(let i=0;i<30&&await next.isEnabled();i++)await next.click();
assert.equal(await next.isDisabled(),true);
assert.ok((await rec.locator('output').textContent()).includes('Factorial(4) = 24'));
await rec.getByRole('button',{name:'איפוס',exact:true}).click();
assert.ok((await rec.locator('output').textContent()).includes('Factorial(4)'));
const aut=page.locator('edu-visual[type="automata"]');
for(let i=0;i<3;i++)await aut.getByRole('button',{name:'הבא',exact:true}).click();
assert.match(await aut.locator('output').textContent(),/Accepted/);
const queue=page.locator('edu-visual[type="queue"]:not(#solution-example)');
await queue.getByRole('button',{name:'הבא',exact:true}).click();
assert.ok((await queue.locator('svg').textContent()).includes('40'));
await page.screenshot({path:'evidence/v2-gallery-desktop.png',fullPage:true});
for(const width of [320,375,390,768]){
 await page.setViewportSize({width,height:812});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const layouts=await page.locator('edu-visual').evaluateAll(nodes=>nodes.map(e=>{const v=e.shadowRoot.querySelector('.viewport'),s=v.querySelector('svg');return {size:v.dataset.size,width:v.clientWidth,svg:s.getBoundingClientRect().width,scroll:v.scrollWidth};}));
 assert.ok(layouts.every(v=>v.size==='fit'&&v.svg<=v.width+1&&v.scroll<=v.width+1),JSON.stringify(layouts));
 await page.screenshot({path:'evidence/v2-gallery-mobile-'+width+'.png',fullPage:true});
}
await page.setViewportSize({width:375,height:812});
const wide=page.locator('edu-visual[type="flowchart"]');
await wide.locator('.size-toggle').click();
assert.equal(await wide.locator('.size-toggle').getAttribute('aria-pressed'),'true');
assert.ok(await wide.locator('.viewport').evaluate(v=>v.scrollWidth>v.clientWidth));
await wide.locator('.size-toggle').click();
assert.equal(await wide.locator('.size-toggle').getAttribute('aria-pressed'),'false');
assert.ok(await wide.locator('.viewport').evaluate(v=>v.scrollWidth<=v.clientWidth+1));
await page.screenshot({path:'evidence/v2-gallery-mobile.png',fullPage:true});
await page.emulateMedia({media:'print'});
assert.equal(await rec.locator('.controls').isVisible(),false);
assert.equal(await rec.locator('.size-toggle').isVisible(),false);
assert.ok(await page.locator('edu-visual').evaluateAll(nodes=>nodes.every(e=>parseFloat(getComputedStyle(e.shadowRoot.querySelector('svg')).maxHeight)<=210*96/25.4+1)));
await page.pdf({path:'evidence/v2-gallery-a4.pdf',preferCSSPageSize:true});
assert.deepEqual(errors,[]);

await page.emulateMedia({media:'screen'});
await page.addScriptTag({url:'http://127.0.0.1:8765/qa/diagram-audit.js'});
const audit=await page.evaluate(()=>EducationalDiagramQA.audit());
assert.equal(audit.count,21);assert.equal(audit.status,'PASS');assert.equal(audit.releaseStatus,'NEEDS_REVIEW');
 const coverage=await page.evaluate(()=>EducationalDiagramQA.audit(document,{expectedCount:22}));
 assert.equal(coverage.status,'FAIL');assert.equal(coverage.releaseStatus,'BLOCKED');assert.ok(coverage.findings.some(f=>f.code==='EDD-COVERAGE'));
 const matched=await page.evaluate(()=>EducationalDiagramQA.audit(document,{expectedCount:21}));
 assert.equal(matched.status,'PASS');assert.equal(matched.expectedCount,21);assert.equal(matched.schemaVersion,1);assert.ok(Array.isArray(matched.pins));
 const empty=await page.evaluate(()=>{const doc=document.implementation.createHTMLDocument('empty');const meta=doc.createElement('meta');meta.name='edu-diagram-policy';meta.content='v2';doc.head.append(meta);return EducationalDiagramQA.audit(doc);});
 assert.equal(empty.status,'FAIL');assert.equal(empty.releaseStatus,'BLOCKED');assert.ok(empty.findings.some(f=>f.code==='EDD-COVERAGE'));
const broken=await page.evaluate(()=>{const n=document.querySelector('edu-visual');const svg=n.shadowRoot.querySelector('svg');svg.removeAttribute('data-edd-style');const result=EducationalDiagramQA.audit();svg.setAttribute('data-edd-style','gallery');return result;});
assert.equal(broken.status,'FAIL');assert.ok(broken.findings.some(f=>f.code==='EDD-STYLE'));
const missing=await page.evaluate(()=>{const svg=document.querySelector('edu-visual').shadowRoot.querySelector('svg');const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('marker-end','url(#missing)');svg.append(p);const result=EducationalDiagramQA.audit();p.remove();return result;});
assert.ok(missing.findings.some(f=>f.code==='EDD-REF'));
fs.writeFileSync('evidence/v2-host-audit.json',JSON.stringify(audit,null,2));

console.log('V2 Gallery browser QA passed');


await page.emulateMedia({media:'screen'});
await page.setViewportSize({width:1280,height:900});
// Serve pinned dependencies locally in CI rather than depending on CDN availability.
await page.route('https://cdn.jsdelivr.net/npm/jsxgraph@1.10.1/**',async route=>{
 const file=route.request().url().split('/').at(-1);
 if(!['jsxgraph.css','jsxgraphcore.js'].includes(file))return route.abort();
 await route.fulfill({path:'node_modules/jsxgraph/distrib/'+file,contentType:file.endsWith('.css')?'text/css':'application/javascript'});
});
await page.route('https://cdn.jsdelivr.net/npm/mathjax@3.2.2/**',async route=>{
 const path=route.request().url().split('mathjax@3.2.2/')[1];
 if(!path||path.includes('..')||!fs.existsSync('node_modules/mathjax/'+path))return route.abort();
 await route.fulfill({path:'node_modules/mathjax/'+path,contentType:'application/javascript'});
});
await page.goto('http://127.0.0.1:8765/examples/math-gallery/');
await page.locator('[data-type][data-ready="true"]').last().waitFor();
assert.equal(await page.locator('[data-type][data-ready="true"]').count(),3);
assert.equal(await page.locator('[data-error]').count(),0);
for(const type of ['quadratic','integral','unit-circle']){
 const section=page.locator('[data-type="'+type+'"]');
 assert.ok(await section.locator('.jxgbox svg').count()>0);
 await section.locator('button[data-action="zoomIn"]').click();
 await section.locator('button[data-action="reset"]').click();
 await section.locator('.jxgbox').screenshot({path:'evidence/math-'+type+'.png'});
}
assert.match(await page.locator('#integral output').textContent(),/9/);
await page.setViewportSize({width:375,height:812});
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await page.screenshot({path:'evidence/math-mobile.png',fullPage:true});
await page.emulateMedia({media:'print'});
assert.equal(await page.locator('#quadratic .controls').isVisible(),false);
await page.pdf({path:'evidence/math-a4.pdf',preferCSSPageSize:true});
assert.deepEqual(errors,[]);
console.log('JSXGraph mathematical gallery browser QA passed');


await page.emulateMedia({media:'screen'});
await page.setViewportSize({width:1280,height:900});
await page.goto('http://127.0.0.1:8765/examples/visual-studio/');
await page.locator('#preview edu-visual[data-ready="true"]').waitFor();
assert.equal(await page.locator('#templates button').count(),20);

const embed=await page.locator('#embed').inputValue();
const pinned='https://philiparad.github.io/Educational-Diagram-Design/dist/v2.0.0-alpha.16/educational-diagrams.js';
assert.ok(embed.startsWith('<script defer src="'+pinned+'"></script>\n<edu-visual '));
const host=await browser.newPage({viewport:{width:390,height:900}});
try {
 await host.route(pinned,r=>r.fulfill({path:'dist/v2.0.0-alpha.16/educational-diagrams.js',contentType:'text/javascript'}));
 await host.setContent('<!doctype html><html lang="he" dir="rtl"><meta name="viewport" content="width=device-width">'+embed);
 await host.locator('edu-visual[data-ready="true"]').waitFor();
 const before=await host.locator('edu-visual svg').evaluate(e=>e.outerHTML);
 await host.getByRole('button',{name:/הבא|next/i}).click();
 assert.notEqual(await host.locator('edu-visual svg').evaluate(e=>e.outerHTML),before);
 assert.ok(await host.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
}finally{await host.close();}

for(const type of ['linked-graph','multi-queue','trace-table']){
 await page.fill('#search',type);
 await page.locator('#templates button').click();
 assert.equal(await page.locator('#preview edu-visual[data-ready="true"]').count(),1);
 assert.match(await page.locator('#embed').inputValue(),new RegExp('type="'+type+'"'));
 await page.locator('#preview svg').screenshot({path:'evidence/studio-'+type+'.png'});
}
assert.equal(await page.locator('#preview [data-worksheet-blank="true"]').count(),8);
await page.locator('#fields input[placeholder="Blank / null"]').first().fill('given');
await page.locator('#fields input[placeholder="Blank / null"]').first().press('Tab');
assert.equal(await page.locator('#preview [data-worksheet-blank="true"]').count(),7);
await page.fill('#search','binary-tree');
assert.equal(await page.locator('#templates button').count(),1);
await page.locator('#templates button').click();
assert.match(await page.locator('#embed').inputValue(),/type="binary-tree"/);
await page.locator('#advanced summary').click();
await page.fill('#data','{invalid');await page.click('#render');
assert.equal(await page.locator('#svg').isDisabled(),true);
await page.click('#reset');assert.equal(await page.locator('#svg').isEnabled(),true);
await page.fill('#data','{"value":42}');await page.click('#render');
assert.match(await page.locator('#preview svg').textContent(),/42/);
for(const ext of ['svg','png','html']){
 const pending=page.waitForEvent('download');await page.click('#'+ext);const dl=await pending;
 assert.equal(dl.suggestedFilename(),'educational-visual.'+ext);
 await dl.saveAs('evidence/studio.'+ext);assert.ok(fs.statSync('evidence/studio.'+ext).size>50);
}
await page.locator('#fields input[aria-label="value"]').fill('43');
await page.locator('#fields input[aria-label="value"]').press('Tab');
assert.match(await page.locator('#preview svg').textContent(),/43/);
await page.click('#compare');
assert.equal(await page.locator('#comparison').isVisible(),true);
assert.equal(await page.locator('#original-preview edu-visual[data-ready="true"]').count(),1);
await page.click('#compare');
await page.click('#ui-language');
assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
await page.screenshot({path:'evidence/studio-hebrew.png',fullPage:true});
await page.click('#ui-language');
assert.equal(await page.locator('html').getAttribute('dir'),'ltr');
await page.fill('#search','');
await page.screenshot({path:'evidence/studio-desktop.png',fullPage:true});
await page.setViewportSize({width:375,height:812});
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await page.screenshot({path:'evidence/studio-mobile.png',fullPage:true});
assert.deepEqual(errors,[]);

await page.setViewportSize({width:1280,height:900});
await page.fill('#project-name','QA tree');
await page.click('#save-project');
assert.equal(await page.locator('#project-list').inputValue(),'QA tree');
await page.reload();
await page.locator('#preview edu-visual[data-ready="true"]').waitFor();
await page.selectOption('#project-list','QA tree');
await page.click('#load-project');
assert.match(await page.locator('#preview svg').textContent(),/43/);
const projectDownload=page.waitForEvent('download');
await page.click('#export-project');
const projectFile=await projectDownload;
await projectFile.saveAs('evidence/studio-project.json');
assert.equal(JSON.parse(fs.readFileSync('evidence/studio-project.json','utf8')).data.value,43);
await page.setInputFiles('#project-file','evidence/studio-project.json');
await page.locator('#status').filter({hasText:'Rendered successfully'}).waitFor();
await page.click('#a4');
assert.equal(await page.locator('#a4-dialog').isVisible(),true);
assert.match(await page.locator('#paper-visual svg').textContent(),/43/);
assert.ok(await page.locator('#paper').evaluate(e=>Math.abs(e.clientWidth/e.clientHeight-210/297)<.03));
await page.screenshot({path:'evidence/studio-a4-preview.png',fullPage:true});
await page.click('#close-a4');
await page.emulateMedia({media:'print'});
await page.pdf({path:'evidence/studio-a4.pdf',preferCSSPageSize:true});
await page.emulateMedia({media:'screen'});
page.once('dialog',d=>d.accept());
await page.click('#delete-project');
assert.equal(await page.locator('#project-list option').count(),0);
assert.deepEqual(errors,[]);

console.log('V2 Studio browser QA passed');

// Visit every published HTML entry point and reject old runtime requests,
// including dynamically injected scripts and the old unbundled studio loader.
const {execFileSync}=require('node:child_process');
const html=execFileSync('git',['ls-files','-z','--','*.html','*.htm'],{encoding:'utf8'}).split('\0').filter(Boolean);
const pageAudit=await browser.newContext();
try {
 const check=await pageAudit.newPage(), requests=new Set();
 const old=/\/dist\/v1\.3\.0\/|\/src\/(?:gallery-assets|diagrams)\.js(?:[?#]|$)/;
 const loader='/dist/v2.0.0-alpha.15/educational-diagrams.js';
 for(const [pattern,asset] of [
  ['**/cdn.jsdelivr.net/npm/jsxgraph@1.10.1/distrib/jsxgraph.css','node_modules/jsxgraph/distrib/jsxgraph.css'],
  ['**/cdn.jsdelivr.net/npm/jsxgraph@1.10.1/distrib/jsxgraphcore.js','node_modules/jsxgraph/distrib/jsxgraphcore.js'],
  ['**/cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg.js','node_modules/mathjax/es5/tex-svg.js'],
  ['https://philiparad.github.io/Educational-Diagram-Design'+loader,'dist/v2.0.0-alpha.15/educational-diagrams.js']
 ]) await check.route(pattern,r=>r.fulfill({path:asset}));
 check.on('request',req=>requests.add(req.url()));
 for(const file of html){
  requests.clear();
  await check.goto('http://127.0.0.1:8765/'+file);
  assert.deepEqual([...requests].filter(u=>old.test(u)),[],file);
  if(/cs-project-starter|integration|studio-classic|studio-v1/.test(file)){
   assert.ok([...requests].some(u=>u.endsWith(loader)),file);
   if(/cs-project-starter/.test(file))assert.equal(await check.locator('edu-diagram[data-ready="true"]').count(),2,file);
  }
 }
 console.log('No V1.3.0 script requests on '+html.length+' published HTML entry points');
} finally {await pageAudit.close();}


}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
