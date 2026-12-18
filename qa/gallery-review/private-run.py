"""Run pinned Educational-HTML-QA in an isolated checkout. Keep raw reports private."""
import os,sys,subprocess,hashlib,json
from pathlib import Path
root=Path(__file__).resolve().parents[2]
qa,out,chrome=map(lambda x:Path(x).resolve(),sys.argv[1:])
out.mkdir(parents=True,exist_ok=True)
sys.path.insert(0,str(qa))
from engine import diagram_validator as edd
url=edd.ALPHA14_URL
local='../../dist/v2.0.0-alpha.14/educational-diagrams.js'
assert edd.experimental_bytes(url,True)==(root/'examples/v2-gallery'/local).read_bytes()
assert url not in edd.PINS
try: edd.experimental_bytes(url,False)
except ValueError: pass
else: raise AssertionError('Missing opt-in protection')
src=(root/'examples/v2-gallery/index.html').read_text()
assert src.count(local)==1
fixture=out/'fixture'
fixture.mkdir(exist_ok=True)
(fixture/'gallery.html').write_text(src.replace(local,url))
(fixture/'starter.html').write_bytes((root/'examples/cs-project-starter.html').read_bytes())
for name,doc,flags in [('experimental','gallery',['--experimental-edd']),('control','starter',[]),('denied','gallery',['--widths','390'])]:
    cmd=[sys.executable,'run_all.py',str(fixture/(doc+'.html')),'--out',str(out/name),'--chromium',str(chrome),*flags]
    with (out/(name+'.log')).open('w') as log:
        res=subprocess.run(cmd,cwd=qa,stdout=log,stderr=subprocess.STDOUT,timeout=300)
    report=json.loads((out/name/'QA_Report.json').read_text())
    print(name,res.returncode,report.get('status'),report.get('error'),flush=True)
    assert res.returncode==2 and report.get('status')=='BLOCKED' and not report.get('error')
