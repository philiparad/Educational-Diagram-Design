'use strict';
// Source-question consistency, not independent educational approval.
// Never read diagram_design, SVG, or extracted semantic values to generate the expected tree.
const fs=require('node:fs');
const {digest,baseline,compareModels}=require('../semantic-compare');
const SOURCE='efb78a630740e0a357af98e2ff2793469daffbae478baa4bb8222575ffa526f0';
function treeModel(initial){
 const nodes=[],edges=[],ordered=[];
 function walk(t,id,parent,side){
  if(t===null)return;
  if(!Array.isArray(t)||t.length!==3||!(['string','number','boolean'].includes(typeof t[0]))||(typeof t[0]==='number'&&!Number.isFinite(t[0])))throw Error('Invalid question tree at '+id);
  nodes.push({id,value:t[0]});
  if(parent)edges.push({from:parent,to:id,role:side});
  walk(t[1],id+'L',id,'left');ordered.push(id);walk(t[2],id+'R',id,'right');
 }
 if(initial===null)throw Error('Empty tree is not a diagram candidate');
 walk(initial,'root',null,null);
 return {schema:1,kind:'binary-tree',nodes,edges,references:{root:'root'},ordered};
}
function derive(html,report){
 if(digest(html)!==SOURCE||report.sourceSha256!==SOURCE||report.bank!=='binary-tree')throw Error('Pinned source mismatch; review revision before generating candidates');
 const match=html.match(/<script[^>]*id=["']bankData["'][^>]*>([\s\S]*?)<\/script>/i);
 if(!match)throw Error('Missing question data');
 const questions=JSON.parse(match[1]).questions;
 if(!Array.isArray(questions)||new Set(questions.map(q=>q.id)).size!==questions.length)throw Error('Invalid question identities');
 const byId=new Map(questions.map(q=>[q.id,q]));
 const records=[],excluded=[];
 const index=baseline(report);
 const counts=new Map();
 for(const d of index.values())if(d.role==='question')counts.set(d.questionId,(counts.get(d.questionId)||0)+1);
 for(const [key,d] of index){
  const q=byId.get(d.questionId);
  if(d.role!=='question'||!q||!Array.isArray(q.initial_state)||counts.get(d.questionId)!==1){
   excluded.push({key,reason:'No unique question diagram with explicit initial tree'});continue;
  }
  const model=treeModel(q.initial_state);
  const comparison=d.semanticStatus==='EXTRACTED'?compareModels(model,d.semanticModel):{status:'UNAVAILABLE'};
  records.push({key,sourceSha256:SOURCE,markupSha256:d.markupSha256,model,provenance:'Original question initial_state; pinned website revision 1650d854a1ce1d8a3b7dbe42cf2ef8fb618361f5 (question data unchanged from c1c1ae4ba0dda60b4e96168fc53e4d8e85a1ebf6). Not derived from SVG or diagram_design.',comparison,educationalStatus:'NEEDS_REVIEW'});
 }
 return {schemaVersion:1,scope:'Source question initial-state consistency only',releaseStatus:'BLOCKED',summary:{candidates:records.length,matches:records.filter(r=>r.comparison.status==='MODEL_MATCH').length,excluded:excluded.length},records,excluded};
}
module.exports={treeModel,derive};
if(require.main===module){const [html,inventory,out]=process.argv.slice(2);if(!html||!inventory||!out)throw Error('Specify source HTML, inventory JSON and output JSON');const result=derive(fs.readFileSync(html,'utf8'),JSON.parse(fs.readFileSync(inventory,'utf8')));fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(result.summary);if(result.summary.candidates!==59||result.summary.excluded!==55||result.summary.matches!==result.summary.candidates)process.exitCode=1;}
