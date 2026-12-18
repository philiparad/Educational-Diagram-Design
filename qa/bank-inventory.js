/* Runtime diagram inventory, browser-side read-only snapshot. */
(function(root){
'use strict';
function collect(doc=document,options={}){
 const scope=options.root?doc.querySelector(options.root):doc;
 if(!scope)throw Error('Inventory root not found');
 const cardSelector=options.cardSelector||'article[data-question-id],article.question,article[data-id],article.card,[data-question-id]';
 const cards=[...scope.querySelectorAll(cardSelector)].filter(e=>!e.parentElement?.closest(cardSelector)&&!e.closest('#printHost,#printRoot,#printArea,.print-only')&&!e.id.startsWith('print-'));
 const records=[],questions=[],outside=[],ignored=[];
 const linkedSources=options.legacyLinked?new Map(JSON.parse(doc.querySelector('#questionData').textContent).map(q=>[q.id,[...q.diagrams.map(values=>({values})),...(q.sharedDiagram?[{shared:true}]:[])]])):null;
 const recursionSources=options.legacyRecursion?JSON.parse(doc.querySelector('#bankData').textContent).diagram_design.questions:null;
 const treeSources=options.legacyTree?JSON.parse(doc.querySelector('#bankData').textContent).diagram_design.questions:null;
 const treeExceptions={'bt-shoham-order-debug-D1':[0,[1,[7,null,null],null],[7,null,null]],'bt-acc-object-trace-D1':[4,[-3,[2,null,null],null],[6,null,[-1,null,null]]]};
 const selector='figure[data-diagram-id],edu-visual,edu-diagram,[data-edd-style="gallery"],svg,canvas,img';
 function inspect(container,questionId){
  const candidates=[...container.querySelectorAll(selector)].filter(e=>!e.parentElement?.closest('figure[data-diagram-id],edu-visual,edu-diagram,svg,[data-edd-style="gallery"],mjx-container,.MathJax'));
  const result=[];let linkedIndex=0;const seenTrees=new Set(),seenRecursion=new Set();
  for(const e of candidates){
   if(!questionId&&cards.some(c=>c.contains(e)))continue;
   if(e.closest('#printHost,#printRoot,#printArea,.print-only'))continue;
   if(e.closest('mjx-container,.MathJax'))continue;
   // aria-hidden can intentionally accompany a meaningful visual with an adjacent text equivalent.
   // Explicit Gallery and diagram metadata take precedence over generic decorative heuristics.
   const explicit=e.matches('figure[data-diagram-id],edu-visual,edu-diagram,[data-edd-style="gallery"]');
   if(!explicit&&(e.matches('.library-icon,img.icon,img[alt=""],[aria-hidden="true"]')||e.closest('[aria-hidden="true"]'))){ignored.push({questionId,kind:e.localName,reason:'decorative'});continue;}
   const svg=e.matches('svg')?e:e.shadowRoot?.querySelector('svg')||e.querySelector('svg');
   const detail=e.closest('details'),figure=e.closest('[data-diagram-id]'),placement=figure?.dataset.placement||e.dataset.placement||null;
   const solution=e.closest('.solution,.solutionPrint,.solution-detail,[data-solution],details.solution');
   const state=e.getAttribute('data-solution-state');
   const hidden=!!e.closest('[hidden]')||!!(detail&&!detail.open)||state==='hidden'||e.getClientRects().length===0;
   const role=solution||placement==='solution'||state==='hidden'||state==='revealed'?'solution':'question';
   // An explicitly associated responsive alternative is still the same diagram.
   // Keep hidden SVG and its original identity in the inventory. Capture only the
   // actually visible alternative, never force-show a hidden element.
   let alternate=null,alternateElement=null;
   if(hidden&&e.matches('svg')&&!(detail&&!detail.open)&&!e.closest('[hidden]')){
    const parent=e.parentElement;
    const selector=parent?.matches('figure.ll-visual')?'.ll-chain-readable':
     parent?.matches('figure.dd-figure')?'.edd-queue-readable,.qmr':
     parent?.matches('figure.vqr-question-visual')?'.vqr-responsive-table':null;
    if(selector){
     const visible=[...parent.children].filter(x=>x.matches(selector)&&x.getClientRects().length>0&&getComputedStyle(x).visibility==='visible');
     if(visible.length===1){alternateElement=visible[0];alternate={kind:alternateElement.className,markup:alternateElement.outerHTML.replace(/ data-inventory-capture="[^"]*"/g,''),semanticStatus:'NEEDS_REVIEW'};}
    }
   }
   const label=svg?.getAttribute('aria-label')||svg?.querySelector('title')?.textContent||e.querySelector('figcaption')?.textContent||e.getAttribute('aria-label')||e.getAttribute('alt')||e.getAttribute('title')||'';
   if(options.captureMarkers){e.setAttribute('data-inventory-capture',String(options.capturePrefix||'capture')+'-'+String(questionId||'outside')+'-'+String(result.length+1));if(alternateElement)alternateElement.setAttribute('data-inventory-capture',e.getAttribute('data-inventory-capture')+'-alternate');}
   const extractor=root.EducationalRenderedSemantics;
   let semantic=extractor?(svg?extractor.extract(svg):extractor.complexityGrid(e,questionId)):{status:'UNAVAILABLE',model:null,errors:[]};
   if(linkedSources&&questionId&&svg?.closest('figure.ll-visual')){
    const expected=linkedSources.get(questionId)?.[linkedIndex++];
    semantic=expected&&extractor?extractor.legacyLinked(svg,expected):{status:'FAIL',model:null,errors:[{code:'LEGACY_LINKED_SOURCE_MISSING',detail:questionId}]};
    if(alternateElement){
     const lis=[...alternateElement.children],values=expected?.values;
     const valid=Array.isArray(values)&&lis.length===values.length+2&&lis.every(li=>li.localName==='li')&&
      lis[0].textContent.trim()==='head →'&&lis.at(-1).textContent.trim()==='null'&&alternateElement.getAttribute('dir')==='ltr'&&
      values.every((v,i)=>{const li=lis[i+1],val=li.querySelectorAll(':scope > .ll-chain-value'),edge=li.querySelectorAll(':scope > .ll-chain-edge');return val.length===1&&edge.length===1&&val[0].textContent===String(v)&&edge[0].textContent==='→';});
     alternate.semanticStatus=valid?'SOURCE_MATCH':'FAIL';
     if(!valid)semantic={status:'FAIL',model:null,errors:[...semantic.errors,{code:'LEGACY_LINKED_RESPONSIVE_MISMATCH',detail:questionId}]};
    }
   }
   let semanticProvenance=null;
   if(options.legacyQueue&&questionId&&svg?.matches('figure.dd-figure svg')){
    const queue=root.EducationalLegacyQueue;
    const kind=svg.closest('figure.dd-figure')?.dataset.diagramType;
    semantic=queue?queue.extract(svg,kind):{status:'FAIL',model:null,errors:[{code:'LEGACY_QUEUE_EXTRACTOR_MISSING',detail:questionId}]};
    if(semantic.status==='EXTRACTED')semanticProvenance='visible-queue-geometry-and-labels';
   }

   if(treeSources&&questionId&&figure?.dataset.kind==='binary-tree'){
    const id=figure.dataset.diagramId,source=(treeSources[questionId]||[]).find(d=>d.id===id);
    if(!source||seenTrees.has(id)||source.placement!==placement||!svg||!extractor){semantic={status:'FAIL',model:null,errors:[{code:'LEGACY_TREE_SOURCE_MISMATCH',detail:id}]};}
    else{
     const model=source.model??treeExceptions[id];
     semantic=extractor.legacyBinaryTree(svg,model);
     semanticProvenance=source.model?'structured-source-model':treeExceptions[id]?'reconstructed-from-source-description-and-solution':null;
    }
    seenTrees.add(id);
   }
   if(recursionSources&&questionId&&figure){
    const id=figure.dataset.diagramId,source=(recursionSources[questionId]||[]).find(d=>d.id===id);
    if(!source||seenRecursion.has(id)||source.placement!==placement||!svg||!extractor)semantic={status:'FAIL',model:null,errors:[{code:'LEGACY_RECURSION_SOURCE_MISMATCH',detail:id}]};
    else if(['indexed-array','matrix'].includes(source.kind))semantic=extractor.legacyRecursionCells(svg,source.kind,source.model);
    else if(source.kind==='call-trace')semantic=extractor.legacyCallTrace(svg,source.model);
    else if(source.kind==='linked-nodes')semantic=extractor.legacyRecursionLinked(svg,source.model);
    else if(source.kind==='tree')semantic=extractor.legacyRecursionTree(svg,source.model);
    if(semantic.status==='EXTRACTED')semanticProvenance='structured-source-model';
    seenRecursion.add(id);
   }
   result.push({semanticProvenance,alternate,captureKey:options.captureMarkers?e.getAttribute('data-inventory-capture'):null,semanticStatus:semantic.status,semanticModel:semantic.model,semanticErrors:semantic.errors,questionId,ordinal:result.length+1,diagramId:figure?.dataset.diagramId||null,kind:e.localName,diagramKind:figure?.dataset.kind||null,placement,role,hidden,solutionState:state||null,gallery:(svg||e).getAttribute('data-edd-style')==='gallery',label,viewBox:svg?.getAttribute('viewBox')||null,markup:(svg||e).outerHTML.replace(/ data-inventory-capture="[^"]*"/g,'')});
  }
  if(linkedSources&&questionId&&linkedIndex!==(linkedSources.get(questionId)?.length??-1))throw Error('Legacy linked diagram count mismatch: '+questionId);
  if(treeSources&&questionId&&(treeSources[questionId]||[]).filter(d=>d.kind==='binary-tree').some(d=>!seenTrees.has(d.id)))throw Error('Legacy tree diagram missing: '+questionId);
  if(recursionSources&&questionId&&(recursionSources[questionId]||[]).some(d=>!seenRecursion.has(d.id)))throw Error('Legacy recursion diagram missing: '+questionId);
  return result;
 }
 for(const c of cards){
  const id=(options.identityAttribute&&c.getAttribute(options.identityAttribute))||c.dataset.questionId||c.dataset.stableId||c.dataset.qid||c.dataset.id||options.currentQuestionId||c.id||null;
  questions.push({id,domId:c.id||null});
  records.push(...inspect(c,id));
 }
 outside.push(...inspect(scope,null));
 const ids=questions.map(q=>q.id),missing=ids.filter(x=>!x).length,duplicates=[...new Set(ids.filter((x,i)=>x&&ids.indexOf(x)!==i))];
 return {schema:2,url:doc.URL,questions,records,outside,ignored,summary:{questions:questions.length,questionDiagrams:records.filter(r=>r.role==='question').length,solutionDiagrams:records.filter(r=>r.role==='solution').length,hiddenDiagrams:records.filter(r=>r.hidden).length,unassigned:outside.length,missingQuestionIds:missing,duplicateQuestionIds:duplicates},limitations:['Snapshot only; caller must enumerate filters, pages, lazy rendering, revealed solutions and print states.','Role inference requires bank-specific verification; decorative SVG and images may be included.','No semantic or visual approval.']};
}
root.EducationalDiagramInventory=Object.freeze({collect});
})(globalThis);
