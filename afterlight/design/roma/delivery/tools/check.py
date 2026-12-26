"""Offline structural verification of the Rua de Roma reference package."""
from pathlib import Path
from urllib.parse import parse_qs, urlparse
import datetime as dt
import json, math, unittest, xml.etree.ElementTree as ET
root = Path(__file__).resolve().parents[1]
def read(name):
    return json.loads((root / name).read_text())
class Roma(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = read('observations.json')
        cls.geo = read('geometry.json')
        cls.sources = cls.data['sources']
    def test_control(self):
        geo = self.geo
        self.assertEqual([geo[k]['node'] for k in ('start','end')],[1816987771,518488395])
        lat,lon = geo['start']['lat'],geo['start']['lon']
        lat1,lon1 = geo['end']['lat'],geo['end']['lon']
        x=(lon1-lon)*111195.08*math.cos(math.radians((lat+lat1)/2))
        y=(lat1-lat)*111195.08
        self.assertAlmostEqual(math.hypot(x,y), geo['length_m'], places=2)
        self.assertAlmostEqual(math.degrees(math.atan2(x,y)), geo['bearing_deg'], places=2)
        self.assertEqual(geo['features']['roma']['tags']['oneway'],'yes')
        self.assertGreater(geo['features']['roma']['points'][-1][0],137)
        self.assertIsNone(geo['kerb_width_m'])
    def test_geometry_sources(self):
        g=self.geo['features']
        self.assertEqual(g['school']['id'],192179930)
        self.assertEqual(g['international_section']['id'],10225546597)
        self.assertNotIn('entrance',g['international_section']['tags'])
        for name in ['tower3','tower2','tower1','tower4','podium','school','museum','court']:
            f=g[name]
            self.assertEqual(f['points'][0],f['points'][-1])
            self.assertGreaterEqual(len(f['points']),5)
        for name in ['tower3','tower2','tower1','tower4']:
            self.assertEqual(g[name]['tags']['height'],'54.5')
            self.assertLess(max(d for s,d in g[name]['points']),-11)
        self.assertEqual(g['podium']['tags']['height'],'13.5')
        self.assertGreater(min(d for s,d in g['school']['points']),6)
        for name in ['cross_w','cross_e','stop']:
            self.assertIn('highway',g[name]['tags'])
            self.assertLess(abs(g[name]['point'][1]),.2)
        for f in g.values():
            self.assertEqual(f['url'],f"https://www.openstreetmap.org/{f['type']}/{f['id']}/history/{f['version']}")
            self.assertFalse(set(f['tags']) & {'phone','fax','email','website','operator','opening_hours'})
            dt.datetime.fromisoformat(f['updated_at'].replace('Z','+00:00'))
    def test_sections(self):
        ss=self.data['sections']
        self.assertGreaterEqual(len(ss),6)
        cursor=0
        for s in ss:
            self.assertEqual(cursor,s['s_m'][0])
            self.assertGreater(s['s_m'][1],cursor)
            for side in ('left','right','street','blind'):
                self.assertGreater(len(s[side]),5)
            self.assertTrue(set(s['sources'])<=set(self.sources))
            self.assertGreaterEqual(len(s['sources']),2)
            self.assertTrue(set(s['views'])<=set(self.data['views']))
            self.assertGreaterEqual(len(s['views']),2)
            self.assertIs(s['release'],False)
            cursor=s['s_m'][1]
        self.assertEqual(cursor,self.geo['length_m'])
    def test_sources(self):
        for key,r in self.sources.items():
            self.assertTrue(r['url'].startswith('https://'),key)
            self.assertTrue(r['rights'] and r['gap'] and r['use'],key)
            self.assertFalse(r['release'])
            for field in ['captured','published','uploaded','revised','http_modified','reviewed_at']:
                self.assertIn(field,r,key)
            self.assertEqual(dt.date.fromisoformat(r['reviewed_at']),dt.date(2026,12,26))
        self.assertEqual(self.sources['walk24']['captured'],'2024-06')
        self.assertEqual(self.sources['walk22']['captured'],'2022-05')
        self.assertIsNone(self.sources['west25']['captured'])
        self.assertEqual(self.sources['west25']['published'],'2025-08-18')
        self.assertIsNone(self.sources['hkphoto']['captured'])
        self.assertIsNone(self.sources['exam']['captured'])
        self.assertIsNone(self.sources['osm']['captured'])
    def test_views(self):
        for k,v in self.data['views'].items():
            ref=self.sources[v['source']]
            self.assertTrue(v['visible'] and v['gap'])
            self.assertTrue(v['s_window_m'][0] <= v['s_window_m'][1])
            self.assertLessEqual(v['s_window_m'][1],140)
            self.assertGreaterEqual(v['s_window_m'][0],-12)
            self.assertIs(v['measured_camera'],False)
            self.assertFalse(v['release'])
            if 'time_s' in v:
                query=parse_qs(urlparse(v['url']).query)
                self.assertEqual(query['t'],[f"{v['time_s']}s"])
                self.assertEqual(ref['url'],v['url'].split('&t=')[0])
                self.assertIn(v['source'],['walk22','walk24','west25'])
        for a,b in self.data['pairs']:
            left,right=self.data['views'][a],self.data['views'][b]
            self.assertEqual([left['source'],right['source']],['walk22','walk24'])
            self.assertLessEqual(max(left['s_window_m'][0],right['s_window_m'][0]),
                                 min(left['s_window_m'][1],right['s_window_m'][1]))
        self.assertGreaterEqual(len(self.data['pairs']),3)
        self.assertTrue(any(v['source']=='west25' and v['time_s']==610 for v in self.data['views'].values()))
    def test_engineering(self):
        w=self.data['works']
        self.assertEqual({r['source'] for r in w},{'dsat23','jul26','aug26','mark26','grant20'})
        self.assertTrue(all(r['source'] in self.sources and r['render_rule'] and r['gap'] for r in w))
        rates=next(r['meter_ranges'] for r in w if r['source']=='mark26')
        self.assertEqual(rates,{'4096':[1,9],'4092':[14,22],'4093':[23,35]})
        self.assertEqual(sum(b-a+1 for a,b in rates.values()),31)
        self.assertFalse(self.data['current_street_verified'])
        self.assertIsNone(self.data['post_work_capture'])
        self.assertEqual(self.data['release_credit'],0)
    def test_sheet(self):
        root_svg=ET.parse(root/'plan.svg').getroot()
        content=''.join(root_svg.itertext())
        for label in ('羅馬街','恆基','教業','OpenStreetMap','ODbL','暫定'):
            self.assertIn(label,content)
        self.assertFalse(any(e.tag.endswith('image') for e in root_svg.iter()))
    def test_no_third_party_media(self):
        self.assertFalse([p for p in root.rglob('*') if p.suffix.lower() in ('.png','.avif','.jpg','.webp','.jpeg','.gif','.mp4','.mp3','.mov','.m4a','.pdf','.webm','.mkv')])
if __name__ == '__main__': unittest.main(verbosity=2)
