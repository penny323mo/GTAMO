"""City bus for the Macau streets, 10.6 m. Original shape and livery sheet; proportions read from openly licensed photographs.

blender -b --python tools/blender/bus.py -- <work folder with bus.png, bus-glow.png> <output.glb>
Local axes: +z is forward, +x the kerb side, y up, origin on the road under the centre.
Two meshes per livery: 'paint' (enamel, tyres, trim) and 'glass'. Liveries are told apart by the sheet's half.
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from kit import reset, Sheet, material, export

work, out = sys.argv[sys.argv.index('--')+1:]
reset()
L, H, W = 10.6, 3.1, 2.5
P = lambda x, y, z: (x, -z, y)
tex = bpy.data.images.load(os.path.join(work, 'bus.png')); lit = bpy.data.images.load(os.path.join(work, 'bus-glow.png'))
M = {'paint': material('paint', metal=.12, rough=.36, tex=tex, glow=lit), 'glass': material('glass', metal=.35, rough=.08, tex=tex, glow=lit)}

def uv(n, kind, x, y, z):
    """Sheet position of a point. v runs up."""
    t = L/2-z; y = min(H, max(0, y)); px = n*1024
    if kind == 'kerb': a, b = t/L*1024, (1-y/H)*300
    elif kind == 'road': a, b = (1-t/L)*1024, 300+(1-y/H)*300
    elif kind == 'front': a, b = (x+W/2)/W*340, 600+(1-y/H)*424
    elif kind == 'rear': a, b = 340+(W/2-x)/W*340, 600+(1-y/H)*424
    else: a, b = 852, 984
    lo, hi = {'kerb': (1, 1023), 'road': (1, 1023), 'front': (1, 339), 'rear': (341, 679)}.get(kind, (700, 1000))
    return ((px+min(hi, max(lo, a)))/2048, 1-b/1024)

def ring(inset, nose, tail, r=.34, steps=5):
    """Plan outline, from the kerb side's tail corner round the front to the road side's tail."""
    pts = []; w = W/2-inset; f, b = L/2-nose, -L/2+tail; r = max(.1, r-inset*.4)
    for cx, cz, a0 in ((w-r, b+r, -90), (w-r, f-r, 0), (-w+r, f-r, 90), (-w+r, b+r, 180)):
        for i in range(steps+1):
            a = math.radians(a0+90*i/steps); pts.append((cx+r*math.cos(a), cz+r*math.sin(a)))
    return pts   # tail-kerb corner starts facing -z

LEVELS = [(.30, .05, .06, .05), (.40, 0, .01, .01), (1.10, 0, 0, 0), (1.12, .004, .004, .004), (2.62, .035, .12, .03), (2.70, .03, .13, .03), (2.84, .075, .19, .09), (2.95, .19, .31, .22), (3.0, .36, .5, .42)]
def shell(n, S):
    rings = [[(x, y, z) for x, z in ring(i, f, b)] for y, i, f, b in LEVELS]; m = len(rings[0])
    for j in range(len(rings)-1):
        lo, hi = LEVELS[j][0], LEVELS[j+1][0]
        for i in range(m):
            k = (i+1) % m; a, b, c, d = rings[j][i], rings[j][k], rings[j+1][k], rings[j+1][i]
            mx, mz = (a[0]+b[0])/2, (a[2]+b[2])/2; ex, ez = b[0]-a[0], b[2]-a[2]; nx, nz = -ez, ex
            if nx*mx/W**2+nz*mz/L**2 < 0: nx, nz = -nx, -nz
            kind = ('kerb' if nx > 0 else 'road') if abs(nx) > abs(nz)*.8 else 'front' if nz > 0 else 'rear'
            glass = (1.1 < lo < 2.6) and not (kind == 'rear')
            pts = [d, c, b, a]
            S['glass' if glass else 'paint'].quad([P(*q) for q in pts], [uv(n, kind, *q) for q in pts])
    top = rings[-1]; c = (0, 3.03, 0)
    for i in range(m): S['paint'].quad([P(*c), P(*top[(i+1) % m]), P(*top[i])], [uv(n, 'roof', *c)]*3)

def block(S, n, x0, x1, y0, y1, z0, z1, taper=0., tint=(1, 1, 1), at='roof'):
    u = uv(n, at, 0, 0, 0); t = taper
    v = [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), (x0+t, y1, z0+t), (x1-t, y1, z0+t), (x1-t, y1, z1-t), (x0+t, y1, z1-t)]
    for f in ((4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0), (0, 1, 2, 3)): S['paint'].quad([P(*v[i]) for i in f], [u]*4, tint)

def wheel(S, n, side, z, r=.48, w=.3, k=22):
    x1 = side*(W/2+.062); x0 = x1-side*w; cx, cy = (n*1024+852)/2048, 1-772/1024; R = 171
    p = [(math.cos(i*2*math.pi/k), math.sin(i*2*math.pi/k)) for i in range(k)]
    at = lambda c, s, q: (cx+c*q*R/2048, cy+s*q*R/1024)
    for i in range(k):
        (a, b), (c, d) = p[i], p[(i+1) % k]
        tread = [P(x0, r+b*r, z+a*r), P(x1-side*.03, r+b*r, z+a*r), P(x1-side*.03, r+d*r, z+c*r), P(x0, r+d*r, z+c*r)]
        S['paint'].quad(tread if side > 0 else tread[::-1], [at(a, b, .97), at(a, b, .93), at(c, d, .93), at(c, d, .97)])
        rim = [P(x1-side*.03, r+b*r, z+a*r), P(x1, r+b*r*.86, z+a*r*.86), P(x1, r+d*r*.86, z+c*r*.86), P(x1-side*.03, r+d*r, z+c*r)]
        S['paint'].quad(rim if side > 0 else rim[::-1], [at(a, b, .99), at(a, b, .86), at(c, d, .86), at(c, d, .99)])
        # The hub sits a little inside the tyre.
        dish = [P(x1, r+b*r*.86, z+a*r*.86), P(x1-side*.05, r+b*r*.6, z+a*r*.6), P(x1-side*.05, r+d*r*.6, z+c*r*.6), P(x1, r+d*r*.86, z+c*r*.86)]
        S['paint'].quad(dish if side > 0 else dish[::-1], [at(a, b, .86), at(a, b, .6), at(c, d, .6), at(c, d, .86)])
        hub = [P(x1-side*.05, r+b*r*.6, z+a*r*.6), P(x1-side*.02, r, z), P(x1-side*.05, r+d*r*.6, z+c*r*.6)]
        S['paint'].quad(hub if side > 0 else hub[::-1], [at(a, b, .6), at(0, 0, 0), at(c, d, .6)][::1 if side > 0 else -1])

for n, name in enumerate(('orange', 'yellow')):
    S = {k: Sheet(f'{name}-{k}', M[k]) for k in M}
    shell(n, S)
    block(S, n, -.82, .82, 2.99, 3.24, -3.3, .1, .08, (.93, .93, .92)); block(S, n, -.62, .62, 3.0, 3.13, 1.7, 2.9, .06, (.86, .86, .86))
    block(S, n, -1.16, 1.16, .2, .32, -5.1, 5.05, 0, (.06, .06, .065))
    for side in (1, -1):
        for z in (L/2-2.65, -L/2+2.7): wheel(S, n, side, z)
        block(S, n, side*1.36-.09, side*1.36+.09, 1.72, 2.2, L/2-.12, L/2+.04, .02, (.05, .05, .055))
        block(S, n, min(side*1.14, side*1.38), max(side*1.14, side*1.38), 2.36, 2.41, L/2-.16, L/2-.1, 0, (.05, .05, .055))
        block(S, n, side*1.36-.02, side*1.36+.02, 2.18, 2.4, L/2-.14, L/2-.1, 0, (.05, .05, .055))
    for s in S.values():
        o = s.build(); me = o.data
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0004); bpy.ops.object.mode_set(mode='OBJECT')
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38)); o.select_set(False)
        print('TRIS', o.name, sum(len(p.vertices)-2 for p in me.polygons))
export(out)
