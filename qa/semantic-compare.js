/* Conservative migration comparison. Exact hashes are evidence, not proof of correctness. */
const crypto=require('node:crypto');
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
function key(bank,r){
 if(typeof bank!=='string'||!bank||typeof r.questionId!=='string'||!r.questionId||!['question','solution'].includes(r.role)||!Number.isInteger(r.ordinal)||r.ordinal<1)throw Error('Invalid diagram identity');
 return JSON.stringify([bank,r.questionId,r.role,r.diagramId||r.ordinal]);
}
function baseline(report,state='expanded'){
 if(!report||!Array.isArray(report.states)||report.coverage!=='PASS')throw Error('Verified inventory required');
 const index=new Map();
 for(const snapshot of report.states.filter(s=>s.state===state)){
  for(const r of snapshot.records){
   const id=key(report.bank,r);
   if(index.has(id))throw Error('Duplicate diagram identity: '+id);
   if(typeof r.markup!=='string'||digest(r.markup)!==r.markupSha256)throw Error('Invalid markup digest: '+id);
   index.set(id,{...r,key:id});
  }
 }
 if(!report.states.some(s=>s.state===state))throw Error('Missing inventory state');
 return index;
}
function compare(original,candidate,state='expanded'){
 if(original.bank!==candidate.bank)throw Error('Bank identity mismatch');
 const a=baseline(original,state),b=baseline(candidate,state),records=[];
 for(const [id,x] of a){
  const y=b.get(id);
  if(!y){records.push({key:id,status:'MISSING'});continue;}
  const changed=['kind','diagramKind','placement','label','gallery','viewBox','hidden','solutionState'].filter(k=>x[k]!==y[k]);
  const exact=x.markupSha256===y.markupSha256;
  records.push({key:id,status:exact&&!changed.length?'EXACT_MATCH':'NEEDS_REVIEW',changed,originalHash:x.markupSha256,candidateHash:y.markupSha256});
 }
 for(const id of b.keys())if(!a.has(id))records.push({key:id,status:'ADDED'});
 const summary=Object.fromEntries(['EXACT_MATCH','NEEDS_REVIEW','MISSING','ADDED'].map(s=>[s,records.filter(r=>r.status===s).length]));
 return {bank:original.bank,state,summary,records,releaseStatus:'NEEDS_REVIEW',limitations:['Exact markup comparison only.','Changed markup requires explicit semantic evidence.','Ordinal fallback is not stable across insertion or reordering.','No automatic visual or educational approval.']};
}
module.exports={key,baseline,compare,digest};
