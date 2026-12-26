"""Run before and after building the research packet."""
from pathlib import Path
import unittest
root=Path(__file__).resolve().parents[1]
class Packet(unittest.TestCase):
    def test_machine_readable_street(self):
        self.assertTrue((root/'geometry.json').is_file(), 'No relative street geometry')
    def test_segment_reference_attribution(self):
        self.assertTrue((root/'observations.json').is_file(), 'No provenance and observations')
    def test_render_team_orientation(self):
        self.assertTrue((root/'plan.svg').is_file(), 'No plan view')
    def test_rebuild(self):
        self.assertTrue((root/'tools'/'project.py').is_file(), 'No reproducible local projection')
if __name__=='__main__': unittest.main(verbosity=2)
