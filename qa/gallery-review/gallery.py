"""Targeted Chromium review. Raw images and the revealed state stay in the private run."""
import base64,hashlib,json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
import pymupdf as pdf
root=Path(__file__).resolve().parents[2]
out=Path(sys.argv[1])
out.mkdir(parents=True,exist_ok=True)
token='SOLUTION_TOKEN_739'
rows=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(**({'executable_path':sys.argv[2]} if len(sys.argv)>2 else {}))
 p=b.new_page(viewport=dict(width=1366,height=980))
 errors=[]
 p.on('pageerror',lambda err:errors.append(str(err)))
 p.goto((root/'examples/v2-gallery/index.html').as_uri())
 p.add_script_tag(path=str(root/'qa/diagram-audit.js'))
 audit=p.evaluate('EducationalDiagramQA.audit(document,{expectedCount:17})')
 assert audit['count']==17 and audit['status']=='PASS'
 hosts=p.locator('edu-visual').all()
 assert len(hosts)==17
 sol=hosts[-1]
 def check_print(state):
    p.emulate_media(media='print')
    assert not sol.is_visible() and not sol.locator('xpath=..').is_visible()
    assert p.locator('section:visible').count()==16 and p.locator('edu-visual svg:visible').count()==16
    f=out/(state+'.pdf')
    p.pdf(path=f,prefer_css_page_size=True,print_background=True)
    with pdf.open(f) as doc:
        texts=[pg.get_text() for pg in doc]
        assert all(abs(pg.rect.width-595)<3 and abs(pg.rect.height-842)<3 and t.strip() for pg,t in zip(doc,texts))
        assert not any(word in ''.join(texts) for word in [token,'הפתרון מוסתר','בדיקת פתרון','פתרון התרגיל'])
        images=[hashlib.sha256(pg.get_pixmap().samples).hexdigest() for pg in doc]
    p.emulate_media(media='screen')
    return images
 before=check_print('closed')
 for width in (1366,390,320):
    p.set_viewport_size(dict(width=width,height=980))
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    for i,e in enumerate(hosts,1):
        if width==1366:rows.append(dict(id=i,type=e.get_attribute('type'),sizes={},exports=[]))
        assert e.evaluate("""e=>e.dataset.ready==='true' && e.caption.dir==='rtl' && e.controls.dir==='rtl' &&
          getComputedStyle(e.viewport).direction==='ltr' && e.viewport.scrollWidth<=e.viewport.clientWidth+1""")
        def minimum():
            return e.evaluate("""e=>Math.min(...Array.from(e.viewport.querySelectorAll('text'),t=>parseFloat(getComputedStyle(t).fontSize)*t.getScreenCTM().a))""")
        fit=minimum()
        e.locator('.size-toggle').evaluate('t=>t.click()')
        readable=minimum()
        assert readable>=11.99 and e.evaluate("e=>e.status.dir==='ltr' && e.viewport.dataset.size==='readable'")
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        e.locator('.size-toggle').evaluate('t=>t.click()')
        rows[i-1]['sizes'][width]=[round(fit,1),round(readable,1)]
 p.set_viewport_size(dict(width=1366,height=980))
 def export(e,label):
    data=e.evaluate("""async e=>{
      const svg=e.exportSVG(),html=e.exportHTML(),png=await e.exportPNG();
      const live=e.viewport.querySelector('svg'),copy=new DOMParser().parseFromString(html,'text/html').querySelector('svg');
      // HTML parsing adds the explicit SVG namespace to a programmatically created placeholder.
      const serialize=n=>new XMLSerializer().serializeToString(n);
      const eq=serialize(live)===svg && serialize(copy)===svg;
      const [,,w,h]=live.viewBox.baseVal?live.getAttribute('viewBox').split(/ +/).map(Number):[];
      async function raster(blob){

        const img=new Image(),url=URL.createObjectURL(blob);img.src=url;await img.decode();
        const c=document.createElement('canvas');c.width=2*w;c.height=2*h;
        let ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
        URL.revokeObjectURL(url);return [img.naturalWidth,img.naturalHeight,c.toDataURL()];
      }
      const [pw,ph,b64]=await raster(png);
      const ref=await raster(new Blob([new XMLSerializer().serializeToString(live)],{type:'image/svg+xml'}));
      return {eq,pixels:pw===2*w&&ph===2*h&&b64===ref[2],b64,svg,html};
    }""")
    if label.startswith('17-') and 'revealed' not in label:
        assert token not in data['svg']+data['html'] and 'הפתרון מוסתר' in data['svg']
    if 'revealed' in label:assert token in data['svg'] and token in data['html']
    png=base64.b64decode(data['b64'].split(',')[1])
    (out/(label+'.png')).write_bytes(png)
    (out/(label+'.svg')).write_text(data['svg'])
    (out/(label+'.html')).write_text(data['html'])
    return dict(state=label,svg_html=data['eq'],png=data['pixels'],sha256=hashlib.sha256(png).hexdigest())
 for i,e in enumerate(hosts,1):
    r=rows[i-1]
    r['exports'].append(export(e,f'{i:02}-initial'))
    states=[]
    for n in range(40):
        if i==8:
            assert e.evaluate("""e=>{
              const loops=[...e.viewport.querySelectorAll('g[data-transition-from]')].filter(g=>g.dataset.transitionFrom===g.dataset.transitionTo);
              return loops.length===2 && loops.every(g=>{
                const t=g.querySelector('text').getBBox(),rail=g.dataset.transitionFrom==='q0'?132:356;
                return t.x+t.width<rail-2 || t.x>rail+2;
              })
            }""")
        states.append(e.evaluate("""e=>[e.status.textContent,...Array.from(e.viewport.querySelectorAll('text'),t=>t.textContent)]"""))
        if e.evaluate('e=>e.controls.hidden||e.next.disabled'):break
        e.evaluate('e=>e.next.click()')
    else:raise AssertionError('Unbounded steps')
    r['steps']=states
    if len(states)>1:
        r['exports'].append(export(e,f'{i:02}-end'))
        e.evaluate('e=>e.reset.click()')
 assert sol.get_attribute('data-solution-state')=='hidden'
 sol.locator('.solution-toggle').click()
 sol.evaluate('e=>e.next.click()')
 rows[-1]['exports'].append(export(sol,'17-revealed'))
 opened=check_print('opened')
 sol.locator('.solution-toggle').click()
 assert sol.get_attribute('data-solution-state')=='hidden'
 rows[-1]['exports'].append(export(sol,'17-reclosed'))
 after=check_print('reclosed')
 # Compare against a page that has no solution content at all.
 p.locator('section.screen-solution').evaluate('s=>s.remove()')
 p.emulate_media(media='print')
 reference=out/'without-solution.pdf'
 p.pdf(path=reference,prefer_css_page_size=True,print_background=True)
 with pdf.open(reference) as doc:
    expected=[hashlib.sha256(pg.get_pixmap().samples).hexdigest() for pg in doc]
 assert expected==before==opened==after and not errors
 assert rows[-1]['exports'][0]['sha256']==rows[-1]['exports'][-1]['sha256']
 (out/'review.json').write_text(json.dumps(dict(browser=b.version,pages=len(before),printPixelHashes=before,rows=rows),ensure_ascii=False,indent=1))
 import runpy
 runpy.run_path(str(Path(__file__).with_name('models.py')))['check'](out,rows)
 assert all(v['png'] and v['svg_html'] for r in rows for v in r['exports'])
 print('PASS',len(rows),len(before),sum(len(r['exports']) for r in rows))
 b.close()
