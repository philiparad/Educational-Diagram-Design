"""Serve the approved bundle from checkout, never fetch a moving web copy."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import fitz,sys
out=Path(sys.argv[1])
out.mkdir(exist_ok=True,parents=True)
pin='dist/v2.0.0-alpha.14/educational-diagrams.js'
url='https://philiparad.github.io/Educational-Diagram-Design/'+pin
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for w in [1366,390,320]:
        p=browser.new_page(viewport=dict(width=w,height=900))
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.route('https://**/*',lambda r:r.fulfill(path=pin,content_type='text/javascript') if r.request.url==url else r.abort())
        p.goto(Path('examples/cs-project-starter.html').resolve().as_uri())
        assert p.locator('script[src]').count()==1 and p.locator('script[src]').get_attribute('src')==url
        p.locator('edu-diagram svg').first.wait_for(timeout=8000)
        assert p.locator('edu-diagram svg').count()==2
        for i,values in enumerate([[4,8,2],[7,3,9,2]]):
            d=p.locator('edu-diagram').nth(i)
            assert d.get_attribute('data')==','.join(map(str,values))
            assert d.get_attribute('data-ready')=='true'
            assert d.locator('.viewport').evaluate('v=>v.scrollWidth<=v.clientWidth+1')
            assert d.locator('svg').get_attribute('data-edd-style')=='gallery'
            assert d.locator('svg text').evaluate_all("""labels=>labels.every(t=>{
                const box=t.getBoundingClientRect(), svg=t.ownerSVGElement.getBoundingClientRect();
                return parseFloat(getComputedStyle(t).fontSize)*t.getScreenCTM().a>=13 &&
                  box.left>=svg.left && box.right<=svg.right && box.top>=svg.top && box.bottom<=svg.bottom;
            })""")
            labels=d.locator('svg text').all_text_contents()
            assert all(str(v) in labels for v in values) and (i or 'Head' in labels)
        assert p.locator('details[open],details p:visible').count()==0
        def fits():
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert p.locator('code,.trace span').evaluate_all('xs=>xs.filter(x=>x.offsetWidth).every(x=>x.getClientRects().length===1 && x.getBoundingClientRect().left>=0 && x.getBoundingClientRect().right<=innerWidth)')
        fits()
        p.screenshot(path=out/f'{w}-questions.png',full_page=True)
        for i,s in enumerate(p.locator('summary').all()):
            s.focus()
            p.keyboard.press('Enter')
            assert p.locator('details p:visible').count()==i+1
        fits()
        assert '8, 2, 4' in p.locator('details').nth(1).inner_text()
        a=[7,3,9,2]
        assert p.locator('.trace span').all_text_contents()==[str((i,sum(a[:i]))) for i in range(5)]
        p.screenshot(path=out/f'{w}-open.png',full_page=True)
        p.emulate_media(media='print')
        assert p.locator('details:visible').count()==0
        if w==1366:
            f=out/'questions.pdf'
            p.pdf(path=f,format='A4',prefer_css_page_size=True,print_background=True)
            with fitz.open(f) as pdf:
                assert len(pdf)==1 and abs(pdf[0].rect.width-595)<3 and abs(pdf[0].rect.height-842)<3
                spans=[s for b in pdf[0].get_text('dict')['blocks'] for line in b.get('lines',[]) for s in line['spans'] if s['text'].strip()]
                minimum=min(s['size'] for s in spans)
                print('A4 minimum pt',minimum)
                assert minimum>=10
                text=pdf[0].get_text()
                assert 'Head' in text and 'Sum' in text and '8, 2, 4' not in text and '(4, 21)' not in text
        p.emulate_media(media='screen')
        for s in p.locator('summary').all():s.click()
        assert not errors and not p.locator('details[open],details p:visible').count()
        print(w,'PASS')
        p.close()
    browser.close()
