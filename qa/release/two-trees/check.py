"""Run on the pinned student HTML. No writes to either bank or decision logs."""
from pathlib import Path
import hashlib, json, re, subprocess, sys, tempfile
from xml.etree import ElementTree as ET

here = Path(__file__).resolve().parent
spec = json.loads((here/'inputs.json').read_text())
a, b = 'bt-bagrut-2013-amir', 'bt-shoham-order-debug'
raw = Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(raw).hexdigest() == 'efb78a630740e0a357af98e2ff2793469daffbae478baa4bb8222575ffa526f0'
html = raw.decode()
bank = json.loads(re.search(r'<script[^>]*id="bankData"[^>]*>(.*?)</script>', html, re.S)[1])
questions = {q['id']:q for q in bank['questions'] if q['id'] in (a,b)}
assert spec['status']=='PENDING_APPROVAL' and spec['independentReview']=='BLOCKED'
assert spec[a]['tree']=={'':5,'L':2,'R':7,'RL':6,'RR':9} and spec[a]['x']==10
assert spec[b]['tree']=={'':0,'L':1,'R':7,'LL':7} and spec[b]['second']=={'':7,'L':4}

def input_text(k):
    t=spec[k]['tree']
    if k==a:
        return (f"דוגמה מעובדת. שורש העץ הוא {t['']}. בנו השמאלי הוא עלה שערכו {t['L']}, "
                f"ובנו הימני הוא צומת שערכו {t['R']}. לצומת זה שני עלים, "
                f"{t['RL']} משמאל ו־{t['RR']} מימין. אין בעץ צמתים נוספים. "
                f"עקבו אחר הפעולה Amir כאשר הערך ההתחלתי של x הוא {spec[a]['x']}. "
                "רשמו את ערכי העלים משמאל לימין לאחר הקריאה והסבירו מה משתנה ומה נשמר.")
    u=spec[k]['second']
    return (f"דוגמה מעובדת. שורש העץ הראשון הוא {t['']}. בנו השמאלי הוא צומת שערכו {t['L']}, "
            f"ובנו הימני הוא עלה שערכו {t['R']}. לצומת שערכו {t['L']} יש בן יחיד, "
            f"עלה שמאלי שערכו {t['LL']}. שורש העץ השני הוא {u['']}, ולו בן יחיד, "
            f"עלה שמאלי שערכו {u['L']}. אין בשני העצים צמתים נוספים. "
            "הפעולה ReplaceFromParent אמורה להחליף בעץ הראשון את העלה הראשון בסריקה תחילית "
            "שערכו שווה לערך שורש העץ השני. במקומו יש לחבר את העץ השני כולו. "
            "א. איזה עלה יוחלף בפועל? ב. איזה עלה צריך להחליף לפי הדרישה? "
            "ג. תקנו את הפעולה כך שתטפל גם במקרה שבו השורש עצמו הוא עלה מתאים.")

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

def cpp_tree(t,p=''):
    if p not in t:
        return 'nullptr'
    return f"new Node{{{t[p]}, {cpp_tree(t,p+'L')}, {cpp_tree(t,p+'R')}}}"

def check_code():
    # Only syntax changes. Preserve branch order, recursion, identity and ref semantics.
    code='\n'.join([questions[a]['given_code'],questions[b]['given_code'],questions[b]['solution']['code']])
    code=(code.replace('public static','static').replace('BinNode<int>','Node*')
          .replace('ref bool done','bool& done').replace('ref done','done')
          .replace('null','nullptr').replace('.','->'))
    harness=(here/'trace.cpp.in').read_text()
    for name,value in {'CODE':code,'AMIR':cpp_tree(spec[a]['tree']),'X':str(spec[a]['x']),
                       'FIRST':cpp_tree(spec[b]['tree']),'SECOND':cpp_tree(spec[b]['second'])}.items():
        harness=harness.replace('@'+name+'@',value)
    with tempfile.TemporaryDirectory() as tmp:
        exe=Path(tmp)/'trace'
        subprocess.run(['g++','-std=c++17','-Wall','-Werror','-x','c++','-','-o',exe],
                       text=True,input=harness,check=True)
        actual=subprocess.check_output([exe],text=True,timeout=5).strip()
    assert actual==questions[a]['expected']=='11 12 12'
    print('Translated code PASS:',actual,'/ R / LL / single root / no match / empty')

if __name__=='__main__':
    for k in (a,b):
        assert input_text(k) in (here/'README.md').read_text()
        check_diagram(k)
    check_code()
