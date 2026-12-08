/* Legacy Queue-bank SVG semantics. Visible labels are associated by geometry;
 * aria-label/title/figcaption are never used as the expected model. */
(function(root){
'use strict';
const kinds={'Queue state':'state','Parallel states':'parallel','Data flow':'flow','Steps / trace':'trace','Loop':'rotation','Linked structure':'linked','Nested':'nested'};
const numPattern='-?(?:[0-9]+(?:\\.[0-9]+)?|\\.[0-9]+)';
const pairPattern=new RegExp('^('+numPattern+')[ ,]+('+numPattern+')$');
const norm=s=>s.trim().replace(/\s+/g,' ');
const scalar=s=>/^-?(0|[1-9][0-9]*)$/.test(s)&&Number.isSafeInteger(Number(s))?Number(s):s;
const diff=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const near=(a,b,tolerance=.03)=>Math.abs(a-b)<tolerance;
const xy=(x,y)=>[x,y];
function extract(svg,kind){
 const short=kinds[kind];
 if(!short) return {status:'UNAVAILABLE',model:null,errors:[{code:'QUEUE_KIND_UNKNOWN',detail:String(kind)}]};
 try{
  if(!svg?.matches('svg[data-edd-style="gallery"]')||svg.getAttribute('direction')!=='ltr')throw Error('Missing Queue Gallery SVG or left-to-right ordering');
  const all=[...svg.children].filter(e=>!['title','desc','defs'].includes(e.localName)&&!e.hasAttribute('data-gg-artboard'));
  const used=new Set(),nodes=[],edges=[],ordered=[],labels=[],references={};
  const mark=e=>{used.add(e);return e;};
  const get=(tag,cls)=>all.filter(e=>e.localName===tag&&(cls===undefined||e.getAttribute('class')===cls));
  const one=(hay,pick,description)=>{const matches=hay.filter(pick); if(matches.length!==1)throw Error(description+' ('+matches.length+')');return mark(matches[0]);};
  const a=(e,k)=>{const s=e.getAttribute(k);if(s===null||!new RegExp('^'+numPattern+'$').test(s))throw Error('Invalid '+e.localName+' '+k);return Number(s);};
  const val=e=>{const v=norm(e.textContent);if(!v||[...e.children].length)throw Error('Missing or nonplain visible label');return v;};
  const anchored=(cls,x,y,anchor,msg)=>one(get('text',cls),e=>near(a(e,'x'),x)&&near(a(e,'y'),y)&&e.getAttribute('text-anchor')===anchor,msg);
  const bounds=r=>{const x=a(r,'x'),y=a(r,'y'),w=a(r,'width'),h=a(r,'height');if(w<=0||h<=0)throw Error('Empty box');return{x,y,w,h,right:x+w,bottom:y+h,cx:x+w/2,cy:y+h/2};};
  const add=(id,value,label)=>{if(nodes.some(n=>n.id===id))throw Error('Duplicate node '+id);nodes.push(label===undefined?{id,value}:{id,value,label});return id;};
  const link=(from,to,role)=>edges.push({from,to,role});
  const pos=e=>[a(e,'x'),a(e,'y')];
  function pathPoints(e){
   const d=e.getAttribute('d')?.trim()??'',tok=d.match(new RegExp('[MLHV]|'+numPattern,'g'))??[];
   if(d.replace(/[ ,]/g,'')!==tok.join(''))throw Error('Unknown Queue path grammar '+d);
   const result=[];
   for(let i=0;i<tok.length;){
    const cmd=tok[i++];let p=result.at(-1);
    if((!p&&cmd!=='M')||(p&&cmd==='M')||!['M','L','H','V'].includes(cmd))throw Error('Invalid Queue path command '+cmd);
    if(cmd==='M'||cmd==='L')p=[Number(tok[i++]),Number(tok[i++])];
    if(cmd==='H')p=[Number(tok[i++]),p[1]];
    if(cmd==='V')p=[p[0],Number(tok[i++])];
    if(!p.every(Number.isFinite))throw Error('Invalid Queue path point');
    result.push(p);
   }
   if(result.length<2||result.slice(1).some((p,i)=>diff(p,result[i])<.01))throw Error('Missing or zero-length Queue path');
   return result;
  }
  const shafts=get('path','dd-line'),headShapes=get('polyline','dd-line');
  const path=(pts,msg)=>one(shafts,e=>{
   if(used.has(e))return false;
   const got=pathPoints(e);
   return got.length===pts.length&&got.every((p,i)=>diff(p,pts[i])<.03);
  },msg);
  function arrowhead(start,tip,msg){
   return one(headShapes,e=>{
    if(used.has(e))return false;
    const p=e.getAttribute('points')?.trim().split(/\s+/).map(s=>s.match(pairPattern)?.slice(1).map(Number));
    if(p?.length!==3||p.some(x=>!x)||diff(p[1],tip)>.03)return false;
    const d=[tip[0]-start[0],tip[1]-start[1]],l=diff(tip,start);
    const dot=t=>((t[0]-tip[0])*d[0]+(t[1]-tip[1])*d[1])/l;
    const cross=t=>((t[0]-tip[0])*d[1]-(t[1]-tip[1])*d[0])/l;
    return l>0&&dot(p[0])<-.3&&dot(p[2])<-.3&&cross(p[0])*cross(p[2])<0;
   },msg);
  }
  function arrow(pts,msg){path(pts,msg+' shaft');arrowhead(pts.at(-2),pts.at(-1),msg+' tip');}
  if(short==='linked'){
   const boxes=get('rect','dd-cell').map(e=>({e,...bounds(e)})).sort((a,b)=>a.x-b.x);
   if(!boxes.length||boxes.some((b,i)=>i&&(boxes[i-1].right>=b.x||!near(boxes[0].y,b.y)||!near(boxes[0].h,b.h))))throw Error('Linked nodes overlap or are not a row');
   const nullLabel=one(get('text','dd-value'),e=>val(e)==='null','Terminal null label');
   const [nx,ny]=pos(nullLabel),last=boxes.at(-1);
   if(!near(ny,last.cy+4.5)||nx<=last.right+3||nullLabel.getAttribute('text-anchor')!=='middle')throw Error('Terminal null geometry');
   add('null',null);
   for(const [i,b] of boxes.entries()){
    mark(b.e);
    const id='node:'+i;
    const v=anchored('dd-value',b.x+31,b.cy+4.5,'middle','Linked node payload '+id);
    const dot=anchored('dd-value',b.right-15,b.cy+4.5,'middle','Pointer compartment '+id);
    if(val(dot)!=='•')throw Error('Missing next marker '+id);
    path([xy(b.right-29,b.y),xy(b.right-29,b.bottom)],'Node separator '+id);
    add(id,scalar(val(v)));ordered.push(id);
    arrow([xy(b.right,b.cy+.5),xy(i+1===boxes.length?nx-15:boxes[i+1].x-1,b.cy+.5)],'Next pointer '+id);
    link(id,i+1===boxes.length?'null':'node:'+(i+1),'next');
   }
   for(const [name,i] of [['first',0],['last',boxes.length-1]]){
    const ref=one(get('text','dd-value'),e=>val(e)===name,'Linked reference '+name),b=boxes[i],[x,y]=pos(ref);
    if(x<=b.x||x>=b.right||y>=b.y||ref.getAttribute('text-anchor')!=='middle')throw Error(name+' does not label its target');
    arrow([xy(x,y+5),xy(x,b.y-2)],name+' pointer');references[name]='node:'+i;
   }
  }else{
   const expectedCount={state:1,parallel:2,flow:2,trace:1,rotation:1,nested:3}[short];
   const names=get('text','dd-label').filter(e=>e.getAttribute('text-anchor')==='start').sort((l,r)=>a(l,'y')-a(r,'y'));
   if(names.length!==expectedCount)throw Error('Incorrect number of visible Queue row names: '+names.length);
   const rows=names.map((label,i)=>{
    mark(label);const name=val(label),row='row:'+i;
    const [x,ly]=pos(label);const y=ly+25;
    const cells=get('rect').filter(e=>['dd-focus','dd-cell'].includes(e.getAttribute('class'))&&near(a(e,'y'),y)).map(e=>({e,...bounds(e)})).sort((a,b)=>a.x-b.x);
    add(row,name);
    if(!cells.length){
     const empty=one(get('rect','dd-empty'),e=>near(a(e,'y'),y)&&near(a(e,'x'),x),'Empty Queue '+name),b=bounds(empty);
     const t=anchored('dd-small',b.cx,b.cy+5,'middle','Empty Queue label '+name);
     if(val(t)!=='ריק')throw Error('Unexpected empty Queue label '+val(t));
     references[row+':head']=null;references[row+':tail']=null;
     return {...b,name,row,cells};
    }
    if(!near(cells[0].x,x)||cells.some((c,i)=>c.e.getAttribute('class')!==(i===0?'dd-focus':'dd-cell')||(i>0&&cells[i-1].right>=c.x)||!near(c.h,cells[0].h)))throw Error('Incorrect head position or Queue cell bounds '+name);
    const end=cells.at(-1).right;
    for(const [xx,key,anchor] of [[x,'ראש','start'],[end,'סוף','end']]){
     const l=anchored('dd-small',xx,y-8,anchor,'Missing Queue endpoint '+key);
     if(val(l)!==key)throw Error('Wrong Queue endpoint '+val(l));
    }
    const indexed=get('text','dd-small').some(e=>near(a(e,'y'),cells[0].bottom+17)&&a(e,'x')>=x&&a(e,'x')<=end);
    if(indexed)labels.push(row+':one-based-index');
    for(const [j,c] of cells.entries()){
     mark(c.e);
     const value=anchored('dd-value',c.cx,c.cy+5,'middle','Queue cell label '+name+' '+j),id=row+':'+j;
     c.id=add(id,scalar(val(value)));c.value=val(value);ordered.push(c.id);link(row,c.id,'item');
     if(indexed){
      const l=anchored('dd-small',c.cx,c.bottom+17,'middle','Queue index '+name+' '+j);
      if(val(l)!==String(j+1))throw Error('Wrong Queue index '+val(l));
     }
    }
    references[row+':head']=cells[0].id;references[row+':tail']=cells.at(-1).id;
    return {x,y,right:end,bottom:cells[0].bottom,cy:cells[0].cy,name,row,cells};
   });
   if(new Set(rows.map(r=>r.name)).size!==rows.length)throw Error('Duplicate Queue row names');
   if(short==='trace'){
    const r=rows[0],task=bounds(one(get('rect','dd-task'),()=>true,'Trace operation box'));
    const out=bounds(one(get('rect','dd-empty'),e=>!used.has(e),'Trace answer box'));
    const op=add('task',val(anchored('dd-value',task.cx,task.cy+5,'middle','Trace operation label')));
    const hidden=val(anchored('dd-label',out.cx,out.cy+5,'middle','Trace answer placeholder'));
    if(hidden!=='מצב התור / ערך מוחזר: ?')throw Error('Trace answer is not withheld');
    add('answer',null,'withheld');link(r.row,op,'trace-input');link(op,'answer','trace-output');
    arrow([xy(task.cx,r.bottom+7),xy(task.cx,task.y-3)],'Trace input');
    arrow([xy(task.cx,task.bottom+2),xy(out.cx,out.y-3)],'Trace output');
   }else if(short==='flow'){
    const task=bounds(one(get('rect','dd-task'),()=>true,'Queue task box'));
    add('task',val(anchored('dd-label',task.cx,task.cy+5,'middle','Queue task label')));
    const arrowTip=xy(task.x,task.cy);
    const endpoint=one(shafts,e=>{const ps=pathPoints(e);const [x,y]=ps[0];return ps.length===2&&near(y,task.cy)&&x<task.x&&diff(ps[1],arrowTip)<.03;},'Dataflow output arrow');
    const origin=pathPoints(endpoint)[0];
    arrowhead(origin,arrowTip,'Dataflow output tip');
    const rowCenters=rows.map(r=>r.y+18); // empty Queue rows render two pixels shorter but use the same bus baseline
    path(rowCenters.map(y=>xy(origin[0],y)),'Dataflow merger');
    for(const [i,r] of rows.entries()){
     const y=rowCenters[i],start=xy(r.right,y);
     const joint=pathPoints(one(shafts,e=>{if(used.has(e))return false;const p=pathPoints(e);return p.length===2&&diff(p[0],start)<.03&&near(p[1][1],y)&&p[1][0]>start[0]&&p[1][0]<origin[0];},'Dataflow row connection '+r.name))[1];
     path([joint,xy(origin[0],y)],'Dataflow bus input '+r.name);link(r.row,'task','data-input');
    }
   }else if(short==='rotation'){
    const r=rows[0];
    if(r.cells.length<2)throw Error('Rotation has fewer than two depicted cells');
    const y=r.bottom+5; // arrow is below cells
    const start=xy(r.cells[0].cx,y),end=xy(r.right+21,y);
    path([start,xy(start[0],y+20),xy(end[0],y+20),end],'Rotation rail');
    arrow([xy(end[0],y+20),end],'Rotation head-to-tail');
    const lab=one(get('text','dd-label'),e=>e.getAttribute('text-anchor')==='middle'&&a(e,'y')>y+20,'Rotation label');
    labels.push(val(lab));link(r.cells[0].id,r.cells.at(-1).id,'move-after-tail');
   }else if(short==='nested'){
    const panel=bounds(one(get('rect','dd-task'),()=>true,'Nested Queue grouping panel'));
    for(const r of rows.slice(1))if(r.x<=panel.x||r.right>=panel.right||r.y<=panel.y||r.bottom>=panel.bottom)throw Error('Inner Queue must be inside its group');
    const outer=rows[0];
    if(outer.cells.length!==rows.length-1)throw Error('Missing outer Queue reference');
    for(const c of outer.cells){
     const target=rows.slice(1).find(r=>r.name===c.value);
     if(!target)throw Error('Unresolved Queue reference '+c.value);
     const matching=one(shafts,e=>{
      if(used.has(e))return false;
      const pts=pathPoints(e),[x,y]=pts.at(-1),before=pts.at(-2);
      return diff(pts[0],xy(c.cx,c.bottom+1))<.03&&near(y,target.cy)&&near(before[1],y)&&
        ((near(x,target.x-3)&&before[0]<x)||(near(x,target.right+3)&&before[0]>x));
     },'Nested pointer '+c.value);
     const points=pathPoints(matching);
     arrowhead(points.at(-2),points.at(-1),'Nested pointer tip '+c.value);
     link(c.id,target.row,'queue-reference');
    }
   }
  }
  const leftovers=all.filter(e=>!used.has(e));
  if(leftovers.length)throw Error('Unexpected visible SVG elements: '+leftovers.map(e=>e.localName+'.'+e.getAttribute('class')).join(', '));
  return {status:'EXTRACTED',model:{schema:1,kind:'legacy-queue-'+short,nodes,edges,ordered,references,labels},errors:[]};
 }catch(e){return{status:'FAIL',model:null,errors:[{code:'LEGACY_QUEUE_RENDERED_MISMATCH',detail:String(e.message)}]};}
}
const api=Object.freeze({extract,kinds});
root.EducationalLegacyQueue=api;
if(typeof module!=='undefined')module.exports=api;
})(globalThis);
