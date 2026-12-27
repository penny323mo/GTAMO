"""Run with the pinned GIS environment. No network or secrets."""
import importlib.util
import sys
from pathlib import Path
import unittest
from shapely import Polygon

GIS=Path(__file__).resolve().parents[1]/'tools/gis'
sys.path.insert(0,str(GIS))
spec=importlib.util.spec_from_file_location('audit',GIS/'landmark-inventory.py')
audit=importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)

class Inventory(unittest.TestCase):
    def test_homonyms_transit_stops_and_former_names(self):
        for other in ('永利大廈','葡京變電站','金銀島中心','葡京找換','永利軒 Veng Lei Inn'):
            self.assertIsNone(audit.KEYWORDS.search(other))
        self.assertTrue(audit.KEYWORDS.search('YOHO金銀島酒店'))
        self.assertEqual(audit.classes({'highway':'bus_stop','name':'葡京酒店'}),['transitStop'])
        self.assertIn('former',audit.classes({'old_name:zh':'舊址'}))
        self.assertIn('heritage',audit.classes({'historic':'fort'}))
        self.assertIn('shopping',audit.classes({'shop':'mall'}))

    def test_multiple_matches_keep_ids_but_never_snap_across_the_street(self):
        polygons=[Polygon([(0,0),(7,0),(7,5),(0,5)]),Polygon([(4,0),(9,0),(9,5),(4,5)])]
        nodes=[dict(osmType='node',coordinate=dict(x=x,z=2)) for x in (0,5,9.001)]
        matches=audit.join(nodes,[],polygons,[111,112])
        self.assertEqual(nodes[0]['buildingIds'],[111])
        self.assertEqual(nodes[1]['buildingIds'],[111,112])
        self.assertEqual(nodes[2]['buildingIds'],[])
        self.assertEqual(len(matches[111]),2)

    def test_inner_boundaries_are_reported_separately_from_site_members(self):
        rel={'buildingMembers':[{'id':1,'role':'outer'},{'id':2,'role':'inner'},{'id':3,'role':''}]}
        matches=audit.join([], [rel], [],[])
        self.assertEqual(rel['buildingIds'],[1,3])
        self.assertNotIn(2,matches)
        self.assertEqual([r['id'] for r in rel['buildingMembers']],[1,2,3])

    def test_large_area_contains_one_building_and_grazes_the_next(self):
        p={'osmType':'way','closed':True,'outlineXZ':[[0,0],[6,0],[6,8],[0,8],[0,0]]}
        shapes=[Polygon([(1,1),(4,1),(4,4),(1,4)]),Polygon([(5,1),(9,1),(9,4),(5,4)])]
        audit.join([p],[],shapes,[11,12])
        self.assertEqual(p['buildingIds'],[11])
        self.assertEqual(p['association'],'coversHalfOfFootprint')

    def test_private_metadata_excluded(self):
        selected=audit.compact({'building':'yes','height':'36','contact:phone':'unused','owner':'unused'})
        self.assertEqual(selected,{'building':'yes','height':'36'})

if __name__=='__main__':unittest.main()
