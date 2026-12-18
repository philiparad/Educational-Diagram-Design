"""Condense local outputs. Preserve native failures. Never publish private captures."""
import json,sys,hashlib
from pathlib import Path
import pymupdf as pdf
root=Path(__file__).resolve().parents[2]
qa,private,gallery=map(Path,sys.argv[1:])
sys.path.insert(0,str(qa.resolve()))
from engine.diagram_evidence import validate_runtime_evidence
from engine import diagram_validator as edd
def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def read(path):
    return json.loads(path.read_bytes())
doc=root/'examples/v2-gallery/index.html'
assert doc.read_text().replace('../../dist/v2.0.0-alpha.14/educational-diagrams.js',edd.ALPHA14_URL)==(private/'fixture/gallery.html').read_text()
assert digest(root/'examples/cs-project-starter.html')==digest(private/'fixture/starter.html')
review=read(gallery/'review.json')
assert len(review['rows'])==17 and review['pages']==12
assert read(gallery/'diag/pagination-report.json')['technicalStatus']=='PASS'
def pixels(f):
    with pdf.open(f) as pages:
        return [hashlib.sha256(p.get_pixmap().samples).hexdigest() for p in pages]
assert all(pixels(gallery/(s+'.pdf'))==review['printPixelHashes'] for s in ['closed','opened','reclosed','without-solution'])
assert pixels(private/'experimental/Print_Preview.pdf')==review['printPixelHashes']
result={'gallerySHA256':digest(doc),'engineSHA256':{path:digest(qa/path) for path in ['engine/diagram_validator.py','engine/diagram_evidence.py','run_all.py','schemas/edd-runtime-evidence.schema.json']},'browser':review['browser'],'pages':review['pages'],'printPixelHashes':review['printPixelHashes'],'exports':[],'external':{}}
for r in review['rows']:
    for v in r['exports']:
        assert v['png'] and v['svg_html']
        name=v['state']
        result['exports'].append(dict(state=name,**{ext:digest(gallery/(name+'.'+ext)) for ext in ('svg','html','png')}))
assert len(result['exports'])==26
for mode in ('experimental','control','denied'):
    folder=private/mode
    report=read(folder/'QA_Report.json')
    assert report['status']=='BLOCKED' and not report['dependency_errors']
    assert report['html_sha256']==digest(folder/'Source.html')==digest(private/'fixture'/report['html'])
    assert read(folder/'Dependency_Verification.json')['manifest_files']==619
    failures=[i['id'] for i in report['items'] if i['status']=='FAIL']
    runs=[]
    for width in (['390','390-print'] if mode=='denied' else ['1920','1920-print','1366','768','390','320']):
        path=folder/('EDD-'+width+'.json')
        data=read(path)
        assert not validate_runtime_evidence(data) and data['sourceSha256']==report['html_sha256']
        assert data['count']==data['expectedCount']==(2 if mode=='control' else 17)
        assert data['visual_count']==(0 if mode=='control' else 17)
        codes=[t['code'] for t in data['findings']]
        if mode=='denied':
            assert codes.count('EDD-INIT')==17 and not data['runtimeBundleVersion']
        else:
            assert data['runtimeBundleVersion']=='1.3.0'
            if mode=='control':
                assert not codes and data['bundleSha256']==edd.GALLERY_HASH
            else:
                assert codes==['EDD-PRERELEASE'] and data['experimentalEnabled']
                assert data['experimentalBundleSha256']==edd.ALPHA14_HASH
        runs.append(dict(view=width,count=data['count'],findings=codes,sha256=digest(path)))
    result['external'][mode]=dict(status=report['status'],source=read(folder/'EDD-Source.json'),reportSHA256=digest(folder/'QA_Report.json'),failures=failures,runs=runs)
print(json.dumps(result,ensure_ascii=False,indent=2))
