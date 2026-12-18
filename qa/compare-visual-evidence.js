/* Visual evidence comparison: integrity and exact PNG fingerprints, not visual approval.
Usage: node qa/compare-visual-evidence.js BASELINE_DIR CANDIDATE_DIR OUTPUT_JSON */
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {baseline}=require('./semantic-compare.js');
const {PNG}=require('pngjs');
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
   // Preserve compatibility with historical primary captures, but require a
   // digest-bound actual representation whenever the primary is hidden.
   if(d.hidden){
    if(!d.alternate||e.representation!=='responsive-alternate'||typeof d.alternate.markup!=='string'||
      hash(d.alternate.markup)!==d.alternate.markupSha256||e.alternateMarkupSha256!==d.alternate.markupSha256||
      e.alternateSemanticStatus!==d.alternate.semanticStatus)throw Error('Unverified responsive capture: '+e.identity);
   }else if(e.representation&&e.representation!=='primary')throw Error('Unexpected alternate capture: '+e.identity);
   const relative='screenshots/'+bank+'/'+hash(e.identity)+'.png';
   if(e.path!==relative)throw Error('Invalid screenshot path: '+e.identity);
   const file=fs.readFileSync(path.join(dir,relative));
   if(hash(file)!==e.sha256)throw Error('Screenshot digest mismatch: '+e.identity);
   if(file.length<33||!file.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||file.readUInt32BE(8)!==13||file.toString('ascii',12,16)!=='IHDR')throw Error('Invalid PNG header: '+e.identity);
   const width=file.readUInt32BE(16),height=file.readUInt32BE(20);
   if(!width||!height||!Number.isFinite(e.width)||!Number.isFinite(e.height)||e.width<=0||e.height<=0)throw Error('Invalid screenshot dimensions: '+e.identity);
   if(width*height>40000000)throw Error('Screenshot exceeds pixel safety limit: '+e.identity);
   const png=PNG.sync.read(file,{checkCRC:true});
   if(png.width!==width||png.height!==height)throw Error('PNG decoded dimensions mismatch: '+e.identity);
   item.pixelWidth=width;item.pixelHeight=height;
   item.pixelSha256=hash(png.data);
  }else if(e.status!=='NEEDS_REVIEW')throw Error('Invalid capture status: '+e.identity);
  index.set(e.identity,item);
 }
 for(const [identity,d] of expected)if(!index.has(identity))index.set(identity,{identity,status:'MISSING_CAPTURE',markupSha256:d.markupSha256});
 return index;
}
function pixelDifference(a,b,diffPath){
 if(a.width!==b.width||a.height!==b.height)return {dimensionsChanged:true,changedPixels:null,changedRatio:null,maxChannelDelta:null};
 let changedPixels=0,maxChannelDelta=0;
 const diff=diffPath?new PNG({width:a.width,height:a.height}):null;
 for(let i=0;i<a.data.length;i+=4){
  let delta=0;
  for(let k=0;k<4;k++)delta=Math.max(delta,Math.abs(a.data[i+k]-b.data[i+k]));
  maxChannelDelta=Math.max(maxChannelDelta,delta);
  if(delta)changedPixels++;
  if(diff){const gray=Math.round((a.data[i]+a.data[i+1]+a.data[i+2])/3*.25+190);diff.data[i]=delta?230:gray;diff.data[i+1]=delta?35:gray;diff.data[i+2]=delta?55:gray;diff.data[i+3]=255;}
 }
 if(diff&&changedPixels){fs.mkdirSync(path.dirname(diffPath),{recursive:true});fs.writeFileSync(diffPath,PNG.sync.write(diff));}
 return {dimensionsChanged:false,changedPixels,changedRatio:changedPixels/(a.width*a.height),maxChannelDelta};
}
function compareDirectories(a,b,diffDir){
 const results=[],summary={EXACT_PNG:0,EXACT_PIXELS:0,CHANGED_PIXELS:0,MISSING:0,ADDED:0,INCOMPLETE_CAPTURE:0};
 for(const bank of banks){
  const x=readEvidence(a,bank),y=readEvidence(b,bank);
  for(const [identity,v] of x){
   const w=y.get(identity);
   const status=!w?'MISSING':v.status!=='CAPTURED'||w.status!=='CAPTURED'||(v.representation||'primary')!==(w.representation||'primary')||v.alternateMarkupSha256!==w.alternateMarkupSha256||v.alternateSemanticStatus!==w.alternateSemanticStatus?'INCOMPLETE_CAPTURE':v.sha256===w.sha256?'EXACT_PNG':v.pixelWidth===w.pixelWidth&&v.pixelHeight===w.pixelHeight&&v.pixelSha256===w.pixelSha256?'EXACT_PIXELS':'CHANGED_PIXELS';
   summary[status]++;
   const result={bank,identity,status,baseline:v,candidate:w??null,dimensionsChanged:w&&v.status==='CAPTURED'&&w.status==='CAPTURED'?(v.pixelWidth!==w.pixelWidth||v.pixelHeight!==w.pixelHeight):null};
   if(status==='CHANGED_PIXELS'){
    const relative=bank+'/'+hash(identity)+'.png';
    result.pixelDifference=pixelDifference(PNG.sync.read(fs.readFileSync(path.join(a,v.path))),PNG.sync.read(fs.readFileSync(path.join(b,w.path))),diffDir?path.join(diffDir,relative):null);
    if(diffDir&&result.pixelDifference.changedPixels)result.diffPath=relative;
   }else if(status==='EXACT_PNG'||status==='EXACT_PIXELS')result.pixelDifference={dimensionsChanged:false,changedPixels:0,changedRatio:0,maxChannelDelta:0};
   results.push(result);
  }
  for(const [identity,w] of y)if(!x.has(identity)){summary.ADDED++;results.push({bank,identity,status:'ADDED',candidate:w});}
 }
 return {schema:1,mode:path.resolve(a)===path.resolve(b)?'SELF_CHECK':'CANDIDATE_COMPARISON',summary,results,comparisonStatus:summary.CHANGED_PIXELS||summary.MISSING||summary.ADDED||summary.INCOMPLETE_CAPTURE?'NEEDS_REVIEW':'EXACT_PIXELS',releaseStatus:'NEEDS_REVIEW',limitations:['Exact RGBA comparison uses zero tolerance; browser or font changes may cause differences.','Different dimensions require manual review; no image rescaling is performed.','Independent visual review and educational comparison remain required.']};
}
module.exports={readEvidence,compareDirectories,pixelDifference,hash};
if(require.main===module){try{
 const [a,b,out]=process.argv.slice(2);if(!a||!b||!out)throw Error('Specify baseline, candidate and output paths');
 const result=compareDirectories(a,b,process.argv[5]);fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(result,null,2));console.log(JSON.stringify({mode:result.mode,summary:result.summary,comparisonStatus:result.comparisonStatus,releaseStatus:result.releaseStatus,reviewItems:result.results.filter(r=>!['EXACT_PNG','EXACT_PIXELS'].includes(r.status)).map(r=>({bank:r.bank,identity:r.identity,status:r.status,pixelDifference:r.pixelDifference??null,diffPath:r.diffPath??null}))},null,2));
 if(result.comparisonStatus!=='EXACT_PIXELS')process.exitCode=1;
}catch(e){console.error(e.message);process.exitCode=1;}}
