"""Collision boxes for things that stand in front of the packed buildings: parked vans, planters, columns, railings."""
import numpy as np

CELL = .5

def distance(p, ring, closed=True):
    q = np.asarray(ring, float); far = np.full(len(p), 1e9); inside = np.zeros(len(p), bool)
    pairs = zip(q, np.roll(q, -1, 0)) if closed else zip(q[:-1], q[1:])
    for e, f in pairs:
        g = f-e; l = g@g
        if l == 0: continue
        t = np.clip((p-e)@g/l, 0, 1); far = np.minimum(far, np.hypot(*(p-e-t[:, None]*g).T))
        if closed and e[1] != f[1]: inside ^= ((e[1] > p[:, 1]) != (f[1] > p[:, 1])) & (p[:, 0] < (f[0]-e[0])*(p[:, 1]-e[1])/(f[1]-e[1])+e[0])
    return np.where(inside, 0, far)

def occupied(soup, low=.35, high=1.5):
    p = soup[:, :, :3]; p = p[(p[:, :, 1].max(1) > low) & (p[:, :, 1].min(1) < high)]; cells = set()
    for t in p:
        n = int(np.ptp(t, axis=0).max()/CELL*2)+2
        if n > 260: continue
        u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n)); m = u+v <= 1; u, v = u[m], v[m]
        q = t[0]*(1-u-v)[:, None]+t[1]*u[:, None]+t[2]*v[:, None]; q = q[(q[:, 1] > low) & (q[:, 1] < high)]
        cells.update(map(tuple, np.floor(q[:, [0, 2]]/CELL).astype(int)))
    return cells

def solids(soup, rings, margin=.7):
    """Boxes [x0, z0, x1, z1] for occupied ground at least margin metres outside every footprint in rings."""
    cells = np.array(sorted(occupied(soup)))
    keep = np.ones(len(cells), bool); mid = (cells+.5)*CELL
    for r in rings:
        near = np.where(((mid > np.min(r, 0)-2) & (mid < np.max(r, 0)+2)).all(1))[0]
        if len(near): keep[near] &= distance(mid[near], r) > margin
    left = set(map(tuple, cells[keep].tolist())); out = []
    for c in sorted(left):
        if c not in left: continue
        x, z = c; w = 1
        while (x+w, z) in left: w += 1
        d = 1
        while all((x+i, z+d) in left for i in range(w)): d += 1
        left -= {(x+i, z+j) for i in range(w) for j in range(d)}; out.append([x*CELL, z*CELL, (x+w)*CELL, (z+d)*CELL])
    return out

def clear_roads(soup, boxes, rings, roads):
    """GTAmo's carriageways win: drop low clutter standing on them and any collision box that reaches in."""
    c = soup[:, :, [0, 2]].mean(1); low = soup[:, :, 1].max(1) < 3.4
    for r in rings: low[low] &= distance(c[low], r) > .3
    drop = np.zeros(len(c), bool); m = (np.array(boxes)[:, :2]+np.array(boxes)[:, 2:])/2; free = np.ones(len(m), bool)
    for r in roads:
        q = np.array(r['points'], float); h = r['width']/2
        near = np.where(low & ((c > q.min(0)-h) & (c < q.max(0)+h)).all(1))[0]
        if len(near): drop[near] |= distance(c[near], q, False) < h-1
        free &= distance(m, q, False) > h
    print('CLEARED', int(drop.sum()), 'triangles', int((~free).sum()), 'boxes')
    return soup[~drop], [b for b, k in zip(boxes, free) if k]

def heights(soup, boxes, low=1.6, high=4.4, step=.3):
    """Append to each box how high the thing in it goes on without a gap. The camera would sit inside anything taller."""
    y0, y1 = soup[:, :, 1].min(1), soup[:, :, 1].max(1); near = (y1 > 1.2) & (y0 < high); soup, y0, y1 = soup[near], y0[near], y1[near]
    a, b = soup[:, :, [0, 2]].min(1), soup[:, :, [0, 2]].max(1); out = []
    for box in boxes:
        x0, z0, x1, z1 = box[:4]; m = (a[:, 0] < x1-.05) & (b[:, 0] > x0+.05) & (a[:, 1] < z1-.05) & (b[:, 1] > z0+.05) & ((b-a).max(1) < 14)
        lo, hi = y0[m], y1[m]; top = low
        while top < high and bool(((lo < top+step) & (hi > top+.05)).any()): top += step
        out.append([x0, z0, x1, z1, round(min(high, top), 2)])
    return out
