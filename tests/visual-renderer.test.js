const assert=require('node:assert/strict'),F=require('../src/visual-foundation'),R=require('../src/visual-renderer');
const q=F.operations('queue',[10,20],[{op:'Insert',value:30},{op:'Remove'},{op:'Head'}]);
assert.deepEqual(q.map(s=>s.values),[[10,20],[10,20,30],[20,30],[20,30]]);
assert.equal(q[2].label,'Remove() = 10');
assert.equal(q[3].label,'Head() = 20');
const s=F.operations('stack',[10,20],[{op:'Push',value:30},{op:'Pop'},{op:'Peek'}]);
assert.deepEqual(s.map(s=>s.values),[[10,20],[30,10,20],[10,20],[10,20]]);
assert.equal(s[2].label,'Pop() = 30');
assert.throws(()=>F.operations('queue',[],[{op:'Remove'}]));
assert.throws(()=>F.operations('stack',[],[{op:'Head'}]));
const cases=[['array',[1,2]],['stack',[1,2]],['queue',[1,2]],['linked',{values:[12,7,9],references:{first:0,second:1}}],['binary-tree',{value:8,right:{value:12}}],['probability-tree',{label:'Start',children:[{label:'A',p:.6},{label:'B',p:.4}]}]];
for(const [type,data] of cases){const svg=R.render(type,data,{title:'<test>',activeId:0});assert.match(svg,/data-edd-style="gallery"/);assert.match(svg,/&lt;test&gt;/);assert.match(svg,/<title>/);assert.ok(!/NaN|undefined/.test(svg));}
assert.match(R.render('linked',cases[3][1]),/second/);
assert.match(R.render('linked',cases[3][1]),/next = null/);
assert.throws(()=>R.render('linked',{values:[1],references:{first:2}}));
assert.match(R.render('probability-tree',cases[5][1]),/P = 0.6/);
console.log('V2 renderer and operation assertions passed');

for(const [kind,n,result] of [['factorial',4,24],['sum',4,10],['fibonacci',6,8],['factorial',0,1]]){const t=F.recursion(kind,n);assert.equal(t.result,result);assert.equal(t.steps.at(-1).phase,'complete');assert.deepEqual(t.steps.at(-1).values,[]);assert.ok(t.steps.some(s=>s.phase==='base'));assert.match(R.render('recursion',t.steps[0].values),/data-edd-style="gallery"/);}
assert.throws(()=>F.recursion('factorial',-1));

const automaton={states:['q0','q1'],start:'q0',accept:['q1'],edges:[['q0','q1','1'],['q1','q0','0'],['q0','q0','0']]};
assert.match(R.render('automata',automaton),/marker-end/);
assert.equal((R.render('automata',automaton).match(/<circle /g)||[]).length,4);
assert.throws(()=>R.render('automata',{...automaton,edges:[['q0','q1','ε']]}));
const classes=[{name:'A',fields:[],methods:['+ F()']},{name:'B',fields:['- x: int'],methods:[]}];
assert.match(R.render('uml',{classes,relations:[{child:'B',parent:'A'}]}),/l-10 16 h20 Z/);
assert.throws(()=>R.render('uml',{classes,relations:[{child:'B',parent:'A'},{child:'A',parent:'B'}]}));

const dfa={states:['q0','q1'],start:'q0',accept:['q1'],edges:[['q0','q0','0'],['q0','q1','1'],['q1','q0','0'],['q1','q1','1']]};
assert.equal(F.simulateAutomaton(dfa,'101').accepted,true);
assert.equal(F.simulateAutomaton(dfa,'100').accepted,false);
assert.equal(F.simulateAutomaton(dfa,'').accepted,false);
assert.equal(F.simulateAutomaton(dfa,'x').accepted,false);
const nfa={states:['a','b'],start:'a',accept:['b'],edges:[['a','a','1'],['a','b','1']]};
assert.deepEqual(F.simulateAutomaton(nfa,'1').steps[1].ids,[0,1]);
const flow={nodes:[{id:'s',label:'Start',kind:'start',row:0,col:0},{id:'d',label:'x > 0',kind:'decision',row:1,col:0}],edges:[{from:'s',to:'d'}]};
assert.match(R.render('flowchart',flow),/x &gt; 0/);
assert.throws(()=>R.render('flowchart',{...flow,edges:[{from:'s',to:'missing'}]}));

const M=require('../src/math-gallery');
const fit=F.regression([[1,3],[2,5],[3,7]]);assert.equal(fit.slope,2);assert.equal(fit.intercept,1);assert.equal(fit.r,1);
assert.equal(F.regression([[1,2],[2,2]]).r,null);assert.throws(()=>F.regression([[1,2],[1,3]]));
assert.match(R.render('scatter',{points:[[1,3],[2,5],[3,7]]}),/r = 1/);
assert.match(R.render('bar-chart',{items:[{label:'A',value:0},{label:'B',value:5}]}),/data-edd-style="gallery"/);
assert.throws(()=>R.render('bar-chart',{items:[{label:'A',value:-1}]}));
assert.equal(M.options({axes:false}).point.size,0);assert.equal(M.options().point.size,2);assert.equal(M.options().text.useMathJax,true);assert.throws(()=>M.options({boundingbox:[5,5,-5,-5]}));

const graph={nodes:[{id:'A',value:12,next:'C',row:0,col:0},{id:'B',value:7,next:'C',row:1,col:0},{id:'C',value:9,next:null,row:0,col:1}],references:{first:'A',second:'B',empty:null}};
const gs=R.render('linked-graph',graph);
assert.equal((gs.match(/data-node-id="C"/g)||[]).length,1);
assert.match(gs,/data-next-from="A" data-next-to="C"/);
assert.match(gs,/data-next-from="B" data-next-to="C"/);
assert.match(gs,/empty = null/);
assert.throws(()=>R.render('linked-graph',{...graph,nodes:[...graph.nodes,{...graph.nodes[0]}]}));
assert.throws(()=>R.render('linked-graph',{...graph,references:{first:'missing'}}));
assert.throws(()=>R.render('linked-graph',{nodes:[{id:'A',value:1,next:'missing',row:0,col:0}]}));
assert.match(R.render('linked-graph',{nodes:[{id:'A',value:1,next:'A',row:0,col:0}]}),/data-next-from="A" data-next-to="A"/);

const mq={queues:[{name:'q',values:[2,4,6]},{name:'temp',values:[]}]};
const mqs=R.render('multi-queue',mq);
assert.match(mqs,/data-queue="q"/);assert.match(mqs,/data-queue="temp"/);assert.match(mqs,/Empty/);assert.match(mqs,/Head/);assert.match(mqs,/Tail/);
assert.throws(()=>R.render('multi-queue',{queues:[mq.queues[0],mq.queues[0]]}));
assert.throws(()=>R.render('multi-queue',{queues:[{name:'q',values:[null]}]}));
const worksheet={columns:['Operation','Queue state','Return'],rows:[['Head()',null,null],['Remove()',null,null],['Insert(6)',null,null]]};
const ws=R.render('trace-table',worksheet);
assert.equal((ws.match(/data-worksheet-blank="true"/g)||[]).length,6);
assert.match(ws,/Remove\(\)/);assert.ok(!ws.includes('data-answer'));
assert.throws(()=>R.render('trace-table',{...worksheet,solutions:['secret-answer']}));
assert.throws(()=>R.render('trace-table',{columns:['A','B'],rows:[['A']]}));
assert.throws(()=>R.render('trace-table',{columns:['A','B'],rows:[['A',{answer:'secret'}]]}));

const declaredCall={"call":"Fib(3)","result":2,"children":[{"call":"Fib(2)","result":1,"children":[{"call":"Fib(1)","result":1},{"call":"Fib(0)","result":0}]},{"call":"Fib(1)","result":1}]};
const ct=F.callTree(declaredCall);
assert.equal(ct.nodes.length,5);
assert.equal(ct.edges.length,4);
assert.deepEqual(ct.steps.filter(s=>s.phase==='call').map(s=>s.id),[0,1,2,3,4]);
assert.deepEqual(ct.steps.filter(s=>s.phase==='return').map(s=>s.id),[2,3,1,4,0]);
assert.deepEqual(ct.steps.at(-1).stack,[]);
assert.equal(ct.result,2);
assert.equal(ct.steps.filter(s=>s.phase==='base').length,3);
const firstCall=R.render('recursion-tree',declaredCall,{step:0});
assert.equal((firstCall.match(/data-call-id=/g)||[]).length,1);
assert.ok(!firstCall.includes('return 2'));
assert.ok(!firstCall.includes('Fib(2)'));
const fullCall=R.render('recursion-tree',declaredCall);
assert.equal((fullCall.match(/data-phase="returned"/g)||[]).length,5);
assert.match(fullCall,/return 2/);
assert.throws(()=>F.callTree({call:'F()'}));
assert.throws(()=>F.callTree({call:'F()',result:0,children:{}}));
const cyclic={call:'F()',result:0};cyclic.children=[cyclic];assert.throws(()=>F.callTree(cyclic));
assert.throws(()=>R.render('recursion-tree',declaredCall,{step:999}));

// Alpha.13 visual refinements: preserve data while rounding ticks and compacting layout.
const rounded=R.render('scatter',{points:[[55,2],[95,7]],trend:false});
for(const tick of [50,60,70,80,90,100])assert.match(rounded,new RegExp('>'+tick+'</text>'));
assert.equal((rounded.match(/data-point=/g)||[]).length,2);
assert.ok(!rounded.includes('51.8'));
assert.match(R.render('flowchart',flow),/viewBox="0 0 [0-9]+ 256"/);
assert.ok(!/NaN|Infinity/.test(R.render('uml',{classes,relations:[{child:'B',parent:'A'}]})));

// Binary-tree node geometry follows the typed value, not its visible label.
const typedTree={value:3.5,left:{value:'3.5',left:{value:false}},right:{value:-1.1234567891234567e-160,right:{value:4}}};
const typed=R.render('binary-tree',typedTree,{activeId:0});
assert.match(typed,/<g data-tree-id="0" data-node-value="3\.5"><circle[^>]*fill="#f6ded3"/);
assert.match(typed,/<g data-tree-id="1" data-node-value="&quot;3\.5&quot;"><rect[^>]*rx="6"/);
assert.match(typed,/<g data-tree-id="2" data-node-value="false"><rect/);
assert.match(typed,/<g data-tree-id="3"[^>]*><circle/);
assert.match(typed,/<g data-tree-id="4"[^>]*><circle/);
assert.throws(()=>R.render('binary-tree',{value:Infinity}));
const tg=F.treeLayout(typedTree);
for(const n of tg.nodes){
 assert.ok(n.y+(n.radius||24)<tg.height);
 assert.ok(n.x-(n.radius||n.width/2)>0 && n.x+(n.radius||n.width/2)<tg.width);
}
for(const edge of tg.edges){
 const a=tg.nodes[edge.from],b=tg.nodes[edge.to];
 for(const [p,q] of [[a,b],[b,a]]){
  const [x,y]=F.treePort(p,q);
  if(p.radius)assert.ok(Math.abs(Math.hypot(x-p.x,y-p.y)-p.radius)<1e-8);
  else assert.ok(Math.abs(Math.max(Math.abs(x-p.x)/(p.width/2),Math.abs(y-p.y)/24)-1)<1e-8);
  assert.ok((b.y-a.y)>(a.radius||24)+(b.radius||24));
 }
}
const legacyTree=require('../src/diagrams.js').render('tree','2.5,text,-3');
assert.match(legacyTree,/<circle cx="500" cy="70" r="28"/);
assert.match(legacyTree,/<rect x="217" y="151" width="66" height="48" rx="6"/);
assert.match(legacyTree,/<circle cx="750" cy="175" r="28"/);
