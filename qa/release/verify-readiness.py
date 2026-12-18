"""Verify the frozen Dec 18 regression and the independent decision log, without issuing release approval."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile
import json, runpy, sys

here=Path(__file__).resolve().parent
manifest=json.loads((here/'readiness.json').read_bytes())
def digest(path):
    return sha256(path.read_bytes()).hexdigest()

def verify(archive, browser):
    assert digest(browser)==manifest['browser']['sha256']
    with ZipFile(browser) as z:
        assert z.testzip() is None
        host=json.loads(z.read('v2-host-audit.json'))
        coverage=json.loads(z.read('semantic-coverage.json'))
        pages=json.loads(z.read('gallery-pagination/pagination-report.json'))
        assert host['status']==coverage['technicalStatus']==pages['technicalStatus']=='PASS'
        assert host['pins']==['../../dist/v'+manifest['development']+'/educational-diagrams.js']
        assert host['count']==17 and host['releaseStatus']=='NEEDS_REVIEW'
        assert coverage['verified']==coverage['supported']==16 and pages['pageCount']==12
        assert sha256(z.read('v2-gallery-a4.pdf')).hexdigest()==pages['pdfSha256']
    assert digest(archive)==manifest['sha256']
    # Keep both old archives immutable. Check the separately reviewed gallery
    # delta against its own evidence, without crediting it to the old PDF.
    delta=here.parent/'gallery-review'
    later=json.loads((delta/'binding.json').read_text())
    assert set(later['changes'])=={'examples/v2-gallery/index.html','.github/workflows/release-content.yml'}
    assert digest(delta/'evidence.json')==later['evidence']
    proof=json.loads((delta/'evidence.json').read_text())
    assert proof['gallerySHA256']==later['changes']['examples/v2-gallery/index.html']['after']
    assert len(proof['exports'])==26 and len(proof['printPixelHashes'])==proof['pages']==12
    for rel,want in manifest['inputs'].items():
        if rel in later['changes']:
            assert later['changes'][rel]['before']==want
            want=later['changes'][rel]['after']
        assert digest(here.parents[1]/rel)==want,rel
    decisions=here/'independent/decision-log.csv'
    review=runpy.run_path(str(decisions.with_name('verify.py')))['check'](decisions)
    assert review=={'rows':{'PASS':921},'views':{'PASS':3115}}
    with ZipFile(archive) as z:
        def read(key):
            return json.loads(z.read(key+'.json'))
        assert z.testzip() is None
        assert z.read('bank-inventory/website-commit.txt').decode().strip()==manifest['website']
        migration=read('bank-inventory/source-migration')
        assert migration['classes']['status']==migration['queue']['status']=='PASS'
        assert migration['classes']['solutions']==migration['classes']['questions']==314
        assert migration['queue']['counts']=={'ROW_MATCH':87,'LINK_MATCH':1}
        assert read('bank-inventory/tree-source-constraints')['counts']=={'CONSTRAINT_MATCH':30}
        assert read('repeat')['comparisonStatus']=='EXACT_MATCH'
        assert read('repeat')['counts']['questions']==864
        for name in ['pixels','mobile']:
            assert read(name)['summary']['EXACT_PNG']==595
        assert read('trace')==dict(leaves=[11,12,12],given='R',corrected='LL',singleRoot=True,unchangedLinks=True)
        assert read('preview/manifest')==manifest['banks']
        checks=read('preview/preview')
        assert len(checks)==10 and all(t['status']=='PASS' and not t.get('issues') for t in checks)
        assert sum(t.get('pages',0) for t in checks)==554
        cards=read('closed')
        assert cards['tested']==manifest['banks']['Classes_and_Objects/Classes_And_Objects_Questions_Bank.html']['preview']
        assert len(cards['rows'])==942 and not cards['errors']
        assert all(r['closed'] and r['opened'] and r['reclosed'] for r in cards['rows'])
        for width in (1366,390,320):
            assert len({r['id'] for r in cards['rows'] if r['width']==width})==314
            for mode in ('questions','open'):
                assert z.read(f'starter/{width}-{mode}.png').startswith(b'\x89PNG')
        assert z.read('starter/questions.pdf').startswith(b'%PDF')
        assert {t['width'] for t in read('queue')}=={1366,390,320}
        assert all(t['head'] and t['endpoints'] and len(set(t['uniform']))==1 for t in read('queue'))
        assert {t['width'] for t in read('wrap')}=={1366,390,320,794}
    print('Regression evidence verified. Release authority unchanged.')

if __name__=='__main__':
    if not __debug__: raise SystemExit('Run without -O')
    verify(Path(sys.argv[1]),Path(sys.argv[2]))
