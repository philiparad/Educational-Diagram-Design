const assert=require('node:assert/strict'),{classify}=require('../qa/check-gallery-pagination');
const page={height:1123,inkPixels:800,inkRatio:.001,inkBounds:{minY:65,maxY:90},nearBlank:false,edgeInk:false};
assert.equal(classify(page).headingOnlyCandidate,true);
assert.equal(classify({...page,inkBounds:{minY:65,maxY:650}}).headingOnlyCandidate,false);
assert.equal(classify({...page,inkPixels:0,inkBounds:null,nearBlank:true}).blank,true);
assert.equal(classify({...page,inkRatio:.02}).headingOnlyCandidate,false);
assert.equal(classify({...page,edgeInk:true}).edgeInk,true);
console.log('Gallery pagination heuristic fixtures passed');
