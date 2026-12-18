"""Supplement the existing certification report. Never promote a technical or visual gate."""
import csv
import hashlib
import io
import json
import os
from pathlib import Path
import shutil
import sys
import zipfile

HERE = Path(__file__).resolve().parent
BASE = '8ca967bd8a981865a4252527310d19a92f4389a6'
SITE = '1650d854a1ce1d8a3b7dbe42cf2ef8fb618361f5'
SOURCE = 'efb78a630740e0a357af98e2ff2793469daffbae478baa4bb8222575ffa526f0'
ARCHIVE = 'e9b7e3237a888596d27173b6107d4d2940065a7abd7604d775d669c0fb5a4776'
MANIFEST = '6c495bd0f26629ac8c727d7f68f7a6510b9d68fee433c3eeea3ef053409bc57d'


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def bind(report, site, content, manifest):
    require(site == SITE, 'website revision')
    require(digest(manifest) == MANIFEST, 'binding manifest')
    spec = json.loads(manifest)
    require(digest(content) == spec['files']['content.csv'], 'content revision')
    rows = list(csv.reader(io.StringIO(content.decode('utf-8-sig')), strict=True))[1:]
    require(len(rows) == len(spec['rows']) == 61, 'coverage')
    records = {r['key']: r for r in report['records']}
    require(len(records) == len(report['records']), 'duplicate inventory key')
    seen = set()
    links = []
    for n, (row, t) in enumerate(zip(rows, spec['rows']), 2):
        ident, kind, title, pages, solution, basis, result, status, visual = row
        require(ident == t['id'] and ident not in seen, 'CSV identity')
        seen.add(ident)
        r = records.get(t['key'])
        require(r and r['sourceSha256'] == SOURCE and r['markupSha256'] == t['markup'], ident + ' fingerprint')
        require([r['bank'], r['questionId'], r['role'], r['diagramId']] ==
                json.loads(t['key']) and r['bank'] == 'binary-tree' and r['diagramId'] == ident, ident + ' identity')
        require([kind, title, pages, solution] == [t['kind'], t['title'], '–'.join(map(str, dict.fromkeys(t['q']))), str(t['s'])], ident + ' context')
        require(status == 'PASS' and visual == 'BLOCKED' and basis.strip() and result.strip(), ident + ' scope')
        links.append((r, dict(csvRow=n, kind=kind, basis=basis, result=result, content=status,
                              questionPages=t['q'], solutionPage=t['s'], diagramPage=t['page'])))
    for record, evidence in links:
        record['contentEvidence'] = evidence
    report['contentGate'] = dict(evidenceCommit=BASE, websiteCommit=site, run='50230793209',
                                 artifact='17200147213', archiveSha256=ARCHIVE, csvSha256=digest(content),
                                 manifestSha256=MANIFEST, linked=len(links), status='PASS',
                                 scope='BT61 content only', independentVisual='BLOCKED')
    report['releaseStatus'] = 'BLOCKED'
    return spec


def prepare(z, out, spec):
    import pymupdf as pdf
    out.mkdir(parents=True, exist_ok=True)
    (out / 'views').mkdir(exist_ok=True)
    for name in ('index.html', 'decision-log.csv', 'content.csv'):
        shutil.copyfile(HERE / name, out / name)
    docs = {}
    for mode, src in [('question', 'preview/binary-tree-questions.pdf'), ('solution', 'print/binary-tree/solutions/native.pdf')]:
        dest = out / (mode + '.pdf')
        dest.write_bytes(z.read(src))
        docs[mode] = pdf.open(dest)
    for prefix, profile in [('', 'desktop'), ('mobile/', 'mobile')]:
        images = json.loads(z.read(prefix + 'binary-tree.json'))['visualEvidence']
        for t in spec['rows']:
            i = t['index']
            image = images[i]
            require(image['diagramId'] == t['id'], 'capture identity')
            (out / f'views/{i}-{profile}.png').write_bytes(z.read(prefix + image['path']))
    for t in spec['rows']:
        require(1 <= t['q'][0] <= t['q'][1] <= len(docs['question']) and 1 <= t['s'] <= len(docs['solution']), 'PDF range')
        page = docs[json.loads(t['key'])[2]][t['page'] - 1]
        box = pdf.Rect(t['box'])
        clip = pdf.Rect(29, box.y0 - 31, 566, min(page.rect.height, box.y1 + 38))
        page.get_pixmap(matrix=pdf.Matrix(2, 2), clip=clip).save(out / f"views/{t['index']}-a4.png")
    for name, sha in spec['files'].items():
        require(digest((out / name).read_bytes()) == sha, 'asset mismatch ' + name)


if __name__ == '__main__':
    archive, output = map(Path, sys.argv[1:3])
    require(digest(archive.read_bytes()) == ARCHIVE, 'wrong inventory archive')
    with zipfile.ZipFile(archive) as z:
        report = json.loads(z.read('certification.json'))
        spec = bind(report, z.read('website-commit.txt').decode().strip(),
                    (HERE / 'content.csv').read_bytes(), (HERE / 'bindings.json').read_bytes())
        report['checkerCommit'] = os.environ.get('GITHUB_SHA')
        prepare(z, output / 'pack', spec)
        (output / 'certification.json').write_text(json.dumps(report, ensure_ascii=False, indent=2))
        print(report['contentGate'])
