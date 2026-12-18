"""Verify coverage of independently recorded decisions. Does not issue approvals."""
import csv
from collections import Counter
from pathlib import Path
import json,sys

def check(path):
    with path.open(encoding='utf-8-sig',newline='') as f:
        rows=list(csv.DictReader(f,strict=True))
    ids={f'{name}-{i+1:03}' for name,n in [('BT61',61),('Banks534',534),('Classes',326)] for i in range(n)}
    assert len(rows)==921 and {r['record'] for r in rows}==ids
    assert Counter(r['bank'] for r in rows)==dict(complexity=12,recursion=115,queue=88,
        **{'linked-list':266,'binary-tree':114,'classes-objects':326})
    assert Counter(r['evidence'] for r in rows)==dict(Banks534=532,BT61=58,Classes=326,TwoTrees=2,Delta=3)
    counts=Counter()
    for r in rows:
        e=r['evidence']
        assert r['reviewer'].strip() and r['date']=='2026-12-18' and r['notes'].strip()
        assert r['images'].strip() and r['print_pages'].strip()
        if r['question'] in ('bt-bagrut-2013-amir','bt-shoham-order-debug'):
            assert e=='TwoTrees' and r['source_match']=='NOT_ESTABLISHED'
        if r['question']=='bt-doc-cross-branch' or (r['bank']=='queue' and r['question'] in ('Q-0011','Q-0034')):
            assert e=='Delta'
        views=[r['desktop_1366'],r['mobile_390'],r['A4']]
        if e in ('Classes','TwoTrees','Delta'):
            views.append(r['mobile_320'])
        else:
            assert not r['mobile_320']
        assert set(views)<={'PASS','FAIL','BLOCKED'}
        assert r['result']==('FAIL' if 'FAIL' in views else 'BLOCKED' if 'BLOCKED' in views else 'PASS')
        counts.update(views)
    assert sum(counts.values())==3094
    return {'rows':dict(Counter(r['result']for r in rows)),'views':dict(counts)}

if __name__=='__main__':
    path=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).with_name('decision-log.csv')
    print(json.dumps(check(path),indent=2))
