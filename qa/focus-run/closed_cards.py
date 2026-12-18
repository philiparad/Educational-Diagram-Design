"""Read-only screen regression. No screenshots or changes to the site."""
import hashlib, json, sys, zipfile
from pathlib import Path
import os, runpy
from playwright.sync_api import sync_playwright

source, archive, output = map(Path,sys.argv[1:])
def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

assert digest(archive)=='72005b271f3f434112d6e048f48e8644eaa01e80e1b812d785b979b7d55c1f19'
with zipfile.ZipFile(archive) as z:
    prior=json.loads(z.read('report.json'))
assert digest(source)==prior['sourceSha256']
preview=source
if os.getenv('EDD_PREVIEW_ROOT'):
    rel='Classes_and_Objects/Classes_And_Objects_Questions_Bank.html'
    preview=Path(os.environ['EDD_PREVIEW_ROOT'])/'computers'/rel
    build=runpy.run_path(str(Path(__file__).resolve().parents[1]/'build-bank-preview.py'))
    assert preview.read_bytes()==build['render'](rel,source.read_bytes())
rows=[]
errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for profile in prior['profiles']:
        width=profile['width']
        page=browser.new_page(viewport=dict(width=width,height=900))
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('https://**/*',lambda r:r.abort())
        page.goto(preview.resolve().as_uri(),wait_until='domcontentloaded')
        page.wait_for_selector('#host article[data-id]')
        ids=[r['id'] for r in profile['records']]
        assert len(set(ids))==len(ids)==314
        for record in profile['records']:
            ident=record['id']
            page.evaluate('id=>location.hash=id',ident)
            card=page.locator('#host article[data-id="'+ident+'"]')
            state=card.evaluate("""a=>{
                const sol=a.querySelector('details.solution');
                const body=sol.querySelector(':scope > :not(summary)');
                const visible=e=>e.checkVisibility({visibilityProperty:true,opacityProperty:true});
                // Chromium retains layout boxes under content-visibility:hidden.
                const hidden=()=>!visible(body) &&
                    getComputedStyle(sol,'::details-content').contentVisibility==='hidden';
                const height=sol.offsetHeight;
                const closed=visible(a)&&visible(sol.querySelector('summary'))&&!sol.open&&hidden()
                    && !a.querySelector('details[open]');
                sol.querySelector('summary').click();
                const opened=sol.open&&visible(body)&&sol.offsetHeight>height&&body.textContent.trim().length>0;
                sol.querySelector('summary').click();
                return {closed,opened,reclosed:!sol.open&&hidden()&&sol.offsetHeight===height};
            }""")
            rows.append(dict(id=ident,width=width,noFigure=not record['figures'],**state))
        page.close()
    browser.close()
output.write_text(json.dumps(dict(source=digest(source),tested=digest(preview),errors=errors,rows=rows,independentReview='BLOCKED'),indent=1))
bad=[r for r in rows if not (r['closed'] and r['opened'] and r['reclosed'])]
print(len(rows),len(bad),bad[:3],errors[:3])
assert len(rows)==942 and sum(r['noFigure'] for r in rows)==222 and not errors and not bad
