/* V2 experimental shared layout and Gallery design tokens. */
(function(root){
'use strict';
const tokens=Object.freeze({paper:'#f5f5f5',ink:'#2d3142',muted:'#4f5d75',active:'#bf4520',highlight:'#f6ded3',selected:'#e5edf8',visited:'#e1e4e9',error:'#b94747',font:'Geist, system-ui, sans-serif',mono:'Geist Mono, monospace',gap:28,minFont:16});
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function tree(data){
 const nodes=[],edges=[],seen=new Set();let leaf=0,maxDepth=0;
 function walk(n,depth,parent,side){
 if(n==null)return null;
 if(typeof n!=='object'||seen.has(n)||depth>30||nodes.length>=255||!Object.hasOwn(n,'value'))throw Error('Invalid or oversized tree');
 seen.add(n);const id=nodes.length,label=String(n.value);if(label.length>60)throw Error('Label too long');
 const p={id,label,depth,x:0,y:70+depth*100};nodes.push(p);maxDepth=Math.max(maxDepth,depth);
 if(parent!=null)edges.push({from:parent,to:id,side});
 const l=walk(n.left,depth+1,id,'L'),r=walk(n.right,depth+1,id,'R');
 p.x=l&&r?(l.x+r.x)/2:l?l.x+60:r?r.x-60:leaf++*140+80;
 return p;
 }
 if(!walk(data,0,null,null))throw Error('Empty tree');
 const min=Math.min(...nodes.map(n=>n.x)),max=Math.max(...nodes.map(n=>n.x));
 nodes.forEach(n=>n.x+=100-min);
 return {nodes,edges,width:Math.max(320,max-min+200),height:160+maxDepth*100};
}
function renderTree(data,opts={}){
 const g=tree(data);let svg='<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+escape(opts.title||'Binary tree')+'" viewBox="0 0 '+g.width+' '+g.height+'" data-edd-style="gallery" font-family="'+tokens.font+'"><rect width="100%" height="100%" fill="'+tokens.paper+'"/>';
 for(const e of g.edges){const a=g.nodes[e.from],b=g.nodes[e.to];svg+='<path d="M'+a.x+' '+(a.y+24)+' L'+b.x+' '+(b.y-24)+'" stroke="'+tokens.muted+'" fill="none"/>';}
 for(const n of g.nodes){const active=opts.activeId===n.id;svg+='<rect x="'+(n.x-55)+'" y="'+(n.y-24)+'" width="110" height="48" rx="6" fill="'+(active?tokens.highlight:'white')+'" stroke="'+(active?tokens.active:tokens.ink)+'"/><text x="'+n.x+'" y="'+(n.y+5)+'" text-anchor="middle" font-size="16" fill="'+tokens.ink+'" direction="ltr">'+escape(n.label)+'</text>';}
 return svg+'</svg>';
}
function linearSearch(values,target){if(!Array.isArray(values))throw Error('Expected array');const steps=[];for(let i=0;i<values.length;i++){const found=Object.is(values[i],target);steps.push({index:i,value:values[i],found,comparisons:i+1});if(found) return {steps,index:i};}return {steps,index:-1};}
const api={tokens,tree,renderTree,linearSearch};if(typeof module!=='undefined')module.exports=api;else root.EducationalVisualFoundation=api;
})(globalThis);
