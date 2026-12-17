#!/usr/bin/env python3
"""Check explicit written question/solution constraints on SVG geometry, not SVG descriptions.
This cannot establish source-document fidelity where the original source is absent."""
import collections, hashlib, json, pathlib, re, sys, xml.etree.ElementTree as ET
SOURCE='efb78a630740e0a357af98e2ff2793469daffbae478baa4bb8222575ffa526f0'
def tree(s):
    doc=ET.fromstring(s)
    els=list(doc)
    tag=lambda e:e.tag.rsplit('}',1)[-1]
    nodes={}
    for c in els:
        if tag(c)!='circle':continue
        x,y,r=map(float,(c.get('cx'),c.get('cy'),c.get('r')))
        labels=[t for t in els if tag(t)=='text' and abs(float(t.get('x'))-x)<.01 and abs(float(t.get('y'))-y)<r]
        if len(labels)!=1 or (x,y) in nodes: raise ValueError('Ambiguous node')
        nodes[x,y]=[''.join(labels[0].itertext()),None,None]
    incoming=collections.Counter()
    for e in els:
        if tag(e)!='line':continue
        x,y,u,v=map(float,(e.get('x1'),e.get('y1'),e.get('x2'),e.get('y2')))
        if (x,y) not in nodes or (u,v) not in nodes or v<=y or u==x:raise ValueError('Invalid tree edge')
        side=1 if u<x else 2
        if nodes[x,y][side] is not None:raise ValueError('Duplicate child')
        nodes[x,y][side]=(u,v);incoming[u,v]+=1
    roots=[k for k in nodes if not incoming[k]]
    if len(roots)!=1 or any(v!=1 for v in incoming.values()):raise ValueError('Invalid parent/root count')
    seen=set()
    def walk(k):
        if k is None:return None
        if k in seen:raise ValueError('Cycle')
        seen.add(k);v,l,r=nodes[k];return (v,walk(l),walk(r))
    out=walk(roots[0])
    if len(seen)!=len(nodes):raise ValueError('Disconnected')
    return out
def pre(t):return [] if t is None else [t[0]]+pre(t[1])+pre(t[2])
def leaves(t):return [] if t is None else [t[0]] if t[1] is t[2] is None else leaves(t[1])+leaves(t[2])
def paths(t,p=()):
    if t is None:return []
    p=(*p,t[0]);return [p] if t[1] is t[2] is None else paths(t[1],p)+paths(t[2],p)
def levels(t,n=1):
    if t is None:return []
    return [(n,t[0])]+levels(t[1],n+1)+levels(t[2],n+1)
def transform(t,kind,parent=None):
    if t is None:return None
    v,l,r=t
    if kind=='mirror':return v,transform(r,kind),transform(l,kind)
    if kind=='delete' and (l is None)!=(r is None):return transform(l or r,kind)
    if l is r is None and parent is not None:
        if kind=='update':return parent,None,None
        if kind=='addleft':return v,(parent,None,None),None
    a,b=transform(l,kind,v),transform(r,kind,v)
    if kind=='sibling' and (l is None)!=(r is None):
        new=(str(int((l or r)[0])-1),None,None)
        if l is None:a=new
        else:b=new
    return v,a,b
def check_constraints(i,t,other=None):
    # Expected values are derived from the explicitly written examples/solutions.
    if i=='bt-doc-factor-leaf':return leaves(t)==['2','2','3','7'],'leaf order 2 2 3 7 (solution); factor topology not uniquely specified'
    if i=='bt-acc-object-trace':
        import itertools
        return list(itertools.accumulate(map(int,pre(t))))==[4,1,3,9,8],'preorder cumulative values 4 1 3 9 8'
    if i=='bt-extract-freqlevel':
        def best(v):
            c=collections.Counter(n for n,x in levels(t) if x==v)
            return min(c,key=lambda n:(-c[n],n))
        return best('2')==3 and best('7')==2,'example level(2)=3, level(7)=2'
    if i in {'bt-extract-pt-min','bt-extract-pt-search','bt-extract-pt-delete'}:
        p=list(map(int,pre(t)));return all(a<b for a,b in zip(p,p[1:])),'PT strictly increasing preorder'
    if i=='bt-bagrut-2020b-remainders':
        c=collections.Counter(int(v)%3 for v in pre(t));return len(c)==3 and len(set(c.values()))==1,'illustrated equal counts for residues 0,1,2'
    if i=='bt-extract-findpath':
        pp=paths(t);return t[0]=='5' and any('3' in p and '4' in p[p.index('3')+1:] for p in pp) and not any('8' in p and '4' in p[p.index('8')+1:] for p in pp),'first source example 3→4 yes, 8→4 no'
    if i=='bt-bagrut-2020-print-paths':return t==('1',('2',None,None),('3',None,None)),'complete explicit example: root 1, left 2, right 3'
    if i=='bt-bagrut-2022-word':return any(''.join(p).startswith('help') for p in paths(t)),'example help is a root-prefix'
    if i=='bt-bagrut-2025-leftk':
        def valid(u,n=0):
            return u is None or n<=1 and valid(u[1],n+1) and valid(u[2],n)
        return len(pre(t))==8 and max(n for n,v in levels(t))<=4 and valid(t),'construct 8 nodes, ≤4 levels, ≤1 left edge per root/leaf path'
    if i=='bt-bagrut-2013-amir':return [10+len(p)-1 for p in paths(t)]==[11,12,12],'solution leaf depth values 11 12 12'
    if i=='bt-bagrut-2015-bool-expr':return t==('OR',('AND',('T',None,None),('F',None,None)),('T',None,None)),'complete explicit OR(AND(T,F),T) example'
    if i=='bt-training-fence':
        def chain(u,k):
            return [] if not u else [u[0]]+chain(u[k],k)
        return chain(t[2],2)[::-1]+[t[0]]+chain(t[1],1)==list('GCABD'),'written example fence G C A B D'
    if i=='bt-bagrut-2019-range': return t==('1,10',('1,4',None,None),('5,10',None,None)),'complete explicit range example'
    if i=='bt-extract-expr-legal':return t[0]=='/' and t[2] is not None and t[2][0]=='-' and t[2][1] is not None and t[2][1]==t[2][2],'illustrates a division by zero; original example not specified'
    if i=='bt-extract-expr-value':return all(v in '0123456789' for v in leaves(t)),'digit leaves; exact expression absent from written source'
    if i=='bt-extract-listpaths':return all(v in '0123456789' for v in pre(t)),'digit tree; exact original example absent'
    if i=='bt-doc-cross-branch':
        def branch(a,b):return a is b is None or a is not None and b is not None and a[0]==b[0] and branch(a[1],b[2])
        return branch(t[1],t[2]),'written Wrap result true'
    if i=='bt-shoham-order-debug':return leaves(t)==['7','7'] and t[2] is not None and t[2][0]=='7','first preorder leaf and right child 7, written solution order'
    kinds={'bt-updateleaveswithparentvalue':'update','bt-addleftchildtoleaves':'addleft','bt-addsiblingtosinglechild':'sibling','bt-mirrorinplace':'mirror','bt-deletesinglechildnodes':'delete'}
    if i in kinds:return transform(t,kinds[i])==other,'question→solution transformation according to written operation'
    raise ValueError('No independently specified constraint')
def run(html,queue):
    if hashlib.sha256(html.encode()).hexdigest()!=SOURCE:raise ValueError('Pinned source mismatch')
    b=json.loads(re.search(r'<script[^>]*id=["\']bankData["\'][^>]*>(.*?)</script>',html,re.S)[1]);d=b['diagram_design']['questions']; results=[]
    for r in queue['records']:
        _,i,role,id=json.loads(r['key'])
        try:
            item=next(x for x in d[i] if x['id']==id)
            t=tree(item['svg'])
            if r['strategy']=='PAIR_TRANSFORMATION':
                before=tree(next(x for x in d[i] if x['placement']=='question')['svg'])
                after=tree(next(x for x in d[i] if x['placement']=='solution')['svg'])
                ok,detail=check_constraints(i,before,after)
            else:ok,detail=check_constraints(i,t)
            status='CONSTRAINT_MATCH' if ok else 'FAIL'
        except (ValueError,KeyError,StopIteration,TypeError) as e:status,detail='NEEDS_REVIEW',str(e)
        results.append({'key':r['key'],'status':status,'detail':detail,'originalSourceComparison':'NEEDS_REVIEW'})
    return {'scope':'Written constraints and transformation checks only; no claim of original-source fidelity','releaseStatus':'BLOCKED','counts':dict(collections.Counter(r['status'] for r in results)),'records':results}
if __name__=='__main__':
    p=pathlib.Path; report=run(p(sys.argv[1]).read_text(),json.loads((p(__file__).parent/'tree-review-queue.json').read_text()));p(sys.argv[2]).write_text(json.dumps(report,indent=2)+'\n');print(report['counts']);sys.exit(int(bool(report['counts'].get('FAIL'))))
