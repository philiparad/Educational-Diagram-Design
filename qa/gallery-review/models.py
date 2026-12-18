"""Independent expected values for this gallery, in document order."""
import json,statistics
from xml.etree import ElementTree as ET
from math import isclose

def check(out,rows):
    def svg(i,state='initial'):
        return ET.parse(out/f'{i:02}-{state}.svg').getroot()
    def values(i):
        return rows[i-1]['steps'][-1][1:]
    def labels(i):
        return [s[0].split(' — ',1)[-1] for s in rows[i-1]['steps']]
    assert values(1)[::2]==['17','8','23','4','12'] and labels(1)[-1]=='השוואה 3 — נמצא'
    assert labels(2)==['4','6','8','10','12']
    assert [(g.get('data-tree-from'),g.get('data-tree-to'),g.get('data-tree-side')) for g in svg(2).iter() if 'data-tree-from' in g.attrib]==[('0','1','L'),('1','2','R'),('0','3','R'),('3','4','L')]
    assert [v for v in values(3) if v.startswith('P =')]==['P = 0.42','P = 0.18','P = 0.4']
    assert values(4)==['12','7','9','∅','next = null','first','second']
    assert labels(5)[1:]==['Insert(40)','Remove() = 10','Head() = 20'] and values(5)==['20','Head','30','40','Tail']
    assert labels(6)[1:]==['Push(40)','Pop() = 40','Peek() = 10'] and values(6)==['10','Top','20','30']
    assert labels(7)[-1]=='Factorial(4) = 24' and values(7)==['∅']
    assert labels(8)[-1]=='101 → q1 — Accepted'
    assert {(g.get('data-transition-from'),g.get('data-transition-to'),json.loads(g.get('data-transition-labels'))[0]) for g in svg(8).iter() if 'data-transition-from' in g.attrib}=={(a,'q'+c,c) for a in ('q0','q1') for c in '01'}
    assert values(9)==['Shape','+ Area(): double','Circle','- radius: double','+ Area(): double','Rectangle','- width: double','- height: double','+ Area(): double']
    assert values(10)==['True','False','Start','Read x','x % 2 == 0','Print Even','Print Odd','End']
    xs=[55,60,65,68,70,75,80,85,90,95]
    ys=[2,3,2.5,4,3.5,5,4.5,6,5.5,7]
    assert values(11)[-1]==f'r = {statistics.correlation(xs,ys):.5f}'
    points=[g for g in svg(11).iter() if 'data-point' in g.attrib]
    for g,x,y in zip(points,xs,ys,strict=True):
        assert isclose(float(g.get('cx')),90+(x-50)*12.2) and isclose(float(g.get('cy')),365-y*325/8)
    bars=[g for g in svg(12).iter() if g.tag.endswith('}rect') and g.get('width')=='72']
    for g,v in zip(bars,[5,12,18,9,6],strict=True):
        assert isclose(float(g.get('height')),285*v/18)
    assert [(g.get('data-next-from'),g.get('data-next-to')) for g in svg(13).iter() if 'data-next-to' in g.attrib]==[('A','C'),('B','C')]
    assert values(14)==['q','2','Head','4','6','Tail','temp','Empty']
    assert values(15)[3:]==['Head()','Remove()','Insert(6)','Head()'] and sum(g.get('data-worksheet-blank')=='true' for g in svg(15).iter())==8
    assert labels(16)[-1]=='Complete: Fib(3) = 2' and sum(g.get('data-phase')=='returned' for g in svg(16,'end').iter())==5
    assert values(17)==['הפתרון מוסתר']
