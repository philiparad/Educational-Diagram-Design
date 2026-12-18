import copy
import json
import sys
import zipfile
from check import bind, HERE, SITE, require

with zipfile.ZipFile(sys.argv[1]) as z:
    original = json.loads(z.read('certification.json'))
csv = (HERE / 'content.csv').read_bytes()
manifest = (HERE / 'bindings.json').read_bytes()
for case in ['source', 'markup', 'role', 'missing', 'duplicate', 'question', 'site', 'csv', 'manifest']:
    report = copy.deepcopy(original)
    records = report['records']
    row = next(r for r in records if r['diagramId'] == 'bt-root-D1')
    if case == 'missing':
        records.remove(row)
    elif case == 'duplicate':
        records.append(row)
    elif case in ['source', 'markup', 'role', 'question']:
        row[dict(source='sourceSha256', markup='markupSha256', role='role', question='questionId')[case]] = 'wrong'
    try:
        bind(report, 'other' if case == 'site' else SITE,
             csv[::-1] if case == 'csv' else csv, manifest[::-1] if case == 'manifest' else manifest)
    except ValueError:
        print('Rejected', case)
    else:
        raise AssertionError(case)
    require(not any('contentEvidence' in r for r in records), 'partial credit')
