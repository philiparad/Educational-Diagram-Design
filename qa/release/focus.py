"""Development overlays on the pinned source. The historical supplement stays reproducible."""
import json
import re
from hashlib import sha256

def queue_cards(text):
    assert sha256(text.encode()).hexdigest()=='32f007e693fca88f21e2dd5ed6850a832d43aad0e297840ff5b7460c584ca478'
    # Preserve the given input in the prompt. Keep both visual representations
    # and the accessible description inside the existing first disclosure.
    a=text.index('<figure',text.index('id="Q-0011" tabindex'))
    b=text.index('</figure>',a)+len('</figure>')
    c=text.index('</details>',b)
    assert text[b:c].startswith('</article></div><details class="hint">')
    text=text[:a]+text[b:c]+text[a:b]+text[c:]
    a=text.index('<figure',text.index('id="Q-0034" tabindex'))
    b=text.index('</figure>',a)
    assert text[a:b].count('class="dd-focus"')==1
    text=text[:a]+text[a:b].replace('class="dd-focus"','class="dd-cell"')+text[b:]
    return text.replace(' .qmr li:first-child {',' .question-card:not(#Q-0034) .qmr li:first-child {')

# 2015-2.png in the 2015 2 folder. Both interior leaves descend from 6.
WRAP={'':5,'L':11,'R':11,'LL':8,'LR':6,'RL':7,'RR':8,'LLL':3,'LRL':4,'LRR':1,'RRR':3}

def wrap_tree(text):
    assert sha256(text.encode()).hexdigest()=='efb78a630740e0a357af98e2ff2793469daffbae478baa4bb8222575ffa526f0'
    key='bt-doc-cross-branch-D1'
    a=text.index('{',text.index('"bt-doc-cross-branch": [',text.index('"bt-doc-cross-branch": [')+1))
    obj,size=json.JSONDecoder().raw_decode(text[a:])
    assert obj['id']==key
    svg=obj['svg']
    for x,parent,new in [(90,60,150),(390,420,210)]:
        old=f'x1="{parent}.0" y1="149" x2="{x}.0"'
        assert svg.count(old)==1
        svg=svg.replace(old,f'x1="180.0" y1="149" x2="{new}.0"')
        svg=svg.replace(f'x="{x}.0"',f'x="{new}.0"')
    desc='; '.join(f'root{k}: {WRAP[k]}' for k in sorted(WRAP))
    assert svg.count(obj['description'])==2
    def node(p):
        if p in WRAP:
            return [WRAP[p],node(p+'L'),node(p+'R')]
    obj.update(svg=svg.replace(obj['description'],desc),description=desc,model=node(''))
    text=text[:a]+json.dumps(obj,ensure_ascii=False)+text[a+size:]
    pairs=json.dumps([[k,str(v)] for k,v in WRAP.items()],separators=(',',':'))
    text,n=re.subn('("'+key+'":)\\[\\[.*?\\]\\]',lambda m:m[1]+pairs,text)
    assert n==1
    return text
