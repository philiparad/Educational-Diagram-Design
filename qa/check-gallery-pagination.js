/* Finite A4 gallery diagnostics; reuse bank raster primitives. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const {inspectPage,isA4}=require('./run-print-evidence');
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
// Heading-only candidates: narrow vertical ink span and little dark ink.
// A raster heuristic is not semantic proof of an orphan heading.
function classify(p){
 const span=p.inkBounds?p.inkBounds.maxY-p.inkBounds.minY+1:0;
 return {blank:p.inkPixels===0,nearBlank:p.nearBlank,headingOnlyCandidate:!!p.inkBounds&&span/p.height<0.10&&p.inkRatio<0.005,edgeInk:p.edgeInk};
}
function run(pdf,out){
 fs.mkdirSync(out,{recursive:true});
 const info=execFileSync('pdfinfo',[pdf],{encoding:'utf8'});
 const count=Number(info.match(/^Pages:\s+(\d+)/m)?.[1]);
 if(!Number.isSafeInteger(count)||count<1||count>200)throw Error('Missing or excessive page count');
 const detail=execFileSync('pdfinfo',['-f','1','-l',String(count),pdf],{encoding:'utf8'});
 const sizes=[...detail.matchAll(/^Page\s+(\d+)\s+size:\s+(.+)$/gm)].map(m=>({page:Number(m[1]),size:m[2],a4:isA4(m[2])}));
 if(sizes.length!==count||sizes.some((s,i)=>s.page!==i+1))throw Error('Incomplete per-page size inventory');
 const raster=path.join(out,'raster');
 if(fs.existsSync(raster))throw Error('Raster output already exists; use a fresh evidence directory');
 fs.mkdirSync(raster);
 execFileSync('pdftoppm',['-png','-r','96',pdf,path.join(raster,'page')],{timeout:180000});
 const names=fs.readdirSync(raster).filter(n=>/^page-\d+\.png$/.test(n)).sort((a,b)=>Number(a.match(/\d+/)[0])-Number(b.match(/\d+/)[0]));
 if(names.length!==count||names.some((n,i)=>Number(n.match(/\d+/)[0])!==i+1))throw Error('Incomplete raster coverage');
 const pages=names.map((name,i)=>{const file=path.join(raster,name),p=inspectPage(file);return {...sizes[i],file:'raster/'+name,sha256:hash(file),...p,...classify(p)};});
 const findings=pages.flatMap(p=>[
  ...(!p.a4?[{page:p.page,code:'A4-SIZE'}]:[]),
  ...(p.blank||p.nearBlank?[{page:p.page,code:'A4-NEAR-BLANK'}]:[]),
  ...(p.headingOnlyCandidate?[{page:p.page,code:'A4-HEADING-CANDIDATE'}]:[]),
  ...(p.edgeInk?[{page:p.page,code:'A4-EDGE-INK'}]:[])
 ]);
 const report={schemaVersion:1,pdfSha256:hash(pdf),pageCount:count,pages,findings,technicalStatus:findings.length?'BLOCKED':'PASS',releaseStatus:findings.length?'BLOCKED':'NEEDS_REVIEW',limitations:['Raster candidate detection is not proof of heading semantics, clipping absence, or educational correctness. Manual page inspection remains mandatory.']};
 fs.writeFileSync(path.join(out,'pagination-report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({pageCount:count,technicalStatus:report.technicalStatus,releaseStatus:report.releaseStatus,findings},null,2));
 return report;
}
module.exports={classify,run};
if(require.main===module){try{if(!process.argv[2]||!process.argv[3])throw Error('Specify PDF and new output directory');if(run(process.argv[2],process.argv[3]).technicalStatus!=='PASS')process.exitCode=1;}catch(e){console.error(e);process.exitCode=1;}}
