'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const {expected}=require('../qa/reference-models/queue-authored.js');
const {compareModels}=require('../qa/semantic-compare');
const t=(c,a,x,y,s)=>`<text class="${c}" text-anchor="${a}" x="${x}" y="${y}">${s}</text>`;
const r=(c,x,y,w,h)=>`<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}"></rect>`;
const line=d=>`<path class="dd-line" d="${d}"></path>`;
const head=s=>`<polyline class="dd-line" points="${s}"></polyline>`;
const row=(x,y,name,values,indexed=false)=>{
 const right=x+52*values.length-4;
 const l=t('dd-label','start',x,y-25,name);
 if(!values.length)return l+r('dd-empty',x,y,100,34)+t('dd-small','middle',x+50,y+22,'ריק');
 return l+t('dd-small','start',x,y-8,'ראש')+t('dd-small','end',right,y-8,'סוף')+values.map((e,i)=>r(i===0?'dd-focus':'dd-cell',x+52*i,y,48,36)+t('dd-value','middle',x+24+i*52,y+23,e)+(indexed?t('dd-small','middle',x+24+i*52,y+53,i+1):'')).join('');
};
const svg=x=>`<svg data-edd-style="gallery" direction="ltr" aria-label="Irrelevant description" viewBox="0 0 620 290">${x}</svg>`;
const fixedNestedShaft='M46 85 V103 H10 V178 H36';
const nestedShaftTwo='M98 85 V104 H330 V253 H194';
const flowShaft='M410 114 L448 114',flowTip='441,109 448,114 441,118';
const traceAnswer='מצב התור / ערך מוחזר: ?';
const linkNode=(x,v)=>r('dd-cell',x,54,90,47)+t('dd-value','middle',x+31,82,v)+t('dd-value','middle',x+75,82,'•')+line(`M${x+61} 54 L${x+61} 101`);
const fixtures=[
 {kind:'Queue state', short:'state',rows:[['q',[2,6,2],true]],body:row(22,48,'q',[2,6,2],true)},
 {kind:'Parallel states', short:'parallel',rows:[['q',[]],['temp',[2,9,5]]],body:row(22,48,'q',[])+row(22,143,'temp',[2,9,5])},
 {kind:'Data flow', short:'flow',rows:[['q',[2,4,6]],['temp',[]]],body:row(22,48,'q',[2,4,6])+row(22,143,'temp',[])+line('M174 66 L365 66')+line('M122 161 L365 161')+line('M365 66 L410 66')+line('M365 161 L410 161')+line('M410 66 L410 161')+line(flowShaft)+head(flowTip)+r('dd-task',448,91,150,46)+t('dd-label','middle',523,119,'הפעולה הנדרשת')},
 {kind:'Steps / trace', short:'trace',rows:[['q',[4,8,2]]],arg:'Head()',body:row(22,48,'q',[4,8,2])+line('M200 91 L200 117')+head('204,110 200,117 196,110')+r('dd-task',80,120,240,38)+t('dd-value','middle',200,144,'Head()')+line('M200 160 L200 185')+head('204,178 200,185 196,178')+r('dd-empty',22,188,356,44)+t('dd-label','middle',200,215,traceAnswer)},
 {kind:'Loop', short:'rotation',rows:[['q',[1,2,3,4]]],body:row(75,55,'q',[1,2,3,4])+line('M99 96 V116 H300 V96')+line('M300 116 L300 96')+head('295.82,102.82 300,96 304.18,102.82')+t('dd-label','middle',200,136,'העברת הראש לסוף')},
 {kind:'Linked structure',short:'linked',rows:[],arg:['a','b'],body:linkNode(58,'a')+linkNode(198,'b')+line('M148 78 L197 78')+head('190,74 197,78 190,82')+line('M288 78 L337 78')+head('330,74 337,78 330,82')+t('dd-value','middle',352,82,'null')+t('dd-value','middle',78,20,'first')+line('M78 25 L78 52')+head('82,45 78,52 74,45')+t('dd-value','middle',238,20,'last')+line('M238 25 L238 52')+head('242,45 238,52 234,45')},
 {kind:'Nested',short:'nested',rows:[['q',['q1','q2']],['q1',[2,4]],['q2',[5,7,9]]],body:row(22,48,'q',['q1','q2'])+r('dd-task',22,115,336,160)+line(fixedNestedShaft)+head('29.18,173.82 36,178 29.18,182.18')+line(nestedShaftTwo)+head('200.82,248.82 194,253 200.82,257.18')+row(39,160,'q1',[2,4])+row(39,235,'q2',[5,7,9])}
];
(async()=>{
 const b=await chromium.launch();
 try{
  const p=await b.newPage();await p.setContent('<main></main>');
  for(const file of ['bank-inventory.js','legacy-queue.js'])await p.addScriptTag({path:path.join(__dirname,'../qa',file)});
  const snapshot=(kind,body)=>p.evaluate(([kind,body])=>{
   document.querySelector('main').innerHTML='<div class="question-card" data-id="Q-0001"><figure class="dd-figure" data-diagram-type="'+kind+'">'+body+'</figure></div>';
   return EducationalDiagramInventory.collect(document,{root:'main',cardSelector:'.question-card',identityAttribute:'data-id',legacyQueue:true}).records[0];
  },[kind,svg(body)]);
  const expect=(f)=>expected([1,f.short,f.rows,f.arg,'Synthetic fixture']);
  for(const f of fixtures){
   const actual=await snapshot(f.kind,f.body);
   assert.equal(actual.semanticStatus,'EXTRACTED',JSON.stringify(actual.semanticErrors));
   assert.equal(compareModels(expect(f),actual.semanticModel).status,'MODEL_MATCH',f.kind);
  }
  for(const [i,from,to] of [
   [0,'>ראש<','>סוף<'],
   [0,'y="101">2','y="101">3'],
   [1,'>ריק<','>מלא<'],
   [2,flowTip,'455,109 448,114 455,118'],
   [2,'M174 66 L365 66','M176 66 L365 66'],
   [3,traceAnswer,'הסוף: [8, 2]'],
   [4,'M99 96 V116 H300 V96','M151 96 V116 H300 V96'],
   [5,'M238 25 L238 52','M238 25 L78 52'],
   [5,'M148 78 L197 78','M148 78 L90 78'],
   [6,fixedNestedShaft,'M46 85 L46 112'],
   [6,nestedShaftTwo,'M98 85 V104 H330 V178 H142']
  ]){
   const f=fixtures[i];assert.ok(f.body.includes(from),from);
   const d=await snapshot(f.kind,f.body.replace(from,to));
   assert.equal(d.semanticStatus,'FAIL',`${f.kind}: mutation ${from}`);
  }
  const state=fixtures[0];
  const wrongPayload=await snapshot(state.kind,state.body.replace('>6<','>9<'));
  assert.equal(wrongPayload.semanticStatus,'EXTRACTED'); // Geometry is still valid, but original expected values must fail.
  assert.equal(compareModels(expect(state),wrongPayload.semanticModel).status,'MODEL_MISMATCH');
  console.log('Legacy Queue: 7 formats, 11 geometry/label mutations and independent payload comparison passed');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
