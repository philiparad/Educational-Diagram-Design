/* Extract linked-graph semantics from rendered SVG, not component input.
 * Metadata and visible labels must agree; geometry remains a separate visual gate. */
(function(root){
'use strict';
function extract(svg){
 if(!svg||svg.localName!=='svg')throw Error('Expected rendered SVG');
 const nodes=[],edges=[],references=Object.create(null),errors=[];
 const fail=(code,detail)=>errors.push({code,detail});
 const groups=[...svg.querySelectorAll('g[data-node-id]')];
 if(!groups.length&&!svg.querySelector('[data-reference-name]'))return {status:'UNAVAILABLE',model:null,errors:[]};
 const ids=new Set(),next=new Map();
 for(const g of groups){
  const id=g.getAttribute('data-node-id');
  if(!id||ids.has(id)){fail('NODE_ID',id);continue;}ids.add(id);
  if(!g.hasAttribute('data-node-value')||!g.hasAttribute('data-node-next')){fail('METADATA_MISSING',id);continue;}
  try{
   const value=JSON.parse(g.getAttribute('data-node-value')),target=JSON.parse(g.getAttribute('data-node-next'));
   if(!['number','string','boolean'].includes(typeof value)||(typeof value==='number'&&!Number.isFinite(value)))throw Error('Invalid value');
   if(target!==null&&typeof target!=='string')throw Error('Invalid target');
   nodes.push({id,value});next.set(id,target);
   const labels=g.querySelectorAll('text[data-semantic-value="true"]');
   if(labels.length!==1||labels[0].textContent!==String(value))fail('VISIBLE_VALUE_MISMATCH',id);
   if(target===null&&!Array.from(g.querySelectorAll('text')).some(t=>t.textContent==='∅'))fail('NULL_LABEL_MISSING',id);
  }catch(e){fail('INVALID_NODE_METADATA',id+': '+e.message);}
 }
 for(const p of svg.querySelectorAll('[data-next-from],[data-next-to]')){
  const from=p.getAttribute('data-next-from'),to=p.getAttribute('data-next-to');
  if(p.localName!=='path'||!ids.has(from)||!ids.has(to)||p.getAttribute('data-edge-role')!=='next'||!p.getAttribute('marker-end'))fail('INVALID_POINTER',String(from)+' → '+String(to));
  edges.push({from,to,role:'next'});
 }
 for(const [id,target] of next){
  const out=edges.filter(e=>e.from===id);
  if(target===null?out.length!==0:out.length!==1||out[0].to!==target)fail('POINTER_MISMATCH',id);
 }
 for(const g of svg.querySelectorAll('[data-reference-name]')){
  const name=g.getAttribute('data-reference-name');
  if(!name||Object.hasOwn(references,name)||!g.hasAttribute('data-reference-target')){fail('INVALID_REFERENCE',name);continue;}
  try{
   const target=JSON.parse(g.getAttribute('data-reference-target'));
   if(target!==null&&!ids.has(target))throw Error('Unknown target');
   references[name]=target;
   const label=g.querySelector('text'),paths=g.querySelectorAll('path[marker-end]');
   if(label?.textContent!==name+(target===null?' = null':'')||paths.length!==(target===null?0:1))fail('REFERENCE_RENDER_MISMATCH',name);
  }catch(e){fail('INVALID_REFERENCE',name+': '+e.message);}
 }
 return {status:errors.length?'FAIL':'EXTRACTED',model:errors.length?null:{schema:1,kind:'linked-graph',nodes,edges,references},errors};
}
root.EducationalRenderedSemantics=Object.freeze({extract});
})(globalThis);
