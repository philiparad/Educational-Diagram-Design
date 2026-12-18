"""Capture only cards missing figure screenshots in the pinned Classes inventory."""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from zipfile import ZipFile

from playwright.sync_api import sync_playwright
from check import require, digest, SITE

archive = Path('classes.zip')
require(digest(archive.read_bytes()) == '72005b271f3f434112d6e048f48e8644eaa01e80e1b812d785b979b7d55c1f19', 'Classes archive')
with ZipFile(archive) as z:
    prior = json.loads(z.read('report.json'))
root = Path('website-source')
source = root / prior['studentPath']
require(digest(source.read_bytes()) == prior['sourceSha256'], 'student page revision')
ids = [r['id'] for r in prior['profiles'][0]['records'] if not r['figures']]
require(len(ids) == len(set(ids)) == 74 and not prior['errors'], 'card coverage')
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/'
out = Path('cards')
out.mkdir(exist_ok=True)
rows = []
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for profile in prior['profiles']:
        width = profile['width']
        require([r['id'] for r in profile['records'] if not r['figures']] == ids, 'profile drift')
        page = browser.new_page(viewport={'width': width, 'height': 900}, device_scale_factor=1)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.route('**/*', lambda route: route.continue_() if route.request.url.startswith((base, 'data:', 'blob:')) else route.abort())
        page.goto(base + prior['studentPath'], wait_until='domcontentloaded')
        page.locator('#host article[data-id]').first.wait_for()
        for ident in ids:
            page.evaluate('id=>location.hash=id', ident)
            card = page.locator('#host article[data-id=' + json.dumps(ident) + ']')
            card.wait_for()
            card.locator('details.solution').evaluate('e=>e.open=true')
            page.evaluate('()=>document.fonts.ready')
            info = card.evaluate('''e=>{
                const r=e.getBoundingClientRect()
                return {id:e.dataset.id, width:r.width, height:r.height,
                    open:e.querySelector('details.solution').open,
                    overflow:document.documentElement.scrollWidth>innerWidth+1 || e.scrollWidth>e.clientWidth+1,
                    figures:[...e.querySelectorAll('figure')].filter(f=>f.offsetWidth&&f.offsetHeight).length}
            }''')
            name = f'{width}/{ident}.png'
            data = card.screenshot(path=out/name, animations='disabled')
            if info['id'] != ident or info['figures'] or info['overflow'] or not info['open']:
                errors.append([width, ident, info])
            rows.append(dict(info, viewport=width, file=name, sha256=digest(data)))
        page.close()
    browser.close()
server.shutdown()
(out/'cards.json').write_text(json.dumps(dict(site=SITE, source=prior['sourceSha256'], rows=rows,
    errors=errors, independentReview='BLOCKED'), indent=2))
require(len(rows) == 222 and not errors, str(errors))
