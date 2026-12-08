/* Independent reference comparison. Missing references block release, never invent approval. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {baseline,compareModels,canonicalModel}=require('./semantic-compare');
const banks=['complexity','recursion','queue','linked-list','binary-tree'];
function certify(reports,manifest){
 if(manifest?.schemaVersion!==1||!Array.isArray(manifest.references))throw Error('Invalid reference manifest');
 const refs=new Map();
 for(const r of manifest.references){
  if(typeof r.key!=='string'||refs.has(r.key)||typeof r.sourceSha256!=='string'||!/^[a-f0-9]{64}$/.test(r.sourceSha256)||typeof r.markupSha256!=='string'||!/^[a-f0-9]{64}$/.test(r.markupSha256)||typeof r.provenance!=='string'||!r.provenance.trim()||r.independent!==true)throw Error('Invalid independent reference');
  canonicalModel(r.model);refs.set(r.key,r);
 }
 const records=[],seen=new Set(),bankCoverage=[];
 for(const bank of banks){
  const report=reports.find(r=>r.bank===bank);
  if(!report)throw Error('Missing bank inventory: '+bank);
  const index=baseline(report);
  bankCoverage.push({bank,sourceSha256:report.sourceSha256,questions:report.visitedQuestionIds.length,diagrams:index.size});
  for(const [key,d] of index){
   if(seen.has(key))throw Error('Duplicate identity '+key);seen.add(key);
   const r=refs.get(key);
   let status='REFERENCE_MISSING',comparison=null;
   if(d.semanticStatus==='FAIL')status='EXTRACTION_FAILED';
   else if(d.semanticStatus!=='EXTRACTED'||!d.semanticModel)status='EXTRACTION_UNAVAILABLE';
   else if(r){
    if(r.sourceSha256!==report.sourceSha256||r.markupSha256!==d.markupSha256)status='REFERENCE_STALE';
    else{comparison=compareModels(r.model,d.semanticModel);status=comparison.status==='MODEL_MATCH'?'REFERENCE_MATCH':'REFERENCE_MISMATCH';}
   }
   records.push({key,bank,questionId:d.questionId,role:d.role,diagramId:d.diagramId,ordinal:d.ordinal,sourceSha256:report.sourceSha256,markupSha256:d.markupSha256,semanticStatus:d.semanticStatus,semanticProvenance:d.semanticProvenance??null,status,referenceAvailable:!!r,comparison,educationalStatus:'NEEDS_REVIEW'});
  }
 }
 const unused=[...refs.keys()].filter(k=>!seen.has(k));
 const statuses=['REFERENCE_MATCH','REFERENCE_MISSING','REFERENCE_STALE','REFERENCE_MISMATCH','EXTRACTION_FAILED','EXTRACTION_UNAVAILABLE'];
 const summary=Object.fromEntries(statuses.map(s=>[s,records.filter(r=>r.status===s).length]));
 const technicalStatus=summary.EXTRACTION_FAILED||summary.REFERENCE_MISMATCH||unused.length?'FAIL':'PASS';
 return {schemaVersion:1,scope:'expanded production-source bank inventory',technicalStatus,releaseStatus:'BLOCKED',summary,bankCoverage,unusedReferences:unused,records,limitations:['Independent reference models must be authored and reviewed against question text and solutions; extraction is not a reference.','Reference matches are not educational or visual approval.','Unreviewed, missing, stale, unsupported and mismatched diagrams cannot be released as certified.']};
}
module.exports={certify,banks};
if(require.main===module){try{const [dir,manifest,out]=process.argv.slice(2);if(!dir||!manifest||!out)throw Error('Specify inventory directory, reference manifest, report path');const report=certify(banks.map(b=>JSON.parse(fs.readFileSync(path.join(dir,b+'.json'),'utf8'))),JSON.parse(fs.readFileSync(manifest,'utf8')));fs.writeFileSync(out,JSON.stringify(report,null,2));console.log(JSON.stringify({summary:report.summary,bankCoverage:report.bankCoverage,technicalStatus:report.technicalStatus,releaseStatus:report.releaseStatus},null,2));if(report.technicalStatus!=='PASS')process.exitCode=1;}catch(e){console.error(e);process.exitCode=1;}}
