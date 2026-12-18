"""Build just the development previews and collect independent recheck evidence."""
from pathlib import Path
import csv, hashlib, json, runpy, os, sys, traceback
from playwright.sync_api import sync_playwright
import fitz

builder=runpy.run_path('qa/build-bank-preview.py')
records=builder['repairs']['records']
names=dict(zip(['binary-tree','recursion','queue','classes-objects'],[*builder['banks'],builder['classes_path']]))
out=Path('recheck')
out.mkdir(exist_ok=True)
summary={'commit':os.environ.get('GITHUB_SHA'),'previews':{},'tests':[],'errors':[]}
def check(k):
    return not sys.argv[1:] or k in sys.argv[1:]

def snapshot(loc,name):
    loc.screenshot(path=name,animations='disabled',timeout=9000)

def shot(p,row,width):
    bank,k=row['bank'],row['question']
    co=bank=='classes-objects'
    tree=bank=='binary-tree'
    queue=bank=='queue'
    rec=bank=='recursion'
    shoham=k=='bt-shoham-order-debug'
    folder=out/bank
    folder.mkdir(exist_ok=True)
    base=str(folder/k)
    p.set_default_timeout(9000)
    p.add_init_script('window.print=()=>window.readyToPrint=true')
    p.route('https://**/*',lambda r:r.fulfill(path='node_modules/mathjax/es5/tex-svg.js',content_type='text/javascript') if r.request.url.endswith('es5/tex-svg.js') else r.abort())
    p.goto(url+('' if queue else '#'+k),wait_until='load')
    if queue:
        p.locator('#search').fill(k)
        p.wait_for_function("document.querySelectorAll('.question-card:not([hidden])').length===1")
    card=p.locator('#'+k if queue else '#host article[data-id="'+k+'"]' if co else '#questionHost article.card')
    card.wait_for()
    p.evaluate('async()=>{await window.MathJax?.startup?.promise;await document.fonts.ready}')
    test=dict(question=k,width=width)
    if co or rec or shoham:
        if shoham:snapshot(card,f'{base}-{width}-closed.png')
        card.locator('details.solution').evaluate('el=>el.open=true')
    if co:fig=card.locator('figure.solution-diagram').first
    elif queue:fig=card
    else:fig=card.locator('figure[data-diagram-id="'+row['diagram']+'"]')
    fig.wait_for()
    target=card if queue or tree else fig
    snapshot(target,f'{base}-{width}.png')
    test['overflow']=p.evaluate('document.documentElement.scrollWidth>window.innerWidth+1')
    if tree and k!='bt-doc-cross-branch' and not shoham:
        assert not fig.locator('.dd-desc,.bt-mobile-tree,svg desc').count()
        fig.locator('details').evaluate('d=>d.open=true')
        assert fig.locator('thead th').evaluate_all("hs=>hs.length===4 && hs.every(h=>{let r=document.createRange();r.selectNodeContents(h);return r.getClientRects().length===1 && h.scrollWidth<=h.clientWidth+1})")
        snapshot(fig,f'{base}-{width}-table.png')
        test['rows']=fig.locator('tbody tr').evaluate_all('ts=>ts.map(t=>[...t.cells].map(c=>c.textContent))')
        fig.locator('details').evaluate('d=>d.open=false')
    if rec:
        desc=fig.locator('.dd-desc:visible,.rec-mobile-description:visible')
        assert desc.locator('bdi[dir=ltr]').count()==2
    if queue:
        assert card.locator('.example-initial code').evaluate_all("cs=>cs.some(c=>{let r=document.createRange();r.selectNodeContents(c);return c.textContent==='x = 4' && r.getClientRects().length===1})")
    if shoham:
        test['badTokens']=card.locator('pre code').evaluate_all("""codes=>codes.flatMap(c=>{
          const a=[]; const walker=document.createTreeWalker(c,NodeFilter.SHOW_TEXT);
          for(let n=walker.nextNode();n;n=walker.nextNode()){
            for(const m of n.textContent.matchAll(/[A-Za-z_][A-Za-z_0-9]*/g)){
              const r=new Range();r.setStart(n,m.index);r.setEnd(n,m.index+m[0].length);
              if(new Set([...r.getClientRects()].map(x=>x.y)).size>1)a.push(m[0]);
            }
          }return a;})""")
        test['linesOverflow']=card.locator('pre').evaluate_all('xs=>xs.filter(x=>x.scrollWidth>x.clientWidth+1).length')
    if width==1366:
        if co:card.locator('label').filter(has_text='בחירה להדפסה').locator('input').first.check()
        if rec or tree:card.locator('button').filter(has_text='בחירה להדפסה').first.click()
        for mode in (['s','b'] if co else ['q','s'] if shoham else ['s'] if rec else ['q']):
            if co:
                p.evaluate('window.readyToPrint=false')
                p.locator('#printS' if mode=='s' else '#printBoth').click()
                p.locator('#printReviewConfirm').click()
                p.wait_for_function('window.readyToPrint')
                assert p.locator('#printHost .printPage').count()==1
            elif queue:
                p.locator('#print-questions').click()
                p.wait_for_function('window.readyToPrint')
            else:assert p.evaluate('mode=>window.preparePrint(mode)',mode)==[k]
            dest=f'{base}-{mode}.pdf'
            p.pdf(path=dest,format='A4',print_background=True)
            with fitz.open(dest) as pdf:
                test[mode]=len(pdf)
                assert all(abs(pg.rect.width-595)<3 and abs(pg.rect.height-842)<3 and pg.get_text().strip() for pg in pdf)
                if k=='bt-doc-cross-branch':assert k in pdf[0].get_text()
    summary['tests'].append(test)
    print(test,flush=True)
    assert not test.get('badTokens') and not test.get('linesOverflow') and not test['overflow']

with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for bank,rel in names.items():
        targets=[r for r in records if r['bank']==bank and check(r['question'])]
        if not targets:continue
        src=Path('website-source/computers')/rel
        raw=builder['render'](rel,src.read_bytes(),focused=True)
        preview=src.with_name('review.html')
        preview.write_bytes(raw)
        url=preview.resolve().as_uri()
        summary['previews'][bank]=hashlib.sha256(raw).hexdigest()
        for r in targets:
            for w in (1366,390,320):
                p=browser.new_page(viewport={'width':w,'height':960})
                try:shot(p,r,w)
                except Exception:
                    traceback.print_exc()
                    summary['errors'].append([r['question'],w,traceback.format_exc()])
                finally:p.close()
                if len(summary['errors'])>=4:break
            if len(summary['errors'])>=4:break
        (out/'report.json').write_text(json.dumps(summary,indent=1))
    browser.close()
assert not summary['errors'] and len(summary['tests'])==3*sum(check(r['question']) for r in records)
