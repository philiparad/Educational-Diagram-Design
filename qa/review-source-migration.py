#!/usr/bin/env python3
"""Fail-closed source checks; native browser and independent educational review remain required."""
import argparse, collections, hashlib, json, pathlib, re, xml.etree.ElementTree as ET

CLASS_PATH = 'computers/Classes_and_Objects/Classes_And_Objects_Questions_Bank.html'
QUEUE_PATH = 'computers/queue/Queue_Questions_Bank.html'
PRE_SHA = '2545daa2fa7ad3af7a05fc481cd5ec6eabdefe6a'
POST_SHA = '9bcd918ff5207206b6c455c42dff27a4d6589cd1b7ca95e5aeab3f5bb1988bac'
def sha(s): return hashlib.sha256(s.encode()).hexdigest()
def blob(s):
    b=s.encode(); return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def bank(s):
    return json.loads(re.search(r'<script[^>]*id=["\']bankData["\'][^>]*>(.*?)</script>',s,re.S)[1])
def tag(x): return x.tag.rsplit('}',1)[-1]
def svg_model(s):
    # Strip only cosmetic paint and empty decorative artboard paint. Retain all
    # geometry, labels, identifiers, graph edges and accessibility descriptions.
    def walk(e):
        attrs={k:v for k,v in e.attrib.items() if k not in {'fill','stroke','data-edd-style'}}
        children=[]
        for c in e:
            if c.get('data-gg-artboard')=='true':
                if tag(c) not in {'rect','defs'} or any(tag(z) in {'text','title','desc','path','line','a'} for z in c.iter()):
                    raise ValueError('Nondecorative node marked as artboard')
                continue
            children.append((walk(c),(c.tail or '').strip()))
        return (e.tag,attrs,(e.text or '').strip(),children)
    return walk(ET.fromstring(s))
def classes(pre,post):
    if blob(pre)!=PRE_SHA or sha(post)!=POST_SHA: raise ValueError('Pinned migration source mismatch')
    a,b=bank(pre),bank(post); errors=[]
    A,B=a['questions'],b['questions']
    if len(A)!=314 or len(B)!=314 or len({q['id'] for q in A})!=314 or [q['id'] for q in A]!=[q['id'] for q in B]: errors.append('Question count/order/identity')
    diagrams=0; changed=0
    for x,y in zip(A,B):
        i=x['id']
        if {k:v for k,v in x.items() if k not in {'assets','item_content_hash'}}!={k:v for k,v in y.items() if k not in {'assets','item_content_hash'}} or not y.get('solution'):
            errors.append(i+': question or solution changed/missing')
        if len(x['assets'])!=len(y['assets']): errors.append(i+': asset count')
        for p,q in zip(x['assets'],y['assets']):
            if {k:v for k,v in p.items() if k!='svg'}!={k:v for k,v in q.items() if k!='svg'}: errors.append(i+': asset metadata')
            if 'svg' in p or 'svg' in q:
                diagrams+=1
                if p.get('svg')!=q.get('svg'): changed+=1
                if not p.get('svg') or not q.get('svg') or svg_model(p['svg'])!=svg_model(q['svg']): errors.append(i+': SVG semantics/geometry')
    d1,d2=a['diagram_design']['questions'],b['diagram_design']['questions']
    if d1.keys()!=d2.keys(): errors.append('Legacy diagram inventory identity')
    legacy=0
    for i in d1.keys()&d2.keys():
        if len(d1[i])!=len(d2[i]): errors.append(i+': legacy diagram count')
        for p,q in zip(d1[i],d2[i]):
            legacy+=1
            if {k:v for k,v in p.items() if k!='svg'}!={k:v for k,v in q.items() if k!='svg'} or svg_model(p['svg'])!=svg_model(q['svg']): errors.append(i+': legacy SVG changed')
    return {'status':'FAIL' if errors else 'PASS','questions':len(B),'solutions':sum(bool(q['solution']) for q in B),'svgAssets':diagrams,'restyledSvgAssets':changed,'legacyDiagramRecords':legacy,'sourcePath':CLASS_PATH,'errors':errors,'browserStatus':'NEEDS_REVIEW','releaseStatus':'BLOCKED'}
def rows(svg):
    texts=[e for e in svg.iter() if tag(e)=='text']
    # Identify cells directly from rendered SVG rectangles, not titles/aria-label.
    cells=[e for e in svg.iter() if tag(e)=='rect' and (e.get('class') in {'dd-cell','dd-focus'} or (e.get('fill')=='#DAE9FE' and e.get('height')=='35'))]
    group=collections.defaultdict(list)
    for c in cells:
        x,y,w,h=(float(c.get(k)) for k in ('x','y','width','height'))
        ts=[t for t in texts if t.get('x') is not None and t.get('y') is not None and abs(float(t.get('x'))-(x+w/2))<=1 and y<float(t.get('y'))<y+h and (t.get('class')=='dd-value' or t.get('class') is None)]
        if len(ts)!=1: raise ValueError('Nonunique value inside cell')
        group[y].append((x,w,''.join(ts[0].itertext())))
    result=[]
    for y,c in sorted(group.items()):
        c.sort(); result.append([v for x,w,v in c])
        if any(x+w>nx for (x,w,v),(nx,nw,nv) in zip(c,c[1:])): raise ValueError('Overlapping cells')
        heads=[t for t in texts if ''.join(t.itertext()) in {'ראש','head'} and 0<y-float(t.get('y'))<=20]
        tails=[t for t in texts if ''.join(t.itertext()) in {'סוף','rear'} and 0<y-float(t.get('y'))<=20]
        if len(heads)!=1 or len(tails)!=1: raise ValueError('Missing/ambiguous head/rear')
        if not c[0][0]-1<=float(heads[0].get('x'))<=c[0][0]+c[0][1]+1 or not c[-1][0]-1<=float(tails[0].get('x'))<=c[-1][0]+c[-1][1]+1: raise ValueError('Head/rear not aligned with first/last cell')
    return result
def linked(svg):
    texts={''.join(t.itertext()):(float(t.get('x')),float(t.get('y'))) for t in svg.iter() if tag(t)=='text' and ''.join(t.itertext())!='•'}
    if set(texts)!={'a','b','c','null','first','last'}: raise ValueError('Linked labels')
    cells=sorted((float(e.get('x')),float(e.get('y')),float(e.get('width')),float(e.get('height'))) for e in svg.iter() if tag(e)=='rect' and e.get('class')=='dd-cell')
    if len(cells)!=3: raise ValueError('Linked node count')
    for value,(x,y,w,h) in zip(['a','b','c'],cells):
        tx,ty=texts[value]
        if not x<tx<x+w or not y<ty<y+h: raise ValueError('Linked node value placement')
    paths=[]
    for e in svg.iter():
        if tag(e)=='path':
            m=re.fullmatch(r'M([\d.]+) ([\d.]+) L([\d.]+) ([\d.]+)',e.get('d',''))
            if m: paths.append(tuple(map(float,m.groups())))
    arrows=[tuple(map(float,e.get('points').replace(',',' ').split())) for e in svg.iter() if tag(e)=='polyline']
    def directed(test):
        found=[p for p in paths if test(*p) and any(abs(a[2]-p[2])<.1 and abs(a[3]-p[3])<.1 for a in arrows)]
        if len(found)!=1: raise ValueError('Missing/ambiguous directed link')
    for (x,y,w,h),(nx,ny,nw,nh) in zip(cells,cells[1:]):
        directed(lambda x1,y1,x2,y2: abs(x1-x-w)<2 and abs(x2-nx)<2 and y<y1<y+h and y1==y2)
    x,y,w,h=cells[-1]; nx,ny=texts['null']
    directed(lambda x1,y1,x2,y2: abs(x1-x-w)<2 and x1<x2<nx and nx-x2<20 and abs(y2-ny)<10)
    for name,cell in [('first',cells[0]),('last',cells[-1])]:
        x,y,w,h=cell; tx,ty=texts[name]
        directed(lambda x1,y1,x2,y2: abs(x1-tx)<2 and x<x2<x+w and abs(y2-y)<3 and y1<y2)
def mobile_rows(figure):
    return [[''.join(li.find('.//bdi').itertext()) for li in ol.findall('li')] for ol in figure.findall('.//ol')]
def queue(s,m):
    if sha(s)!=m['sourceSha256']: raise ValueError('Pinned Queue source mismatch')
    cards=re.split(r'<div\b[^>]*class="question-card"[^>]*\bdata-id="([^"]+)"[^>]*>',s)[1:]
    if len(cards)!=200 or len(set(cards[::2]))!=100: raise ValueError('Queue question inventory')
    figs={}
    for i,body in zip(cards[::2],cards[1::2]):
        f=re.findall(r'<figure\b[^>]*\bdd-figure\b[^>]*>.*?</figure>',body,re.S)
        if len(f)>1: raise ValueError('Multiple diagrams for '+i)
        if f: figs[i]=f[0]
    refs={r['id']:r for r in m['references']}
    if len(refs)!=88 or refs.keys()!=figs.keys(): raise ValueError('Queue diagram inventory mismatch')
    records=[]
    for i,r in refs.items():
        try:
            svg=ET.fromstring(re.search(r'<svg\b[^>]*>.*?</svg>',figs[i],re.S)[0])
            if r['rows'] is None:
                linked(svg); records.append({'id':i,'status':'LINK_MATCH','detail':'first→a→b→c→null; last→c'});continue
            actual=rows(svg)
            if actual!=r['rows']: raise ValueError(f'Expected {r["rows"]}, got {actual}')
            mobile=mobile_rows(ET.fromstring(figs[i]))
            if mobile and mobile!=actual: raise ValueError('Mobile FIFO values differ')
            if 'emptyRow' in r:
                labels=[''.join(t.itertext()) for t in svg.iter() if tag(t)=='text']
                if 'ריק' not in labels or r['emptyRow'] not in labels or r['nonemptyRow'] not in labels: raise ValueError('Missing empty row labels')
            records.append({'id':i,'status':'ROW_MATCH','rows':actual,'mobileAlternativeCompared':bool(mobile)})
        except (ValueError,ET.ParseError) as e: records.append({'id':i,'status':'FAIL','detail':str(e)})
    counts=dict(collections.Counter(r['status'] for r in records))
    return {'status':'FAIL' if counts.get('FAIL') else 'PASS','scope':'FIFO cell contents, geometric order and head/rear alignment only','counts':counts,'records':records,'releaseStatus':'BLOCKED'}
def main():
    p=argparse.ArgumentParser(); p.add_argument('pre');p.add_argument('website');p.add_argument('output');a=p.parse_args()
    root=pathlib.Path(a.website); manifest=json.loads((pathlib.Path(__file__).parent/'reference-models/queue-source-rows.json').read_text())
    report={'classes':classes(pathlib.Path(a.pre).read_text(),(root/CLASS_PATH).read_text()),'queue':queue((root/QUEUE_PATH).read_text(),manifest)}
    pathlib.Path(a.output).write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({k:{i:v for i,v in r.items() if i!='records'} for k,r in report.items()},ensure_ascii=False,indent=2))
    return int(any(v['status']=='FAIL' for v in report.values()))
if __name__=='__main__': raise SystemExit(main())
