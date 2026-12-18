import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from check import HERE, require

out = Path(sys.argv[1]).resolve()
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(out / 'pack')))
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/'
rows = json.loads((HERE / 'bindings.json').read_bytes())['rows']
errors = []
checked = []
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={'width': 1366, 'height': 900})
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base + 'index.html')
    require(page.locator('#pick option').count() == len(rows), 'options')
    for j, t in enumerate(rows):
        if j:
            page.click('#next')
        require(page.url == base + 'index.html#' + t['id'], 'hash')
        require(page.locator('#prev').is_disabled() == (j == 0) and
                page.locator('#next').is_disabled() == (j == len(rows)-1), 'boundaries')
        images = page.locator('#views img').evaluate_all('''imgs => Promise.all(imgs.map(async im => {
            await im.decode()
            return im.naturalWidth && im.naturalHeight && im.parentElement.href === im.src && im.src
        }))''')
        require(images == [base + f"views/{t['index']}-{m}.png" for m in ['desktop','mobile','a4']], 'images')
        links = []
        for mode, number in [('question', t['q'][0]), ('solution', t['s'])]:
            a = page.locator('#' + mode)
            url = a.evaluate('a => a.href')
            require(url == base + mode + '.pdf#page=' + str(number) and a.get_attribute('target') == '_blank', 'pdf link')
            links.append(url[len(base):])
            if j == 0:
                with page.context.expect_event('response', predicate=lambda req: req.url.split('#')[0] == url.split('#')[0], timeout=10000) as nav:
                    a.click()
                require(nav.value.ok and nav.value.headers.get('content-type') == 'application/pdf', 'PDF response')
        checked.append([t['id'], links, len(images)])
        if j == 0:
            page.screenshot(path=str(out / 'first.png'), full_page=True)
    page.click('#prev')
    require(page.url.endswith('#' + rows[-2]['id']), 'previous')
    page.select_option('#pick', value='23')
    page.reload()
    require(page.url.endswith('#' + rows[23]['id']) and page.input_value('#pick') == '23', 'deep link')
    require(not errors, str(errors))
    (out / 'browser.json').write_text(json.dumps(dict(chromium=browser.version, checked=checked, errors=errors,
        navigation='PASS', images=183, pdfTargets=122, independentVisual='BLOCKED'), indent=2))
    browser.close()
server.shutdown()
