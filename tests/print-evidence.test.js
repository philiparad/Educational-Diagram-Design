'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {PNG}=require('pngjs');
const {inspectPage,isA4}=require('../qa/run-print-evidence.js');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'edd-print-'));
try{
 const file=path.join(tmp,'page.png');
 const p=new PNG({width:100,height:140});p.data.fill(255);
 function inspect(){fs.writeFileSync(file,PNG.sync.write(p));return inspectPage(file);}
 function mark(x,y){const i=(y*p.width+x)*4;p.data[i]=20;p.data[i+1]=20;p.data[i+2]=20;}
 let result=inspect();assert.equal(result.nearBlank,true);assert.equal(result.inkPixels,0);assert.equal(result.inkBounds,null);
 for(let y=20;y<30;y++)for(let x=30;x<40;x++)mark(x,y);
 result=inspect();assert.equal(result.inkPixels,100);assert.equal(result.nearBlank,false);assert.equal(result.edgeInk,false);assert.deepEqual(result.inkBounds,{minX:30,minY:20,maxX:39,maxY:29});
 mark(1,70);result=inspect();assert.equal(result.edgeInk,true);assert.equal(result.inkBounds.minX,1);
 p.data.fill(255);mark(50,138);result=inspect();assert.equal(result.nearBlank,true);assert.equal(result.edgeInk,true);
 assert.equal(isA4('594.96 x 841.92 pts (A4)'),true);
 assert.equal(isA4('595.28 x 841.89 pts'),true);
 assert.equal(isA4('612 x 792 pts (letter)'),false);
 assert.equal(isA4('841.92 x 594.96 pts (A4)'),false);
 assert.equal(isA4('invalid'),false);
 console.log('A4 raster diagnostics regression passed');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
