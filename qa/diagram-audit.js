/* Host-document QA adapter; no runtime dependencies. */
(function(root){
'use strict';
function audit(doc=document,options={}){
 const findings=[],warnings=[],nodes=[...doc.querySelectorAll('edu-diagram,edu-visual')],staticSVG=[...doc.querySelectorAll('svg[data-edd-style="gallery"]')];
 const policy=doc.querySelector('meta[name="edu-diagram-policy"]')?.content;
 const add=(scope,code,message)=>findings.push({scope,code,message});
 function inspect(svg,scope){
  if(!svg.getAttribute('aria-label')?.trim()&&!svg.querySelector('title')?.textContent.trim())add(scope,'EDD-A11Y','Missing accessible name');
  if(svg.getAttribute('data-edd-style')!=='gallery')add(scope,'EDD-STYLE','Missing Gallery Style declaration');
  const ids=[...svg.querySelectorAll('[id]')].map(x=>x.id);
  if(new Set(ids).size!==ids.length)add(scope,'EDD-ID','Duplicate SVG identifiers');
  for(const item of svg.querySelectorAll('[marker-end],[marker-start],[marker-mid],[fill],[stroke],[clip-path],[mask],[filter]')){
   for(const attr of ['marker-end','marker-start','marker-mid','fill','stroke','clip-path','mask','filter']){
    const val=item.getAttribute(attr)||'',m=val.match(/^url\(["']?#([^"')]+)["']?\)$/);
    if(m&&!ids.includes(m[1]))add(scope,'EDD-REF','Unresolved SVG reference: '+m[1]);
    else if(attr.startsWith('marker-')&&val&&val!=='none'&&!m)add(scope,'EDD-REF','Invalid marker reference');
   }
  }
  const b=svg.viewBox.baseVal;
  if(![b.x,b.y,b.width,b.height].every(Number.isFinite)||b.width<=0||b.height<=0)add(scope,'EDD-VIEWBOX','Invalid viewBox');
  if(/(?:^|[\s,])(?:NaN|Infinity)(?:$|[\s,])/.test([...svg.querySelectorAll('*')].flatMap(n=>[...n.attributes].filter(a=>['x','y','cx','cy','r','width','height','d','points','transform'].includes(a.name)).map(a=>a.value)).join(' ')))add(scope,'EDD-NUMERIC','Nonfinite SVG coordinates');
 }
 for(const [i,node] of nodes.entries()){
  const scope='diagram '+(i+1),svg=node.shadowRoot?.querySelector('svg');
  if(!svg||node.getAttribute('data-ready')!=='true'||node.hasAttribute('data-error')){add(scope,'EDD-INIT','Diagram not initialized or invalid');continue;}
  inspect(svg,scope);
  if(node.localName==='edu-visual'&&node.hasAttribute('lang')&& !['he','en'].includes(node.getAttribute('lang')))add(scope,'EDD-LANG','Unsupported component language');
 }
 staticSVG.forEach((svg,i)=>inspect(svg,'static diagram '+(i+1)));
 const scripts=[...doc.querySelectorAll('script[src]')].map(s=>s.getAttribute('src'));
 const pins=scripts.filter(s=>/\/dist\/v[\w.-]+\/educational-diagrams\.js(?:[?#]|$)/.test(s)||/^dist\/v[\w.-]+\/educational-diagrams\.js(?:[?#]|$)/.test(s));
 if(policy==='v2'&&nodes.length&&!pins.length)warnings.push({scope:'document',code:'EDD-PIN',message:'Confirm locally copied or version-pinned distribution and its provenance'});
 if(pins.some(s=>/alpha|beta|rc\./i.test(s)))warnings.push({scope:'document',code:'EDD-PRERELEASE',message:'Prerelease distribution requires explicit release approval before student publication'});
 if(doc.documentElement.scrollWidth>doc.documentElement.clientWidth+1)add('document','EDD-OVERFLOW','Document overflows viewport');
 const count=nodes.length+staticSVG.length;
 const expected=options.expectedCount;
 if(expected!==undefined&&(!Number.isSafeInteger(expected)||expected<0))throw new TypeError('expectedCount must be a nonnegative integer');
 if(expected!==undefined&&count!==expected)add('document','EDD-COVERAGE','Expected '+expected+' recognized diagrams; found '+count);
 if(policy==='v2'&&count===0)add('document','EDD-COVERAGE','V2 policy declared but no recognized diagrams found');
 const status=findings.length?'FAIL':count?'PASS':'NOT_APPLICABLE';
 return {schemaVersion:1,count,expectedCount:expected??null,policy:policy??null,pins,status,findings,warnings,releaseStatus:findings.length?'BLOCKED':count?'NEEDS_REVIEW':'NOT_APPLICABLE',manualRequired:['semantic accuracy','label readability and collision inspection','RTL visual review','A4 inspection','export fidelity','version approval']};
}
root.EducationalDiagramQA=Object.freeze({audit});
})(globalThis);
