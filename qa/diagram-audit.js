/* Host-document QA adapter; no dependencies. */
(function(root){
'use strict';
function audit(doc=document){
 const findings=[];const nodes=[...doc.querySelectorAll('edu-diagram')];
 for(const [i,node] of nodes.entries()){
 const s=node.shadowRoot;const svg=s?.querySelector('svg');const scope='diagram '+(i+1);
 if(!svg||node.getAttribute('data-ready')!=='true'){findings.push({scope,code:'EDD-INIT',message:'Diagram not initialized or invalid'});continue}
 if(!svg.getAttribute('aria-label')?.trim())findings.push({scope,code:'EDD-A11Y',message:'Missing accessible name'});
 const ids=[...svg.querySelectorAll('[id]')].map(x=>x.id);if(new Set(ids).size!==ids.length)findings.push({scope,code:'EDD-ID',message:'Duplicate SVG identifiers'});
 for(const item of svg.querySelectorAll('[marker-end]')){const id=item.getAttribute('marker-end').match(/^url\(#(.+)\)$/)?.[1];if(!id||!ids.includes(id))findings.push({scope,code:'EDD-REF',message:'Unresolved marker reference'})}
 if(!svg.viewBox.baseVal.width||!svg.viewBox.baseVal.height)findings.push({scope,code:'EDD-VIEWBOX',message:'Invalid viewBox'});
 }
 if(doc.documentElement.scrollWidth>doc.documentElement.clientWidth+1)findings.push({scope:'document',code:'EDD-OVERFLOW',message:'Document overflows viewport'});
 return {count:nodes.length,status:findings.length?'FAIL':nodes.length?'PASS':'NOT_APPLICABLE',findings,manualRequired:['semantic accuracy','label readability','RTL visual review','A4 inspection','export fidelity']};
}
root.EducationalDiagramQA=Object.freeze({audit});
})(globalThis);
