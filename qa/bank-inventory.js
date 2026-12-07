/* Runtime diagram inventory, browser-side read-only snapshot. */
(function(root){
'use strict';
function collect(doc=document){
 const cards=[...doc.querySelectorAll('article[data-question-id],article.question,[data-question-id]')].filter(e=>!e.parentElement?.closest('article[data-question-id],article.question,[data-question-id]'));
 const records=[],questions=[],outside=[];
 const selector='svg,edu-visual,edu-diagram,canvas,img';
 function inspect(container,questionId){
  const candidates=[...container.querySelectorAll(selector)].filter(e=>!e.parentElement?.closest('edu-visual,edu-diagram,svg,mjx-container,.MathJax'));
  const result=[];
  for(const e of candidates){
   if(e.closest('mjx-container,.MathJax'))continue;
   if(!questionId&&cards.some(c=>c.contains(e)))continue;
   const svg=e.matches('svg')?e:e.shadowRoot?.querySelector('svg');
   const detail=e.closest('details'),solution=e.closest('.solution,.solutionPrint,[data-solution],details.solution');
   const state=e.getAttribute('data-solution-state');
   const hidden=!!e.closest('[hidden]')||!!(detail&&!detail.open)||state==='hidden'||e.getClientRects().length===0;
   const role=solution||state==='hidden'||state==='revealed'?'solution':'question';
   const kind=e.localName;
   const label=svg?.getAttribute('aria-label')||svg?.querySelector('title')?.textContent||e.getAttribute('alt')||e.getAttribute('title')||'';
   const box=svg?.getAttribute('viewBox')||null;
   result.push({questionId,ordinal:result.length+1,kind,role,hidden,solutionState:state||null,gallery:svg?.getAttribute('data-edd-style')==='gallery',label,viewBox:box,markup:svg?.outerHTML||e.outerHTML});
  }
  return result;
 }
 for(const c of cards){
  if(c.closest('#printRoot,#printArea,.print-only')||c.id.startsWith('print-'))continue;
  const id=c.dataset.questionId||c.id||null;
  questions.push({id,domId:c.id||null});
  records.push(...inspect(c,id));
 }
 outside.push(...inspect(doc,null));
 const ids=questions.map(q=>q.id),missing=ids.filter(x=>!x).length,duplicates=[...new Set(ids.filter((x,i)=>x&&ids.indexOf(x)!==i))];
 return {schema:1,url:doc.URL,questions,records,outside,summary:{questions:questions.length,questionDiagrams:records.filter(r=>r.role==='question').length,solutionDiagrams:records.filter(r=>r.role==='solution').length,hiddenDiagrams:records.filter(r=>r.hidden).length,unassigned:outside.length,missingQuestionIds:missing,duplicateQuestionIds:duplicates},limitations:['Snapshot only; caller must enumerate filters, pages, lazy rendering, revealed solutions and print states.','Role inference requires bank-specific verification; decorative SVG and images may be included.','No semantic or visual approval.']};
}
root.EducationalDiagramInventory=Object.freeze({collect});
})(globalThis);
