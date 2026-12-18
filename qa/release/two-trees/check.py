"""Run on the pinned student HTML. No writes to either bank or decision logs."""
from pathlib import Path
import hashlib, json, re, sys, runpy
from adapt import apply, input_text
from xml.etree import ElementTree as ET

here = Path(__file__).resolve().parent
spec = json.loads((here/'inputs.json').read_text())
a, b = 'bt-bagrut-2013-amir', 'bt-shoham-order-debug'
raw = Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(raw).hexdigest() == 'efb78a630740e0a357af98e2ff2793469daffbae478baa4bb8222575ffa526f0'
previous = runpy.run_path(str(here.parent/'focus.py'))['wrap_tree'](raw.decode())
builder=runpy.run_path(str(here.parents[1]/'build-bank-preview.py'))
html=builder['tree_preview'](raw.decode())
assert html==apply(previous)
# Prove that only two data fields and two reading groups changed.
def data(s):
    return json.loads(re.search(r'<script[^>]*id="bankData"[^>]*>(.*?)</script>',s,re.S)[1])
def reading(s):
    return json.JSONDecoder().raw_decode(s.split('const BANK_READING=',1)[1])[0]
original=data(previous)
current=data(html)
old_groups,new_groups=reading(previous),reading(html)
for k in (a,b):
    q,=[x for x in original['questions'] if x['id']==k]
    q['statement']=input_text(k)
    group=new_groups[k]
    assert ' '.join(group['setup']+group['tasks'][0][1])==q['statement']
    old_groups[k].update(setup=group['setup'],tasks=group['tasks'])
assert original==current and old_groups==new_groups
assert len(new_groups[b]['tasks'][0][1])==4 and len(new_groups[a]['tasks'][0][1])==2
preview=html.replace('</head>','<style media="print">'+builder['citation']+'</style></head>',1)
if len(sys.argv)>2:
    Path(sys.argv[2]).write_text(preview)
bank = json.loads(re.search(r'<script[^>]*id="bankData"[^>]*>(.*?)</script>', html, re.S)[1])
questions = {q['id']:q for q in bank['questions'] if q['id'] in (a,b)}
assert spec['status']=='APPROVED_DEVELOPMENT_ONLY' and spec['independentReview']=='BLOCKED'
assert spec[a]['tree']=={'':5,'L':2,'R':7,'RL':6,'RR':9} and spec[a]['x']==10
assert spec[b]['tree']=={'':0,'L':1,'R':7,'LL':7} and spec[b]['second']=={'':7,'L':4}

def svg_tree(svg):
    # Recover edges and labels from geometry only.
    def point(e,x,y):
        return float(e.get(x)),float(e.get(y))
    centers={point(c,'cx','cy') for c in svg.findall('{*}circle')}
    values,children={},{}
    for text in svg.findall('{*}text'):
        x,y=point(text,'x','y')
        p,=[p for p in centers if p[0]==x and abs(p[1]-y)<9]
        assert p not in values
        values[p]=int(text.text)
    assert set(values)==centers
    for line in svg.findall('{*}line'):
        p=point(line,'x1','y1')
        q=point(line,'x2','y2')
        assert p in centers and q in centers and p[1]<q[1] and p[0]!=q[0]
        key=p,('L' if q[0]<p[0] else 'R')
        assert key not in children
        children[key]=q
    root,=centers-set(children.values())
    result={}
    def visit(p,path):
        result[path]=values[p]
        for side in 'LR':
            if (p,side) in children:
                visit(children[p,side],path+side)
    visit(root,'')
    assert len(result)==len(centers)==len(children)+1
    return result

def check_diagram(k):
    target=spec[k]['tree']
    d,=bank['diagram_design']['questions'][k]
    assert d['placement']=='question' and d['id']==k+'-D1'
    svg=ET.fromstring(d['svg'])
    assert svg_tree(svg)==target
    rows=json.JSONDecoder().raw_decode(html.split('"'+d['id']+'":')[1])[0]
    assert len(rows)==len(target) and {p:int(n) for p,n in rows}==target
    if k==a:
        def unpack(t,p=''):
            return {} if not t else {p:t[0],**unpack(t[1],p+'L'),**unpack(t[2],p+'R')}
        assert unpack(d['model'])==target
        label='; '.join('root'+p+': '+str(v) for p,v in target.items())
        assert label==svg.get('aria-label')==d['description']==svg.find('{*}desc').text
    else:
        assert svg.get('aria-label')==d['description'].rstrip('.')=='שורש 0, בן שמאלי 1 ובן ימני 7; ל-1 בן שמאלי 7 בלבד'
        assert svg.find('{*}desc').text=='root 0; L 1; R 7; LL 7'
    # Change only the root, keeping the algorithm's leaf output/selection unchanged.
    svg.find('{*}text').text='99'
    assert svg_tree(svg)!=target
    print(k,'SVG, mobile, accessible labels and root mutation PASS')


def cs_tree(t,path=''):
    if path not in t:
        return 'null'
    return f"new BinNode<int>({t[path]}, {cs_tree(t,path+'L')}, {cs_tree(t,path+'R')})"

def make_program(folder):
    folder.mkdir(exist_ok=True)
    bodies=[questions[a]['given_code'],questions[b]['given_code'],questions[b]['solution']['code']]
    template=(here/'Trace.cs.in').read_text()
    for key,value in {'CODE':'\n'.join(bodies),'AMIR':cs_tree(spec[a]['tree']),'X':str(spec[a]['x']),
                      'FIRST':cs_tree(spec[b]['tree']),'SECOND':cs_tree(spec[b]['second'])}.items():
        template=template.replace('@'+key+'@',value)
    assert all(template.count(body)==1 for body in bodies)
    (folder/'Program.cs').write_text(template)
    (folder/'Trace.csproj').write_text('<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net8.0</TargetFramework></PropertyGroup></Project>')
    print('Original C# SHA256:',[hashlib.sha256(x.encode()).hexdigest() for x in bodies])

if __name__=='__main__':
    for k in (a,b):
        assert input_text(k) in (here/'README.md').read_text()
        check_diagram(k)
    assert spec['sourceMatch']=='NOT_ESTABLISHED'
    assert questions[a]['expected']=='11 12 12'
    print('Only approved statements and reading groups changed. Original code and answers preserved.')
    if len(sys.argv)>3:
        make_program(Path(sys.argv[3]))
