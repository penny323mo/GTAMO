import math, os, sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'tools/gis'))
from pack import project, unproject

class Network(unittest.TestCase):
    def test_survey_origin_and_roman_street(self):
        self.assertEqual(project(113.5525348,22.1893276), (0,0))
        end=project(113.5536438,22.1897464)
        self.assertTrue(122 < end[0] < 125 and abs(end[1]) < 0.2, end)
        for p in [(113.5525348,22.1893276),(113.55,22.11),(113.57,22.211)]:
            self.assertLess(math.dist(unproject(*project(*p)),p),0.0000002)

if __name__=='__main__':unittest.main()
