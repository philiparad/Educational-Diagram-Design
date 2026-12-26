/* Deterministic browser distribution generator. Node is build-time only. */
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),names=['gallery-assets','diagrams','integration','visual-foundation','visual-renderer','visual-component','math-gallery','math-components'];
const target=path.join(root,'dist/v2.0.0-alpha.16/educational-diagrams.js');
const expected='/* Educational Diagram Design 2.0.0-alpha.16 — browser distribution; generated from src. */\n'+names.map(n=>'/* src/'+n+'.js */\n'+fs.readFileSync(path.join(root,'src',n+'.js'),'utf8').replace(/\r\n/g,'\n').trimEnd()+'\n').join('\n');
if(process.argv.includes('--check')){if(fs.readFileSync(target,'utf8')!==expected)throw Error('Distribution differs from source');console.log('V2 distribution matches source');}
else{fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,expected);}
