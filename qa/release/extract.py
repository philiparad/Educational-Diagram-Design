"""Supplemental SVG extraction. Inputs are rendered elements, never answer labels."""
from collections import defaultdict
from pathlib import Path
import runpy
import xml.etree.ElementTree as ET

migration = runpy.run_path(str(Path(__file__).resolve().parents[1]/'review-source-migration.py'))


def check(ok, why):
    if not ok:
        raise ValueError(why)


def model(kind, values, edges=(), **kw):
    return dict(schema=1, kind=kind, nodes=[dict(id=k, value=v) for k,v in values.items()],
                edges=[{'from':a,'to':b,'role':c} for a,b,c in edges], **kw)


def fifo(rows, owners=()):
    nodes, edges, refs = {}, [], {}
    for i,row in enumerate(rows):
        keys = [f'{i}:{j}' for j in range(len(row))]
        nodes.update(zip(keys,row))
        edges.extend((a,b,'next') for a,b in zip(keys,keys[1:]))
        refs[f'head{i}'],refs[f'rear{i}'] = keys[0],keys[-1]
    return model('queue',nodes,edges,ordered=list(nodes),references=refs,labels=list(owners))


def queue(root,texts):
    if 'first' in texts and 'last' in texts:
        migration['linked'](root)
        vals=[v for v in texts if v in ('a','b','c')]
        return model('queue-links',dict(zip('012',vals)),[('0','1','next'),('1','2','next')],
                     references={'first':'0','last':'2'},ordered=list('012'))
    rows=migration['rows'](root)
    check(rows,'empty queue representation')
    cells=defaultdict(list)
    for e in root.findall('{*}rect'):
        if e.get('class') in ('dd-focus','dd-cell'):
            cells[float(e.get('y'))].append((float(e.get('x')),e.get('class')))
    for group in cells.values():
        check([c for x,c in sorted(group)]==['dd-focus']+['dd-cell']*(len(group)-1),'focus is not head')
    owners=[]
    if 'ריק' in texts:
        positions={''.join(e.itertext()):float(e.get('y')) for e in root.findall('{*}text')}
        for y,name in [(positions['ריק'],'empty'),(positions['ראש'],'full')]:
            candidates=[(y-v,k) for k,v in positions.items() if k in ('q','temp','original','copy','qu','help') and 0<y-v<55]
            check(len(candidates)==1,'owner')
            owners.append(name+'='+candidates[0][1])
    return fifo(rows,owners)


def tree_svg(root):
    centers={(float(c.get('cx')),float(c.get('cy'))) for c in root.findall('{*}circle')}
    vals={}
    for e in root.findall('{*}text'):
        pt,=[p for p in centers if p[0]==float(e.get('x')) and abs(p[1]-float(e.get('y')))<9]
        check(pt not in vals,'duplicate node')
        vals[pt]=int(e.text)
    check(vals.keys()==centers and centers,'node coverage')
    children={}
    for l in root.findall('{*}line'):
        a,b=[tuple(float(l.get(axis+n)) for axis in 'xy') for n in '12']
        side='L' if b[0]<a[0] else 'R'
        check(a in centers and b in centers and a[1]<b[1] and a[0]!=b[0] and (a,side) not in children,'invalid edge')
        children[a,side]=b
    start,=centers-set(children.values())
    nodes,edges,ordered={},[],[]
    def visit(p,k):
        nodes[k]=vals[p]
        for side,role in [('L','left'),('R','right')]:
            if side=='R':
                ordered.append(k)
            if (p,side) in children:
                edges.append((k,k+side,role))
                visit(children[p,side],k+side)
    visit(start,'root')
    check(len(nodes)==len(centers),'not a tree')
    return model('binary-tree',nodes,edges,ordered=ordered,references={'root':'root'})


def extract(bank, markup):
    root=ET.fromstring(markup)
    texts=[''.join(e.itertext()) for e in root.findall('{*}text')]
    if bank=='queue':
        return queue(root,texts)
    if bank=='recursion':
        check(texts==[texts[0],'קריאה','החזרה / פלט',texts[0],'?','?','?','…'],'scaffold filled or malformed')
        return model('trace-scaffold',{'start':texts[0]},labels=texts[4:])
    if bank=='binary-tree':
        return tree_svg(root)
    check(bank=='complexity','bank')
    rects=root.findall('{*}rect')[1:]
    if texts[0:1]==['A']:
        check(texts[2]=='B' and texts[4:]==['0',texts[1]] and len(rects)==2,'bars')
        a,b=[round(100*float(texts[i].removesuffix(' s'))) for i in (1,3)]
        check(a>0 and b>0 and float(rects[0].get('width'))*b==float(rects[1].get('width'))*a,'scale')
        return model('timing-centiseconds',{'A':a,'B':b})
    if '?' in texts:
        check(texts[3::2]==['?']*5 and texts[-2]=='סך הכול','trace slots')
        return model('loop-scaffold',dict.fromkeys(texts[2::2],'?'),ordered=texts[2::2])
    xs,ys=[sorted({float(e.get(k)) for e in rects}) for k in 'xy']
    check(len(xs)*len(ys)==len(rects)>0,'grid size')
    values={f"{ys.index(float(e.get('y')))}:{xs.index(float(e.get('x')))}":e.get('fill')=='#FCE3D2' for e in rects}
    check(len(values)==len(rects),'overlap')
    return model('complexity-grid',values,ordered=sorted(values))
