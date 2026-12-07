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
// Explicit, independently authored semantic model; coordinates and styling are not semantic.
function canonicalModel(m){
 const scalar=v=>v===null||typeof v==='boolean'||typeof v==='string'||(typeof v==='number'&&Number.isFinite(v));
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const id=v=>typeof v==='string'&&v.length>0&&v.length<=200;
 const allowed=(o,keys)=>object(o)&&Object.keys(o).every(k=>keys.includes(k));
 if(!allowed(m,['schema','kind','nodes','edges','references','ordered','labels'])||m.schema!==1||!id(m.kind)||!Array.isArray(m.nodes)||!Array.isArray(m.edges)||m.nodes.length>1000||m.edges.length>5000)throw Error('Invalid semantic model');
 const nodes=m.nodes.map(n=>{
  if(!allowed(n,['id','value','label'])||!id(n.id)||!Object.hasOwn(n,'value')||!scalar(n.value)||(Object.hasOwn(n,'label')&&typeof n.label!=='string'))throw Error('Invalid semantic node');
  return [n.id,n.value,n.label??null];
 });
 const ids=new Set(nodes.map(n=>n[0]));if(ids.size!==nodes.length)throw Error('Duplicate semantic node ID');
 const edges=m.edges.map(e=>{
  if(!allowed(e,['from','to','role','label'])||!ids.has(e.from)||!ids.has(e.to)||!id(e.role)||(Object.hasOwn(e,'label')&&!scalar(e.label)))throw Error('Invalid semantic edge');
  return [e.from,e.to,e.role,Object.hasOwn(e,'label')?e.label:null];
 });
 const refs=m.references??{};if(!object(refs)||Object.entries(refs).some(([k,v])=>!id(k)||(v!==null&&!ids.has(v))))throw Error('Invalid semantic reference');
 const ordered=m.ordered??[];if(!Array.isArray(ordered)||ordered.some(v=>!ids.has(v))||new Set(ordered).size!==ordered.length)throw Error('Invalid semantic order');
 const labels=m.labels??[];if(!Array.isArray(labels)||labels.some(v=>typeof v!=='string'))throw Error('Invalid semantic labels');
 const sort=a=>a.sort((x,y)=>JSON.stringify(x)<JSON.stringify(y)?-1:JSON.stringify(x)>JSON.stringify(y)?1:0);
 return {schema:1,kind:m.kind,nodes:sort(nodes),edges:sort(edges),references:sort(Object.entries(refs)),ordered:ordered.slice(),labels:labels.slice()};
}
function compareModels(a,b){
 if(!a||!b)return {status:'UNAVAILABLE',changed:[]};
 const x=canonicalModel(a),y=canonicalModel(b);
 const changed=Object.keys(x).filter(k=>JSON.stringify(x[k])!==JSON.stringify(y[k]));
 return {status:changed.length?'MODEL_MISMATCH':'MODEL_MATCH',changed,originalHash:digest(JSON.stringify(x)),candidateHash:digest(JSON.stringify(y))};
}
function compare(original,candidate,state='expanded'){
 if(original.bank!==candidate.bank)throw Error('Bank identity mismatch');
 const a=baseline(original,state),b=baseline(candidate,state),records=[];
 for(const [id,x] of a){
  const y=b.get(id);
  if(!y){records.push({key:id,status:'MISSING'});continue;}
  const changed=['kind','diagramKind','placement','label','gallery','viewBox','hidden','solutionState'].filter(k=>x[k]!==y[k]);
  const exact=x.markupSha256===y.markupSha256;
  const model=compareModels(x.semanticModel,y.semanticModel);
  records.push({key:id,status:exact&&!changed.length&&model.status!=='MODEL_MISMATCH'?'EXACT_MATCH':'NEEDS_REVIEW',model,changed,originalHash:x.markupSha256,candidateHash:y.markupSha256});
 }
 for(const id of b.keys())if(!a.has(id))records.push({key:id,status:'ADDED'});
 const summary=Object.fromEntries(['EXACT_MATCH','NEEDS_REVIEW','MISSING','ADDED'].map(s=>[s,records.filter(r=>r.status===s).length]));
 return {bank:original.bank,state,summary,records,releaseStatus:'NEEDS_REVIEW',limitations:['Explicit model matches do not establish that the rendered diagram matches its declaration.','Changed markup requires explicit semantic evidence.','Ordinal fallback is not stable across insertion or reordering.','No automatic visual or educational approval.']};
}
module.exports={key,baseline,compare,digest,canonicalModel,compareModels};
