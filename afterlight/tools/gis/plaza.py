"""Trace the public footways and pond from the same ODbL extract as pack.py."""
import hashlib, json, sys
from pathlib import Path
from pack import osm, project

SOURCE='6e71567d04fb55ea667bf888b5b48dd37f9074f6d6e4afcd6f952420bf8ff175'
WAYS={402108664,402108665,692801651,692801652,692801655,1124912240,
      405596059,405596060,405596062,405596064,405596065,405596066,405596067,
      692801653,692801654,1115724760,1115724761,1115724762,1115724763,
      1124600578,1124600579,1124600580,1124600581,1124601587,297728677,297728681,
      297728884,297728776}
class Extract(osm.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.features={}
    def way(self,w):
        if w.id not in WAYS: return
        points=[project(n.lon,n.lat) for n in w.nodes]
        if points[-1]==points[0]: points.pop()
        self.features[w.id]=points

def export(source):
    if hashlib.sha256(source.read_bytes()).hexdigest()!=SOURCE:
        raise ValueError('Different OSM snapshot. Recheck alignment before refreshing.')
    data=Extract()
    data.apply_file(str(source),locations=True)
    if set(data.features)!=WAYS: raise ValueError('Missing park geometry')
    print("// © OpenStreetMap contributors, ODbL 1.0. tools/gis/plaza.py · 2026-12-25")
    print("import type {Point} from '../world/types.ts'")
    print("export const plazaWays:Record<number,Point[]>={")
    for k,p in sorted(data.features.items()):
        print(f"  {k}:"+json.dumps(p,separators=(',',':'))+',')
    print("}")
if __name__=='__main__': export(Path(sys.argv[1]))
