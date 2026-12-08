'use strict';
const fs=require('node:fs');
const {baseline,digest,compareModels}=require('../semantic-compare');
const {treeModel}=require('./derive-tree-candidates');
const manifest=require('./tree-authored.json');
function compareAuthored(html,report,m=manifest){
 if(m.schemaVersion!==1||digest(html)!==m.sourceSha256||report.sourceSha256!==m.sourceSha256||report.bank!=='binary-tree')throw Error('Pinned source mismatch');
 const index=baseline(report),seen=new Set();
 const records=m.references.map(r=>{
  if(seen.has(r.key)||!r.provenance)throw Error('Invalid authored reference: '+r.key);
  seen.add(r.key);
  const d=index.get(r.key),model=treeModel(r.tree);
  return {key:r.key,model,sourceSha256:m.sourceSha256,markupSha256:d?.markupSha256??null,provenance:r.provenance,comparison:!d?{status:'MISSING'}:d.semanticStatus!=='EXTRACTED'?{status:'UNAVAILABLE'}:compareModels(model,d.semanticModel),educationalStatus:'NEEDS_REVIEW'};
 });
 return {schemaVersion:1,releaseStatus:'BLOCKED',summary:{total:records.length,matches:records.filter(r=>r.comparison.status==='MODEL_MATCH').length},records};
}
module.exports={compareAuthored};
if(require.main===module){const [html,inventory,out]=process.argv.slice(2);if(!html||!inventory||!out)throw Error('Specify source HTML, inventory and output');const result=compareAuthored(fs.readFileSync(html,'utf8'),JSON.parse(fs.readFileSync(inventory,'utf8')));fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(result.summary);if(result.summary.matches!==result.summary.total)process.exitCode=1;}
