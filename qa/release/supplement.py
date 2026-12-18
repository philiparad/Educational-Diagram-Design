"""Compare additional source references with the pinned inventory without changing prior verdicts."""
import re
from hints import cues
from contracts import contract
import json
import runpy
import sys
from collections import Counter
from pathlib import Path
from zipfile import ZipFile
from check import HERE, require, digest, ARCHIVE, SITE, BASE
from extract import extract

BANKS=['binary-tree','queue','recursion','complexity','linked-list']


def key(bank, d):
    return json.dumps([bank,d['questionId'],d['role'],d['diagramId'] or d['ordinal']],separators=(',',':'))


def references(z):
    refs={}
    for f in ('tree-authored-comparison','tree-reference-candidates'):
        for r in json.loads(z.read(f+'.json'))['records']:
            require(r['key'] not in refs,'duplicate source key')
            refs[r['key']]=[r['provenance'],r['model']]
    for bank in BANKS:
        for k,v in json.loads((HERE/(bank+'.json')).read_bytes()).items():
            require(k not in refs and json.loads(k)[0]==bank and v[0],'invalid reference')
            refs[k]=v
    return refs


def review(archive, output, source):
    require(digest(archive.read_bytes())==ARCHIVE,'archive')
    output.mkdir(exist_ok=True,parents=True)
    with ZipFile(archive) as z:
        require(z.read('website-commit.txt').decode().strip()==SITE,'revision')
        refs=references(z)
        report=json.loads(z.read('certification.json'))
        inventory={}
        for b in BANKS:
            data=json.loads(z.read(b+'.json'))
            for st in data['states']:
                if st['state']!='expanded':
                    continue
                for d in st['records']:
                    k=key(b,d)
                    require(k not in inventory and digest(d['markup'].encode())==d['markupSha256'],'duplicate or invalid source')
                    inventory[k]=(d,data['sourceSha256'])
        require(len(inventory)==595,'coverage')
        preview=runpy.run_path(str(HERE.parent/'queue-preview.py'))['historical_preview'](source.read_text())
        hints=[]
        profiles=Counter()
        cases=[]
        for r in report['records']:
            b,k=r['bank'],r['key']
            d,sha=inventory.pop(k)
            require(sha==r['sourceSha256'] and d['markupSha256']==r['markupSha256'],'binding')
            if r['status']=='REFERENCE_MATCH':
                continue
            markup=d['markup']
            binding={}
            if b=='queue':
                ident=r['questionId']
                body=preview.split('id="'+ident+'" tabindex')[1].split('</article>')[0]
                svg=re.search(r'<figure[^>]*>.*?(<svg\b.*?</svg>)',body,re.S)[1]
                result=cues(ident,svg)
                if ident=='Q-0004':
                    binding['originalOwnership']=extract(b,markup)['labels']
                    require(binding['originalOwnership']==['empty=q','full=temp'],'source change')
                    require('לפני תחילת ההעברה' in svg,'initial caption')
                if ident=='Q-0002':
                    require('שלוש שורות קוד' in svg and 'code lines' not in svg,'mobile caption')
                binding['developmentSvgSha256']=digest(svg.encode())
                hints.append(result)
                markup=svg
            if r['status']=='EXTRACTION_UNAVAILABLE':
                actual=extract(b,markup)
                profiles[actual['kind']]+=1
            else:
                require(r['status']=='REFERENCE_MISSING' and d['semanticModel'],'unexpected baseline status')
                actual=d['semanticModel']
            basis,expected=refs.pop(k,('',None))
            if expected is None:
                note,ok=contract(r['questionId'],r['role'],actual)
                binding.update(constraint=note,constraintMatch=ok)
                require(ok is not False,note)
            cases.append(dict(**binding,key=k,sourceSha256=sha,markupSha256=r['markupSha256'],baseline=r['status'],
                              actual=actual,expected=expected,provenance=basis,independentReview='BLOCKED'))
        require(not refs and not inventory and sum(profiles.values())==129 and len(cases)==351,'unbound cases')
        require(len(hints)==88,'Queue coverage')
        (output/'hints.json').write_text(json.dumps(hints,ensure_ascii=False,indent=1))
        (output/'cases.json').write_text(json.dumps(dict(base=BASE,source=SITE,groups=profiles,cases=cases,
                                                          releaseStatus='BLOCKED'),ensure_ascii=False,indent=1))


if __name__=='__main__':
    review(Path(sys.argv[1]),Path(sys.argv[2]),Path(sys.argv[3]))
