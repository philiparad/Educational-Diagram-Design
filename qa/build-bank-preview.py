"""Stage development banks in a fresh directory, never inside the site."""
from hashlib import sha256
import json
from pathlib import Path
import runpy
import sys

queue = runpy.run_path(str(Path(__file__).with_name('queue-preview.py')))
focus = runpy.run_path(str(Path(__file__).parent / 'release' / 'focus.py'))
repairs = runpy.run_path(str(Path(__file__).parent/'release'/'repairs'/'overlay.py'))
classes_path='Classes_and_Objects/Classes_And_Objects_Questions_Bank.html'
banks = {
    'binaryTrees/Binary_Tree_Bank.html': 'efb78a630740e0a357af98e2ff2793469daffbae478baa4bb8222575ffa526f0',
    'recursion/Recursion_Bank.html': '0c1b4a274bcfec7f64f50c875279a6c4de38591fef924b2354f3e154347dd3e8',
    'queue/Queue_Questions_Bank.html': 'ef0a946fec5ac5aa311b2771d78cdb8a0ed6a619ab8034369cdb944b6c950fae',
}

# Keep the preceding task (including the last list item) with the citation.
citation = """
#printHost .printQuestion > p.small:last-child {
    break-before: avoid-page;
    break-inside: avoid-page;
}
#printHost .printQuestion > :has(+ p.small:last-child) {
    break-after: avoid-page;
    widows: 3;
}
#printHost .printQuestion > :has(+ p.small:last-child) > :last-child {
    break-after: avoid-page;
    break-inside: avoid-page;
}
"""
# Keep complete branches with the closing braces of Main without truncating code.
solution = """
body.print-solutions #Q-0095 pre.code-block,
body.print-solutions #Q-0095 pre.code-block code {
    widows: 10;
    orphans: 5;
}
"""


# Keep complete signed rows and coordinate runs in one bidi isolate.
# The generic paragraph formatter starts at the first digit, losing the opener.
matrix_caption = r"""
  if(model.kind==='matrix'){
    const group=/(?:\[-?\d+(?:,-?\d+)+\]|\(\d+,\d+\))(?:, (?:\[-?\d+(?:,-?\d+)+\]|\(\d+,\d+\)))*|\d+(?:,\d+)+(?:; \d+(?:,\d+)+)*/g;
    let pos=0;
    for(const match of text.matchAll(group)){
      const run=document.createElement('bdi');
      run.dir='ltr';
      run.textContent=match[0];
      desc.append(text.slice(pos,match.index),run);
      pos=match.index+match[0].length;
    }
    desc.append(text.slice(pos));
    return desc;
  }
"""


def tree_preview(text):
    adapted = runpy.run_path(str(Path(__file__).parent / 'release' / 'two-trees' / 'adapt.py'))
    return adapted['apply'](focus['wrap_tree'](text))


def render(name,raw,focused=False):
    pin=(banks.get(name) if name!=classes_path else '9bcd918ff5207206b6c455c42dff27a4d6589cd1b7ca95e5aeab3f5bb1988bac')
    if sha256(raw).hexdigest()!=pin:
        raise ValueError('Unexpected source '+name)
    text=raw.decode()
    if name==classes_path:
        return repairs['classes'](text).encode()
    is_queue=name.startswith('queue/')
    if is_queue:
        text=repairs['queue'](focus['queue_cards'](queue['baseline'](text)) if focused else queue['preview'](text))
    elif name.startswith('binaryTrees/'):
        text=repairs['trees'](tree_preview(text))
    elif name.startswith('recursion/'):
        anchor = '  const at=call?text.indexOf(call):-1;'
        text = repairs['recursion'](queue['replace'](text,anchor,matrix_caption+anchor,1))
    style='<style media="print">'+(solution if is_queue else citation)+'</style>'
    return queue['replace'](text,'</head>',style+'</head>',1).encode()


def build(site, output):
    if output == site or site in output.parents:
        raise ValueError('Development output must be outside the website')
    output.mkdir(parents=True, exist_ok=False)
    hashes = {}
    names=list(banks)
    if (site/'computers'/classes_path).is_file():
        names.append(classes_path)
    for name in names:
        path=Path('computers')/name
        raw=(site/path).read_bytes()
        pin=sha256(raw).hexdigest()
        result=render(name,raw)
        (output / path).parent.mkdir(parents=True)
        (output / path).write_bytes(result)
        hashes[name] = dict(input=pin, preview=sha256(result).hexdigest())
    (output / 'manifest.json').write_text(json.dumps(hashes, indent=2))


if __name__ == '__main__':
    build(*[Path(x).resolve() for x in sys.argv[1:]])
