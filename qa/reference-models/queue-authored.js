/* Independently authored Queue bank references. Never derive expected data from SVG. */
'use strict';
const fs=require('node:fs');
const author=require('./queue-authored.json');
const {baseline,compareModels,canonicalModel}=require('../semantic-compare');
const qid=n=>'Q-'+String(n).padStart(4,'0');
function expected([id,kind,rows,arg,note]){
 const m={schema:1,kind:'legacy-queue-'+kind,nodes:[],edges:[],ordered:[],references:{},labels:[]};
 const node=(id,value,label)=>{m.nodes.push(label===undefined?{id,value}:{id,value,label});return id;};
 const edge=(from,to,role)=>m.edges.push({from,to,role});
 if(kind==='linked'){
  node('null',null);
  for(const [i,value] of arg.entries()){
   m.ordered.push(node('node:'+i,value));
   edge('node:'+i,i===arg.length-1?'null':'node:'+(i+1),'next');
  }
  m.references.first=m.ordered[0];m.references.last=m.ordered.at(-1);
 }else{
  for(const [i,[name,values,indexed]] of rows.entries()){
   const r=node('row:'+i,name);
   if(indexed)m.labels.push(r+':one-based-index');
   m.references[r+':head']=values.length?r+':0':null;
   m.references[r+':tail']=values.length?r+':'+(values.length-1):null;
   for(const [j,v] of values.entries()){
    const id=node(r+':'+j,v);
    m.ordered.push(id);edge(r,id,'item');
   }
  }
  if(kind==='rotation'){
   m.labels.push('העברת הראש לסוף');edge(m.ordered[0],m.ordered.at(-1),'move-after-tail');
  }
  if(kind==='trace'){
   node('task',arg);node('answer',null,'withheld');edge('row:0','task','trace-input');edge('task','answer','trace-output');
  }
  if(kind==='flow'){
   node('task','הפעולה הנדרשת');
   for(let i=0;i<rows.length;i++)edge('row:'+i,'task','data-input');
  }
  if(kind==='nested'){
   for(const [i,target] of rows[0][1].entries()){
    const row=rows.findIndex(r=>r[0]===target);if(row<=0)throw Error('Invalid independently authored nested target');
    edge('row:0:'+i,'row:'+row,'queue-reference');
   }
  }
 }
 canonicalModel(m);
 return m;
}
function assess(report){
 const pin=report.sourceSha256;
 if(report.bank!=='queue'||![author.publishedSourceSha256,author.candidateSourceSha256].includes(pin))throw Error('Queue report does not use a pinned reviewed source');
 if(report.visitedQuestionIds?.length!==100)throw Error('Incomplete question inventory');
 const candidates=baseline(report), authored=author.cases;
 if(authored.length!==56||candidates.size!==authored.length||new Set(authored.map(e=>e[0])).size!==authored.length)throw Error('Incorrect Queue reference coverage');
 const findings=[],references=[];
 for(const [id,kind,rows,arg,note] of authored){
  const questionId=qid(id),key=JSON.stringify(['queue',questionId,'question',1]);
  const d=candidates.get(key);if(!d)throw Error('Missing independently reviewed identity '+questionId);
  const model=expected([id,kind,rows,arg,note]);
  const outcome=d.semanticStatus==='EXTRACTED'?compareModels(model,d.semanticModel):null;
  const status=outcome?.status==='MODEL_MATCH'?'PASS':d.semanticStatus!=='EXTRACTED'?'RENDERED_EXTRACTION_FAIL':'MODEL_MISMATCH';
  findings.push({questionId,key,status,kind,details:outcome?.changed??d.semanticErrors,note});
  if(status==='PASS') references.push({key,sourceSha256:pin,markupSha256:d.markupSha256,independent:true,provenance:'Derived from the non-SVG question/solution at '+author.publishedSourceCommit+': '+note,model});
 }
 return {profile:pin===author.candidateSourceSha256?'isolated-candidate':'published',status:findings.every(r=>r.status==='PASS')?'PASS':'FAIL',questionCount:report.visitedQuestionIds.length,diagramCount:findings.length,passed:references.length,findings,manifest:{schemaVersion:1,references}};
}
module.exports={assess,expected};
if(require.main===module){
 try{
  const [input,out,refs]=process.argv.slice(2);if(!input||!out)throw Error('Specify Queue inventory input and independent comparison output');
  const r=assess(JSON.parse(fs.readFileSync(input,'utf8')));const {manifest,...report}=r;
  fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
  if(refs&&r.status==='PASS')fs.writeFileSync(refs,JSON.stringify(manifest,null,2)+'\n');
  console.log(r.profile,r.status,r.passed+'/'+r.diagramCount,r.findings.filter(x=>x.status!=='PASS'));
  if(r.status!=='PASS')process.exitCode=1;
 }catch(e){console.error(e);process.exitCode=1;}
}
