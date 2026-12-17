import importlib.util, pathlib, unittest, xml.etree.ElementTree as ET
base=pathlib.Path(__file__).resolve().parents[1]
def module(name,file):
    s=importlib.util.spec_from_file_location(name,base/file);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
m=module('migration','qa/review-source-migration.py')
t=module('tree','qa/reference-models/check-tree-source-constraints.py')
class Tests(unittest.TestCase):
    def test_cosmetic_vs_semantic(self):
        a='<svg><text x="1" y="2" fill="red">A</text><line x1="1" y1="2" x2="3" y2="4"/></svg>'
        b=a.replace('red','blue').replace('<svg>','<svg data-edd-style="gallery">')
        self.assertEqual(m.svg_model(a),m.svg_model(b))
        self.assertNotEqual(m.svg_model(a),m.svg_model(b.replace('>A<','>B<')))
        self.assertNotEqual(m.svg_model(a),m.svg_model(b.replace('x2="3"','x2="7"')))
        with self.assertRaises(ValueError):m.svg_model(a.replace('<text','<text data-gg-artboard="true"'))
    def test_fifo_geometry(self):
        s='<svg><text x="5" y="10">head</text><text x="25" y="10">rear</text><rect class="dd-focus" x="0" y="15" width="10" height="10"/><text class="dd-value" x="5" y="20">4</text><rect class="dd-cell" x="20" y="15" width="10" height="10"/><text class="dd-value" x="25" y="20">7</text></svg>'
        self.assertEqual(m.rows(ET.fromstring(s)),[['4','7']])
        with self.assertRaises(ValueError):m.rows(ET.fromstring(s.replace('>head<','>rear<',1)))
        self.assertNotEqual(m.rows(ET.fromstring(s.replace('>4<','>9<'))),[['4','7']])
    def test_tree_transform(self):
        tree=('1',('2',None,None),None)
        self.assertEqual(t.transform(tree,'sibling'),('1',('2',None,None),('1',None,None)))
        self.assertEqual(t.transform(tree,'mirror'),('1',None,('2',None,None)))
        self.assertEqual(t.transform(tree,'delete'),('2',None,None))
    def test_pinned_source(self):
        with self.assertRaises(ValueError):m.classes('wrong','wrong')
        with self.assertRaises(ValueError):t.run('wrong',{})
if __name__=='__main__':unittest.main()
