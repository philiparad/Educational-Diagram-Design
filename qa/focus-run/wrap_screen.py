"""Check the rendered corrected edges, mobile path table and print media."""
import json,sys
from pathlib import Path
import os, runpy
from playwright.sync_api import sync_playwright
from focus import WRAP,wrap_tree
source,out=map(Path,sys.argv[1:])
if os.getenv('EDD_PREVIEW_ROOT'):
    rel='binaryTrees/Binary_Tree_Bank.html'
    preview=Path(os.environ['EDD_PREVIEW_ROOT'])/'computers'/rel
    build=runpy.run_path(str(Path(__file__).resolve().parents[1]/'build-bank-preview.py'))
    assert preview.read_bytes()==build['render'](rel,source.read_bytes())
else:
    preview=out.with_suffix('.html')
    preview.write_text(wrap_tree(source.read_text()))
results=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for width in [1366,390,320,794]:
        page=browser.new_page(viewport=dict(width=width,height=1050))
        page.route('https://**/*',lambda r:r.abort())
        page.goto(preview.resolve().as_uri()+'#bt-doc-cross-branch',wait_until='domcontentloaded')
        fig=page.locator('figure[data-diagram-id="bt-doc-cross-branch-D1"]').first
        fig.wait_for(timeout=6000)
        svg=fig.locator('svg')
        table=fig.locator('.bt-mobile-tree table')
        rows=table.locator('tbody tr').evaluate_all("rs=>rs.map(r=>[r.dataset.path,Number(r.querySelector('td').textContent)])")
        assert len(rows)==11 and dict(rows)==WRAP
        if width<600:
            assert table.is_visible()
            fig.locator('.bt-mobile-tree button').click()
        if width==794:
            page.evaluate("window.preparePrint('q')")
            svg=page.locator('#printHost figure[data-diagram-id="bt-doc-cross-branch-D1"] svg')
            page.emulate_media(media='print')
            assert not table.is_visible()
        assert svg.is_visible()
        assert svg.locator('line').count()==10
        for target in (150,210):
            assert svg.locator(f'line[x1="180.0"][y1="149"][x2="{target}.0"][y2="211"]').count()==1
        results.append(dict(width=width,printCSS=width==794,paths=rows))
        print(width,'PASS',flush=True)
        page.close()
    browser.close()
out.write_text(json.dumps(results,indent=1))
