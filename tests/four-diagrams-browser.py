"""Local Chromium candidate QA, Python Playwright; no remote dependencies."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import subprocess, re, json, io, os
from playwright.sync_api import sync_playwright
import fitz
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
os.chdir(ROOT)
OUT=ROOT/"evidence-four-diagrams"
OUT.mkdir(exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(("127.0.0.1",0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_port}"
kinds=["sequence","layers","heatmap","data-flow"]
count=0
def checked(condition, reason):
    global count
    assert condition,reason
    count+=1
def normalized(data):
    return re.sub(r"edd-v2-\d+","edd-v2-id",data)
def snapshots(page):
    return page.locator("edu-visual").evaluate_all("(els)=>els.map(e=>({type:e.getAttribute('type'),svg:e.exportSVG()}))")
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    page=browser.new_page(viewport={"width":1366,"height":900})
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    url=base+"/examples/v2-gallery/index.html"
    original=subprocess.check_output(["git","show","9befe54b23e13a01a75750442edcb5a38eb326a3:examples/v2-gallery/index.html"],cwd=ROOT)
    page.route(url,lambda route:route.fulfill(body=original,content_type="text/html; charset=utf-8"))
    page.goto(url)
    page.locator('edu-visual[data-ready="true"]').last.wait_for()
    before=snapshots(page)
    checked(len(before)==17,"Original gallery count")
    page.unroute(url)
    page.reload()
    page.locator('edu-visual[data-ready="true"]').last.wait_for()
    after=snapshots(page)
    checked(len(after)==21,"New gallery count")
    for a,b in zip(before,after[:17]):
        checked(a["type"]==b["type"] and normalized(a["svg"])==normalized(b["svg"]),f"Existing SVG changed: {a['type']}")
    for width in [320,390,768,1366]:
        page.set_viewport_size({"width":width,"height":900})
        checked(page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"),f"Page horizontal overflow {width}")
        for kind in kinds:
            el=page.locator(f'edu-visual[type="{kind}"]')
            checked(el.get_attribute("data-ready")=="true",f"{kind} render {width}")
            checked(el.evaluate("""e=>{let s=e.shadowRoot.querySelector('svg'),v=s.viewBox.baseVal;return [...s.querySelectorAll('text')].every(t=>{const b=t.getBBox();return b.x>=-1&&b.y>=-1&&b.x+b.width<=v.width+1&&b.y+b.height<=v.height+1})}"""),f"{kind} text bounds {width}")
            checked(el.evaluate("e=>e.shadowRoot.querySelector('.viewport').scrollWidth<=e.shadowRoot.querySelector('.viewport').clientWidth+1"),f"{kind} fit overflow {width}")
            if kind in ["sequence","layers"]:
                buttons=el.locator(".controls button")
                while buttons.nth(1).is_enabled(): buttons.nth(1).click()
                expected=4 if kind=="sequence" else 3
                attr="data-message-index" if kind=="sequence" else "data-layer-index"
                checked(el.locator(f'[{attr}]').count()==expected,f"{kind} final count")
                checked(el.evaluate("""e=>{let s=e.shadowRoot.querySelector('svg'),v=s.viewBox.baseVal;return [...s.querySelectorAll('text')].every(t=>{const b=t.getBBox();return b.x>=-1&&b.y>=-1&&b.x+b.width<=v.width+1&&b.y+b.height<=v.height+1})}"""),f"{kind} last step text bounds")
            if width==1366:
                el.locator("svg").screenshot(path=OUT/f"{kind}.png")
                checked(el.evaluate("e=>e.exportSVG().includes('data-semantic-kind')"),f"{kind} SVG export")
                checked(el.evaluate("e=>e.exportHTML().includes('data-semantic-kind')"),f"{kind} HTML export")
                checked(el.evaluate("async e=>(await e.exportPNG()).size>100"),f"{kind} PNG export")
                if kind in ["sequence","layers"]:
                    buttons.nth(2).click()
                    checked(el.locator(f'[{attr}]').count()==1,f"{kind} reset")
                    while buttons.nth(1).is_enabled(): buttons.nth(1).click()
    # Actual A4 output including every final example; print hides all controls.
    page.emulate_media(media="print")
    for kind in kinds:
        el=page.locator(f'edu-visual[type="{kind}"]')
        checked(not el.locator(".controls").is_visible(),f"{kind} print controls")
    page.pdf(path=OUT/"gallery-a4.pdf",prefer_css_page_size=True)
    pdf=fitz.open(OUT/"gallery-a4.pdf")
    for n,p in enumerate(pdf):
        checked(abs(p.rect.width-595.28)<2 and abs(p.rect.height-841.89)<2,f"A4 page {n+1}")
        pix=p.get_pixmap(matrix=fitz.Matrix(.8,.8),alpha=False)
        im=Image.frombytes("RGB",[pix.width,pix.height],pix.samples)
        im.save(OUT/("print-%02d.png"%(n+1)))
    print_pages=len(pdf)
    page.emulate_media(media="screen")
    # Studio entry point and each new template, including editable native model and embed.
    page.goto(base+"/examples/visual-studio/index.html")
    for kind in kinds:
        page.locator("#search").fill(kind)
        page.locator("#templates button").click()
        el=page.locator("#preview edu-visual")
        checked(el.get_attribute("data-ready")=="true",kind+" studio")
        checked(el.get_attribute("type")==kind,kind+" selected")
        checked("alpha.16" in page.locator("#embed").input_value(),kind+" pin")
        checked(not page.locator("#svg").is_disabled(),kind+" export enabled")
    checked(not errors,errors)
    browser.close()
server.shutdown()
# Collage of four actual renderings at readable width.
images=[]
for kind in kinds:
    im=Image.open(OUT/f"{kind}.png").convert("RGB")
    width=760
    im.thumbnail((width,680))
    images.append(im)
sheet=Image.new("RGB",(1520,1400),"white")
for i,im in enumerate(images): sheet.paste(im,((i%2)*760+(760-im.width)//2,(i//2)*700+10))
sheet.save(OUT/"four-diagrams.png")
(OUT/"results.json").write_text(json.dumps({"assertions":count,"original_exact":17,"new_diagrams":4,"A4_pages":print_pages,"page_errors":errors,"widths":[320,390,768,1366]},indent=2))
print("PASS",count,"assertions;",print_pages,"A4 pages; 17 unchanged SVGs")

