'use strict';
// Validate both exact source snapshots and retain all old independent reference inputs.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {digest}=require('../semantic-compare');
const OLD='667df545da91fe63dc7e9a7471cd58ba8953356bbe8b0edc3a24a72c24f7944b';
const NEW='efb78a630740e0a357af98e2ff2793469daffbae478baa4bb8222575ffa526f0';
function data(html){const m=html.match(/<script[^>]*id=["']bankData["'][^>]*>([\s\S]*?)<\/script>/i);if(!m)throw Error('Missing bank data');return JSON.parse(m[1]);}
function compare(a,b){
 assert.equal(digest(a),OLD,'Old source pin mismatch');assert.equal(digest(b),NEW,'Current source pin mismatch');
 const x=data(a),y=data(b);assert.deepEqual(x.questions,y.questions,'Original question and solution data changed');
 assert.equal(x.questions.length,213);assert.equal(new Set(y.questions.map(q=>q.id)).size,213);
 const collect=d=>{const entries=Object.entries(d.diagram_design.questions).flatMap(([question,items])=>items.map(item=>[question+' / '+item.id,item]));const map=new Map(entries);assert.equal(map.size,entries.length,'Duplicate diagram identity');return map;};
 const p=collect(x),q=collect(y);
 for(const [id,v] of p)assert.deepEqual(q.get(id),v,'Original diagram changed: '+id);
 const added=[...q.keys()].filter(k=>!p.has(k));assert.equal(added.length,8);
 return {status:'PASS',oldSourceSha256:OLD,newSourceSha256:NEW,questions:213,unchangedDiagramRecords:p.size,addedDiagramRecords:added,scope:'Source records preserved; new diagrams are NOT independently certified',releaseStatus:'BLOCKED'};
}
module.exports={compare};
if(require.main===module){const [a,b,out]=process.argv.slice(2);const result=compare(fs.readFileSync(a,'utf8'),fs.readFileSync(b,'utf8'));fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));}
