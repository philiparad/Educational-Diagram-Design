"""Development-only corrections for the independent review at 17d0174c."""
import csv, json, re, hashlib
from pathlib import Path

with Path(__file__).with_name('baseline.csv').open(encoding='utf-8-sig') as f:
    records=list(csv.DictReader(f))
assert len(records)==31 and len({r['question'] for r in records})==31
def ids(bank):
    return [r['question'] for r in records if r['bank']==bank]

def once(s,a,b):
    if s.count(a)!=1:
        raise ValueError('Expected one occurrence: '+a[:60])
    return s.replace(a,b)

def queue(s):
    pos=s.index('id="Q-0034" tabindex')
    end=s.index('</article>',pos)
    return s[:pos]+once(s[pos:end],'<code>x</code></bdi>=4.', '<code style="display:inline-block;white-space:nowrap!important">x = 4</code></bdi>.')+s[end:]

def recursion(s):
    target=[r['diagram'] for r in records if r['bank']=='recursion']
    js=r"""
  if(TARGETS.includes(model.id)){
    // Isolate both lists, wrapping between pairs but never inside a pair.
    const parts=text.match(/^(.+?: )(.+?)(\. .+?: )(.+)$/);
    if(!parts)throw Error('Unexpected trace description');
    for(const i of [1,3]){
      desc.append(parts[i]);
      const list=document.createElement('bdi');
      list.dir='ltr';
      const values=parts[i+1].split(i===1?/(?<=\)),\s*/:/,\s*/);
      values.forEach((v,n)=>{
        if(n)list.append(', ');
        const item=document.createElement('span');
        item.style.whiteSpace='nowrap';
        item.textContent=v;list.append(item);
      });
      desc.append(list);
    }
    return desc;
  }
""".replace('TARGETS',json.dumps(target))
    anchor='  const at=call?text.indexOf(call):-1;'
    return once(s,anchor,js+anchor)

def trees(s):
    tree_ids=[q for q in ids('binary-tree') if q not in ('bt-doc-cross-branch','bt-shoham-order-debug')]
    # Anonymous node identifiers and a deliberately non-traversal order.
    # A child cell refers to an identifier, never directly to a numeric value.
    bank=json.loads(re.search(r'<script[^>]*id="bankData"[^>]*>(.*?)</script>',s,re.S)[1])
    tables={}
    for q in tree_ids:
        fig,=bank['diagram_design']['questions'][q]
        values={}
        def visit(t,p):
            if t:
                values[p]=t[0]
                visit(t[1],p+'L')
                visit(t[2],p+'R')
        visit(fig['model'],'')
        order=sorted(values,key=lambda p:hashlib.sha256((q+p).encode()).digest())
        # Don't start with the root or either requested descendant.
        avoid={'bt-left-child':'L','bt-right-grandchild':'LR'}.get(q,'')
        while order[0] in ('',avoid) or values[order[0]]==values['']:
            order=order[1:]+order[:1]
        names={p:chr(65+i) for i,p in enumerate(order)}
        tables[fig['id']]=[[names[p],values[p],names.get(p+'L','—'),names.get(p+'R','—')] for p in order]
    js="""
const relationTables=TABLES;
function appendTreeRelations(fig,svg,rows){
  fig.classList.add('tree-relations');
  const help='בטבלה כל אות מזהה צומת. העמודות שמאל וימין מציינות את הבנים. מקף מסמן שאין בן בצד זה.';
  svg.setAttribute('aria-label','עץ בינארי. טבלת הקשרים זמינה אחרי התרשים.');
  svg.querySelector('desc')?.remove();
  const details=E('details'), summary=E('summary','טבלת קשרים בין הצמתים');
  const table=E('table'), head=E('thead'), tr=E('tr'), body=E('tbody');
  for(const title of ['צומת','ערך','שמאל','ימין']){
    const h=E('th',title); h.scope='col'; tr.append(h);
  }
  head.append(tr);
  for(const row of rows){
    const line=E('tr');
    row.forEach((v,i)=>{
      const cell=E(i?'td':'th'); if(!i)cell.scope='row';
      cell.textContent=String(v);line.append(cell);
    });
    body.append(line);
  }
  table.append(E('caption',help),head,body);
  details.append(summary,table);fig.append(svg,details);
}
""".replace('TABLES',json.dumps(tables))
    anchor='function appendDiagrams(host,q,placement){'
    s=once(s,anchor,js+anchor)
    anchor="fig.append(document.importNode(svg,true));fig.append(E('p',model.description,'dd-desc'));"
    s=once(s,anchor,"if(relationTables[model.id])appendTreeRelations(fig,document.importNode(svg,true),relationTables[model.id]);else{"+anchor+"}")
    s=once(s,'    const items=btMobilePaths[f.dataset.diagramId];','    if(relationTables[f.dataset.diagramId])return;\n    const items=btMobilePaths[f.dataset.diagramId];')
    # Give legal line breaks to the browser without modifying code text.
    anchor='const built=btBaseCard(q);'
    s=once(s,anchor,anchor+"""
    if(q.id==='bt-shoham-order-debug'){
      built.classList.add('order-debug');
      for(const el of built.querySelectorAll('pre code')){
        const tokens=el.textContent.match(/[A-Za-z_][A-Za-z_0-9]*|[^A-Za-z_]+/g);
        el.replaceChildren();
        for(const token of tokens){
          if(/^[A-Za-z_]/.test(token)){
            const run=E('span');run.textContent=token;run.className='identifier';
            el.append(E('wbr'),run,E('wbr'));
          }else el.append(token);
        }
      }
    }
""")
    return once(s,'</head>',"""<style>
.tree-relations details{margin-top:10px}
.tree-relations summary{cursor:pointer;color:#164675;font-weight:bold}
.tree-relations table{width:100%;max-width:440px;margin:auto;border-collapse:collapse;table-layout:fixed}
.tree-relations caption{padding:8px 0}
.tree-relations th,.tree-relations td{border:1px solid #97afc9;text-align:center;padding:4px 1px!important;font-size:15px;word-break:normal!important;overflow-wrap:normal!important}
.tree-relations th{background:#e0eeff;white-space:nowrap!important;font-size:14px!important}
@media screen and (max-width:600px){
  .tree-relations svg{display:block!important;width:100%!important;height:auto!important;max-height:none!important}
  .order-debug pre.code-block,.order-debug pre.code-block code{font-size:14px!important;white-space:pre-wrap;word-break:normal!important;overflow-wrap:normal!important;line-height:1.5}
  .order-debug pre.code-block{padding:6px!important}
  .order-debug .identifier{display:inline-block;white-space:nowrap!important;font:inherit}
}
@media print{
  .tree-relations details{display:none!important}
  #printHost article.printQuestion:has(figure[data-diagram-id="bt-doc-cross-branch-D1"]) li{line-height:1.18!important;margin-block:0!important}
  #printHost figure[data-diagram-id="bt-doc-cross-branch-D1"] svg{max-width:395px!important}
  #printHost article.printQuestion:first-of-type:has(figure[data-diagram-id="bt-doc-cross-branch-D1"]){break-inside:auto}
  #printHost article.printQuestion:has(figure[data-diagram-id="bt-doc-cross-branch-D1"]) .bank-prompt-group{break-inside:avoid-page}
}
</style></head>""")

def classes(s):
    # x coordinates are local to the pinned SVG. Keep all endpoints, paths,
    # object data and edge wording. Split long labels within the existing gap.
    rules={
      'co-done-student-main':{
        'educator: different object from teacher':(279,['educator: different','object from teacher']),
        'students[0..2]':(457,['students[0..2]'])},
      'co-fleet-main':{
        'employees[0] initially':(151,['employees[0]','initially']),
        'employees[1] initially':(289,['employees[1]','initially'])},
      'co-fleet-company':{
        'sharedCar: 0 or 1; may share':(88,['sharedCar: 0 or 1;','may share']),
        'user: at most one active holder':(280,['user: at most one','active holder'])},
      'co-q4-domino-practice':{
        **{f'{n} = {n}':(106,[f'{n} = {n}']) for n in [0,1,3,5]},
        'תחילת השרשרת':(130,['תחילת','השרשרת'])},
    }
    for key,shift in [('co-q4-domino-interactive',0),('co-q4-domino-game',7)]:
        rules[key]={
          'undrawn stones':(131+shift,['undrawn','stones']),
          'dealt / drawn stones':(246+shift,['dealt / drawn','stones']),
          'played stones':(382+shift,['played','stones']),
          'stock: one':(144+shift,['stock:','one'])}
        if shift:
            rules[key]['first; second if two players']=(270,['first; second','if two players'])
        else:
            rules[key]['hands: one per player']=(243,['hands: one','per player'])
    keys=ids('classes-objects')
    counts=dict.fromkeys(keys,0)
    def edit(m):
        v=json.loads(m[1])
        k=next((k for k in keys if 'aria-labelledby="'+k+'-' in v),None)
        if not k:return m[0]
        counts[k]+=1
        if k=='co-080-team-coin-trade':
            v=once(v,'TeamPractice: Main() : void</desc>','TeamPractice: Main() : void; local teams : Team[]</desc>')
        else:
            for label,(x,lines) in rules[k].items():
                def place(t):
                    attr=re.sub(r'x="[^"]+"',f'x="{x}"',t[1])
                    if len(lines)==1:return '<text '+attr+'>'+label+'</text>'
                    return ('<text '+attr+'><tspan x="'+str(x)+'" dy="-7">'+lines[0]+
                            ' </tspan><tspan x="'+str(x)+'" dy="16">'+lines[1]+'</tspan></text>')
                v,n=re.subn(r'<text ([^>]+)>'+re.escape(label)+'</text>',place,v)
                assert n==1,(k,label,n)
        return '"svg": '+json.dumps(v,ensure_ascii=False).replace('</','<\\/')
    s=re.sub(r'"svg": ("<svg(?:[^"\\]|\\.)*")',edit,s)
    assert counts=={k:1 if k=='co-080-team-coin-trade' else 2 for k in keys},counts
    return once(s,'</head>',"""<style>
@media print {
  .printPage figure.solution-diagram svg[aria-labelledby^="co-q4-domino-practice-"]{height:165mm!important;max-height:165mm!important}
  .printPage figure.solution-diagram:has(svg[aria-labelledby^="co-q4-domino-practice-"]){break-inside:avoid-page}
}
</style></head>""")
