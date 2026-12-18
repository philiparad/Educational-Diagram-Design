'use strict';
// Additional checks on generated development copies. Never substitute for source certification.
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const {banks,sourceIds,hash} = require('./run-bank-inventory');
const {isA4} = require('./run-print-evidence');
const [base,out] = process.argv.slice(2);
const results = [];
fs.mkdirSync(out,{recursive:true});
const manifest = JSON.parse(fs.readFileSync(path.join(base,'manifest.json')));
fs.copyFileSync(path.join(base,'manifest.json'), path.join(out,'manifest.json'));

function auditPDF(pdf) {
  const info = execFileSync('pdfinfo',[pdf],{encoding:'utf8'});
  assert(isA4(info.match(/^Page size:\s*(.+)$/m)[1]));
  const pages = execFileSync('pdftotext',['-layout',pdf,'-'],{encoding:'utf8',maxBuffer:20e6}).split('\f');
  if (pages.at(-1).trim()==='') pages.pop();
  assert.equal(pages.length,Number(info.match(/^Pages:\s*(\d+)/m)[1]));
  const issues=[];
  pages.forEach((page,i)=>{
    const lines=page.replace(/[\u200e\u200f\u202a-\u202e]/g,'').split('\n')
      .map(s=>s.trim()).filter(Boolean);
    for (const index of [lines.length-1,0]) {
      if (lines[index]===String(i+1)) lines.splice(index,1);
    }
    if (!lines.length || lines.every(s=>/^[{};\s]+$/.test(s)) ||
        (lines.length<=2 && /מקור|רוקמ/.test(lines.join(' ')))) issues.push(i+1);
  });
  return {pages:pages.length,issues};
}

async function check(browser,bank,width,mode,record){
  const page=await browser.newPage({viewport:{width,height:1000}});
  const errors=[];
  try {
    page.on('pageerror',e=>errors.push(e.message));
    page.on('dialog',d=>d.dismiss());
    await page.route('https://**/*',r=>r.request().url()==='https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg.js'
      ? r.fulfill({path:path.join(path.dirname(require.resolve('mathjax/package.json')),'es5/tex-svg.js'),contentType:'text/javascript'}) : r.abort());
    await page.addInitScript(()=>{window.print=()=>{window.previewPrinted=true;};});
    const file=path.resolve(base,bank.path);
    const source=fs.readFileSync(file,'utf8');
    assert.equal(hash(source),manifest[bank.path.slice('computers/'.length)].preview);
    await page.goto(pathToFileURL(file).href);
    await page.locator(bank.root+' '+bank.cardSelector).first().waitFor();
    await page.evaluate(async()=>{await window.MathJax?.startup?.promise;await document.fonts.ready;});
    if (mode==='matrices'){
      const models=JSON.parse(await page.locator('#bankData').textContent()).diagram_design.questions;
      const matrices=Object.entries(models).flatMap(([id,items])=>items.filter(m=>m.kind==='matrix').map(m=>[id,m]));
      assert.equal(matrices.length,8);
      for(const [id,model] of matrices){
        await page.evaluate(id=>{location.hash=id;},id);
        const figure=page.locator('#questionHost figure[data-diagram-id="'+model.id+'"]');
        await figure.waitFor({state:'visible',timeout:5000});
        const desc=figure.locator('.dd-desc:visible,.rec-mobile-description:visible');
        assert.equal(await desc.textContent(),model.description);
        const runs=await desc.locator('bdi[dir=ltr]').allTextContents();
        for(const token of model.description.match(/\[[^\]]+\]|\([0-9]+,[0-9]+\)/g)||[])
          assert(runs.some(run=>run.includes(token)),id+' split token '+token);
        assert(await desc.evaluate(e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().right<=innerWidth+1 && e.getBoundingClientRect().left>=-1));
        await figure.screenshot({path:path.join(out,id+'-'+width+'.png')});
      }
      record.checked=matrices.length;
    }else if (mode==='screen'){
      for(const id of ['Q-0002','Q-0004']){
        const figure=page.locator('#'+id+' figure');
        await figure.screenshot({path:path.join(out,id+'-'+width+'.png')});
        const view=figure.locator(width<600?'.qmr':'svg');
        assert(await view.isVisible());
        assert(await view.evaluate(el=>{const box=el.getBoundingClientRect();return box.left>=-1 && box.right<=innerWidth+1;}));
        if(id==='Q-0002')assert((await view.textContent()).includes('שלוש שורות קוד'));
        else if(width<600){
          const rows=await view.locator('.qmr-row').allTextContents();
          assert.deepEqual(rows,['tempריק','q2ראש95סוף']);
        }else assert.deepEqual(await view.locator('text').allTextContents(),['temp','ריק','q','ראש','סוף','2','9','5']);
      }
    }else{
      await page.locator(bank.name==='queue'?'#print-'+mode:'#printQ').click();
      await page.waitForFunction(()=>window.previewPrinted);
      await page.emulateMedia({media:'print'});
      const cards=page.locator(bank.name==='queue'?'.question-card:visible':'#printHost .printQuestion:visible');
      assert.equal(await cards.count(),sourceIds(bank,source).length);
      const pdf=path.join(out,bank.name+'-'+mode+'.pdf');
      await page.pdf({path:pdf,format:'A4',preferCSSPageSize:true,printBackground:true});
      Object.assign(record,auditPDF(pdf));
      assert.deepEqual(record.issues,[]);
    }
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const bank of banks.filter(b=>['binary-tree','recursion','queue'].includes(b.name))){
      const cases=bank.name==='queue'?[[1366,'screen'],[390,'screen'],[320,'screen'],[794,'questions'],[794,'solutions']]:bank.name==='recursion'?[[1366,'matrices'],[390,'matrices'],[320,'matrices'],[794,'questions']]:[[794,'questions']];
      for(const [width,mode] of cases){
        const record={bank:bank.name,width,mode};
        results.push(record);
        try{await check(browser,bank,width,mode,record);record.status='PASS';}
        catch(e){record.status='FAIL';record.error=e.message;process.exitCode=1;}
        fs.writeFileSync(path.join(out,'preview.json'),JSON.stringify(results,null,2));
        console.log(record);
      }
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
