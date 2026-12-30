"""Pack street frontages into one compressed file for src/roma/frontages.ts.

Input is any number of triangle soups: float32 rows of x y z, nx ny nz, r g b a, u v.
Alpha is a finish tag (see FINISH), never opacity. Units are metres, x east, y up, z south.
Fine parts such as letters, handles and mullions are kept apart so they can be dropped at a distance.
Run with a Python that has numpy, for example the one inside Blender.
"""
import gzip, json, struct
import numpy as np

STONE, METAL, GLASS, ROOM, SIGN, FLAT, LOBBY, SCREEN = range(8)
FINISH = [(.24, FLAT), (.4, SCREEN), (.54, FLAT), (.592, METAL), (.612, STONE), (.632, STONE), (.652, METAL), (.672, LOBBY), (.692, STONE),
          (.712, GLASS), (.732, METAL), (.752, SIGN), (.77, FLAT), (.794, STONE), (.805, STONE), (.82, SIGN), (.835, SIGN), (.86, ROOM), (.895, STONE),
          (.925, GLASS), (.95, GLASS), (.98, STONE), (1, STONE)]
CELL, FINE = 120., 1.25

def finish(alpha):
    tag = np.array([t for t, _ in FINISH]); kind = np.array([k for _, k in FINISH])
    return kind[np.abs(alpha[:, None]-tag).argmin(1)]

def pack(soup, path, ids, boxes=()):
    t = soup.reshape(-1, 3, 12).copy()
    p = t[:, :, :3]
    # Wind every face to agree with its stored normal.
    g = np.cross(p[:, 1]-p[:, 0], p[:, 2]-p[:, 0]); area = np.linalg.norm(g, axis=1)/2
    t, g = t[area > 1e-6], g[area > 1e-6]
    flip = (g*t[:, :, 3:6].mean(1)).sum(1) < 0; t[flip] = t[flip][:, ::-1]
    p = t[:, :, :3]; kind = finish(t[:, 0, 9])
    span = np.ptp(p, axis=1).max(1); fine = ((span < FINE) & (np.abs(t[:, 0, 9]-.835) > .004)).astype(int)   # .835: large lettering, always drawn
    key = np.floor(p.mean(1)[:, [0, 2]]/CELL).astype(int)
    order = {}
    for i, k in enumerate(zip(key[:, 0], key[:, 1], kind, fine)): order.setdefault(tuple(map(int, k)), []).append(i)
    head, blobs, at = [], [], 0
    def put(a):
        nonlocal at
        b = a.tobytes(); b += b'\0'*(-len(b) % 4); blobs.append(b); start = at; at += len(b); return start
    for (cx, cz, k, f), ix in sorted(order.items()):
        v = t[ix].reshape(-1, 12); o = np.array([(cx+.5)*CELL, 0, (cz+.5)*CELL])
        q = np.round((v[:, :3]-o)*100).astype(np.int32)
        assert np.abs(q).max() < 32767, (cx, cz, k)
        n = np.round(np.clip(v[:, 3:6], -1, 1)*127).astype(np.int8); c = np.round(np.clip(v[:, 6:9], 0, 1)*255).astype(np.uint8)
        uv = v[:, 10:12].astype(np.float32) if k in (ROOM, FLAT, SCREEN) else None
        rows = np.concatenate([q, n, c] + ([np.round(uv*512).astype(np.int32)] if uv is not None else []), axis=1).astype(np.int32)
        _, first, inv = np.unique(rows, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
        pad = np.zeros((len(first), 1))
        e = dict(m=k, f=f, o=o.tolist(), n=len(first), t=len(ix),
            p=put(np.hstack([q[first], pad]).astype('<i2')), d=put(np.hstack([n[first], pad]).astype(np.int8)), c=put(np.hstack([c[first], pad+255]).astype(np.uint8)))
        if uv is not None: e['u'] = put(uv[first].astype('<f4'))
        big = len(first) > 65535; e['w'] = 4 if big else 2; e['i'] = put(inv.astype('<u4' if big else '<u2'))
        head.append(e)
    j = json.dumps(dict(v=1, ids=sorted(ids), solids=boxes, parts=head), separators=(',', ':')).encode(); j += b' '*(-len(j) % 4)
    raw = struct.pack('<I', len(j))+j+b''.join(blobs)
    with open(path, 'wb') as fh: fh.write(gzip.compress(raw, 9, mtime=0))
    print('PACK', len(t), 'triangles', len(head), 'parts', round(len(raw)/1e6, 2), 'MB raw', round(len(gzip.compress(raw, 9))/1e6, 2), 'MB', 'fine', int(fine.sum()))
