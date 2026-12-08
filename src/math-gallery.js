/* Gallery-style JSXGraph adapter; JSXGraph and MathJax supplied by host. */
(function(root){
'use strict';
const T=(typeof module!=='undefined'?require('./visual-foundation.js'):root.EducationalVisualFoundation).tokens;
function options(config={}){
 const box=config.boundingbox??[-5,5,5,-5];
 if(!Array.isArray(box)||box.length!==4||!box.every(Number.isFinite)||box[0]>=box[2]||box[1]<=box[3])throw Error('Invalid bounding box');
 return {boundingbox:box.slice(),axis:config.axes!==false,keepaspectratio:config.keepAspectRatio!==false,showNavigation:false,showCopyright:false,pan:{enabled:false},zoom:{enabled:false,wheel:false},defaultAxes:{x:{strokeColor:T.ink,strokeWidth:1,ticks:{strokeColor:T.muted,label:{fontSize:14,strokeColor:T.ink}}},y:{strokeColor:T.ink,strokeWidth:1,ticks:{strokeColor:T.muted,label:{fontSize:14,strokeColor:T.ink}}}},text:{useMathJax:true,fontSize:16,strokeColor:T.ink},point:{size:config.axes===false?0:2,strokeColor:T.ink,fillColor:T.ink,label:{fontSize:16,useMathJax:true}},line:{strokeColor:T.ink,strokeWidth:2},curve:{strokeColor:T.ink,strokeWidth:2},polygon:{fillColor:T.highlight,fillOpacity:.55,borders:{strokeColor:T.ink,strokeWidth:1.5}}};
}
function mount(container,config={}){
 if(typeof container==='string')container=document.getElementById(container);
 if(!container||!container.id||!root.JXG?.JSXGraph)throw Error('A container with ID and loaded JSXGraph are required');
 container.style.direction='ltr';container.style.backgroundColor=T.paper;
 container.style.backgroundImage='radial-gradient(rgba(45,49,66,.10) 0.9px, transparent 0.9px)';container.style.backgroundSize='22px 22px';
 const opts=options(config),board=root.JXG.JSXGraph.initBoard(container.id,opts);
 return {board,reset(){board.setBoundingBox(opts.boundingbox.slice(),opts.keepaspectratio);},zoomIn(){board.zoomIn();},zoomOut(){board.zoomOut();},destroy(){root.JXG.JSXGraph.freeBoard(board);}};
}
const api=Object.freeze({options,mount});if(typeof module!=='undefined')module.exports=api;else root.EducationalMathGallery=api;
})(globalThis);
