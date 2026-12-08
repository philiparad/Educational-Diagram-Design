const assert=require('node:assert/strict');
const S=require('../qa/semantic-compare.js');
const model={schema:1,kind:'binary-tree',nodes:[{id:'root',value:8},{id:'left',value:3},{id:'right',value:10}],edges:[{from:'root',to:'left',role:'left'},{from:'root',to:'right',role:'right'}],references:{first:'root',empty:null}};
const clone=x=>JSON.parse(JSON.stringify(x));
const reordered=clone(model);reordered.nodes.reverse();reordered.edges.reverse();
assert.equal(S.compareModels(model,reordered).status,'MODEL_MATCH');
for(const mutate of [
 m=>m.nodes[1].value=4,
 m=>{m.edges[0].from='left';m.edges[0].to='root'},
 m=>m.edges[0].role='right',
 m=>m.references.first='left',
 m=>m.edges[0].label='changed',
 m=>m.labels=['new label'],
 m=>m.nodes[1].value='3'
]){
 const changed=clone(model);mutate(changed);assert.equal(S.compareModels(model,changed).status,'MODEL_MISMATCH');
}
const sequence={...model,ordered:['root','left','right']};
assert.equal(S.compareModels(sequence,{...sequence,ordered:['root','right','left']}).status,'MODEL_MISMATCH');
assert.equal(S.compareModels(model,null).status,'UNAVAILABLE');
for(const mutate of [
 m=>m.nodes.push(m.nodes[0]),
 m=>m.edges[0].to='missing',
 m=>m.references.first='missing',
 m=>m.ordered=['missing'],
 m=>m.nodes[0].value=Infinity,
 m=>m.unknown=true
]){
 const changed=clone(model);mutate(changed);assert.throws(()=>S.canonicalModel(changed));
}
const markup='<svg></svg>';
const rec={questionId:'Q-1',ordinal:1,role:'question',diagramId:'d1',kind:'svg',markup,markupSha256:S.digest(markup),semanticModel:model};
const report=records=>({bank:'fixture',coverage:'PASS',states:[{state:'expanded',records}]});
assert.equal(S.compare(report([rec]),report([rec])).summary.EXACT_MATCH,1);
const changed=clone(rec);changed.semanticModel.nodes[0].value=9;
assert.equal(S.compare(report([rec]),report([changed])).summary.NEEDS_REVIEW,1);
const moved={...rec,role:'solution'};
assert.deepEqual(S.compare(report([rec]),report([moved])).summary,{EXACT_MATCH:0,NEEDS_REVIEW:0,MISSING:1,ADDED:1});
assert.throws(()=>S.baseline(report([rec,rec])));
assert.throws(()=>S.baseline(report([{...rec,markupSha256:'invalid'}])));
assert.throws(()=>S.baseline({...report([rec]),coverage:'FAIL'}));
assert.equal(S.compare(report([rec]),report([rec])).releaseStatus,'NEEDS_REVIEW');
console.log('Semantic comparison fixture passed');
