"""Usage: python qa/release/test_focus.py EVIDENCE_DIRECTORY Binary_Tree_Bank.html"""
import json
import sys
from hashlib import sha256
from pathlib import Path
from xml.etree import ElementTree as ET
from contracts import contract, written_example
from focus import WRAP, wrap_tree
from extract import tree_svg

def construction(paths):
    return dict(nodes=[dict(id='root'+p,value=0) for p in paths],
                edges=[dict(to='root'+p,role='left' if p[-1]=='L' else 'right',
                            **{'from':'root'+p[:-1]}) for p in paths if p])

def accepts(m):
    return contract('bt-bagrut-2025-leftk','solution',m)[1]

spine=['','R','RR','RRR','L','LR','LRR']
assert accepts(construction(spine+['RRL']))
assert not written_example(construction(spine+['RRL']))
assert not accepts(construction(spine+['LL']))
assert not accepts(construction(spine+['RRRR']))
assert not accepts(construction(spine))
assert not accepts(construction(spine+['RL','RRL']))
assert not accepts(construction(spine+['RL']) | {'edges':[]})
assert not accepts(construction(['','L','LR','LRR','R','RL','RLR','RRR'])) # absent parent
assert written_example(construction(spine+['RL']))

evidence,source=map(Path,sys.argv[1:])
def load(name,digest):
    data=(evidence/name).read_bytes()
    assert sha256(data).hexdigest()==digest
    return json.loads(data)

cases=load('cases.json','2348d4dc727a1bc7e7e036274349ec7c2beac7167e6128dc15983b7cd302647b')
ops=load('tree-transformations.json','fd3e34f92daf176ea129df94ce96e149b18521a4c73a71febc9aeaa6c5f08ce2')
pairs={r['id']:r for r in ops['records']}
assert len(pairs)==5
html=source.read_text()
fixed=wrap_tree(html)
assert 'בנו עץ 1-שמאלי בעל 8 צמתים ועד 4 רמות' in html
assert 'לצומת השני בשרשרת המקורית הוסיפו בן שמאלי' in html
def read_wrap(s):
    marker='"id": "bt-doc-cross-branch-D1"'
    obj=json.JSONDecoder().raw_decode(s[s.rindex('{',0,s.index(marker)):])[0]
    root=ET.fromstring(obj['svg'])
    for defs in root.findall('{*}defs'):
        root.remove(defs)
    t=tree_svg(root)
    values={n['id'][4:]:n['value'] for n in t['nodes']}
    def flat(node,p=''):
        return {} if not node else {p:node[0],**flat(node[1],p+'L'),**flat(node[2],p+'R')}
    assert flat(obj['model'])==values
    desc='; '.join(f'root{k}: {values[k]}' for k in sorted(values))
    assert desc==root.get('aria-label')==obj['description']==root.find('{*}desc').text
    rows=json.JSONDecoder().raw_decode(s.split('"bt-doc-cross-branch-D1":')[1])[0]
    assert {k:int(v) for k,v in rows}==values
    return values

original=read_wrap(html)
assert original!=WRAP and read_wrap(fixed)==WRAP
assert {p for p in original.keys() | WRAP.keys() if original.get(p)!=WRAP.get(p)}=={'LLR','RRL','LRL','LRR'}
assert [WRAP['L'*i] for i in (1,2,3)]==[11,8,3]==[WRAP['R'*i] for i in (1,2,3)]
records=[]
for row in cases['cases']:
    if 'constraint' not in row:
        continue
    bank,q,role,diagram=json.loads(row['key'])
    m=row['actual']
    note,ok=contract(q,role,m)
    assert ok or (q=='bt-mirrorinplace' and ok is None)
    if q=='bt-bagrut-2025-leftk':
        assert written_example(m)
        kind,status='construction','PASS_CONSTRAINTS_AND_EXAMPLE'
    elif q in pairs:
        pair=pairs[q]
        assert pair['status']=='MODEL_MATCH'
        assert pair['inputMarkupSha256' if role=='question' else 'outputMarkupSha256']==row['markupSha256']
        kind,status='implementation','PASS_OPERATION'
    elif q=='bt-extract-expr-legal':
        kind,status='implementation','PASS_COUNTEREXAMPLE'
    else:
        kind,status='trace','SOURCE_REQUIRED'
        if q=='bt-doc-cross-branch':
            status='PASS_CORRECTED_PREVIEW'
    records.append(dict(id=diagram,kind=kind,status=status,scope=note))
assert len(records)==13 and sum(r['status']=='SOURCE_REQUIRED' for r in records)==2
print(json.dumps(dict(records=records,independentReview='BLOCKED'),indent=2))
