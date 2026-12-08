/* Inventory baseline integrity and original/candidate comparison CLI.
Usage: node qa/compare-bank-inventories.js BASELINE_DIR CANDIDATE_DIR OUTPUT_JSON
Use the same directory twice to verify baseline integrity, not migration equivalence. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const S=require('./semantic-compare.js');
const names=['complexity','recursion','queue','linked-list','binary-tree'];
function verify(report,bank){
 if(report.bank!==bank||report.coverage!=='PASS'||!Array.isArray(report.expectedQuestionIds)||!Array.isArray(report.visitedQuestionIds)||!Array.isArray(report.states))throw Error('Invalid report '+bank);
 const expected=new Set(report.expectedQuestionIds);
 if(!expected.size||expected.size!==report.expectedQuestionIds.length||expected.size!==report.visitedQuestionIds.length||new Set(report.visitedQuestionIds).size!==expected.size||report.visitedQuestionIds.some(id=>!expected.has(id)))throw Error('Incomplete identity coverage '+bank);
 if(report.errors?.length||report.identityErrors?.length||report.missing?.length||report.unexpected?.length)throw Error('Recorded inventory errors '+bank);
 if(!/^[a-f0-9]{64}$/.test(report.sourceSha256))throw Error('Invalid source digest '+bank);
 const states={};
 for(const state of ['collapsed','expanded']){
  const ids=new Set();
  for(const snap of report.states.filter(s=>s.state===state)){
   for(const q of snap.questions){if(!expected.has(q.id)||ids.has(q.id))throw Error('Unexpected or duplicate state question '+bank+': '+q.id);ids.add(q.id);}
   for(const d of snap.records)if(!snap.questions.some(q=>q.id===d.questionId))throw Error('Unassociated diagram '+bank);
  }
  if(ids.size!==expected.size)throw Error('Incomplete '+state+' state coverage '+bank);
  const records=S.baseline(report,state);
  states[state]={questions:ids.size,diagrams:records.size,gallery:[...records.values()].filter(d=>d.gallery).length,semanticModels:[...records.values()].filter(d=>d.semanticModel).length};
 }
 return states;
}
function execute(base,candidate){
 const selfCheck=path.resolve(base)===path.resolve(candidate),banks=[];
 for(const bank of names){
  const read=dir=>JSON.parse(fs.readFileSync(path.join(dir,bank+'.json'),'utf8'));
  const original=read(base),next=read(candidate);
  const baseline=verify(original,bank),target=verify(next,bank);
  const comparisons=['collapsed','expanded'].map(state=>S.compare(original,next,state));
  const missingQuestions=original.expectedQuestionIds.filter(id=>!next.expectedQuestionIds.includes(id));
  const addedQuestions=next.expectedQuestionIds.filter(id=>!original.expectedQuestionIds.includes(id));
  banks.push({bank,baseline,target,missingQuestions,addedQuestions,comparisons,originalSourceSha256:original.sourceSha256,candidateSourceSha256:next.sourceSha256});
 }
 const counts=banks.reduce((a,b)=>{a.questions+=b.baseline.expanded.questions;a.diagrams+=b.baseline.expanded.diagrams;a.gallery+=b.baseline.expanded.gallery;a.semanticModels+=b.baseline.expanded.semanticModels;return a;},{questions:0,diagrams:0,gallery:0,semanticModels:0});
 const differences=banks.some(b=>b.missingQuestions.length||b.addedQuestions.length||b.comparisons.some(c=>c.summary.MISSING||c.summary.ADDED||c.summary.NEEDS_REVIEW));
 return {schema:1,mode:selfCheck?'SELF_CHECK':'CANDIDATE_COMPARISON',integrity:'PASS',comparisonStatus:differences?'NEEDS_REVIEW':'EXACT_MATCH',releaseStatus:'NEEDS_REVIEW',counts,banks,limitations:['Self-check validates internal evidence consistency only.','No independent semantic extraction, migration approval or visual certification.']};
}
module.exports={verify,execute};
if(require.main===module){
 try{
  const [base,candidate,out]=process.argv.slice(2);if(!base||!candidate||!out)throw Error('Specify baseline directory, candidate directory and output JSON');
  const result=execute(base,candidate);
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(result,null,2));
  console.log(JSON.stringify({mode:result.mode,integrity:result.integrity,comparisonStatus:result.comparisonStatus,releaseStatus:result.releaseStatus,counts:result.counts,banks:result.banks.map(b=>({bank:b.bank,states:b.comparisons.map(c=>({state:c.state,...c.summary}))}))},null,2));
  if(result.comparisonStatus!=='EXACT_MATCH')process.exitCode=1;
 }catch(e){console.error(e.message);process.exitCode=1;}
}
