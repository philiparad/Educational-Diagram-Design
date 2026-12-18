from pathlib import Path
import json, re, hashlib
here = Path(__file__).resolve().parent
spec = json.loads((here/'inputs.json').read_text())
a, b = 'bt-bagrut-2013-amir', 'bt-shoham-order-debug'
def input_text(k):
    t=spec[k]['tree']
    if k==a:
        return (f"דוגמה מעובדת. שורש העץ הוא {t['']}. בנו השמאלי הוא עלה שערכו {t['L']}, "
                f"ובנו הימני הוא צומת שערכו {t['R']}. לצומת זה שני עלים, "
                f"{t['RL']} משמאל ו־{t['RR']} מימין. אין בעץ צמתים נוספים. "
                f"עקבו אחר הפעולה Amir כאשר הערך ההתחלתי של x הוא {spec[a]['x']}. "
                "רשמו את ערכי העלים משמאל לימין לאחר הקריאה והסבירו מה משתנה ומה נשמר.")
    u=spec[k]['second']
    return (f"דוגמה מעובדת. שורש העץ הראשון הוא {t['']}. בנו השמאלי הוא צומת שערכו {t['L']}, "
            f"ובנו הימני הוא עלה שערכו {t['R']}. לצומת שערכו {t['L']} יש בן יחיד, "
            f"עלה שמאלי שערכו {t['LL']}. שורש העץ השני הוא {u['']}, ולו בן יחיד, "
            f"עלה שמאלי שערכו {u['L']}. אין בשני העצים צמתים נוספים. "
            "הפעולה ReplaceFromParent אמורה להחליף בעץ הראשון את העלה הראשון בסריקה תחילית "
            "שערכו שווה לערך שורש העץ השני. במקומו יש לחבר את העץ השני כולו. "
            "א. איזה עלה יוחלף בפועל? ב. איזה עלה צריך להחליף לפי הדרישה? "
            "ג. תקנו את הפעולה כך שתטפל גם במקרה שבו השורש עצמו הוא עלה מתאים.")

approved = {'bt-bagrut-2013-amir': '58691d3426a8ef9ff788e53722ad763d2a378f2d5d3859f2c65ee25a2360bfcc', 'bt-shoham-order-debug': '383da59a95c196297ede85c183442ba0cc48f5e525a8874d36360f22ce3328c9'}

def apply(html):
    """Patch just the two statements and their separately rendered reading groups."""
    assert spec['status']=='APPROVED_DEVELOPMENT_ONLY'
    assert spec['sourceMatch']=='NOT_ESTABLISHED' and spec['independentReview']=='BLOCKED'
    body=re.search(r'<script[^>]*id="bankData"[^>]*>(.*?)</script>',html,re.S)[1]
    items={q['id']:q for q in json.loads(body)['questions'] if q['id'] in (a,b)}
    reading=json.JSONDecoder().raw_decode(html.split('const BANK_READING=',1)[1])[0]
    def encode(obj):
        return json.dumps(obj,ensure_ascii=False,separators=(',',':'))
    def replace(text,old,new):
        if text.count(old)!=1:
            raise ValueError('Ambiguous prompt')
        return text.replace(old,new)
    for k in (a,b):
        statement=input_text(k)
        if hashlib.sha256(statement.encode()).hexdigest()!=approved[k]:
            raise ValueError('Wording changed after 391fb039')
        setup,task=statement.split(' עקבו' if k==a else ' הפעולה',1)
        if k==a:
            tasks=('עקבו'+task).replace('. רשמו','.\nרשמו').splitlines()
        else:
            tasks=re.split(r' (?=[אבג]\. )','הפעולה'+task)
        assert len(tasks)==(2 if k==a else 4)
        before=reading[k]
        after=dict(before,setup=[setup],tasks=[['מה לבצע',tasks,False]])
        assert ' '.join([setup,*tasks])==statement
        html=replace(html,'"statement": '+encode(items[k]['statement']),'"statement": '+encode(statement))
        html=replace(html,encode(k)+':'+encode(before),encode(k)+':'+encode(after))
    # On a sheet headed by the bank title Chromium otherwise moves the
    # whole oversized first card to a new page and leaves the title alone.
    style = """<style media="print">
#printHost article.printQuestion:first-of-type:has(figure[data-diagram-id="bt-shoham-order-debug-D1"]) {
    break-inside: auto;
}
#printHost article.printQuestion:has(figure[data-diagram-id="bt-shoham-order-debug-D1"]) .bank-prompt-group {
    break-inside: avoid-page;
}
</style>"""
    return replace(html,'</head>',style+'</head>')
