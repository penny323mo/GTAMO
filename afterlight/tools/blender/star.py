"""StarWorld Hotel, Macau. Original model from OSM way outlines and heights (ODbL)
and proportions measured on 2026 CC0 street photographs. No photograph is copied.

blender -b --python tools/blender/star.py -- <work folder> <output.glb> [preview.png]
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from kit import *

work, out, *rest = sys.argv[sys.argv.index('--')+1:]
fonts = os.path.join(work, '../../fonts')
KAI, LAT = [os.path.join(fonts, f) for f in ('lxgwwenkaitc-LXGWWenKaiTC-Bold.ttf', 'philosopher-Philosopher-Bold.ttf')]
reset(); rng = np.random.default_rng(422413329)

NW, SW, NE = (-437.04, -267.45), (-443.48, -169.12), (-378.88, -263.43)
unit = lambda a, b: tuple(np.subtract(b, a)/np.linalg.norm(np.subtract(b, a)))
L, W, TOP = 98.54, 58.3, 162.5
F = Frame(NW, unit(NW, SW), unit(NW, NE), (-411, -214))

# ---------- surfaces ----------
def grid(h, w): return np.mgrid[0:h, 0:w].astype(np.float32)
def noise(h, w, n):
    a = rng.random((n+1, n+1)); a[-1] = a[0]; a[:, -1] = a[:, 0]
    y, x = grid(h, w); y, x = y/h*n, x/w*n; i, j = y.astype(int), x.astype(int); f, g = y-i, x-j
    f, g = f*f*(3-2*f), g*g*(3-2*g)
    return (a[i, j]*(1-f)+a[i+1, j]*f)*(1-g)+(a[i, j+1]*(1-f)+a[i+1, j+1]*f)*g
def rgb(a, *c): return np.repeat(a[..., None], 3, 2)*np.array(c)
def save(n, a): return image(n, a, os.path.join(work, n+'.png'))

def slats():      # one 6 × 5.9 m course of perforated aluminium
    n = 512; y, x = grid(n, n); v = .60+.06*(noise(n, n, 8)-.5)
    dots = ((x % 8-3.5)**2+(y % 8-3.5)**2 < 6.5); v = np.where(dots, v*.62, v)
    sheet = np.floor(x/128); v *= 1+.05*np.sin(sheet*2.4)
    v = np.where((x % 128 < 3) | (y % 256 < 3), v*.45, v)
    v *= .84+.2*(1-y/n)
    # At night a lamp trough at the foot of every course washes the mesh above it.
    wash = .34+.66*np.exp(-(1-y/n)*3.1); trough = (y > n*.965)
    g = rgb(wash*(.55+.45*v/.6)*np.where(dots, .75, 1), .62, .215, .028); g[trough] = (1, .56, .17)
    return save('slat', rgb(v, .97, 1, 1.02)), save('slat-glow', g)
def tower(name, glass, band, line, share):   # 12 bays of 1.45 m × 4 storeys of 3.45 m
    h, w = 512, 1024; y, x = grid(h, w); fh, bw = h/4, w/12
    fy, fx = (y % fh)/fh, (x % bw)/bw; cell = rng.random((4, 12))[(y//fh).astype(int), np.minimum((x//bw).astype(int), 11)]
    a = rgb(.72+.5*cell*(1-fy*.35), *glass)
    spand = fy > 1-share; a[spand] = (rgb(.93+.07*noise(h, w, 16), *band))[spand]
    blue = (fy > 1-share-.05) & ~spand; a[blue] = line
    a[(fx < .045) & ~spand] *= .5; a[(fx < .03) & spand] *= .82; a[fy > .975] *= .35
    g = np.zeros((h, w, 3)); lit = (cell > .8) & ~spand & ~blue & (fx > .05)
    g[lit] = (rgb(.13+.3*(cell-.8), 1, .76, .48))[lit]; g[blue] = (.02, .19, 1.); g[spand] = rgb(np.exp(-(1-fy)*9), .003, .022, .11)[spand]
    return save(name, a), save(name+'-glow', g)
def veil():       # tall fritted glass of the north podium, 4 bays of 1.5 m × 5 m
    n = 512; y, x = grid(n, n); b = (x//128); v = .8+.12*np.sin(b*2.1)+.14*(noise(n, n, 6)-.5)-.22*y/n
    a = rgb(v, .50, .64, .60); a[(x % 128 < 4) | (y < 5)] = (.30, .34, .34)
    return save('veil', a), save('veil-glow', rgb(.25+.6*(y/n)**2, .10, .58, 1)*np.where((x % 128 < 4)[..., None], .3, 1))
def clad():       # red-brown south wall with dark ribbon windows, 6 × 5.9 m
    n = 256; y, x = grid(n, n); v = .9+.12*(noise(n, n, 8)-.5); a = rgb(v, .40, .165, .125)
    a[(x % 64 < 2) | (y % 43 < 1.5)] *= .62
    r = (y > 150) & (y < 214); a[r] = rgb(.8+.3*noise(n, n, 5), .055, .062, .07)[r]
    a[(y > 145) & (y <= 150)] = (.55, .42, .36)
    return save('clad', a)
def lobby():      # bronze screens and warm hall behind glass, 9.7 × 5.6 m
    h, w = 512, 1024; y, x = grid(h, w); u, v = x/w, y/h
    a = rgb(.55+.35*noise(h, w, 9), .36, .22, .10); beads = (np.sin(u*math.pi*46)**2)*(.55+.45*np.sin(v*math.pi*30)**2)
    hall = (u > .06) & (u < .57) & (v > .16); a[hall] = (rgb(.16+.85*beads*(.45+.55*np.sin(u*9)**2), .95, .56, .17))[hall]
    door = (u > .66) & (u < .95) & (v > .3); a[door] = (rgb(.34+.2*noise(h, w, 7), .75, .62, .45))[door]
    a[v > .72] = (rgb(.6+.2*noise(h, w, 5), .30, .22, .16))[v > .72]
    frame = (np.abs(u*8 % 1-.5) > .478) | (np.abs(v-.42) < .008) | (v < .015); a[frame] = (.09, .075, .06)
    g = a*np.where(frame, 0, .75+.4*(1-v))[..., None]
    return save('lobby', a), save('lobby-glow', g)

wt = tower('white', (.30, .40, .46), (.80, .85, .86), (.10, .16, .62), .46)
bl = tower('blue', (.115, .215, .335), (.50, .60, .70), (.10, .18, .70), .15)
sl, ve, lo = slats(), veil(), lobby(); art = bpy.data.images.load(os.path.join(work, 'board.png'))
M = dict(
  slat=material('slat', metal=.35, rough=.46, tex=sl[0], glow=sl[1]),
  white=material('white', metal=.25, rough=.22, tex=wt[0], glow=wt[1]),
  blue=material('blue', metal=.55, rough=.10, tex=bl[0], glow=bl[1]),
  veil=material('veil', metal=.35, rough=.13, tex=ve[0], glow=ve[1]),
  clad=material('clad', metal=.05, rough=.6, tex=clad()),
  lobby=material('lobby', metal=.2, rough=.3, tex=lo[0], glow=lo[1]),
  board=material('board', rough=.55, tex=art, glow=art),
  trim=material('trim', metal=.35, rough=.45),
  gold=material('gold', (.66, .30, .035), metal=.55, rough=.34, emit=(1, .42, .05)),
  lamp=material('lamp', (1, .93, .78), rough=.5, emit=(1, .86, .60)))
S = {k: Sheet(k, m, {'slat': (6, 5.9), 'white': (17.4, 13.8), 'blue': (17.4, 13.8), 'veil': (6, 5), 'clad': (6, 5.9), 'lobby': (9.7, 5.6)}.get(k, (1, 1))) for k, m in M.items()}
P = F.p

# ---------- building blocks ----------
def wall(k, a, b, y0, y1, tint=(1, 1, 1), v0=None, u0=0, lean=0, out_=(0, 0)):
    """a and b are (u, w), left to right for someone outside. lean pushes the foot outward."""
    n = math.hypot(b[0]-a[0], b[1]-a[1]); v = y0 if v0 is None else v0
    q = lambda e, y, f: P(e[0]+out_[0]*f, y, e[1]+out_[1]*f)
    S[k].quad([q(a, y0, lean), q(b, y0, lean), q(b, y1, 0), q(a, y1, 0)], [(u0, v), (u0+n, v), (u0+n, v+y1-y0), (u0, v+y1-y0)], tint)
def lid(k, u0, u1, w0, w1, y, tint, up=True):
    q = [P(u0, y, w0), P(u1, y, w0), P(u1, y, w1), P(u0, y, w1)]
    S[k].quad(q if up else q[::-1], [(u0, w0), (u1, w0), (u1, w1), (u0, w1)], tint)
def sides(u0, u1, w0, w1): return dict(W=((u0, w0), (u1, w0)), S=((u1, w0), (u1, w1)), E=((u1, w1), (u0, w1)), N=((u0, w1), (u0, w0)))
OUT = dict(W=(0, -1), S=(1, 0), E=(0, 1), N=(-1, 0))
def box(k, u0, u1, w0, w1, y0, y1, tint=(1, 1, 1), faces='WSEN', top=None, base=None, v0=0):
    for f in faces: a, b = sides(u0, u1, w0, w1)[f]; wall(k, a, b, y0, y1, tint, v0)
    if top: lid('trim', u0, u1, w0, w1, y1, top)
    if base: lid('trim', u0, u1, w0, w1, y0, base, False)
def bar(u0, u1, w0, w1, y0, y1, tint, k='trim'):
    for f in 'WSEN': a, b = sides(u0, u1, w0, w1)[f]; wall(k, a, b, y0, y1, tint)
    lid(k, u0, u1, w0, w1, y1, tint); lid(k, u0, u1, w0, w1, y0, tuple(c*.6 for c in tint), False)
STEEL, DARK, PALE, ROOF = (.36, .38, .40), (.10, .105, .115), (.62, .64, .65), (.27, .28, .29)

def courses(face, u0, u1, w0, w1, y0, y1, n=13):
    """Shingled mesh screens. The red wall behind shows through in drifting diagonals."""
    (a, b), o = sides(u0, u1, w0, w1)[face], OUT[face]; size = math.hypot(b[0]-a[0], b[1]-a[1]); m = max(1, round(size/3)); h = (y1-y0)/n
    at = lambda t: (a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t)
    def dye(t, y):
        s = t*size; k = math.sin(s*.19-y*.105+1.2*math.sin(y*.06))+.6*math.sin(s*.47-y*.16+2)
        k = max(0, min(1, (k-.15)*.75)); return tuple(c*(1-k)+r*k for c, r in zip((1, 1.01, 1.02), (.95, .69, .62)))
    for j in range(n):
        y = y0+j*h
        for i in range(m):
            p, q = i/m, (i+1)/m
            c = [dye(p, y), dye(q, y), dye(q, y+h), dye(p, y+h)]
            e, f = at(p), at(q); r = lambda z, yy, d: P(z[0]+o[0]*d, yy, z[1]+o[1]*d)
            S['slat'].quad([r(e, y+.34, .62), r(f, y+.34, .62), r(f, y+h, .16), r(e, y+h, .16)],
                [(p*size, 0), (q*size, 0), (q*size, 5.9), (p*size, 5.9)], c)
        ends = [at(0), at(1)]; r = lambda z, yy, d: P(z[0]+o[0]*d, yy, z[1]+o[1]*d)
        for lo_, hi_, d0, d1, t in ((y, y+.34, .92, .92, STEEL), (y+.34, y+.341, .92, .55, PALE), (y-.001, y, .0, .92, DARK)):
            S['trim'].quad([r(ends[0], lo_, d0), r(ends[1], lo_, d0), r(ends[1], hi_, d1), r(ends[0], hi_, d1)], tint=t)
    wall('trim', a, b, y0, y1, DARK)

# ---------- podium ----------
CAN, DECK, POD = 7.05, 9.9, 38.2
box('veil', 0, POD, 0, W, DECK, 29.2, faces='NE'); wall('veil', (0, 0), (POD, 0), DECK, 29.2)
bar(-.35, POD, -.35, W+.35, 29.2, 30.3, (.50, .53, .54))
lid('trim', 0, POD, 0, W, 29.9, ROOF)
for w in np.arange(0, W+.1, 4.86): bar(-.32, 0, w-.07, w+.07, DECK, 29.2, STEEL)
for y in (14.8, 19.7, 24.6): bar(-.2, 0, 0, W, y, y+.12, STEEL)
# glass balustrade on the terrace
for f in 'NW': a, b = sides(.3, POD, .3, W-.3)[f]; wall('veil', a, b, 30.3, 31.4, (1.2, 1.2, 1.2))
# the great sign
bar(1.2, 37.1, -.62, 0, 10.1, 29.0, DARK)
S['board'].quad([P(1.5, 10.4, -.64), P(36.8, 10.4, -.64), P(36.8, 28.7, -.64), P(1.5, 28.7, -.64)], [(0, 0), (1, 0), (1, 1), (0, 1)])

# ---------- grey screens, red south wall, recessed court ----------
WING, EAST, BASE, HEAD = 13.4, 45.4, 13.6, 88.3
wall('veil', (POD, 0), (L, 0), DECK, BASE, v0=0)
courses('W', POD, L, 0, W, BASE, HEAD)
courses('N', POD, L, 0, WING, 30, HEAD, 10); courses('N', POD, L, EAST, W, 30, 78, 8)
courses('E', POD, L, 0, W, DECK, HEAD)
wall('trim', (POD, WING), (POD+9, WING), 30, HEAD, DARK)
S['trim'].quad([P(POD+9, 30, EAST), P(POD, 30, EAST), P(POD, HEAD, EAST), P(POD+9, HEAD, EAST)][::1], tint=DARK)
wall('blue', (POD+9, EAST), (POD+9, WING), 30, HEAD, (.55, .55, .58))
a, b = sides(0, L, 0, W)['S']
wall('clad', a, b, 14.6, HEAD-1.2, v0=0); wall('veil', a, b, DECK, 14.6, (1.25, 1.25, 1.2), v0=0); wall('trim', a, b, HEAD-1.2, HEAD, STEEL)
lid('trim', POD, L, 0, W, HEAD, ROOF)
# screen at the south-west corner
bar(L, L+.7, 1, 20, 10.6, 20.4, DARK)
S['board'].quad([P(L+.72, 10.9, 1.3), P(L+.72, 10.9, 19.7), P(L+.72, 20.1, 19.7), P(L+.72, 20.1, 1.3)], [(0, 0), (1, 0), (1, 1), (0, 1)])

# ---------- glass boxes hung over the court ----------
for u, w0, w1, y0, y1 in ((36.5, 13.0, 24.4, 66.8, 75.6), (37.4, 22.6, 36.4, 60.4, 68.2), (36.2, 13.0, 24.8, 50.0, 58.2), (36.8, 13.0, 31.0, 38.6, 48.6)):
    t = (.20, .21, .225)
    bar(u, POD+9.2, w0, w1, y0, y0+.9, t); bar(u, POD+9.2, w0, w1, y1-.8, y1, t)
    for w in (w0, w1-.5): bar(u, POD+9.2, w, w+.5, y0+.9, y1-.8, t)
    wall('white', (u+.35, w1-.5), (u+.35, w0+.5), y0+.9, y1-.8, (.8, .82, .84), v0=0)
    for w in np.arange(w0+2, w1-1, 1.7): bar(u+.2, u+.35, w-.05, w+.05, y0+.9, y1-.8, STEEL)

# ---------- hotel wings ----------
def wing(k, u0, u1, w0, w1, y0, y1, faces, rails, v0=0):
    box(k, u0, u1, w0, w1, y0, y1, faces=faces, top=ROOF, base=(.17, .175, .185), v0=v0)
    y = y0
    while y < y1-.3:
        bar(u0-rails, u1+rails, w0-rails, w1+rails, y, y+.14, PALE) if rails > .3 else None
        for f in faces:
            a, b = sides(u0-.16, u1+.16, w0-.16, w1+.16)[f]; wall('trim', a, b, y+.02, y+.2, PALE)
        y += 3.45
wing('white', 31.4, 88.4, -.5, 12.4, 85.9, TOP, 'WNES', 0)
wing('blue', 31.4, 88.4, 46.2, W+.2, 78.4, TOP, 'WNES', 0)
wing('blue', 63, 88.2, 12.4, 46.2, HEAD, TOP-1.4, 'NS', 0)
for y in (104, 146):    # service storeys
    for f in 'WN': a, b = sides(31.3, 88.5, -.62, 12.5)[f]; wall('trim', a, b, y, y+1.5, (.30, .32, .34))
bar(33, 87, .4, 11.6, TOP, TOP+1.6, STEEL); bar(33, 87, 47, W-.8, TOP, TOP+1.6, STEEL)
bar(31.1, 31.4, W-10, W-3, TOP-9.5, TOP-2, DARK)

def burst(u, y, size, d=-1.4):
    pts = 16
    ring = [(math.pi/2+i*math.pi/pts, size*(1 if i % 8 == 0 else .62 if i % 4 == 0 else .34 if i % 2 == 0 else .12)) for i in range(pts*2)]
    c = P(u, y, d-.7)
    for i in range(len(ring)):
        (a, r), (b, q) = ring[i], ring[(i+1) % len(ring)]
        S['gold'].quad([c, P(u-r*math.cos(a), y+r*math.sin(a), d), P(u-q*math.cos(b), y+q*math.sin(b), d)][::-1])
burst(80.5, 152.5, 6.2)

# ---------- canopy, columns and halls ----------
def canopy(f, u0, u1, w0, w1, y0, y1):
    bar(u0, u1, w0, w1, y0, y1, (.50, .53, .56))
bar(-2.6, L+.6, -3.1, 0, CAN+.35, DECK, (.25, .27, .29)); bar(-3.1, 0, 0, W, CAN+.35, DECK, (.25, .27, .29))
for y in (CAN+1.2, CAN+2.0): bar(-2.7, L+.7, -3.2, -3.1, y, y+.06, DARK); bar(-3.2, -3.1, -3.1, W, y, y+.06, DARK)
bar(L, L+7.5, -1, W, 8.7, 9.0, (.55, .62, .64)); bar(L+7.3, L+7.6, -1, W, 8.45, 9.2, PALE)
for w in np.arange(2, W, 5.4): bar(L, L+7.4, w-.09, w+.09, 9.0, 9.25, STEEL)
lid('trim', 0, L, -.02, 3.6, CAN, (.42, .33, .24), False)
for u in np.arange(2.2, L, 2.44):
    for w in (-1.9, 1.5): bar(u-.17, u+.17, w-.17, w+.17, CAN+(.3 if w < 0 else -.03), CAN+(.36 if w < 0 else .02), (1, 1, 1), 'lamp')
lo_, hi_ = .75, L-.76; pitch = (hi_-lo_)/10
wall('lobby', (lo_, 3.27), (hi_, 3.27), 0, CAN, v0=0)
wall('trim', (lo_, 0), (lo_, 3.27), 0, CAN, (.3, .24, .18)); wall('trim', (hi_, 3.27), (hi_, 0), 0, CAN, (.3, .24, .18))
wall('trim', (0, 0), (lo_, 0), 0, CAN, STEEL); wall('trim', (hi_, 0), (L, 0), 0, CAN, STEEL)
for j in range(11):
    u = lo_+j*pitch; r = .42; n = 12
    for i in range(n):
        a, b = i*2*math.pi/n, (i+1)*2*math.pi/n
        g = lambda t, y: P(u-r*math.sin(t), y, .2-r*math.cos(t))
        S['trim'].quad([g(b, .5), g(a, .5), g(a, CAN), g(b, CAN)], tint=(.36, .34, .31)); S['trim'].quad([g(b, 0), g(a, 0), g(a, .5), g(b, .5)], tint=(.16, .15, .15))
for f in 'NSE':
    a, b = sides(0, L, 0, W)[f]; wall('lobby', a, b, 0, DECK-1.4 if f == 'S' else CAN+.4, (.8, .8, .8), v0=0)
if True:
    a, b = sides(0, L, 0, W)['S']; wall('trim', a, b, DECK-1.4, DECK, PALE)
    a, b = sides(0, L, 0, W)['E']; wall('trim', a, b, CAN+.4, DECK, STEEL)

signs = []
west = lambda c, y, d=3.24: (lambda X, Y, D: P(c+X, y+Y, -d-D))
north = lambda c, y, d=3.24: (lambda X, Y, D: P(-d-D, y+Y, c-X))
south = lambda c, y, d=.9: (lambda X, Y, D: P(L+d+D, y+Y, c+X))
signs.append(lettering('s1', '星際娛樂場', KAI, 2.9, .34, M['gold'], west(22, 7.55)))
signs.append(lettering('s2', 'StarWorld Casino', LAT, 2.35, .34, M['gold'], west(56, 7.6)))
signs.append(lettering('s3', '星際酒店', KAI, 2.7, .34, M['gold'], west(84, 7.55)))
signs.append(lettering('s4', 'StarWorld Casino', LAT, 2.35, .34, M['gold'], north(20, 7.6)))
signs.append(lettering('s5', '星際酒店 StarWorld Hotel', KAI, 1.9, .3, M['gold'], south(38, 11.2, .1)))

objs = {k: s.build() for k, s in S.items()}
objs['gold'] = join([objs['gold'], *signs], 'gold')
for k, o in objs.items():
    if o: o.name = k; bpy.context.view_layer.objects.active = o
print('TRIS', {k: sum(len(p.vertices)-2 for p in o.data.polygons) for k, o in objs.items() if o})
export(out)

if rest:      # quick look from the bus stop, matching the reference photograph
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x, sc.render.resolution_y = 960, 1280
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .8, .86, 1)
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 2; sun.rotation_euler = (.7, -.5, .3); sc.collection.objects.link(sun)
    from mathutils import Vector
    for i, (x, y, z, tx, ty, tz, fov) in enumerate(((-492, 1.7, -300, -424, 47, -243, 73.7), (-478, 1.7, -216, -440, 7, -236, 70), (-470, 1.7, -128, -432, 22, -178, 74))):
        cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
        g = lambda x, y, z: Vector((x+411, -(z+214), y)); cam.location = g(x, y, z)
        cam.rotation_euler = (g(tx, ty, tz)-cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.angle = math.radians(fov); cam.data.clip_end = 900
        sc.render.filepath = rest[0].replace('.png', f'{i}.png'); bpy.ops.render.render(write_still=True)
