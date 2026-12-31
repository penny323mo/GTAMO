"""Join the avenue and Avenida 24 de Junho soups into public/assets/frontages.bin.

blender -b --python tools/frontage/build.py -- <avenue.npy> <nape.npy> <public/macao.json.gz> <frontages.bin>
nape.py writes nape-berths.npy beside nape.npy: solids for buses that are drawn elsewhere.
"""
import gzip, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from avenue import LOTS
from pack import pack
from solids import clear_roads, heights, solids

avenue, nape, city, out = sys.argv[sys.argv.index('--')+1:]
d = json.loads(gzip.open(city).read()); MINE = [376509789, 376509793]
ring = lambda ids: [b['points'] for b in d['buildings'] if b['id'] in ids]
a = np.load(avenue); r = ring(LOTS); a, boxes = clear_roads(a, solids(a, r), r, d['roads'])
n = np.load(nape); berths = np.concatenate([n, np.load(nape.replace('.npy', '-berths.npy'))]); b = heights(berths, solids(berths, ring(MINE+[192179915])))
pack(np.concatenate([a, n]), out, LOTS+MINE, heights(a, boxes)+b)
