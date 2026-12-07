/* Visual evidence comparison: integrity and exact PNG fingerprints, not visual approval.
Usage: node qa/compare-visual-evidence.js BASELINE_DIR CANDIDATE_DIR OUTPUT_JSON */
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {baseline}=require('./semantic-compare.js');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const banks=['complexity','recursion','queue','linked-list','binary-tree'];
function readEvidence(dir,bank){
 const report=JSON.parse(fs.readFileSync(path.join(dir,bank+'.json'),'utf8'));
 if(report.bank!==bank||!Array.isArray(report.visualEvidence))throw Error('Missing visual evidence: '+bank);
 const expected=baseline(report,'expanded'),index=new Map();
 for(const e of report.visualEvidence){
  if(!expected.has(e.identity)||index.has(e.identity))throw Error('Unexpected or duplicate visual identity: '+e.identity);
  const d=expected.get(e.identity);
  if(e.markupSha256!==d.markupSha256)throw Error('Visual markup digest mismatch: '+e.identity);
  const item={...e};
  if(e.status==='CAPTURED'){
   const relative='screenshots/'+bank+'/'+hash(e.identity)+'.png';
   if(e.path!==relative)throw Error('Invalid screenshot path: '+e.identity);
   const file=fs.readFileSync(path.join(dir,relative));
   if(hash(file)!==e.sha256)throw Error('Screenshot digest mismatch: '+e.identity);
   if(file.length<33||!file.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||file.readUInt32BE(8)!==13||file.toString('ascii',12,16)!=='IHDR')throw Error('Invalid PNG header: '+e.identity);
   const width=file.readUInt32BE(16),height=file.readUInt32BE(20);
   if(!width||!height||!Number.isFinite(e.width)||!Number.isFinite(e.height)||e.width<=0||e.height<=0)throw Error('Invalid screenshot dimensions: '+e.identity);
   item.pixelWidth=width;item.pixelHeight=height;
  }else if(e.status!=='NEEDS_REVIEW')throw Error('Invalid capture status: '+e.identity);
  index.set(e.identity,item);
 }
 for(const [identity,d] of expected)if(!index.has(identity))index.set(identity,{identity,status:'MISSING_CAPTURE',markupSha256:d.markupSha256});
 return index;
}
function compareDirectories(a,b){
 const results=[],summary={EXACT_PNG:0,CHANGED_PNG:0,MISSING:0,ADDED:0,INCOMPLETE_CAPTURE:0};
 for(const bank of banks){
  const x=readEvidence(a,bank),y=readEvidence(b,bank);
  for(const [identity,v] of x){
   const w=y.get(identity);
   const status=!w?'MISSING':v.status!=='CAPTURED'||w.status!=='CAPTURED'?'INCOMPLETE_CAPTURE':v.sha256===w.sha256?'EXACT_PNG':'CHANGED_PNG';
   summary[status]++;
   results.push({bank,identity,status,baseline:v,candidate:w??null,dimensionsChanged:w&&v.status==='CAPTURED'&&w.status==='CAPTURED'?(v.pixelWidth!==w.pixelWidth||v.pixelHeight!==w.pixelHeight):null});
  }
  for(const [identity,w] of y)if(!x.has(identity)){summary.ADDED++;results.push({bank,identity,status:'ADDED',candidate:w});}
 }
 return {schema:1,mode:path.resolve(a)===path.resolve(b)?'SELF_CHECK':'CANDIDATE_COMPARISON',summary,results,comparisonStatus:summary.CHANGED_PNG||summary.MISSING||summary.ADDED||summary.INCOMPLETE_CAPTURE?'NEEDS_REVIEW':'EXACT_PNG',releaseStatus:'NEEDS_REVIEW',limitations:['PNG byte equality is not decoded pixel equality or visual certification.','PNG header and digest validation do not establish full image decodability.','Independent visual review and educational comparison remain required.']};
}
module.exports={readEvidence,compareDirectories,hash};
if(require.main===module){try{
 const [a,b,out]=process.argv.slice(2);if(!a||!b||!out)throw Error('Specify baseline, candidate and output paths');
 const result=compareDirectories(a,b);fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(result,null,2));console.log(JSON.stringify({mode:result.mode,summary:result.summary,comparisonStatus:result.comparisonStatus,releaseStatus:result.releaseStatus},null,2));
 if(result.comparisonStatus!=='EXACT_PNG')process.exitCode=1;
}catch(e){console.error(e.message);process.exitCode=1;}}
