"""Check targeted browser evidence against the actual inputs and adjacency models."""
import hashlib,json,re,runpy,sys
from pathlib import Path

root=Path(__file__).resolve().parents[2]
builder=runpy.run_path(str(root/'build-bank-preview.py'))
cases=builder['repairs']['records']
names=dict(zip(['binary-tree','recursion','queue','classes-objects'],[*builder['banks'],builder['classes_path']]))
def data(s):
    return json.loads(re.search(r'<script[^>]*id="bankData"[^>]*>(.*?)</script>',s,re.S)[1])

def reconstruct(rows):
    byid={n:(int(v),l,r) for n,v,l,r in rows}
    assert len(rows)==len(byid)
    root,=set(byid)-{child for _,_,l,r in rows for child in (l,r)}
    visited=set()
    def visit(n):
        if n=='—':return None
        assert n not in visited
        visited.add(n)
        v,l,r=byid[n]
        return [v,visit(l),visit(r)]
    result=visit(root)
    assert visited==set(byid)
    return result

def verify(site,out):
    report=json.loads((out/'report.json').read_text())
    assert not report['errors']
    tests={(t['question'],t['width']):t for t in report['tests']}
    assert len(tests)==len(report['tests'])==93
    for bank,name in names.items():
        raw=(site/name).read_bytes()
        preview=builder['render'](name,raw,focused=True)
        assert preview==builder['render'](name,raw)
        assert hashlib.sha256(preview).hexdigest()==report['previews'][bank]
        if bank=='binary-tree':
            bt=data(preview.decode())
            assert bt==data(builder['tree_preview'](raw.decode()))
        elif bank=='recursion':
            assert data(preview.decode())==data(raw.decode())
        elif bank=='classes-objects':
            before,after=data(raw.decode()),data(preview.decode())
            changed={x['id'] for x,y in zip(before['questions'],after['questions'],strict=True) if x!=y}
            assert changed==set(builder['repairs']['ids'](bank))
            for x,y in zip(before['questions'],after['questions']):
                for item in [x,y]:
                    for asset in item['assets']:
                        asset.pop('svg',None)
                assert x==y
    for r in cases:
        k=r['question']
        folder=out/r['bank']
        for width in (1366,390,320):
            t=tests[k,width]
            assert not (t['overflow'] or t.get('badTokens') or t.get('linesOverflow'))
            assert (folder/f'{k}-{width}.png').stat().st_size>500
            if r['bank']=='binary-tree' and k not in ('bt-doc-cross-branch','bt-shoham-order-debug'):
                assert reconstruct(t['rows'])==bt['diagram_design']['questions'][k][0]['model']
                answer=next(q['expected'] for q in bt['questions'] if q['id']==k)
                assert ' '.join(row[1] for row in t['rows'])!=answer
        modes={'s','b'} if r['bank']=='classes-objects' else {'q','s'} if k=='bt-shoham-order-debug' else {'s'} if r['bank']=='recursion' else {'q'}
        assert set(folder.glob(k+'-*.pdf'))=={folder/f'{k}-{mode}.pdf' for mode in modes}
        assert all(tests[k,1366][mode]>0 for mode in modes)
        if k=='bt-doc-cross-branch':
            assert tests[k,1366]['q']==1, 'Wrap must include sources on the same page'
    print('31 records, 93 screens, 30 adjacency tables. PASS')
if __name__=='__main__':
    verify(Path(sys.argv[1]),Path(sys.argv[2]))
