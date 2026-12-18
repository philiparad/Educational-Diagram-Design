"""Partial constraints for adaptations without a unique independent full input."""
def valid_leftk(m):
    """Validate the labelled left/right edges, not the arbitrary values."""
    ids={n['id'] for n in m['nodes']}
    if len(m['nodes'])!=8 or len(ids)!=8 or len(m['edges'])!=7:
        return False
    if any(not p.startswith('root') or set(p[4:])-set('LR') or
           len(p[4:])>3 or p[4:].count('L')>1 for p in ids):
        return False
    expected={(p[:-1],p,'left' if p.endswith('L') else 'right') for p in ids if p!='root'}
    actual={(e['from'],e['to'],e['role']) for e in m['edges']}
    return ('root' in ids and all(a in ids for a,b,c in expected)
            and actual==expected and m.get('references',{}).get('root','root')=='root')


def written_example(m):
    """Four on the right spine, three on L-R-R, one left child under R."""
    return valid_leftk(m) and {n['id'][4:] for n in m['nodes']}=={
        '', 'R', 'RR', 'RRR', 'L', 'LR', 'LRR', 'RL'}


def contract(question, role, m):
    t={n['id'][4:]:n['value'] for n in m['nodes']}
    def leaves():
        return sorted(p for p in t if p+'L' not in t and p+'R' not in t)
    if question=='bt-bagrut-2025-leftk':
        return 'Eight nodes, at most four levels and one left edge per path',valid_leftk(m)
    if question=='bt-bagrut-2013-amir':
        return 'Leaf outputs for x=10 from worked trace',[10+len(p) for p in leaves()]==[11,12,12]
    if question=='bt-updateleaveswithparentvalue':
        return 'Two original leaves, both parents have value 10',[t[p[:-1]] for p in leaves()]==[10,10]
    if question=='bt-addleftchildtoleaves':
        return 'Both leaves receive a new left child of value 10', ([t[p[:-1]] for p in leaves()]==[10,10] if role=='question' else leaves()==['LL','RL'] and t['LL']==t['RL']==t['']==10)
    if question=='bt-addsiblingtosinglechild':
        return 'Example adds left 4 next to right 5', t.get('R')==5 and (('L' not in t) if role=='question' else t.get('L')==4)
    if question=='bt-shoham-order-debug':
        return 'Right leaf 7 is checked before leftmost 7 under 1', t.get('L')==1 and t.get('LL')==t.get('R')==7 and {'LL','R'}<=set(leaves())
    if question=='bt-deletesinglechildnodes':
        return 'Repeated single-child deletion leaves only 3', len(leaves())==1 and t[leaves()[0]]==3
    if question=='bt-extract-expr-legal':
        return 'Counterexample with legal operands but division by zero',t.get('')=='/' and t.get('R')=='-' and set(t)=={'','L','R','RL','RR'} and t['RL']==t['RR']=='3' and str(t['L']) in list('0123456789')
    if question=='bt-doc-cross-branch':
        return 'Only the two exterior paths tested by Wrap',[t.get('L'*i) for i in range(1,5)]==[11,8,3,None]==[t.get('R'*i) for i in range(1,5)]
    if question=='bt-mirrorinplace':
        return 'Pairwise mirror relation checked separately, no unique input in question',None
    raise ValueError(question)
