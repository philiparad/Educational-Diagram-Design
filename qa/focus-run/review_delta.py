"""Refresh only the three rows whose archived pixels precede the development changes."""
from pathlib import Path
import runpy, hashlib, json
from playwright.sync_api import sync_playwright

base=Path('website-source/computers')
builder=runpy.run_path('qa/build-bank-preview.py')
out=Path('delta')
out.mkdir()
manifest={}
for name,bank in [('queue','queue/Queue_Questions_Bank.html'),('tree','binaryTrees/Binary_Tree_Bank.html')]:
    src=(base/bank).read_text()
    if name=='tree':
        result=builder['tree_preview'](src)
        css=builder['citation']
    else:
        result=builder['focus']['queue_cards'](builder['queue']['baseline'](src))
        css=builder['solution']
    result=result.replace('</head>','<style media="print">'+css+'</style></head>',1)
    (base/bank).with_name('review.html').write_text(result)
    manifest[name]=hashlib.sha256(result.encode()).hexdigest()
assert manifest['tree']=='284b81f54e3d56425f5ce7a7f8a2a3f8ca60755a15b0b848a265c104e3e835b1'
with sync_playwright() as pw:
    b=pw.chromium.launch()
    for key in ['Q-0011','Q-0034','bt-doc-cross-branch']:
        tree=key.startswith('bt-')
        for w in [1366,390,320]:
            p=b.new_page(viewport={'width':w,'height':950})
            p.add_init_script('window.print=()=>window.readyToPrint=true')
            p.route('https://**/*',lambda r:r.fulfill(path='node_modules/mathjax/es5/tex-svg.js',content_type='text/javascript') if r.request.url.endswith('es5/tex-svg.js') else r.abort())
            url=(base/('binaryTrees' if tree else 'queue')/'review.html').resolve().as_uri()
            p.goto(url+('#'+key if tree else ''))
            if not tree:
                p.locator('#search').fill(key)
                p.wait_for_function("document.querySelectorAll('.question-card:not([hidden])').length===1")
            card=p.locator('#questionHost article.card' if tree else '#'+key)
            card.wait_for()
            p.evaluate('async()=>{await window.MathJax?.startup?.promise;await document.fonts.ready}')
            card.screenshot(path=out/f'{key}-{w}.png',animations='disabled')
            if key=='Q-0011':
                hint=card.locator('details.hint').first
                hint.locator('summary').click()
                hint.locator('figure').wait_for()
                card.screenshot(path=out/f'{key}-{w}-hint.png',animations='disabled')
                hint.locator('summary').click()
            if tree and w<600:
                card.locator('.bt-mobile-tree button').click()
                card.locator('figure').screenshot(path=out/f'{key}-{w}-svg.png')
            if w==1366:
                if tree:
                    card.locator('button').filter(has_text='בחירה להדפסה').first.click()
                    assert p.evaluate("window.preparePrint('q')")==[key]
                else:
                    p.locator('#print-questions').click()
                    p.wait_for_function('window.readyToPrint')
                p.pdf(path=out/f'{key}.pdf',format='A4',print_background=True)
            print(key,w,flush=True)
            p.close()
    b.close()
(out/'hashes.json').write_text(json.dumps(manifest))
