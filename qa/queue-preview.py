"""Build a development copy only. Reject changed source and pre-existing destinations."""
import json
import pathlib
import re
import runpy
import sys

root = pathlib.Path(__file__).parent
review = runpy.run_path(str(root / 'review-source-migration.py'))


def replace(text, old, new, count):
    if text.count(old) != count:
        raise ValueError('Unexpected occurrence count for ' + old)
    return text.replace(old, new)


def baseline(source):
    refs = json.loads((root / 'reference-models/queue-source-rows.json').read_text())
    if review['sha'](source) != refs['sourceSha256']:
        raise ValueError('Queue input revision changed')
    # Caption, SVG title/aria, visible rows, mobile rows and search metadata.
    result = replace(source, '3 code lines', 'שלוש שורות קוד', 6)
    result = replace(result, 'מצב התורים לאחר ההעברה ולפני השחזור.',
                     'מצב התורים לפני תחילת ההעברה.', 5)
    result = replace(result, 'q: []; temp: [2, 9, 5]', 'q: [2, 9, 5]; temp: []', 3)
    result = replace(result, 'qריקtempראשסוף295', 'tempריקqראשסוף295', 1)
    start = result.index('<figure', result.index('id="Q-0004" tabindex'))
    end = result.index('</figure>', start)
    figure = result[start:end]
    for name in ('q', 'temp'):
        if figure.count('>' + name + '<') != 2:
            raise ValueError('Queue label missing')
    figure = re.sub(r'>(q|temp)<', lambda m: '>temp<' if m[1] == 'q' else '>q<', figure)
    result = result[:start] + figure + result[end:]
    return result

def historical_preview(source):
    result = baseline(source)
    refs = json.loads((root / 'reference-models/queue-source-rows.json').read_text())
    # Check all 88 diagrams again with unchanged FIFO values and new initial ownership.
    refs['sourceSha256'] = review['sha'](result)
    ref = next(r for r in refs['references'] if r['id'] == 'Q-0004')
    ref.update(emptyRow='temp', nonemptyRow='q')
    report = review['queue'](result, refs)
    if any(r['status'] not in ('ROW_MATCH', 'LINK_MATCH') for r in report['records']):
        raise ValueError(report['counts'])
    return result


def preview(source):
    focus = runpy.run_path(str(root / 'release' / 'focus.py'))
    return focus['queue_cards'](historical_preview(source))


if __name__ == '__main__':
    with pathlib.Path(sys.argv[2]).open('x', encoding='utf-8') as out:
        out.write(preview(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')))
