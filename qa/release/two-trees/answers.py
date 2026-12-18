"""Compare actual .NET results with the specified tasks and the written answer."""
import json, sys
from pathlib import Path
import re
html=Path(sys.argv[1]).read_text()
bank=json.loads(re.search(r'<script[^>]*id="bankData"[^>]*>(.*?)</script>',html,re.S)[1])
q={x['id']:x for x in bank['questions']}
a=q['bt-bagrut-2013-amir']
b=q['bt-shoham-order-debug']
r=json.loads(Path(sys.argv[2]).read_text())
assert r['leaves']==[11,12,12] and ' '.join(map(str,r['leaves']))==a['expected']
assert r['unchangedLinks'] and '11' in a['solution']['steps'][0] and '12' in a['solution']['steps'][1]
assert 'אינם משתנים' in a['solution']['steps'][2]
steps=b['solution']['steps']
assert r['given']=='R' and 'העלה הימני 7' in steps[0]
assert r['corrected']=='LL' and 'בן שמאלי של 1' in steps[1] and 'השמאלי לפני הימני' in steps[1]
assert r['singleRoot'] and 'החלפת השורש' in steps[2]
print('Both written answers PASS',r)
