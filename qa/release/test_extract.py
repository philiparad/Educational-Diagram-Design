"""Corrupt one rendered feature in each unsupported family. Reject or detect a changed model."""
import json
from pathlib import Path
import sys
from zipfile import ZipFile
from check import require, ARCHIVE, digest
from extract import extract

archive=Path(sys.argv[1])
require(digest(archive.read_bytes())==ARCHIVE,'archive')
changes=[
    ('queue','Q-0001','>4</text>','>42</text>'),
    ('queue','Q-0001','class="dd-focus"','class="dd-cell"'),
    ('queue','Q-0004','>temp</text>','>q</text>'),
    ('queue','Q-0061','>last</text>','>first</text>'),
    ('recursion','rec-new-facttrace','>?</text>','>24</text>'),
    ('binary-tree','bt-doc-construct-1','x2="92"','x2="268"'),
    ('complexity','cx-pdf-4','width="250"','width="251"'),
    ('complexity','cx-ws-17','>?</text>','>4</text>'),
    ('complexity','cx-mat-2','fill="#FCE3D2"','fill="#DAE9FE"')
]
with ZipFile(archive) as z:
    for b,k,old,new in changes:
        doc=json.loads(z.read(b+'.json'))
        svg,=[r['markup'] for s in doc['states'] if s['state']=='expanded' for r in s['records']
              if r['questionId']==k and not r['semanticModel']]
        baseline=extract(b,svg)
        require(old in svg,k+' fixture')
        try:
            changed=extract(b,svg.replace(old,new,1))
        except ValueError:
            changed=None
        require(changed!=baseline,k+' mutation missed')
        print('Detected',k,old,new)
