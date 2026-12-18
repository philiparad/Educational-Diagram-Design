"""Inspect cues in the question only, including input focus, paths and empty owners."""
import re
from xml.etree import ElementTree as ET
from extract import check, extract

# Each note compares a possible visual cue with what the question explicitly supplies.
notes = {
  1:'Head() is the first explicit action. The focus shows the input head, not subsequent returns.',
  2:'Initial head is removed by line one. The diagram does not animate the rotation or mark the inserted item.',
  3:'Source and destination are named in the transfer prompt. No missing queue operation is filled.',
  4:'Initial q and empty temp are visible. The before-restoration state must still be derived.',
  5:'Rotation arrow repeats the specified move from head to rear. No implementation is selected.',
  11:'An empty copy queue suggests an allocation choice. The task requires a new copy but does not prescribe this starting representation.',
  18:'A first occurrence coincides with the head. The last matching element and distance are not selected.',
  21:'The second comparison already appears with its outcome in the question.',
  28:'All positions numbered equally. The middle position is not singled out. Example output is supplied in the prompt.',
  30:'The input head is highlighted, not the requested second element.',
  34:'Highlighted first element equals x. Together with the immediate return in the code this draws attention to the exact failing iteration.',
  58:'The target 2 is not highlighted. The task already supplies true for this example.',
  61:'The pointer diagram supplies the internal links and endpoint placement. It may scaffold the requested constant-time implementation.',
  82:'Nested references show input structure only. The average values are not calculated in the figure.',
  100:'Empty help, val and m are explicit input conditions. No recursion depth or return is supplied.'
}


def cues(k,svg):
    root=ET.fromstring(svg)
    texts=[''.join(e.itertext()) for e in root.findall('{*}text')]
    paths=[e.get('d') for e in root.findall('{*}path')]
    focus=[(e.get('x'),e.get('y')) for e in root.findall('{*}rect') if e.get('class')=='dd-focus']
    n=int(k[2:])
    if n==61:
        kind='endpoint links'
    elif n==82:
        check(len(paths)==2 and texts.count("q1")==texts.count("q2")==2,"nested references")
        kind="nested queues"
    elif n==5:
        kind='specified rotation'
    elif '?' in ' '.join(texts):
        check(texts[-1].endswith('?') and len(paths)==2,'unexpected trace cue')
        kind='trace with unresolved result'
    elif paths:
        check(len(paths)==6 and 'הפעולה הנדרשת' in texts,'unexpected mapping')
        kind='two inputs to unspecified operation'
    else:
        kind='static input'
    check(not re.search(r'\b(true|false|return)\b',' '.join(texts),re.I),'literal result')
    return dict(id=k,pattern=kind,focus=focus,paths=paths,labels=texts,
                assessment='REVIEW' if n in (11,34,61) else 'NO_ADDITIONAL_CUE_IDENTIFIED',
                note=notes.get(n,{'static input':'Only the input values, row structure and endpoints are indicated.',
                                  'trace with unresolved result':'No executed steps, branch decisions or return values in the trace.',
                                  'two inputs to unspecified operation':'Arrows converge on a generic task box, without output order or transfer sequence.'}.get(kind)),
                independentReview='BLOCKED')
