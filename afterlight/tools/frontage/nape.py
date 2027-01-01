"""Avenida 24 de Junho: Ascott Macau over The Paragon, the MGM corner drum with its screen, and the Praceta bus terminus.

Original geometry from OSM outlines (ODbL). Proportions were read from openly licensed photographs, none of which is copied.
The Paragon podium's height and cladding are an estimate: no usable photograph was found.

blender -b --python tools/frontage/nape.py -- <fonts folder> <public/macao.json.gz> <output.npy>
"""
import gzip, json, math, os, sys
sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), '../blender')]
import bpy, numpy as np
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

STONE, METAL, GLASS, ROOM, SIGN, LOBBY, SCREEN = .632, .652, .95, .86, .835, .672, .4
PARAGON, ASCOTT, MGM = 376509789, 376509793, 192179915
LOTS = [PARAGON, ASCOTT]
rng = np.random.default_rng(376509793)
rows = []

def hexa(c): return [(c >> 16 & 255)/255, (c >> 8 & 255)/255, (c & 255)/255]
def tint(c, k): return [min(1, v*k) for v in (hexa(c) if isinstance(c, int) else c)]
def tri(p, n, c, a, uv=((0, 0),)*3):
    for q, t in zip(p, uv): rows.append([*q, *n, *c, a, *t])
def quad(p, out, c, a, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
    p = [np.array(q, float) for q in p]; n = np.cross(p[1]-p[0], p[2]-p[0]); l = np.linalg.norm(n)
    if l < 1e-9: n = np.cross(p[2]-p[0], p[3]-p[0]); l = np.linalg.norm(n)
    if l < 1e-9: return
    n = n/l*(1 if n@np.array(out, float) >= 0 else -1); c = hexa(c) if isinstance(c, int) else c
    tri([p[0], p[1], p[2]], n, c, a, [uv[0], uv[1], uv[2]]); tri([p[0], p[2], p[3]], n, c, a, [uv[0], uv[2], uv[3]])
def cap(ring, y, c, a, up=1):
    y = y if callable(y) else (lambda x, z, k=y: k); c = hexa(c) if isinstance(c, int) else c
    v = [(x, y(x, z), z) for x, z in ring]
    for t in tessellate_polygon([[Vector((x, z, 0)) for x, z in ring]]): tri([v[i] for i in t], (0, up, 0), c, a)

class Wall:
    """u metres to the viewer's right along a wall, y up, d out from it."""
    def __init__(s, a, b, inside):
        a, b = np.array(a, float), np.array(b, float); s.l = np.linalg.norm(b-a); r = (b-a)/s.l; o = np.array([-r[1], r[0]])
        if o@((a+b)/2-inside) < 0: a, r, o = b, -r, -o
        s.a, s.r, s.o = a, r, o
    def p(s, u, y, d=0.): q = s.a+s.r*u+s.o*d; return (q[0], y, q[1])
    def out(s): return (s.o[0], 0, s.o[1])
    def face(s, u, v, y, h, d, c, a, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
        quad([s.p(u, y, d), s.p(v, y, d), s.p(v, h, d), s.p(u, h, d)], s.out(), c, a, uv)
    def bar(s, u, v, y, h, d0, d1, c, a):
        s.face(u, v, y, h, d1, c, a)
        quad([s.p(u, h, d0), s.p(v, h, d0), s.p(v, h, d1), s.p(u, h, d1)], (0, 1, 0), c, a)
        quad([s.p(u, y, d0), s.p(v, y, d0), s.p(v, y, d1), s.p(u, y, d1)], (0, -1, 0), tint(c, .8), a)
        for x, k in ((u, -1), (v, 1)): quad([s.p(x, y, d0), s.p(x, y, d1), s.p(x, h, d1), s.p(x, h, d0)], (s.r[0]*k, 0, s.r[1]*k), c, a)

def walls(ring):
    a = sum(p[0]*q[1]-q[0]*p[1] for p, q in zip(ring, ring[1:]+ring[:1])); out = []
    for p, q in zip(ring, ring[1:]+ring[:1]):
        l = math.dist(p, q)
        if l < .05: continue
        n = np.array([q[1]-p[1], p[0]-q[0]])/l*(1 if a > 0 else -1)
        out.append(Wall(p, q, (np.array(p)+q)/2-n))
    return out
def box(x, y, z, w, h, d, c, a, yaw=0.):
    """Centre of the base, width along the yaw heading's side, depth along the heading."""
    s, k = math.sin(yaw), math.cos(yaw); P = lambda u, v, t: (x+u*k+t*s, y+v, z-u*s+t*k); w, d = w/2, d/2
    quad([P(-w, h, -d), P(w, h, -d), P(w, h, d), P(-w, h, d)], (0, 1, 0), c, a)
    if y > .3: quad([P(-w, 0, -d), P(w, 0, -d), P(w, 0, d), P(-w, 0, d)], (0, -1, 0), tint(c, .75), a)
    for u0, t0, u1, t1, n in ((-w, d, w, d, (s, 0, k)), (w, -d, -w, -d, (-s, 0, -k)), (w, d, w, -d, (k, 0, -s)), (-w, -d, -w, d, (-k, 0, s))):
        quad([P(u0, 0, t0), P(u1, 0, t1), P(u1, h, t1), P(u0, h, t0)], n, c, a)
def beam(p, q, r, c, a):
    p, q = np.array(p, float), np.array(q, float); t = q-p; t /= np.linalg.norm(t)
    e = np.cross(t, (0, 1, 0) if abs(t[1]) < .9 else (1, 0, 0)); e /= np.linalg.norm(e); f = np.cross(t, e)
    for k in range(6):
        g = [math.cos(i*math.pi/3)*e+math.sin(i*math.pi/3)*f for i in (k, k+1)]
        quad([p+g[0]*r, p+g[1]*r, q+g[1]*r, q+g[0]*r], g[0]+g[1], c, a)
def extrude(tris, edges, place, depth, out, c, a):
    for t in tris: tri([place(x, y, depth) for x, y in t], out, hexa(c), a)
    for (x0, y0), (x1, y1) in edges:
        p = [place(x0, y0, 0), place(x1, y1, 0), place(x1, y1, depth), place(x0, y0, depth)]
        quad(p, out, tint(c, .62), a)
def text(body, font, height, depth, place, out, c, a=SIGN, res=2):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = body; cu.font = bpy.data.fonts.load(font, check_existing=True); cu.resolution_u = res; cu.align_x = 'CENTER'
    o = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(o); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    v = np.array([(p.co.x, p.co.y) for p in me.vertices]); k = height/np.ptp(v[:, 1]); v = (v-[0, v[:, 1].min()])*k
    me.calc_loop_triangles(); T = [tuple(t.vertices) for t in me.loop_triangles]; count = {}
    for t in T:
        for i, j in zip(t, t[1:]+t[:1]): count[frozenset((i, j))] = count.get(frozenset((i, j)), 0)+1
    extrude([[v[i] for i in t] for t in T], [[v[i] for i in e] for e, n in count.items() if n == 1 and len(e) == 2] if depth > .05 else [], place, depth, out, c, a)
    return np.ptp(v[:, 0])
def sign(w, body, font, u, y, height, d, c, depth=.18, a=SIGN): return text(body, font, height, depth, lambda x, v, t: w.p(u+x, y+v, d+t), w.out(), c, a)

# ---------- The Paragon and the Ascott ----------
def paragon(ring, top):
    for w in walls(ring):
        n = max(1, round(w.l/6.2)); b = w.l/n
        w.face(0, w.l, 5.1, top, 0, 0xcfc4ae, STONE)
        if w.l < 3: w.face(0, w.l, 0, 5.1, 0, 0x8d8271, STONE); continue
        w.bar(0, w.l, 5.0, 6.15, 0, .42, 0x3e3a36, METAL); w.bar(0, w.l, top-.7, top+.55, 0, .35, 0xe4dbc8, STONE); w.bar(0, w.l, 9.95, 10.2, 0, .16, 0xe4dbc8, STONE)
        for i in range(n):
            u, v = i*b, (i+1)*b
            w.face(u+.45, v-.45, .35, 5.0, -.35, [(.50, .43, .35), (.36, .37, .39), (.56, .46, .34)][i % 3], LOBBY); w.face(u+.45, v-.45, 0, .35, -.3, 0x3b3734, STONE)
            for k in (1, 2, 3): w.bar(u+b*k/4-.04, u+b*k/4+.04, .35, 5.0, -.35, -.25, 0x6d5a40, METAL)
            w.bar(u-.45 if i else 0, u+.45, 0, 5.0, -.4, .12, 0xb6aa94, STONE)
            w.face(u+.7, v-.7, 6.9, 9.6, .03, (.74, .84, .9), ROOM, ((0, 0), (3, 0), (3, 1), (0, 1))); w.face(u+.7, v-.7, 10.9, 15.2, .03, tint(0x7f9099, .9+.2*rng.random()), GLASS)
            for k in range(1, 6): w.bar(u+.7+(b-1.4)*k/6-.05, u+.7+(b-1.4)*k/6+.05, 10.9, 15.2, 0, .3, 0xb59c6d, METAL)
        w.bar(w.l-.45, w.l, 0, 5.0, -.4, .12, 0xb6aa94, STONE)
    cap(ring, top, 0x8e8b84, STONE)

def ascott(ring, base):
    lo, hi = np.array([-381.9, 91.3]), np.array([-433.6, 135.3]); g = (hi-lo)/((hi-lo)@(hi-lo))
    roof = lambda x, z: 79+13.5*float(np.clip((np.array([x, z])-lo)@g, 0, 1))
    step = 3.18; W = walls(ring)
    for w in W:
        n = max(1, round(w.l/2.9)); b = w.l/n; R = lambda u: roof(*(w.a+w.r*u))
        for f in range(40):
            y = base+f*step
            for i in range(n):
                ta, tb = R(i*b), R(i*b+b)
                if y >= min(ta, tb): 
                    if y >= max(ta, tb): continue
                    ta, tb = max(ta, y), max(tb, y)
                room = rng.random() < .13; k = .92+.12*rng.random()+.08*math.sin(i*.7+f*.23); ha, hb = min(y+step, ta), min(y+step, tb)
                e, h = int(rng.integers(8)), int(rng.integers(8))
                quad([w.p(i*b, y), w.p(i*b+b, y), w.p(i*b+b, hb), w.p(i*b, ha)], w.out(), (.92, .97, 1) if room else tint(0x91a5ad, k), ROOM if room else GLASS,
                    ((e, h), (e+1, h), (e+1, h+(hb-y)/step), (e, h+(ha-y)/step)))
            ends = [u for u in np.linspace(0, w.l, 60) if R(u) > y+.4]
            if f and ends and w.l > 2: w.bar(ends[0], ends[-1], y-.09, y+.09, 0, .07, 0xaab4b8, METAL)
            u = rng.random()*7
            while w.l > 6 and f and u < w.l-3:                      # scattered white blades, denser toward the south-west
                q = min(w.l-.2, u+rng.choice([2.9, 5.8, 8.7])); dense = .25+.4*float((w.a+w.r*u-lo)@g)
                if rng.random() < dense and min(R(u), R(q)) > y+.6: w.bar(u, q, y+.05, y+.5, 0, .5, 0xe9ecec, METAL)
                u = q+rng.choice([2.9, 5.8])
        for i in range(n+1): w.bar(max(0, i*b-.035), min(w.l, i*b+.035), base, R(min(w.l, i*b)), 0, .09, 0x59666b, METAL)
        quad([w.p(0, R(0)-.5, .12), w.p(w.l, R(w.l)-.5, .12), w.p(w.l, R(w.l)+.5, .12), w.p(0, R(0)+.5, .12)], w.out(), 0xdfe5e6, METAL)
    cap(ring, roof, 0x7b858a, STONE)
    w = min(W, key=lambda w: abs(w.l-33.8)+50*(w.o[0]+w.o[1] > 0)); u = w.l*.62
    sign(w, 'ASCOTT', LAT, u, roof(*(w.a+w.r*u))-6.6, 3.1, .25, 0x2f62a8)

# ---------- MGM corner ----------
LION = [(0, 4.1), (.35, 4.75), (1.0, 5.35), (1.8, 5.5), (2.7, 5.2), (3.3, 4.55), (4.1, 4.3), (5.4, 4.05), (6.7, 4.0), (7.7, 3.65), (8.5, 3.0), (9.15, 2.3), (9.7, 2.0), (10.05, 2.35), (9.8, 2.95),
    (9.35, 3.3), (9.75, 3.75), (10.35, 3.4), (10.65, 2.6), (10.35, 1.8), (9.6, 1.4), (8.9, 1.45), (8.75, .95), (9.55, .45), (10.4, .35), (10.4, 0), (9.2, 0), (7.7, .85), (7.2, 1.5), (6.4, 1.35),
    (5.7, .7), (6.4, .35), (6.4, .05), (5.1, .05), (4.75, .55), (5.1, 1.3), (4.2, 1.5), (3.5, 1.3), (3.4, .65), (4.0, .4), (4.0, .08), (2.75, .08), (2.45, .7), (2.35, 1.45), (1.2, 1.25), (.3, .55),
    (-1.0, .45), (-1.05, .8), (-.1, 1.05), (.75, 1.9), (1.1, 2.6), (.75, 2.95), (.3, 2.85), (.2, 3.2), (-.05, 3.45), (.1, 3.75)]
def drum():
    cx, cz, r, a0, a1, n = -485.35, 74.6, 11.95, math.radians(-150), math.radians(60), 42
    P = lambda t, y, d=0.: (cx+(r+d)*math.cos(t), y, cz+(r+d)*math.sin(t)); D = lambda t: (math.cos(t), 0, math.sin(t))
    ring = lambda y, h, d, c, a, f=1: [quad([P(s, y, d), P(e, y, d), P(e, h, d), P(s, h, d)], D(s), c, a) for s, e in zip(np.linspace(a0, a1, n//f+1)[:-1], np.linspace(a0, a1, n//f+1)[1:])]
    def ledge(y, h, d, c, a):
        ring(y, h, d, c, a)
        for s, e in zip(np.linspace(a0, a1, n+1)[:-1], np.linspace(a0, a1, n+1)[1:]):
            for q, k in ((y, -1), (h, 1)): quad([P(s, q, -.2), P(e, q, -.2), P(e, q, d), P(s, q, d)], (0, k, 0), c, a)
    # Street level after photographs of the podium: pale stone piers, dark bronze panels in courses with
    # shadowed joints between them, and a few glazed doorways. Every bay is six facets wide.
    ring(0, .4, .04, 0x3a3530, STONE); ledge(5.2, 6.1, .5, 0xb58b52, METAL)
    e = np.linspace(a0, a1, n+1)
    for i in range(n):
        l, q, k = e[i], e[i+1], i % 6; at = lambda y, h, d, c, f, l=l, q=q: quad([P(l, y, d), P(q, y, d), P(q, h, d), P(l, h, d)], D(l), c, f)
        if k == 0:
            at(.4, 5.2, .3, 0xb9ad98, STONE)
            for t_ in (l, q): quad([P(t_, .0, -.14), P(t_, .0, .3), P(t_, 5.2, .3), P(t_, 5.2, -.14)], (-math.sin(t_)*(1 if t_ == q else -1), 0, math.cos(t_)*(1 if t_ == q else -1)), 0xa2967f, STONE)
            at(0, .4, .33, 0x3a3530, STONE)
            quad([P(l+.03, 2.5, .36), P(q-.03, 2.5, .36), P(q-.03, 3.25, .36), P(l+.03, 3.25, .36)], D(l), 0xffd796, SIGN)
            for y, h in ((2.38, 2.5), (3.25, 3.37)): at(y, h, .4, 0x4a3a26, METAL)
        elif (i//6) % 2 and k in (2, 3, 4):
            at(.1, 3.1, -.1, 0x35444a, GLASS); at(3.25, 5.2, -.1, 0x46575c, GLASS); at(3.1, 3.25, .02, 0x8a6a3c, METAL)
            for t_ in (l, q) if k == 4 else (l,): quad([P(t_-.005, .1, .0), P(t_+.005, .1, .0), P(t_+.005, 5.2, .0), P(t_-.005, 5.2, .0)], D(t_), 0x8a6a3c, METAL)
            quad([P(q-.016, .95, .05), P(q-.012, .95, .05), P(q-.012, 1.75, .05), P(q-.016, 1.75, .05)], D(q), 0xd8b36a, METAL)
        else:
            at(.4, 5.2, -.06, 0x191411, STONE)
            for y in (.44, 1.64, 2.84, 4.04): at(y, y+1.11, .05, tint(0x5f4636, .88+.2*rng.random()), METAL); at(y+1.11, y+1.16, .0, 0x120e0c, STONE)
    t = np.linspace(a1, a0, n+1); u = np.linspace(0, 1, n+1)
    for i in range(n): quad([P(t[i], 6.3, .22), P(t[i+1], 6.3, .22), P(t[i+1], 15.3, .22), P(t[i], 15.3, .22)], D(t[i]), (1, 1, 1), SCREEN, ((u[i], 0), (u[i+1], 0), (u[i+1], 1), (u[i], 1)))
    ledge(6.1, 6.3, .3, 0x2c2a28, METAL); ledge(15.3, 15.6, .34, 0x2c2a28, METAL)
    for i in range(n):
        for y in (15.6, 18.3, 21.):
            quad([P(t[i], y), P(t[i+1], y), P(t[i+1], y+2.62), P(t[i], y+2.62)], D(t[i]), tint(0x92816a, .92+.14*rng.random()), METAL)
        if i % 3 == 0:
            quad([P(t[i]-.004, 15.6, .03), P(t[i]+.004, 15.6, .03), P(t[i]+.004, 23.6, .03), P(t[i]-.004, 23.6, .03)], D(t[i]), 0x4e4539, METAL)
    ledge(23.6, 24.1, .3, 0xb58b52, METAL)
    cap([P(s, 0)[::2] for s in np.linspace(a0, a1, n+1)], 23.8, 0x77706a, STONE)
    for m in (-100, 5):
        m = math.radians(m); place = lambda x, y, d, m=m: P(m-x/r, y, d+.05)
        text('MGM', LAT, 2.5, .3, lambda x, y, d: place(x, y+15.95, d), D(m), 0xffc65a)
        flat = [Vector((x, y, 0)) for x, y in LION]; put = lambda x, y, d: place((x-4.9)*.98, y*.86+19., d)
        extrude([[LION[i] for i in q] for q in tessellate_polygon([flat])], list(zip(LION, LION[1:]+LION[:1])), put, .55, D(m), 0xe9a93e, SIGN)

# ---------- Praceta 24 de Junho ----------
STEEL, RED, ORANGE = 0xaeb4b6, 0xc02a2f, 0xe8622c
def shelter(x0, x1, z=29.3):
    n = round((x1-x0)/3.4)
    arc = [(.0, -.03), (.02, 1.5), (.1, 2.25), (.42, 2.68), (1.0, 2.86), (1.8, 2.9), (2.5, 2.84)]
    for i in range(n+1):
        x = x0+(x1-x0)*i/n
        for (a, y), (b, h) in zip(arc, arc[1:]): beam((x, y, z+a), (x, h, z+b), .085, STEEL, METAL)
    for i in range(n):
        a, b = x0+(x1-x0)*i/n+.1, x0+(x1-x0)*(i+1)/n-.1
        for (p, y), (q, h) in zip(arc[3:], arc[4:]): quad([(a, y+.09, z+p), (b, y+.09, z+p), (b, h+.09, z+q), (a, h+.09, z+q)], (0, 1, 0), 0x8fa3a8, GLASS)
        quad([(a, .55, z+.03), (b, .55, z+.03), (b, 2.1, z+.06), (a, 2.1, z+.06)], (0, 0, 1), 0x9db3b6, GLASS)
        if i % 2: box((a+b)/2, .42, z+.55, 2.3, .07, .38, 0x8b6a45, STONE); [beam((x, -.03, z+.55), (x, .43, z+.55), .035, STEEL, METAL) for x in (a+.6, b-.6)]
    for y, a in ((2.95, 2.5), (2.7, .42)): beam((x0-.3, y, z+a), (x1+.3, y, z+a), .06, STEEL, METAL)
def stop_sign(x, z, routes, name='城市日前地', code='M268'):
    beam((x, -.03, z), (x, 3.0, z), .045, RED, METAL); box(x, 2.95, z, 1.35, 1.2, .1, 0xf4f3ee, STONE); box(x, 4.02, z, 1.37, .16, .12, RED, SIGN); box(x-.52, 3.55, z, .32, .6, .12, RED, SIGN); box(x, 2.72, z, .62, .24, .1, RED, SIGN)
    for k in (1, -1):
        F = lambda dx, y, x=x: (lambda u, v, d: (x+k*(u+dx), y+v, z+k*(.066+d)))
        text(name, KAI, .2, .01, F(.17, 3.76), (0, 0, k), 0x24211f, STONE, 1); text(code, LAT, .15, .01, F(0, 2.77), (0, 0, k), 0xffffff, SIGN, 1)
        for i, q in enumerate(routes): text(q, LAT, .1, .01, F(-.24+.27*(i % 4), 3.53-.21*(i//4)), (0, 0, k), 0x24211f, STONE, 1)
def bus(x, z, yaw, route, l=10.6):
    s, k = math.sin(yaw), math.cos(yaw); A = lambda u, t: (x+u*k+t*s, z-u*s+t*k)
    def part(u, y, t, w, h, d, c, a): q = A(u, t); box(q[0], y, q[1], w, h, d, c, a, yaw)
    part(0, .32, 0, 2.48, .62, l, 0xf1efe9, METAL); part(0, .94, 0, 2.5, .2, l+.02, ORANGE, METAL); part(0, 1.14, 0, 2.44, 1.33, l-.06, 0x1b2226, GLASS); part(0, 2.47, 0, 2.5, .16, l+.02, ORANGE, METAL); part(0, 2.63, 0, 2.48, .38, l, 0xf1efe9, METAL); part(0, 3.0, -.6, 1.7, .22, 5., 0xdcdad4, METAL)
    for t in (l/2-2.6, -l/2+2.7):
        for u in (-1.13, 1.13):
            q = A(u, t); e = np.array([k, 0, -s])*.17; p = np.array([q[0], .48, q[1]]); m = [np.array([s, 0, k])*math.cos(i*math.pi/7)*.48+np.array([0, math.sin(i*math.pi/7)*.48, 0]) for i in range(15)]
            for i in range(14):
                quad([p+m[i]-e, p+m[i+1]-e, p+m[i+1]+e, p+m[i]+e], m[i], 0x17181a, STONE)
                for g in (1, -1): tri([p+e*g, p+m[i]+e*g, p+m[i+1]+e*g], e*g/.17, hexa(0x33363a), STONE); tri([p+e*g*1.05, p+m[i]*.5+e*g*1.05, p+m[i+1]*.5+e*g*1.05], e*g/.17, hexa(0xb9bcbe), METAL)
    for t in (l/2-1.25, -.4): part(-1.235, .42, t, .05, 2., 1.25, 0x2a3338, GLASS); part(-1.25, .42, t, .06, 2., .05, 0xd5d3cd, METAL)
    part(0, 2.5, l/2+.02, 1.7, .33, .05, 0x141414, METAL); c = np.array([s, 0, k]); right = np.array([k, 0, -s])
    text(route+' 關閘', KAI, .22, .01, lambda u, v, d: tuple(np.array([x, 2.55+v, z])+right*u+c*(l/2+.06+d)), c, 0xffb13c, SIGN, 1)
    for u in (-.95, .95): part(u, .62, l/2+.01, .36, .16, .04, 0xfdf6e0, SIGN); part(u, .7, -l/2-.01, .22, .3, .04, 0xb8242a, SIGN)
def barrier(x, z, yaw):
    s, k = math.sin(yaw), math.cos(yaw); P = lambda u, y: (x+u*k, y, z-u*s)
    for y in (.3, 1.02): beam(P(-.95, y), P(.95, y), .035, 0x1f62b5, METAL)
    for i in range(9): beam(P(-.95+i*.2375, .3), P(-.95+i*.2375, 1.02), .022 if i % 8 else .04, 0x2a74cc, METAL)
    for u in (-.7, .7): box(P(u, 0)[0], .02, P(u, 0)[2], .12, .28, .55, 0x1f62b5, METAL, yaw)
def berths():
    """Collision only: terminus-buses.ts draws the modelled buses."""
    for i, x in enumerate((-569, -556, -543)): bus(x, 43, -math.pi/2, ['3A', '50', '7'][i])
def kiosk(x, z):
    box(x, .1, z, 3.4, 2.55, 2.1, 0xb8322c, METAL); box(x, 2.65, z, 3.9, .2, 2.7, 0xe7e2d6, METAL)
    for k in (-1, 1): box(x, 1.2, z+k*1.06, 2.7, 1.15, .05, (.62, .52, .38), LOBBY); box(x, 1.05, z+k*1.2, 2.9, .07, .4, 0xd8d3c7, METAL); box(x, 2.38, z+k*1.07, 3.3, .24, .06, 0xffe9c0, SIGN)
def terminus():
    shelter(-577, -555); shelter(-546, -524)
    stop_sign(-551.8, 31.6, ['7', '29', '50', '50B', '60', 'MT1', 'MT2', 'N1A']); stop_sign(-579.2, 31.6, ['3A', '3AX', '7', '29', '50', 'N2'])
    # Yellow no-stopping zigzag, one unbroken run beside the platform, mitred at each turn.
    pts = [np.array([-577.5+i*2.65, 33.25 if i % 2 else 35.85]) for i in range(21)]; edge = []
    for i, q in enumerate(pts):
        d = [(b-a)/np.linalg.norm(b-a) for a, b in zip(pts[max(0, i-1):i+2], pts[max(0, i-1)+1:i+2])]; o = sum(np.array([-t[1], t[0]]) for t in d); o /= np.linalg.norm(o)
        o *= .1/(o@np.array([-d[0][1], d[0][0]])); edge.append((q+o, q-o))
    for (a, b), (c, d) in zip(edge, edge[1:]): quad([(a[0], .022, a[1]), (c[0], .022, c[1]), (d[0], .022, d[1]), (b[0], .022, b[1])], (0, 1, 0), 0xe3ab26, STONE)
    for i in range(7): barrier(-534+i*2.0, 47.0, 0)
    for i in range(3): barrier(-535.1, 48.1+i*2-.0 if i < 2 else 51.2, math.pi/2)
    kiosk(-528, 49.4); kiosk(-518, 49.4)

if __name__ == '__main__':
    fonts, city, out = sys.argv[sys.argv.index('--')+1:]
    KAI, LAT = [os.path.join(fonts, f) for f in ('lxgwwenkaitc-LXGWWenKaiTC-Bold.ttf', 'philosopher-Philosopher-Bold.ttf')]
    lots = {b['id']: [tuple(p) for p in b['points']] for b in json.loads(gzip.open(city).read())['buildings'] if b['id'] in LOTS}
    paragon(lots[PARAGON], 17.); a = len(rows); ascott(lots[ASCOTT], 17.); b = len(rows)
    W = walls(lots[PARAGON]); south = max(W, key=lambda w: w.o[1]*w.l); north = max(W, key=lambda w: -w.o[1]*w.l); east = max(W, key=lambda w: w.o[0]*w.l)
    for w in (south, north, east):
        sign(w, 'THE PARAGON', LAT, w.l*.5, 5.3, .55, .44, 0xf3d08c, .06); sign(w, '天鑽', KAI, w.l*.5, 15.35 if w is not east else 15.35, .9, .2, 0xf3d08c, .1)
    drum(); c = len(rows); terminus()
    drawn = len(rows); berths(); np.save(out.replace('.npy', '-berths.npy'), np.array(rows[drawn:], np.float32).reshape(-1, 3, 12)); del rows[drawn:]
    s = np.array(rows, np.float32).reshape(-1, 3, 12); v = s[:, :, 6:9]
    s[:, :, 6:9] = np.where(v <= .04045, v/12.92, ((v+.055)/1.055)**2.4)   # colours above are sRGB, vertices are linear
    np.save(out, s)
    print('NAPE', len(s), 'triangles; ascott', (b-a)//3, 'drum', (c-b)//3, 'terminus', len(s)-c//3)
