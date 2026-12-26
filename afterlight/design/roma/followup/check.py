from pathlib import Path
import json,unittest,datetime
root=Path(__file__).resolve().parent
def ledger():return json.loads((root/'observations-2026.json').read_text())
class FollowUp(unittest.TestCase):
    def test_exact_publication_and_no_capture_claim(self):
        d=ledger()
        self.assertEqual(d['sources']['roma26']['published'],'2026-12-21')
        self.assertEqual(d['sources']['west26']['published'],'2026-11-10')
        for key in ['roma26','west26']:
            r=d['sources'][key]
            self.assertIsNone(r['captured'])
            self.assertIsNone(r['uploaded'])
            self.assertFalse(r['release'])
        self.assertEqual(d['release_credit'],0)
        self.assertIsNone(d['confirmed_postworks_capture'])
    def test_dates_and_links(self):
        d=ledger()
        for key,row in d['sources'].items():
            self.assertTrue(row['url'].startswith('https://'))
            for k in ('revised','published','uploaded','captured','reviewed_at','rights','gap','use'):
                self.assertIn(k,row,key)
            self.assertFalse(row['release'])
            self.assertEqual(datetime.date.fromisoformat(row['reviewed_at']),datetime.date(2026,12,26))
        sections=set()
        for r in d['views']:
            self.assertEqual(r['url'],d['sources'][r['source']]['url']+'&t='+str(r['time_s'])+'s')
            self.assertFalse(r['release'])
            self.assertFalse(r['calibrated'])
            self.assertTrue(r['visible'] and r['gap'])
            sections.add(r['section'])
        self.assertEqual(sections,{'west_gate','west_shops','block3','parking_openings','block2_shops','block2_lobby','east_gate'})
        self.assertGreaterEqual(sum(v['source']=='roma26' for v in d['views']),15)
        self.assertGreaterEqual(sum(v['source']=='west26' for v in d['views']),2)
    def test_address_does_not_invent_coordinates(self):
        d=ledger()
        self.assertEqual(d['official_address']['hang_kei_roma'],[147,261])
        self.assertEqual(d['official_address']['school_roma'],[148,246])
        self.assertEqual(d['official_address']['hang_kei_block_3'],167)
        self.assertEqual(d['official_address']['hang_kei_block_2'],239)
        self.assertNotIn('surveyed_position',d['official_address'])
        self.assertEqual(d['sources']['field']['event'],'2026-11-13')
        self.assertIsNone(d['sources']['field']['captured'])
    def test_no_media(self):
        self.assertFalse([file for file in root.rglob('*') if file.suffix in ('.jpg','.jpeg','.png','.webp','.mp4','.mp3','.mpd','.m4a','.webm','.mov')])
if __name__=='__main__': unittest.main(verbosity=2)
