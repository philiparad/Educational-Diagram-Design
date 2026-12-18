"""Build only the two updated review rows. Never infer independent approval."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, csv, hashlib, re, sys, fitz, os

src,out=map(Path,sys.argv[1:])
out.mkdir(exist_ok=True)
ids=['bt-bagrut-2013-amir','bt-shoham-order-debug']
bank=json.loads(re.search(r'<script[^>]*id="bankData"[^>]*>(.*?)</script>',src.read_text(),re.S)[1])
items={q['id']:q for q in bank['questions'] if q['id'] in ids}
checks=[]
pages={}
errors=[]
def verify(card,q):
    text=card.locator(".bank-prompt-group p,.bank-prompt-group li").all_text_contents()
    body=" ".join(text)
    compact=lambda x:re.sub(r'\s+','',x)
    pos=0
    for word in q['statement'].split():
        pos=compact(body).index(word,pos)+len(word)
    assert q['given_code'] in card.locator('pre code').all_text_contents()
    assert card.locator('figure[data-diagram-id="'+q['id']+'-D1"]').count()==1

with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for k in ids:
        for w in (1366,390,320):
            page=browser.new_page(viewport={'width':w,'height':950},device_scale_factor=1)
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.route('https://**/*',lambda r:r.abort())
            page.goto(src.resolve().as_uri()+'#'+k,wait_until='domcontentloaded')
            card=page.locator('#questionHost article.card')
            card.wait_for(timeout=8000)
            page.evaluate('document.fonts.ready')
            verify(card,items[k])
            assert not card.locator('details.solution').evaluate('d=>d.open')
            assert card.locator('figure '+('svg' if w>600 else '.bt-mobile-tree table')).is_visible()
            overflow=card.evaluate('a=>a.scrollWidth>a.clientWidth+1 || document.documentElement.scrollWidth>innerWidth+1')
            print(k,w,'overflow',overflow,flush=True)
            card.screenshot(path=out/f'{k}-{w}.png',animations='disabled')
            if w<600:
                card.locator('.bt-mobile-tree button').click()
                assert card.locator('figure svg').is_visible()
                card.locator('figure').screenshot(path=out/f'{k}-{w}-diagram.png',animations='disabled')
                card.locator('.bt-mobile-tree button').click()
            card.locator('details.solution summary').click()
            assert card.locator('details.solution .worked-steps').is_visible()
            card.screenshot(path=out/f'{k}-{w}-solution.png',animations='disabled')
            card.locator('details.solution summary').click()
            checks.append(dict(question=k,width=w,overflow=overflow))
            if w==1366:
                card.locator('button').filter(has_text='בחירה להדפסה').first.click()
                for mode in ('q','s'):
                    assert page.evaluate('m=>window.preparePrint(m)',mode)==[k]
                    article=page.locator('#printHost .printQuestion')
                    if mode=='q':verify(article,items[k])
                    else:assert items[k]['solution']['steps'][0] in article.text_content()
                    pdf=out/f'{k}-{mode}.pdf'
                    page.pdf(path=pdf,format='A4',print_background=True)
                    with fitz.open(pdf) as doc:
                        for sheet in doc:
                            assert abs(sheet.rect.width-595)<3 and abs(sheet.rect.height-842)<3 and sheet.get_text().strip()
                        print(k,mode,'A4 pages',len(doc),flush=True)
                        if mode=='q':
                            assert k in doc[0].get_text(), 'Title-only first page'
                            diagram,=[sheet.number+1 for sheet in doc if len(sheet.get_drawings())>0 and
                                      any(t.strip() in ('העץ הראשון','העץ הנתון') for t in sheet.get_text().splitlines())]
                            pages[k]=(len(doc),diagram)
            page.close()
    browser.close()
assert not errors and len(checks)==6
with (out/'decision-log.csv').open('w',encoding='utf-8-sig',newline='') as f:
    writer=csv.writer(f)
    writer.writerow('id question_from question_to solution diagram_in diagram_page desktop_1366 mobile_390 A4 reviewer date notes'.split())
    for k in ids:writer.writerow([k+'-D1',1,pages[k][0],1,'question',pages[k][1]]+['']*6)
links=[]
for k in ids:
    files=sorted(out.glob(k+'-*'))
    links.append('<h2 dir="ltr">'+k+'</h2>'+' '.join('<a href="'+f.name+'">'+f.name[len(k)+1:]+'</a>' for f in files))
(out/'index.html').write_text("""<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><title>סקירת שני עצים</title>
<style>body{font:18px Arial;color:#172844;max-width:920px;margin:5% auto;padding:16px}a{display:inline-block;direction:ltr;padding:12px;color:#154b87;background:#e8f4ff;margin:5px;border-radius:8px}h2{overflow-wrap:anywhere}</style>
<h1>סקירת שתי דוגמאות מעובדות</h1><p>הסקירה העצמאית חסומה עד לתיעוד ההכרעות. ההתאמה למקור לא הוכחה.</p>
<p>בדקו את הכרטיס הסגור והפתוח, את טבלת המסלולים והתרשים בנייד ואת קובצי השאלה והפתרון ב־A4. תעדו הכרעות, שם ותאריך ביומן. ציינו בהערות גם את תוצאת הבדיקה ברוחב 320.</p>
<p>קובץ q הוא השאלה וקובץ s הוא הפתרון. כל PDF מכיל כרטיס אחד ומתחיל בעמוד הראשון.</p><a href="decision-log.csv">יומן החלטות</a>"""+''.join(links)+'</html>')
(out/'manifest.json').write_text(json.dumps(dict(commit=os.getenv('GITHUB_SHA'),independentReview='BLOCKED',sourceMatch='NOT_ESTABLISHED',
    preview=hashlib.sha256(src.read_bytes()).hexdigest(),checks=checks,files={f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in out.iterdir()}),indent=2))
assert not any(c['overflow'] for c in checks)
