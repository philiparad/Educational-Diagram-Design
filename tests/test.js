const assert=require('node:assert/strict'),E=require('../src/diagrams.js');let n=0;function check(name,fn){fn();console.log('PASS',name);n++}for(const type of Object.keys(E.types)){check(type,()=>{const s=E.render(type,E.defaults[type]);assert.match(s,/^<svg.*<title>/);assert.match(s,/<\/svg>$/);assert.match(s,/data-edd-style="gallery"/);assert.match(s,/<pattern id="edd-paper-\d+" width="22"/);assert.match(s,/Geist Mono/);assert.match(s,/Copyright \(c\) 2025 Cathryn Lavery/);assert.ok(!s.includes('NaN'));assert.ok(!s.includes('undefined'))})}check('escaping',()=>assert.ok(E.render('array','<script>').includes('&lt;script&gt;')));check('RTL',()=>assert.match(E.render('array','שלום',{rtl:true}),/direction="rtl"/));check('bad matrix',()=>assert.throws(()=>E.render('matrix','1,2\n3')));check('bad probability',()=>assert.throws(()=>E.render('probability','{"branches":[["A",0.5],["B",0.2]]}')));check('bad automata',()=>assert.throws(()=>E.render('automata','{}')));check('oversized tree',()=>assert.throws(()=>E.render('tree','1,2,3,4,5,6,7,8')));check('unique SVG markers',()=>{const a=E.render('linked','1,2'),b=E.render('linked','1,2');const id=a.match(/<marker id="([^"]+)"/)[1];assert.ok(a.includes('url(#'+id+')'));assert.ok(!b.includes('id="'+id+'"'))});
check('RTL UML anchor',()=>assert.match(E.render('uml',E.defaults.uml,{rtl:true}),/x="670"/));
console.log(`${n} checks passed`);

require('./visual-foundation.test.js');

require('./visual-renderer.test.js');

require('./math-components.test.js');

require('./semantic-compare.test.js');

require('./four-diagrams.test.js');
