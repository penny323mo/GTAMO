"""Select the Avenida da Amizade buildings that GTAmo still draws as generic blocks.

blender -b --python tools/frontage/avenue.py -- <soup.bin> <public/macao.json.gz> <output.npy>
"""
import gzip, json, sys
import numpy as np

# Footprints modelled one by one in Touge Run. Landmarks that already have a GTAmo model are left out.
LOTS = [654134261, 654134260, 654134259, 192179908, 330914500, 330914496, 330914476, 205784409, 330914487, 330914490, 205784420, 1201888818,
  531241147, 205784406, 205784389, 377733291, 205784414, 330914478, 330914498, 330914484, 347053174, 347053231, 347053232, 347053230, 347053228,
  840970409, 205784384, 205784390, 840970410, 205784403, 205784534, 347579877, 347579780, 347579810, 347579794, 347579861, 330914497,
  205784454, 1201888820]

# Height of each street door in Touge Run, whose circuit road climbs from 2.4 to 4 m here. GTAmo's avenue is level.
SILL = {654134261: 3.95, 654134260: 3.95, 654134259: 3.95, 192179908: 2.05, 330914500: 2.05, 330914496: 2.85, 330914476: 2.05, 205784409: 2.05,
  330914487: 2.05, 330914490: 2.05, 205784420: 2.05, 1201888818: 2.05, 531241147: 3.75, 205784406: 3.75, 205784389: 3.75, 377733291: 3.85,
  330914478: 3.9, 330914498: 2.05, 330914484: 2.05, 347579877: 3.95, 347579780: 3.95, 347579810: 3.95, 347579794: 3.95, 347579861: 3.95,
  330914497: 3.85}
KERB = .12

def owners(p, buildings, reach=9.):
    """Nearest footprint within reach metres of each point, or -1."""
    best = np.full(len(p), 1e9); who = np.full(len(p), -1)
    for k, b in enumerate(buildings):
        q = np.array(b['points']); ix = np.where(((p > q.min(0)-reach) & (p < q.max(0)+reach)).all(1))[0]
        if not len(ix): continue
        s = p[ix]; inside = np.zeros(len(ix), bool); far = np.full(len(ix), 1e9)
        for e, f in zip(q, np.roll(q, -1, 0)):
            g = f-e; l = g@g
            if l == 0: continue
            t = np.clip((s-e)@g/l, 0, 1); far = np.minimum(far, np.hypot(*(s-e-t[:, None]*g).T))
            if e[1] != f[1]: inside ^= ((e[1] > s[:, 1]) != (f[1] > s[:, 1])) & (s[:, 0] < (f[0]-e[0])*(s[:, 1]-e[1])/(f[1]-e[1])+e[0])
        far[inside] = 0; m = (far < best[ix]) & (far <= reach); best[ix[m]] = far[m]; who[ix[m]] = k
    return who

if __name__ == '__main__':
    soup, city, out = sys.argv[sys.argv.index('--')+1:]
    a = np.fromfile(soup, np.float32).reshape(-1, 3, 12)
    B = [b for b in json.loads(gzip.open(city).read())['buildings'] if any(-760 < x < 360 and -600 < z < 80 for x, z in b['points'])]
    who = owners(a[:, :, [0, 2]].mean(1), B); mine = np.array([b['id'] in LOTS for b in B]+[False])[who]
    a[:, :, 1] -= np.array([SILL.get(b['id'], 2.45)-KERB for b in B]+[0])[who][:, None]
    y = a[:, :, 1]
    # Leave out the source's foundations and pavements. GTAmo keeps its own.
    a = a[mine & (y.max(1) > KERB+.06) & ~((y.max(1) < .4) & (np.abs(a[:, 0, 4]) > .7))]
    a[:, :, 1] = np.maximum(a[:, :, 1], -.3)
    np.save(out, a); print('AVENUE', len(a), 'triangles')
