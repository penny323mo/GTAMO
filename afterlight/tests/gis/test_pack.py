import os, sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'tools/gis'))
from pack import compile_city

class Pack(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.city=compile_city(Path(os.environ['MACAO_PBF']))
        cls.by_id={r['id']:r for r in cls.city['roads']}

    def test_no_opening_a_future_network_in_this_release(self):
        meta=self.city['meta']
        self.assertEqual(meta['sha256'],'6e71567d04fb55ea667bf888b5b48dd37f9074f6d6e4afcd6f952420bf8ff175')
        self.assertEqual(meta['asOf'],'2026-12-25T21:21:35Z')
        self.assertTrue({'proposed','construction'}.isdisjoint(r['kind'] for r in self.by_id.values()))
        self.assertIn('ODbL',meta['licence'])

    def test_eastbound_roma_westbound_londres_preserve_node_identity(self):
        roma=self.by_id[170528195]
        self.assertEqual((roma['zh'],roma['pt'],roma['oneway']),('羅馬街','Rua de Roma',True))
        self.assertEqual(roma['nodes'][0],1816987771)
        self.assertEqual(roma['points'][0][:2],[0,0])
        self.assertGreater(roma['points'][-1][0],137)
        self.assertEqual(roma['widthSource'],'estimated')
        self.assertEqual(self.by_id[1030068515]['nodes'][-1],roma['nodes'][0])
        london=self.by_id[170528197]
        self.assertGreater(london['points'][0][0],london['points'][-1][0])
        self.assertTrue(london['oneway'])

    def test_bridge_is_not_a_surface_junction(self):
        road=self.by_id[139012875]
        self.assertEqual(road['layer'],1)
        self.assertTrue(road['bridge'])
        self.assertEqual(road['maxspeed'],40)
        self.assertTrue(any('友誼大橋' in r['zh'] for r in self.by_id.values()))
        self.assertTrue(any('嘉樂庇總督大橋' in r['zh'] for r in self.by_id.values()))

    def test_preserve_the_two_separate_heights_at_hang_kei(self):
        shells={r['id']:r for r in self.city['buildings']}
        self.assertEqual(shells[328757037]['height'],13.5)
        self.assertEqual(shells[328757031]['height'],54.5)
        self.assertEqual(shells[328757031]['heightSource'],'height')
        self.assertGreater(len(shells[328757031]['points']),6)

if __name__=='__main__': unittest.main()
