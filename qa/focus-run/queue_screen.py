"""Focused visibility, interaction and print CSS tests on the development copy."""
import json, runpy, sys
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
from focus import queue_cards

source,output=map(Path,sys.argv[1:])
if os.getenv('EDD_PREVIEW_ROOT'):
    rel='queue/Queue_Questions_Bank.html'
    preview=Path(os.environ['EDD_PREVIEW_ROOT'])/'computers'/rel
    build=runpy.run_path(str(Path(__file__).resolve().parents[1]/'build-bank-preview.py'))
    assert preview.read_bytes()==build['render'](rel,source.read_bytes())
else:
    baseline=runpy.run_path(str(Path(__file__).resolve().parents[1]/'queue-preview.py'))['baseline']
    html=queue_cards(baseline(source.read_text()))
    preview=output.with_suffix('.html')
    preview.write_text(html)
results=[]
with sync_playwright() as pw:
    b=pw.chromium.launch()
    for width in [1366,390,320]:
        p=b.new_page(viewport={'width':width,'height':900})
        p.route('https://**/*',lambda r:r.abort())
        p.goto(preview.resolve().as_uri(),wait_until='domcontentloaded')
        q=p.locator('#Q-0011')
        hint=q.locator('details.hint').first
        fig=hint.locator('figure')
        assert q.is_visible() and fig.count()==1 and not fig.is_visible()
        assert 'copy' not in q.inner_text().lower().replace('copyqueue','')
        assert '6,1,6' in q.inner_text().replace('\\,','').replace(' ','')
        hint.locator('summary').click()
        view=fig.locator('svg' if width>600 else '.edd-queue-readable')
        assert view.is_visible() and 'copy' in view.text_content()
        assert fig.locator('svg path').count()==6
        p.emulate_media(media='print')
        p.evaluate("document.body.classList.add('print-questions')")
        assert not fig.is_visible()
        p.evaluate("document.body.classList.remove('print-questions')")
        p.emulate_media(media='screen')
        hint.locator('summary').click()
        assert not fig.is_visible()
        f=p.locator('#Q-0034 figure')
        assert f.is_visible() and f.locator('.dd-focus').count()==0
        cells=f.locator('svg .dd-cell' if width>600 else '.qmr li')
        assert cells.count()==3 and cells.first.is_visible()
        colors=cells.evaluate_all('els=>els.map(e=>{let s=getComputedStyle(e);return [s.fill,s.backgroundColor,s.borderColor].join()})')
        assert len(set(colors))==1
        assert 'ראש' in f.locator('svg' if width>600 else '.qmr').text_content()
        assert p.locator('#Q-0001 .dd-focus').count()>0
        card=p.locator('#Q-0061')
        assert not card.locator('.solution-detail article').is_visible()
        shown=card.inner_text()
        assert all(k in shown for k in ['first','last']) and 'last = null' not in shown and 'first = null' not in shown
        results.append(dict(width=width,hint='closed/open/print-hidden/reclosed',uniform=colors,head=True,endpoints=True))
        print(results[-1],flush=True)
        p.close()
    b.close()
output.write_text(json.dumps(results,indent=1))
