"""Take parts of a street out of a packed frontage file, for example when a detailed model replaces them.

python3 tools/frontage/strip.py <frontages.bin> x0 y0 z0 x1 y1 z1 [more boxes...]
Drops every triangle whose three corners lie inside one of the boxes. Colliders are left alone.
"""
import gzip, json, struct, sys

path, *n = sys.argv[1:]; n = list(map(float, n)); boxes = [n[i:i+6] for i in range(0, len(n), 6)]
raw = gzip.open(path).read(); size = struct.unpack('<I', raw[:4])[0]; head = json.loads(raw[4:4+size]); at = 4+size
gone, blobs, pos, parts = 0, [], 0, []
def put(b):
    global pos
    b += b'\0'*(-len(b) % 4); blobs.append(b); start = pos; pos += len(b); return start
for e in head['parts']:
    P = struct.unpack_from(f"<{e['n']*4}h", raw, at+e['p']); o = e['o']; f = 'I' if e['w'] == 4 else 'H'
    I = struct.unpack_from(f"<{e['t']*3}{f}", raw, at+e['i'])
    inside = [[a <= P[i*4+k]/100+o[k] <= b for k, a, b in ((0, q[0], q[3]), (1, q[1], q[4]), (2, q[2], q[5]))] == [True]*3 for q in boxes for i in range(e['n'])]
    keep = []
    for t in range(0, len(I), 3):
        if any(all(inside[k*e['n']+i] for i in I[t:t+3]) for k in range(len(boxes))): gone += 1
        else: keep += I[t:t+3]
    if not keep: continue
    c = dict(e, t=len(keep)//3)
    for k, w in (('p', 8), ('d', 4), ('c', 4), ('u', 8)):
        if k in e: c[k] = put(raw[at+e[k]:at+e[k]+e['n']*w])
    c['i'] = put(struct.pack(f'<{len(keep)}{f}', *keep)); parts.append(c)
j = json.dumps(dict(head, parts=parts), separators=(',', ':')).encode(); j += b' '*(-len(j) % 4)
open(path, 'wb').write(gzip.compress(struct.pack('<I', len(j))+j+b''.join(blobs), 9, mtime=0))
print('removed', gone, 'triangles; kept', sum(e['t'] for e in parts))
