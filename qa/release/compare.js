'use strict';
const {compareModels,canonicalModel}=require('../semantic-compare');
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const file=path.join(process.argv[2],'cases.json');
const report=JSON.parse(fs.readFileSync(file,'utf8'));
let failures=0;
for(const r of report.cases){
  canonicalModel(r.actual);
  if(!r.expected){r.status='BLOCKED';continue;}
  const result=compareModels(r.expected,r.actual);
  r.status=result.status;
  if(result.status!=='MODEL_MATCH'){
    console.log(r.key,result.status);
    failures++;
  }
  const tamper=structuredClone(r.expected);
  tamper.nodes[0].value='__changed__';
  assert.notEqual(compareModels(tamper,r.expected).status,'MODEL_MATCH');
}
report.counts=Object.fromEntries(['REFERENCE_MISSING','EXTRACTION_UNAVAILABLE'].map(b=>{
  const rows=report.cases.filter(x=>x.baseline===b);
  return [b,{total:rows.length,matches:rows.filter(x=>x.status==='MODEL_MATCH').length,blocked:rows.filter(x=>x.status==='BLOCKED').length}];
}));
console.log(report.groups,report.counts);
fs.writeFileSync(file,JSON.stringify(report,null,1)+'\n');
if(failures)process.exitCode=1;
