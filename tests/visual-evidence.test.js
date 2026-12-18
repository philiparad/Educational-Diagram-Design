'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {PNG}=require('pngjs');
const {compareDirectories,pixelDifference,readEvidence,hash}=require('../qa/compare-visual-evidence.js');
const banks=['complexity','recursion','queue','linked-list','binary-tree'];
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'edd-visual-'));
const a=path.join(tmp,'a'),b=path.join(tmp,'b'),diff=path.join(tmp,'diff');
function png(change=false,width=2){const p=new PNG({width,height:2});p.data.fill(255);if(change)p.data[0]=0;return p;}
function fixture(dir,{change=false,encoding=false,missing=false,width=2}={}){
 for(const bank of banks){
  fs.mkdirSync(path.join(dir,'screenshots',bank),{recursive:true});
  const markup='<svg/>',record={questionId:'q1',role:'question',ordinal:1,markup,markupSha256:hash(markup)};
  const identity=JSON.stringify([bank,'q1','question',1]),relative='screenshots/'+bank+'/'+hash(identity)+'.png';
  const bytes=PNG.sync.write(png(change&&bank==='complexity',bank==='complexity'?width:2),{deflateLevel:encoding?0:9});
  fs.writeFileSync(path.join(dir,relative),bytes);
  const visualEvidence=missing&&bank==='complexity'?[]:[{identity,status:'CAPTURED',markupSha256:record.markupSha256,path:relative,sha256:hash(bytes),width:2,height:2}];
  fs.writeFileSync(path.join(dir,bank+'.json'),JSON.stringify({bank,coverage:'PASS',states:[{state:'expanded',records:[record]}],visualEvidence}));
 }
}
try{
 fixture(a);fixture(b);
 let result=compareDirectories(a,b,diff);assert.equal(result.summary.EXACT_PNG,5);assert.equal(result.releaseStatus,'NEEDS_REVIEW');
 fixture(b,{encoding:true});result=compareDirectories(a,b,diff);assert.equal(result.summary.EXACT_PIXELS,5);assert.equal(result.comparisonStatus,'EXACT_PIXELS');
 fixture(b,{change:true});result=compareDirectories(a,b,diff);assert.equal(result.summary.CHANGED_PIXELS,1);assert.equal(result.results[0].pixelDifference.changedPixels,1);assert.equal(result.results[0].pixelDifference.changedRatio,.25);assert.equal(result.results[0].pixelDifference.maxChannelDelta,255);assert.ok(fs.existsSync(path.join(diff,result.results[0].diffPath)));
 fixture(b,{width:3});result=compareDirectories(a,b,diff);assert.equal(result.results[0].pixelDifference.dimensionsChanged,true);
 fixture(b,{missing:true});assert.equal(compareDirectories(a,b).summary.INCOMPLETE_CAPTURE,1);
 fixture(b);const p=path.join(b,'complexity.json'),report=JSON.parse(fs.readFileSync(p));
 const e=report.visualEvidence[0],file=path.join(b,e.path);fs.appendFileSync(file,'tamper');assert.throws(()=>readEvidence(b,'complexity'),/digest mismatch/);
 fixture(b);report.visualEvidence.push(e);fs.writeFileSync(p,JSON.stringify(report));assert.throws(()=>readEvidence(b,'complexity'),/duplicate/);
 fixture(b);const bad=JSON.parse(fs.readFileSync(p));bad.visualEvidence[0].path='../outside.png';fs.writeFileSync(p,JSON.stringify(bad));assert.throws(()=>readEvidence(b,'complexity'),/Invalid screenshot path/);
 fixture(b);let alt=JSON.parse(fs.readFileSync(p)),rec=alt.states[0].records[0],capture=alt.visualEvidence[0];
 rec.hidden=true;rec.alternate={markup:'<table><tr><td>1</td></tr></table>',semanticStatus:'NEEDS_REVIEW'};
 rec.alternate.markupSha256=hash(rec.alternate.markup);capture.representation='responsive-alternate';capture.alternateMarkupSha256=rec.alternate.markupSha256;capture.alternateSemanticStatus=rec.alternate.semanticStatus;
 fs.writeFileSync(p,JSON.stringify(alt));assert.equal(readEvidence(b,'complexity').size,1);
 assert.equal(compareDirectories(a,b).summary.INCOMPLETE_CAPTURE,1);
 capture.alternateMarkupSha256='invalid';fs.writeFileSync(p,JSON.stringify(alt));assert.throws(()=>readEvidence(b,'complexity'),/Unverified responsive capture/);
 assert.equal(pixelDifference(png(),png()).changedPixels,0);
 console.log('Visual evidence regression passed');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}

