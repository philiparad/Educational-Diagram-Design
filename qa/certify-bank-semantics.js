/* Independent exact references and approved, hash-bound reviews of nonunique cases. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {isDeepStrictEqual}=require('node:util');
const {baseline,compareModels,canonicalModel,digest}=require('./semantic-compare');
const banks=['complexity','recursion','queue','linked-list','binary-tree'];
const reviewPolicy='nonunique-source-evidence-v1';
const reviewStrategies={
 'binary-tree':new Set(['BANK_TEXT_CONSTRAINTS','ILLUSTRATIVE_BANK_EXAMPLE','PAIRED_TRANSFORMATION']),
 recursion:new Set(['EXECUTED_MATRIX_ILLUSTRATION'])
};
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const text=s=>typeof s==='string'&&s.trim().length>0;
function readReviews(evidence,refs){
 const reviewed=new Map();
 if(evidence===undefined)return reviewed;
 if(evidence?.schemaVersion!==1||evidence.policy!==reviewPolicy||!Array.isArray(evidence.reviews))throw Error('Invalid nonunique evidence manifest');
 for(const r of evidence.reviews){
  let identity;
  try{identity=JSON.parse(r.key);}catch{throw Error('Invalid nonunique evidence identity');}
  const [bank,question,role,id]=Array.isArray(identity)?identity:[];
  if(!Array.isArray(identity)||identity.length!==4||JSON.stringify(identity)!==r.key||!text(question)||!text(id)||!['question','solution'].includes(role)||
     !Object.hasOwn(reviewStrategies,bank)||!reviewStrategies[bank].has(r.strategy)||
     reviewed.has(r.key)||refs.has(r.key)||!sha(r.sourceSha256)||!sha(r.markupSha256)||!sha(r.modelSha256)||
     r.independent!==true||!['PASS','FAIL'].includes(r.verdict)||!text(r.finding)||!text(r.provenance))
    throw Error('Invalid, duplicate, or conflicting nonunique evidence');
  if(r.strategy==='EXECUTED_MATRIX_ILLUSTRATION'){
   const d=r.detail;
   if(!d||!text(d.caption)||!text(d.contract)||!Array.isArray(d.input)||!d.input.length||
      d.oracle===null||typeof d.oracle!=='object'||Array.isArray(d.oracle)||!Object.keys(d.oracle).length||d.actual===null||typeof d.actual!=='object'||Array.isArray(d.actual))throw Error('Incomplete executed illustration evidence');
   if(r.verdict==='PASS'&&!Object.entries(d.oracle).every(([k,v])=>Object.hasOwn(d.actual,k)&&isDeepStrictEqual(v,d.actual[k])))throw Error('Executed illustration does not match its independent oracle');
  }
  reviewed.set(r.key,r);
 }
 return reviewed;
}
function certify(reports,manifest,nonunique){
 if(manifest?.schemaVersion!==1||!Array.isArray(manifest.references))throw Error('Invalid reference manifest');
 const refs=new Map();
 for(const r of manifest.references){
  if(typeof r.key!=='string'||refs.has(r.key)||typeof r.sourceSha256!=='string'||!/^[a-f0-9]{64}$/.test(r.sourceSha256)||typeof r.markupSha256!=='string'||!/^[a-f0-9]{64}$/.test(r.markupSha256)||typeof r.provenance!=='string'||!r.provenance.trim()||r.independent!==true)throw Error('Invalid independent reference');
  canonicalModel(r.model);refs.set(r.key,r);
 }
 const reviewed=readReviews(nonunique,refs);
 const records=[],seen=new Set(),bankCoverage=[];
 for(const bank of banks){
  const report=reports.find(r=>r.bank===bank);
  if(!report)throw Error('Missing bank inventory: '+bank);
  const index=baseline(report);
  bankCoverage.push({bank,sourceSha256:report.sourceSha256,questions:report.visitedQuestionIds.length,diagrams:index.size});
  for(const [key,d] of index){
   if(seen.has(key))throw Error('Duplicate identity '+key);seen.add(key);
   const r=refs.get(key),review=reviewed.get(key);
   let status='REFERENCE_MISSING',comparison=null;
   if(d.semanticStatus==='FAIL')status='EXTRACTION_FAILED';
   else if(d.semanticStatus!=='EXTRACTED'||!d.semanticModel)status='EXTRACTION_UNAVAILABLE';
   else if(r){
    if(r.sourceSha256!==report.sourceSha256||r.markupSha256!==d.markupSha256)status='REFERENCE_STALE';
    else{comparison=compareModels(r.model,d.semanticModel);status=comparison.status==='MODEL_MATCH'?'REFERENCE_MATCH':'REFERENCE_MISMATCH';}
   }else if(review){
    if(review.sourceSha256!==report.sourceSha256||review.markupSha256!==d.markupSha256||review.modelSha256!==digest(JSON.stringify(canonicalModel(d.semanticModel))))status='NONUNIQUE_REVIEW_STALE';
    else status=review.verdict==='PASS'?'NONUNIQUE_REVIEW_PASS':'NONUNIQUE_REVIEW_FAIL';
   }
   records.push({key,bank,questionId:d.questionId,role:d.role,diagramId:d.diagramId,ordinal:d.ordinal,sourceSha256:report.sourceSha256,markupSha256:d.markupSha256,semanticStatus:d.semanticStatus,semanticProvenance:d.semanticProvenance??null,status,referenceAvailable:!!r,comparison,nonuniqueEvidence:review??null,educationalStatus:'NEEDS_REVIEW'});
  }
 }
 const unused=[...refs.keys()].filter(k=>!seen.has(k));
 const unusedNonuniqueReviews=[...reviewed.keys()].filter(k=>!seen.has(k));
 const statuses=['REFERENCE_MATCH','REFERENCE_MISSING','REFERENCE_STALE','REFERENCE_MISMATCH','EXTRACTION_FAILED','EXTRACTION_UNAVAILABLE','NONUNIQUE_REVIEW_PASS','NONUNIQUE_REVIEW_STALE','NONUNIQUE_REVIEW_FAIL'];
 const summary=Object.fromEntries(statuses.map(s=>[s,records.filter(r=>r.status===s).length]));
 const technicalStatus=summary.EXTRACTION_FAILED||summary.REFERENCE_MISMATCH||summary.NONUNIQUE_REVIEW_FAIL||unused.length||unusedNonuniqueReviews.length?'FAIL':'PASS';
 const semanticGate=technicalStatus==='FAIL'?'FAIL':summary.REFERENCE_MISSING||summary.REFERENCE_STALE||summary.EXTRACTION_UNAVAILABLE||summary.NONUNIQUE_REVIEW_STALE?'BLOCKED':'PASS';
 return {schemaVersion:1,scope:'expanded production-source bank inventory',technicalStatus,semanticGate,releaseStatus:'BLOCKED',summary,bankCoverage,unusedReferences:unused,unusedNonuniqueReviews,records,limitations:['Independent reference models must be authored and reviewed against question text and solutions; extraction is not a reference.','Approved nonunique reviews are separate from exact reference matches and bind source, rendered markup and extracted model fingerprints. A fingerprint is not an oracle.','Passing this semantic gate is not visual or publication approval.','Unreviewed, missing, stale, unsupported and mismatched diagrams cannot be released as certified.']};
}
module.exports={certify,banks};
if(require.main===module){try{const [dir,manifest,out,evidence,strict]=process.argv.slice(2);if(!dir||!manifest||!out||(strict&&strict!=='--require-semantic-pass'))throw Error('Specify inventory directory, reference manifest, report path, optional nonunique evidence, and optional --require-semantic-pass');const report=certify(banks.map(b=>JSON.parse(fs.readFileSync(path.join(dir,b+'.json'),'utf8'))),JSON.parse(fs.readFileSync(manifest,'utf8')),evidence?JSON.parse(fs.readFileSync(evidence,'utf8')):undefined);fs.writeFileSync(out,JSON.stringify(report,null,2));console.log(JSON.stringify({summary:report.summary,bankCoverage:report.bankCoverage,technicalStatus:report.technicalStatus,semanticGate:report.semanticGate,releaseStatus:report.releaseStatus},null,2));if(report.technicalStatus!=='PASS'||(strict&&report.semanticGate!=='PASS'))process.exitCode=1;}catch(e){console.error(e);process.exitCode=1;}}
