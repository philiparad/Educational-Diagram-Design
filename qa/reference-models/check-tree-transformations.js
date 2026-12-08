'use strict';
const fs=require('node:fs');
const {baseline,digest,compareModels}=require('../semantic-compare');
const {treeModel}=require('./derive-tree-candidates');
const SOURCE='667df545da91fe63dc7e9a7471cd58ba8953356bbe8b0edc3a24a72c24f7944b';
function readTree(m){
 if(m?.kind!=='binary-tree'||m.references?.root!=='root')throw Error('Invalid tree model');
 const nodes=new Map(m.nodes.map(n=>[n.id,n.value])),visited=new Set();
 function visit(id){
  if(!nodes.has(id)||visited.has(id))throw Error('Invalid node '+id);
  visited.add(id);
  const edges=m.edges.filter(e=>e.from===id);
  if(edges.some(e=>!['left','right'].includes(e.role))||new Set(edges.map(e=>e.role)).size!==edges.length)throw Error('Invalid child edges');
  const child=side=>{const e=edges.find(e=>e.role===side);return e?visit(e.to):null;};
  return [nodes.get(id),child('left'),child('right')];
 }
 const tree=visit('root');
 if(visited.size!==m.nodes.length||m.edges.length!==m.nodes.length-1||compareModels(treeModel(tree),m).status!=='MODEL_MATCH')throw Error('Noncanonical tree');
 return tree;
}
const leaf=v=>[v,null,null];
function update(t,parent,isRoot=true){if(!t)return null;const [v,l,r]=t;return !l&&!r?leaf(isRoot?v:parent):[v,update(l,v,false),update(r,v,false)];}
function addLeft(t,parent,isRoot=true){if(!t)return null;const [v,l,r]=t;return !l&&!r?[v,isRoot?null:leaf(parent),null]:[v,addLeft(l,v,false),addLeft(r,v,false)];}
function sibling(t){if(!t)return null;const [v,l,r]=t;return [v,l?sibling(l):r?leaf(r[0]-1):null,r?sibling(r):l?leaf(l[0]-1):null];}
function mirror(t){return t?[t[0],mirror(t[2]),mirror(t[1])]:null;}
function removeSingle(t){if(!t)return null;const [v,l,r]=t;if(!!l!==!!r)return removeSingle(l||r);return [v,removeSingle(l),removeSingle(r)];}
const operations={
 'bt-updateleaveswithparentvalue':update,
 'bt-addleftchildtoleaves':addLeft,
 'bt-addsiblingtosinglechild':sibling,
 'bt-mirrorinplace':mirror,
 'bt-deletesinglechildnodes':removeSingle
};
function check(report){
 if(report.bank!=='binary-tree'||report.sourceSha256!==SOURCE)throw Error('Pinned source mismatch');
 const index=baseline(report);
 const records=Object.entries(operations).map(([id,op])=>{
  const before=index.get(JSON.stringify(['binary-tree',id,'question',id+'-D1']));
  const after=index.get(JSON.stringify(['binary-tree',id,'solution',id+'-D2']));
  if(before?.semanticStatus!=='EXTRACTED'||after?.semanticStatus!=='EXTRACTED')return {id,status:'UNAVAILABLE'};
  const expected=treeModel(op(readTree(before.semanticModel)));
  const comparison=compareModels(expected,after.semanticModel);
  return {id,...comparison,inputMarkupSha256:before.markupSha256,outputMarkupSha256:after.markupSha256,expected,scope:'Transformation consistency only; original input and visual review still required'};
 });
 return {schemaVersion:1,releaseStatus:'NEEDS_REVIEW',records,summary:{total:records.length,matches:records.filter(r=>r.status==='MODEL_MATCH').length}};
}
module.exports={operations,readTree,check};
if(require.main===module){const [input,out]=process.argv.slice(2);const result=check(JSON.parse(fs.readFileSync(input,'utf8')));fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(result.summary);if(result.summary.matches!==result.summary.total)process.exitCode=1;}
