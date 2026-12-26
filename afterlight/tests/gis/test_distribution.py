import gzip,json,sys,unittest,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'tools/gis'))
from shapely.geometry import Point, Polygon
from publish import assemble,encode

class Distribution(unittest.TestCase):
    def test_land_masks_and_versioned_attribution(self):
        data=assemble(json.loads(Path(os.environ['MACAO_MAP']).read_text()))
        land=[Polygon(a['points']) for a in data['land']]
        self.assertTrue(all(a.is_valid for a in land))
        def dry(x,z): return any(a.contains(Point(x,z)) for a in land)
        self.assertTrue(dry(10,-18))
        self.assertTrue(dry(-570,4800))
        self.assertFalse(dry(100,1000))
        self.assertFalse(dry(1300,1250))
        self.assertTrue(data['meta']['syntheticClosure'])
        payload=encode(data)
        self.assertEqual(payload,encode(data))
        self.assertEqual(json.loads(gzip.decompress(payload))['meta']['attribution'],'© OpenStreetMap contributors')
        self.assertLess(len(payload),4*1024*1024)
