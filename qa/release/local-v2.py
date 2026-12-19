"""Local regression only. No dependency installation, remote runs or release approval."""
import argparse
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread

ROOT = Path(__file__).resolve().parents[2]
PINS = {
    'dist/v1.3.0/educational-diagrams.js': 'a7cf5b96adcc97e2ec7724dad935194d0c18956b38411efefb342ff2f2500d48',
    'dist/v2.0.0-alpha.14/educational-diagrams.js': '6a1c584d07aac8a8f503a5bb99b6a235bced94bb9c314f796412f28687a9bb12',
}
# Serve only the public demo inputs. Never serve the checkout or evidence directory.
PUBLIC = """qa/diagram-audit.js index.html studio-classic.html studio-v1.3.0.html examples/integration.html examples/cs-project-starter.html examples/cs-project-starter-v1.3.0.html examples/gallery-style/index.html
examples/gallery-style/gallery.js examples/v2-gallery/index.html examples/math-gallery/index.html
examples/math-gallery/gallery.js examples/visual-studio/index.html examples/visual-studio/studio.js
examples/visual-studio/templates.js src/gallery-assets.js src/diagrams.js src/integration.js
src/visual-foundation.js src/visual-renderer.js src/visual-component.js src/math-gallery.js
src/math-components.js""".split() + list(PINS)
NODE = """
const {chromium}=require('playwright'), launch=chromium.launch.bind(chromium);
chromium.launch=(o={})=>launch({...o, ...(process.env.LOCAL_BROWSER ?
  {executablePath:process.env.LOCAL_BROWSER} : {}),
  args:[...(o.args||[]),'--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
require(process.argv[1]);
"""
STARTER = """
import os,runpy,sys
from playwright.sync_api import BrowserType
launch=BrowserType.launch
if os.environ['LOCAL_BROWSER']:
    BrowserType.launch=lambda self,**kw:launch(self,executable_path=os.environ['LOCAL_BROWSER'],**kw)
sys.argv=sys.argv[1:]
runpy.run_path(sys.argv[0],run_name='__main__')
"""

def digest(path):
    return sha256(path.read_bytes()).hexdigest()

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path, help='New private directory outside the checkout')
    parser.add_argument('--browser', type=Path)
    args = parser.parse_args()
    out = args.output.resolve()
    if not __debug__ or out.is_relative_to(ROOT):
        parser.error('Use normal Python without -O and a directory outside the checkout')
    browser = [str(args.browser.resolve(strict=True))] if args.browser else []
    out.mkdir(mode=0o700, parents=True, exist_ok=False)
    env = dict(os.environ, LOCAL_BROWSER=browser[0] if browser else '', PYTHONOPTIMIZE='',
               NODE_PATH=os.pathsep.join(filter(None, [str(ROOT/'node_modules'), os.getenv('NODE_PATH')])))
    passed = []
    def run(name, *command, cwd=ROOT):
        subprocess.run(command, cwd=cwd, env=env, check=True, timeout=300)
        passed.append(name)

    for path, expected in PINS.items():
        if digest(ROOT/path) != expected:
            raise ValueError('Unexpected distribution: '+path)
    run('build', 'node', 'scripts/build-v2.js', '--check')
    run('core', 'node', 'tests/test.js')
    run('pagination fixtures', 'node', 'tests/gallery-pagination.test.js')
    run('rendered semantics', 'node', '-e', NODE, ROOT/'tests/rendered-semantics.test.js', cwd=out)
    run('starter', sys.executable, '-c', STARTER, 'tests/cs-starter.py', out/'starter')
    with TemporaryDirectory() as tmp:
        work = Path(tmp)
        site = work/'site'
        for path in PUBLIC:
            (site/path).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT/path, site/path)
        shutil.copytree(site, work, dirs_exist_ok=True)
        for name in ('mathjax', 'jsxgraph'):
            dep = Path('node_modules')/name
            shutil.copytree(ROOT/dep, work/dep)
        with ThreadingHTTPServer(('127.0.0.1',8765), partial(Handler,directory=str(site))) as server:
            thread = Thread(target=server.serve_forever)
            thread.start()
            try:
                run('browser', 'node', '-e', NODE, ROOT/'tests/browser.js', cwd=work)
            finally:
                server.shutdown()
                thread.join()
        shutil.copytree(work/'evidence', out/'evidence', dirs_exist_ok=True)
    gallery = out/'gallery'
    run('gallery', sys.executable, 'qa/gallery-review/gallery.py', gallery, *browser)
    review = json.loads((gallery/'review.json').read_bytes())
    counts = [len(review['rows']), sum(len(r['exports']) for r in review['rows']), review['pages']]
    assert counts == [17,26,12], counts
    for name, pdf in [('interactive',out/'evidence/v2-gallery-a4.pdf'),('closed',gallery/'closed.pdf')]:
        run('pagination '+name, 'node', 'qa/check-gallery-pagination.js', pdf, out/name)
        assert json.loads((out/name/'pagination-report.json').read_bytes())['technicalStatus']=='PASS'
    inputs = PUBLIC + ['qa/release/local-v2.py',
        'tests/cs-starter.py','tests/browser.js','qa/gallery-review/gallery.py','qa/gallery-review/models.py']
    result = dict(passed=passed, chromium=review['browser'], gallery=dict(
        examples=counts[0], exportStates=counts[1], pages=counts[2], printPixelHashes=review['printPixelHashes']),
        sha256={p:digest(ROOT/p) for p in sorted(inputs)}, hostedCI='NOT_RUN', release='BLOCKED')
    (out/'local-results.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8')

if __name__ == '__main__':
    main()
