"""Real browser test for the EDD counter and SVG export, independent of CI."""
import argparse,json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('--bundle',type=Path,required=True);p.add_argument('--browser');p.add_argument('--engine',choices=['chromium','firefox','webkit'],default='chromium');p.add_argument('--out',type=Path,required=True);args=p.parse_args();args.out.mkdir(parents=True,exist_ok=False)
rows=[]
with sync_playwright() as pw:
    opts={'headless':True}
    if args.browser:opts['executable_path']=args.browser
    b=getattr(pw,args.engine).launch(**opts)
    for lang in ('he','en'):
        d='rtl' if lang=='he' else 'ltr'
        page=b.new_page(viewport={'width':320,'height':700})
        page.set_content(f"""<!doctype html><html lang="{lang}" dir="{d}"><meta charset="utf-8"><edu-visual type="recursion" lang="{lang}" title="קריאה — F(3)" data='{{"kind":"factorial","n":3}}'></edu-visual></html>""")
        page.add_script_tag(content=args.bundle.read_text(encoding='utf-8'));e=page.locator('edu-visual')
        for state,expected in [('initial',1),('next',2),('reset',1)]:
            if state=='next':e.evaluate('e=>e.next.click()')
            if state=='reset':e.evaluate('e=>e.reset.click()')
            value=e.evaluate(r"""e=>{const out=e.status;let count=out.querySelector('bdi[dir=ltr]');let n=count?count.firstChild:out.firstChild;let m=n.textContent.match(/^(\d+) \/ (\d+)/);let x=i=>{let r=document.createRange();r.setStart(n,i);r.setEnd(n,i+1);return r.getBoundingClientRect().x};return {logical:out.textContent,firstX:m?x(0):null,totalX:m?x(m[1].length+3):null,count:m?.[1],isolation:!!count&&getComputedStyle(count).unicodeBidi==='isolate',ready:e.getAttribute('data-ready')}}""")
            # LTR number order should survive both the semantic isolation and actual glyph geometry.
            ok=value['ready']=='true' and value['count']==str(expected) and value['isolation'] and value['firstX']<value['totalX']
            rows.append({'language':lang,'state':state,'status':'PASS' if ok else 'FAIL','observed':value})
            e.screenshot(path=args.out/f'{lang}-{state}.png')
        # An export must preserve actual SVG text, attributes, positions and dimensions.
        equivalent=e.evaluate("""e=>{const a=e.shadowRoot.querySelector('svg'),b=new DOMParser().parseFromString(e.exportSVG(),'image/svg+xml').documentElement;const sig=n=>Array.from(n.querySelectorAll('text'),t=>[t.textContent,t.getAttribute('x'),t.getAttribute('y'),t.getAttribute('direction'),t.getAttribute('unicode-bidi')]);return {matches:a.getAttribute('viewBox')===b.getAttribute('viewBox')&&JSON.stringify(sig(a))===JSON.stringify(sig(b)),labels:sig(a)}}""")
        rows.append({'language':lang,'state':'svg-export','status':'PASS' if equivalent['matches'] else 'FAIL','observed':equivalent});page.close()
    version=b.version;b.close()
result={'browser':version,'engine':args.engine,'bundle':args.bundle.name,'checks':rows,'production_release_approval':False}
(args.out/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
for row in rows:print(row['language'],row['state'],row['status'])
sys.exit(1 if any(r['status']=='FAIL' for r in rows) else 0)
