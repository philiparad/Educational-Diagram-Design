const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async()=>{const browser=await chromium.launch({headless:true});try{
const page=await browser.newPage({acceptDownloads:true,viewport:{width:1200,height:900}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:8765/');
await page.locator('#preview svg').waitFor();
for(const type of await page.locator('#type option').evaluateAll(xs=>xs.map(x=>x.value))){
await page.selectOption('#type',type);assert.equal(await page.locator('#preview svg').count(),1);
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
await page.screenshot({path:'evidence/hebrew-desktop.png',fullPage:true});await page.emulateMedia({media:'print'});assert.equal(await page.locator('#controls').isVisible(),false);await page.pdf({path:'evidence/a4.pdf',preferCSSPageSize:true});await page.emulateMedia({media:'screen'});
await page.setViewportSize({width:375,height:812});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.ok(await page.locator('#preview').evaluate(e=>e.scrollWidth>e.clientWidth));await page.screenshot({path:'evidence/mobile-hebrew.png',fullPage:true});
await page.fill('#data','');await page.click('#generate');assert.ok(await page.locator('#svg').isDisabled());assert.deepEqual(errors,[]);console.log('Browser QA passed');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
