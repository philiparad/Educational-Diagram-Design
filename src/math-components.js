/* Structured JSXGraph lesson components; no eval or arbitrary expression parsing. */
(function(root){
'use strict';
const M=typeof module!=='undefined'?require('./math-gallery.js'):root.EducationalMathGallery;
function finite(v){if(!Number.isFinite(v)||Math.abs(v)>10000)throw Error('Invalid numeric parameter');return v;}
function quadratic(a,b,c){[a,b,c].forEach(finite);if(a===0)throw Error('Quadratic coefficient must be nonzero');const h=-b/(2*a),k=a*h*h+b*h+c,D=b*b-4*a*c;return {f:x=>a*x*x+b*x+c,vertex:[h,k],roots:D<0?[]:D===0?[h]:[(-b-Math.sqrt(D))/(2*a),(-b+Math.sqrt(D))/(2*a)].sort((x,y)=>x-y)};}
function integral(a,b,c,l,u){[a,b,c,l,u].forEach(finite);if(l>=u)throw Error('Expected increasing integration bounds');const F=x=>a*x*x*x/3+b*x*x/2+c*x;return F(u)-F(l);}
function circle(angle){finite(angle);return {x:Math.cos(angle),y:Math.sin(angle)};}
function mount(container,type,d={}){
 let config={},model;
 if(type==='quadratic'){model=quadratic(d.a,d.b,d.c);config={boundingbox:d.boundingbox??[-6,8,6,-6]};}
 else if(type==='integral'){model={value:integral(d.a,d.b,d.c,d.lower,d.upper)};config={boundingbox:d.boundingbox??[-5,10,5,-4]};}
 else if(type==='unit-circle'){model=circle(d.angle);config={boundingbox:[-1.6,1.6,1.6,-1.6]};}
 else throw Error('Unknown mathematical component');
 const handle=M.mount(container,config),b=handle.board;
 try{
 const fixed={fixed:true,highlight:false};
 if(type==='quadratic'){
 b.create('functiongraph',[model.f],fixed);
 b.create('point',model.vertex,{...fixed,name:'V',strokeColor:'#bf4520',fillColor:'#bf4520'});
 model.roots.forEach((x,i)=>b.create('point',[x,0],{...fixed,name:'R_'+(i+1)}));
 }else if(type==='integral'){
 const graph=b.create('functiongraph',[x=>d.a*x*x+d.b*x+d.c],fixed);
 b.create('integral',[[d.lower,d.upper],graph],{fillColor:'#f6ded3',fillOpacity:.7,curveLeft:{visible:false},curveRight:{visible:false},label:{visible:false},withLabel:false});
 }else{
 const center=b.create('point',[0,0],{visible:false,fixed:true});
 b.create('circle',[center,1],{...fixed,strokeColor:'#2d3142'});
 const p=b.create('point',[model.x,model.y],{...fixed,name:'P',strokeColor:'#bf4520',fillColor:'#bf4520'});
 b.create('segment',[center,p],{...fixed,strokeColor:'#bf4520',strokeWidth:2});
 const projection=b.create('point',[model.x,0],{visible:false,fixed:true});
 b.create('segment',[p,projection],{...fixed,dash:2,strokeColor:'#4f5d75'});
 b.create('segment',[center,projection],{...fixed,strokeColor:'#bf4520'});
 }
 return {...handle,model};
 }catch(e){handle.destroy();throw e;}
}
const api=Object.freeze({quadratic,integral,circle,mount});if(typeof module!=='undefined')module.exports=api;else root.EducationalMathComponents=api;
})(globalThis);
