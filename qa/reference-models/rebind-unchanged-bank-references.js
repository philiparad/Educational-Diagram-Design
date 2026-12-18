'use strict';
// Retain independent models; only re-anchor exact unchanged question records and SVG markup.
// This is source continuity, never a new source/visual reviewer approval.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {digest,baseline,compareModels}=require('../semantic-compare');
const pins={
 'complexity':{file:'computers/complexity/Complexity_Questions_Bank.html',data:'bankData',count:142,old:'d8d8348aaa8ad73696f291d241731b51324827d955e2b8542c8b6bfc42241d38',current:'9785be9b2bc95e34ea299722d8b2cbfede81101b5a43d720bed72727a3564b5f'},
 'linked-list':{file:'computers/LinkedList/Linked_List_Questions_Bank.html',data:'questionData',count:177,old:'bf412b4e6a4b201eff6fb134d201a4c83ad4f86f620563d8744e9b0460600333',current:'def2efc972756c27d7ef3344e8331bc0f829de5aa22784000dc024c6fe9ca110'}
};
function questions(html,p){
 const m=html.match(new RegExp('<script[^>]*id=["\']'+p.data+'["\'][^>]*>([\\s\\S]*?)<\\/script>','i'));
 if(!m)throw Error('Missing source data: '+p.data);
 const data=JSON.parse(m[1]),q=Array.isArray(data)?data:data.questions;
 assert.equal(q.length,p.count);const map=new Map(q.map(x=>[x.id,x]));assert.equal(map.size,p.count);return map;
}
function rebind(manifest,oldDir,currentDir,inventoryDir){
 const reports=new Map(),comparisons=[];
 for(const [bank,p] of Object.entries(pins)){
  const old=fs.readFileSync(path.join(oldDir,p.file),'utf8'),current=fs.readFileSync(path.join(currentDir,p.file),'utf8');
  assert.equal(digest(old),p.old,bank+' old source pin');assert.equal(digest(current),p.current,bank+' current source pin');
  const report=JSON.parse(fs.readFileSync(path.join(inventoryDir,bank+'.json'),'utf8'));
  assert.equal(report.sourceSha256,p.current,bank+' inventory source pin');
  reports.set(bank,{p,oldQuestions:questions(old,p),newQuestions:questions(current,p),index:baseline(report)});
 }
 const references=manifest.references.map(r=>{
  const [bank,qid]=JSON.parse(r.key),b=reports.get(bank);
  if(!b||r.sourceSha256!==b.p.old)return r;
  const before=b.oldQuestions.get(qid),after=b.newQuestions.get(qid),d=b.index.get(r.key);
  const sameQuestion=before!==undefined&&after!==undefined&&require('node:util').isDeepStrictEqual(before,after);
  const sameMarkup=!!d&&d.markupSha256===r.markupSha256;
  const modelMatch=!!d&&d.semanticStatus==='EXTRACTED'&&compareModels(r.model,d.semanticModel).status==='MODEL_MATCH';
  const rebound=sameQuestion&&sameMarkup&&modelMatch;
  comparisons.push({key:r.key,oldSourceSha256:r.sourceSha256,currentSourceSha256:b.p.current,sameQuestion,sameMarkup,modelMatch,status:rebound?'REBOUND_UNCHANGED':'BLOCKED'});
  return rebound?{...r,sourceSha256:b.p.current,provenance:r.provenance+' | Source continuity: exact full question/solution record, original markup SHA-256, and independent model match at website commit 1650d854a1ce1d8a3b7dbe42cf2ef8fb618361f5; see reference-source-continuity.json.'}:r;
 });
 return {manifest:{...manifest,references},evidence:{scope:'Exact source continuity only; no new independent educational or visual approval',releaseStatus:'BLOCKED',summary:{rebound:comparisons.filter(x=>x.status==='REBOUND_UNCHANGED').length,blocked:comparisons.filter(x=>x.status==='BLOCKED').length},comparisons}};
}
module.exports={rebind,pins,questions};
if(require.main===module){const [oldDir,currentDir,inventoryDir,manifestPath,outDir]=process.argv.slice(2);const result=rebind(JSON.parse(fs.readFileSync(manifestPath,'utf8')),oldDir,currentDir,inventoryDir);fs.writeFileSync(path.join(outDir,'rebound-references.json'),JSON.stringify(result.manifest,null,2)+'\n');fs.writeFileSync(path.join(outDir,'reference-source-continuity.json'),JSON.stringify(result.evidence,null,2)+'\n');console.log(result.evidence.summary);}
