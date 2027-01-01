"""Shop walls full of goods, modelled and lit here, then photographed straight on.
Blender -b --python tools/blender/goods.py -- outdir [kind ...], then node tools/blender/goods-pack.mjs outdir public/assets/goods.webp
Everything is built from plain shapes in this file: no outside model, photograph or brand.
Each picture is a wall 6 m wide and 3 m high, seen from the door."""
import bpy,sys,math,random
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:];out=args[0];only=args[1:]
W,H=6.0,3.0
R=random.Random(1)
def reset(seed):
    global R
    R=random.Random(seed);bpy.ops.wm.read_factory_settings(use_empty=True);mats.clear();protos.clear()
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=48;s.cycles.use_denoising=True;s.cycles.max_bounces=5
    try:
        p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='METAL';p.get_devices()
        for d in p.devices:d.use=True
        s.cycles.device='GPU'
    except Exception:pass
    s.render.resolution_x,s.render.resolution_y=1024,512;s.view_settings.view_transform='Standard';s.view_settings.exposure=-.22
    s.render.image_settings.file_format='PNG';s.world=bpy.data.worlds.new('w');s.world.use_nodes=True
    s.world.node_tree.nodes['Background'].inputs[0].default_value=(1,.96,.9,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.35
mats={};protos={}
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in(1,3,5)];return [(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4) for v in c]+[1]
def mat(name,colour=None,rough=.5,metal=0,glow=0,trans=0):
    """Without a colour the object's own is used."""
    if name in mats:return mats[name]
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if colour:b.inputs['Base Color'].default_value=lin(colour)
    else:
        o=m.node_tree.nodes.new('ShaderNodeObjectInfo');m.node_tree.links.new(o.outputs['Color'],b.inputs['Base Color'])
    if glow:b.inputs['Emission Color'].default_value=lin(colour);b.inputs['Emission Strength'].default_value=glow
    if trans:b.inputs['Transmission Weight'].default_value=trans
    mats[name]=m;return m
def mesh(name,verts,faces,materials,index=None,smooth=False,bevel=0,sub=0):
    d=bpy.data.meshes.new(name);d.from_pydata(verts,[],faces);d.update()
    for m in materials:d.materials.append(m)
    for i,p in enumerate(d.polygons):
        p.use_smooth=smooth
        if index:p.material_index=index[i]
    protos[name]=(d,bevel,sub);return d
def put(name,x,y,z,s=(1,1,1),yaw=0,colour='#ffffff',roll=0,pitch=0):
    d,bevel,sub=protos[name];o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o)
    o.location=(x,y,z);o.scale=s;o.rotation_euler=(pitch,roll,yaw);o.color=lin(colour)
    if bevel:m=o.modifiers.new('b','BEVEL');m.width=bevel;m.segments=2
    if sub:m=o.modifiers.new('s','SUBSURF');m.levels=m.render_levels=sub
    return o
Q=[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]
def cube(name,materials,index=None,bevel=.004):
    """Unit box standing on its base, front towards -y."""
    return mesh(name,[(-.5,-.5,0),(-.5,.5,0),(.5,.5,0),(.5,-.5,0),(-.5,-.5,1),(-.5,.5,1),(.5,.5,1),(.5,-.5,1)],Q,materials,index,bevel=bevel)
def lathe(name,rows,materials,n=20):
    """rows: radius, height, material."""
    v=[];f=[];ix=[]
    for r,z,_ in rows:v+=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z) for i in range(n)]
    for k in range(len(rows)-1):
        for i in range(n):f.append((k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i));ix.append(rows[k][2])
    f.append(tuple(range((len(rows)-1)*n,len(rows)*n)));ix.append(rows[-1][2]);return mesh(name,v,f,materials,ix,smooth=True)
def boxat(x,y,z,w,d,h,colour,rough=.5,name=None):
    name=name or 'plain'+str(rough)
    if name not in protos:cube(name,[mat('own'+str(rough),None,rough)],bevel=0)
    return put(name,x,y,z,(w,d,h),colour=colour)
INK=['#b53a32','#d9a52b','#2f6c9e','#3c8256','#e9e2cf','#c8683a','#6a4b84','#c35f7e','#264a5e','#92a94a','#f2efe6','#a98a5c','#51585c','#7fb0b8']
def stage(wall,floor,rail='#d9d4c8'):
    boxat(0,.05,0,W+1,.1,H+.5,wall,.8);boxat(0,-2,-.1,W+1,4,.1,floor,.5);boxat(0,-.02,0,W+1,.03,.1,rail,.5)
    boxat(0,-2,H,W+1,4,.1,'#e8e4da',.8)
def light(x=0,y=-1.3,z=2.92,w=5.6,d=.5,power=95,pitch=0):
    l=bpy.data.lights.new('l','AREA');l.shape='RECTANGLE';l.size=w;l.size_y=d;l.energy=power;l.color=(1,.95,.86);o=bpy.data.objects.new('l',l);bpy.context.collection.objects.link(o);o.location=(x,y,z);o.rotation_euler=(pitch,0,0)
def shoot(name):
    light();light(0,-4.5,2.6,5,1.5,90,math.radians(62))
    c=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',c);bpy.context.collection.objects.link(o);o.location=(0,-9.3,1.5);o.rotation_euler=(math.pi/2,0,0)
    c.sensor_width=36;c.lens=36*9/W;bpy.context.scene.camera=o;bpy.context.scene.render.filepath=out+'/'+name+'.png';bpy.ops.render.render(write_still=True)
def rack(x,z,w,h,rows,depth=.34,frame='#b9bcb8',back='#8d8f8a',cols=1):
    """Shelving; gives back the boards as (left, right, top of board, clear height)."""
    boxat(x,-.03,z,w,.03,h,back,.7);step=h/rows
    for k in range(cols+1):boxat(x-w/2+k*w/cols,-depth/2,z,.03,depth,h+.03,frame,.45)
    boards=[]
    for i in range(rows+1):
        boxat(x,-depth/2,z+i*step-.012,w,depth,.025,frame,.45)
        if i<rows:
            for k in range(cols):boards.append((x-w/2+k*w/cols+.03,x-w/2+(k+1)*w/cols-.03,z+i*step+.014,step-.04))
    return boards
def fill(boards,item,depth=.34,gap=.01,tags=True):
    for a,b,z,h in boards:
        x=a+.01
        while x<b-.06:
            seed=R.random();n=R.randint(2,5)
            for _ in range(n):
                q=random.Random(seed);w=item(q,None,0,0,h)
                if x+w>b:break
                item(random.Random(seed),x+w/2,-depth+.10+R.random()*.02,z,h);x+=w+gap+R.random()*.006
            else:
                x+=R.random()*.03;continue
            break
        if tags:
            k=a+.08
            while k<b-.05:boxat(k,-depth-.004,z-.03,.07,.004,.028,'#f4f1e6',.6);k+=.2+R.random()*.18
def carton(q,x,y,z,h):
    w=.07+q.random()*.13;t=min(h*.94,.12+q.random()*.16);c=q.choice(INK);l=q.choice(['#f5f0e2','#f1cf62','#2c2f33','#ffffff',q.choice(INK)]);kind=q.randint(0,2)
    if x is not None:
        if 'carton' not in protos:cube('carton',[mat('card',None,.42)],bevel=.004)
        j=(R.random()-.5)*.12;put('carton',x,y+.06,z,(w,.13,t),j,c)
        if kind==0:boxat(x,y-.006,z+t*.3,w*.96,.003,t*.28,l,.45)
        elif kind==1:boxat(x-w*.1,y-.006,z+t*.55,w*.6,.003,t*.3,l,.45);boxat(x,y-.006,z+t*.1,w*.7,.003,t*.07,l,.45)
        else:
            if 'disc' not in protos:lathe('disc',[(.5,0,0),(.5,.02,0)],[mat('card',None,.42)],24)
            put('disc',x,y-.005,z+t*.58,(min(w,t)*.7,min(w,t)*.7,.1),colour=l,pitch=math.pi/2);boxat(x,y-.006,z+t*.1,w*.8,.003,t*.09,l,.45)
    return w
def bottle(q,x,y,z,h):
    k=q.randint(0,3);r=[.034,.04,.048,.04][k];t=min(h*.95,[.25,.20,.14,.115][k]*(.9+q.random()*.25));c=q.choice(['#2f5b36','#70401f','#cfd6cf','#a8342c','#c99a34','#27507e','#e6dfcc','#1f2326']);l=q.choice(['#f3ecd8','#e9c55a','#c9453a','#dfe7ea'])
    if x is not None:
        g=mat('gloss',None,.16);p=mat('paper',None,.6)
        if 'b0' not in protos:
            lathe('b0',[(.9,0,0),(1,.02,0),(1,.55,0),(.85,.66,0),(.36,.78,0),(.34,.93,0),(.42,.935,0),(.42,1,0)],[g]);lathe('b1',[(.9,0,0),(1,.03,0),(1,.70,0),(.7,.80,0),(.5,.82,0),(.5,1,0)],[g])
            lathe('b2',[(.95,0,0),(1,.03,0),(1,.76,0),(.9,.80,0),(.98,.81,0),(.98,1,0)],[g]);lathe('b3',[(.96,0,0),(1,.02,0),(1,.97,0),(.94,1,0)],[mat('tin',None,.3,.5)]);lathe('tag',[(1.012,0,0),(1.012,1,0)],[p])
        put('b%d'%k,x,y+.05,z,(r,r,t),colour=c);put('tag',x,y+.05,z+t*.2,(r,r,t*.34),colour=l)
    return r*2+.004
def book(q,x,y,z,h):
    w=.016+q.random()*.035;t=h*(.62+q.random()*.3)
    if x is not None:
        if 'book' not in protos:cube('book',[mat('cloth',None,.6)],bevel=.003)
        c=q.choice(INK);j=(R.random()<.06)*.16;put('book',x,y+.08,z,(w,.16,t),0,c,roll=j);l='#efe4c4' if q.random()<.7 else '#22262a'
        if not j:boxat(x,y-.001,z+t*.66,w*.72,.002,t*.18,l,.6);boxat(x,y-.001,z+t*.14,w*.8,.002,.006,l,.6)
    return w
def shoe(q,x,y,z,h):
    w=.29;c=q.choice(['#f2efe8','#25282c','#a93a35','#3a5f86','#8a5a35','#d9b98a','#4f5a44','#c77f93']);s=q.choice(['#f6f3ea','#f6f3ea','#1e2022','#a36a3c']);heel=q.random()<.25
    if x is not None:
        if 'shoe' not in protos:
            # Outline from heel to toe: length, half width, height of the upper.
            rows=[(-.5,.13,.50),(-.44,.17,.56),(-.25,.17,.50),(-.05,.16,.42),(.15,.18,.30),(.32,.20,.22),(.45,.16,.16),(.5,.08,.10)];v=[];f=[]
            for a,b,t in rows:v+=[(a,-b,.0),(a,-b*.98,t*.55),(a,-b*.45,t),(a,b*.45,t),(a,b*.98,t*.55),(a,b,.0)]
            for i in range(len(rows)-1):
                for j in range(5):f.append((i*6+j,i*6+6+j,i*6+7+j,i*6+1+j))
            f+=[(0,1,2,3,4,5),tuple((len(rows)-1)*6+j for j in(5,4,3,2,1,0))];mesh('shoe',v,f,[mat('hide',None,.5)],smooth=True,sub=2)
            v=[];f=[];n=len(rows)
            for a,b,t in rows:v+=[(a*1.03,-b*1.08,-.10),(a*1.03,-b*1.08,.03),(a*1.03,b*1.08,.03),(a*1.03,b*1.08,-.10)]
            for i in range(n-1):
                for j in range(4):f.append((i*4+j,i*4+4+j,i*4+4+(j+1)%4,i*4+(j+1)%4))
            f+=[(0,1,2,3),tuple((n-1)*4+j for j in(3,2,1,0))];mesh('sole',v,f,[mat('sole',None,.7)],smooth=True,sub=1)
            lathe('mouth',[(1,0,0),(.9,.1,0)],[mat('dark','#17181a',.9)])
        flip=1 if q.random()<.5 else -1;yaw=(.18 if flip>0 else math.pi-.18)
        for dy in(0,.12):put('shoe',x+dy*.15,y+.05+dy,z+.03,(.25,.27,.20),yaw,c);put('sole',x+dy*.15,y+.05+dy,z+.03,(.25,.27,.20),yaw,s)
        for dy in(0,.12):put('mouth',x+dy*.15-flip*.082,y+.05+dy-.018*flip,z+.126,(.032,.03,.02),yaw,c)
        boxat(x-flip*-.02,y+.004,z+.065,.07,.003,.014,s,.5)
    return w
def shirt(q,x,y,z,h,long=None):
    c=q.choice(['#e9e5da','#2b3037','#8f3a36','#3e5f7c','#c8a45a','#5d7352','#b98a93','#7c8a92','#d8cbb2','#4b3b4f','#d97c4a']);dress=q.random()<.28 if long is None else long;w=.44
    if x is not None:
        for name,hem,flare in(('shirt',-.66,.215),('dress',-1.02,.30)):
            if name in protos:continue
            half=[(.0,.0),(.07,.0),(.20,-.055),(.315,-.22),(.245,-.275),(.20,-.20),(.195,-.40),(flare,hem),(0,hem)]
            N=26;M=30;v=[];f=[];inside={}
            poly=[(a,b) for a,b in half]
            def width(t):
                for (a,b),(A,B) in zip(poly[5:8],poly[6:9]):
                    if b>=t>=B and b!=B:return a+(A-a)*(t-b)/(B-b)
                return .2
            def sleeve(t):return .07+(.315-.07)*min(1,-t/.19) if t>-.22 else (.315-.07*(-t-.22)/.055 if t>-.275 else 0)
            for j in range(M+1):
                t=hem*j/M;s=max(sleeve(t),width(t) if t<-.2 else 0) if t>-.275 else width(t)
                for i in range(N+1):
                    u=(i/N*2-1);a=u*s;fold=.016*math.sin(a*46+t*3)*min(1,-t*2.2)+.010*math.sin(a*23-t*9);v.append((a,fold+.05*(u*u)-(.02 if abs(u)<.25 and t>-.06 else 0),t))
            for j in range(M):
                for i in range(N):
                    k=j*(N+1)+i;f.append((k,k+N+1,k+N+2,k+1))
            d=mesh(name,v,f,[mat('cotton',None,.9)],smooth=True)
        if 'hook' not in protos:lathe('hook',[(.006,0,0),(.006,1,0)],[mat('steel','#b9bec2',.25,1)],8);lathe('neck',[(1,0,0),(.98,.1,0)],[mat('dark','#17181a',.9)])
        o=put('dress' if dress else 'shirt',x,y,z,(1,1,1),(R.random()-.5)*.18,c);m=o.modifiers.new('s','SOLIDIFY');m.thickness=.035
        put('hook',x,y,z-.02,(1,1,.10));boxat(x,y-.030,z-.018,.13,.006,.02,'#3a3330',.8)
        if q.random()<.35 and not dress:
            l=q.choice(['#f2ede0','#c9453a','#2b3037','#e3b33f']);boxat(x,y-.045,z-.33,.15,.004,.11,l,.8)
    return w
def rail(x0,x1,z,step,y=-.28,long=None):
    if 'bar' not in protos:lathe('bar',[(.012,0,0),(.012,1,0)],[mat('steel2','#aab0b4',.25,1)],10)
    put('bar',x0,y,z+.08,(1,1,x1-x0),roll=math.pi/2);x=x0+.24
    while x<x1-.2:shirt(random.Random(R.random()),x,y-R.random()*.05,z,0,long);x+=step*(.9+R.random()*.2)
def counter(x,w,h,colour,top='#e6ddc8',d=.6,y=-1.0):
    boxat(x,y,0,w,d,h,colour,.5);boxat(x,y,h,w+.06,d+.08,.04,top,.25)
    n=max(2,round(w/.7))
    for i in range(1,n):boxat(x-w/2+i*w/n,y-d/2-.002,.06,.01,.006,h-.12,'#3b342c',.8)
def bag(q,x,y,z,h):
    w=.24+q.random()*.10;t=min(h*.66,w*(.66+q.random()*.3));c=q.choice(['#8a4b2c','#25272b','#c9a274','#8f2f38','#3d5a57','#d8cfc0','#b9794a'])
    if x is not None:
        if 'bag' not in protos:
            v=[(-.5,-.5,0),(-.5,.5,0),(.5,.5,0),(.5,-.5,0),(-.40,-.22,1),(-.40,.22,1),(.40,.22,1),(.40,-.22,1)];mesh('bag',v,Q,[mat('hide',None,.42)],bevel=.03)
            n=20;v=[];f=[]
            for i in range(n+1):
                a=math.pi*i/n
                for k in range(6):b=2*math.pi*k/6;r=.5+.035*math.cos(b);v.append((r*math.cos(a),.035*math.sin(b),r*math.sin(a)))
            for i in range(n):
                for k in range(6):f.append((i*6+k,i*6+6+k,i*6+6+(k+1)%6,i*6+(k+1)%6))
            mesh('handle',v,f,[mat('hide',None,.42)],smooth=True);cube('clasp',[mat('brass','#c9a24e',.25,1)],bevel=0)
        put('bag',x,y+.07,z,(w,.13,t),(R.random()-.5)*.1,c);put('handle',x,y+.07,z+t*.97,(w*.5,w*.5,w*.62),colour=c);put('clasp',x,y-.002,z+t*.62,(.035,.01,.025));boxat(x,y+.008,z+t*.5,w*.9,.006,.006,'#1f1a17',.7)
    return w+.03
def ball(name,rough=.5,sub=16):
    if name not in protos:lathe(name,[(max(.001,math.sin(math.pi*i/12)),-math.cos(math.pi*i/12),0) for i in range(13)],[mat('own%s'%rough,None,rough)],sub)
def crate(x,y,z,w,colour,kind,tilt=.45):
    """A tilted tray of fruit."""
    boxat(x,y,z-.10,w,.5,.10,'#9b7a4c',.8);ball('fruit',.38)
    r=kind;n=int(w/(r*2));m=int(.5/(r*1.8))
    for j in range(m):
        for i in range(n):put('fruit',x-w/2+r+i*(w-2*r)/max(1,n-1)+(j%2)*r*.4,y-.25+r+j*r*1.8,z+j*r*.9+R.random()*.01,(r,r,r*.93),colour=R.choice(colour))
def flower(x,y,z,c,s=1):
    ball('petal',.7,8);n=6
    for k in range(n):
        a=2*math.pi*k/n;put('petal',x+.022*s*math.cos(a),y,z+.022*s*math.sin(a),(.019*s,.008*s,.019*s),colour=c)
    put('petal',x,y-.006,z,(.011*s,.009*s,.011*s),colour='#e6bf45')
def leaf(x,y,z,l,a,c):
    if 'leaf' not in protos:mesh('leaf',[(0,0,0),(-.5,-.1,.4),(0,.08,.45),(.5,-.1,.4),(-.32,-.2,.75),(0,-.05,.8),(.32,-.2,.75),(0,-.3,1)],[(0,2,1),(0,3,2),(1,2,5,4),(2,3,6,5),(4,5,7),(5,6,7)],[mat('green',None,.5)],smooth=True)
    put('leaf',x,y,z,(l*.34,l*.5,l),R.random()*1.2-.6,c,roll=a)
def bunch(x,y,z,kind):
    c=R.choice([['#c23a4e','#d85a6c'],['#e9dfe0','#f5efe6'],['#dd8fa8','#e9b1c2'],['#e0a13a','#e8be5a'],['#8a62a8','#a583c0'],['#d8643a','#e5854f']]);pot=R.choice(['#3e454a','#a8603c','#7b8f98','#d9d2c2','#5d4a3a'])
    if 'pot' not in protos:lathe('pot',[(.72,0,0),(1,.94,0),(1.06,.95,0),(1.06,1,0),(.9,1,0),(.88,.9,0)],[mat('clay',None,.6)])
    put('pot',x,y,z,(.085,.085,.17),colour=pot)
    for _ in range(20):leaf(x+R.uniform(-.05,.05),y+R.uniform(-.04,.05),z+.14,R.uniform(.14,.26),R.uniform(-.8,.8),R.choice(['#3f6b34','#557f3d','#2f5530']))
    for _ in range(16):
        a=R.uniform(-.75,.75);l=R.uniform(.16,.30);flower(x+math.sin(a)*l,y-.05-R.random()*.06,z+.14+math.cos(a)*l,R.choice(c),R.uniform(.9,1.5))
def screen(x,y,z,w,h,hue):
    boxat(x,y,z,w,.05,h,'#17191c',.25);b=mat('scr'+hue,hue,.2,0,.45);n='scr'+hue
    if n not in protos:cube(n,[b],bevel=0)
    put(n,x,y-.026,z+.02,(w-.03,.004,h-.04))
    # Something is on: hills or a skyline under a low sun.
    dark=mat('scr2'+hue,'#%02x%02x%02x'%tuple(int(int(hue[i:i+2],16)*.42) for i in(1,3,5)),.2,0,.5);warm=mat('sun','#f6dfae',.2,0,1)
    if 'd'+n not in protos:cube('d'+n,[dark],bevel=0)
    if 'sun' not in protos:lathe('sun',[(1,0,0),(1,.02,0)],[warm],24)
    put('sun',x+R.uniform(-.3,.3),y-.029,z+h*.60,(.06,.06,.05),pitch=math.pi/2)
    k=x-w/2+.015
    while k<x+w/2-.10:v=R.uniform(.05,.10);put('d'+n,k+v/2,y-.031,z+.02,(v,.003,h*R.uniform(.12,.52)));k+=v
def grocer():
    stage('#cfc9ba','#8d8578')
    for i,x in enumerate((-2.02,0,2.02)):
        b=rack(x,.08,1.96,2.3,6,cols=2);fill([v for k,v in enumerate(b) if (k//2+i)%2],carton);fill([v for k,v in enumerate(b) if not (k//2+i)%2],bottle)
def pharmacy():
    stage('#dfe6e2','#b7b9b3');b=rack(0,.9,5.9,1.55,5,frame='#e6ebe8',back='#cfd9d5',cols=5);fill(b,lambda q,x,y,z,h:(carton if q.random()<.62 else bottle)(q,x,y,z,h));counter(0,5.9,.86,'#e4e9e6','#9fc2b5')
    for i in range(9):
        x=-2.6+i*.65;q=random.Random(i+5);carton(q,x,-1.0,.91,.22)
def books():
    stage('#b9a78a','#7b6650')
    for x in(-2.0,0,2.0):fill(rack(x,.06,1.96,2.4,7,frame='#84603c',back='#5d432b',cols=2),book,gap=.001,tags=False)
def clothes():
    stage('#d9d1c2','#a38e73');rail(-2.9,-.1,2.2,.33);rail(.1,2.9,2.2,.33);rail(-2.9,2.9,1.08,.21,long=False)
def shoes():
    stage('#d8d2c6','#9b8c78')
    for x in(-2.0,0,2.0):fill(rack(x,.25,1.94,2.2,7,frame='#e7e1d4',back='#c4bba9'),shoe,gap=.02,tags=False)
def bags():
    stage('#cfc3b0','#8c7660')
    for x in(-2.0,0,2.0):fill(rack(x,.45,1.94,2.0,4,frame='#a67c50',back='#d9cdb8'),bag,gap=.07,tags=False)
def electric():
    stage('#cfd4d6','#8f9192')
    hues=['#3f7fb5','#4f9a72','#c98a3a','#7a5ba8','#b8505a','#3a98a8']
    for j in range(2):
        for i in range(5):screen(-2.4+i*1.2,-.1,1.3+j*.78,1.06,.62,hues[(i*2+j*3)%6])
    for i in range(6):
        x=-2.45+i*.98;c='#e9ebe9' if i%3 else '#6d757a';boxat(x,-.5,.02,.66,.6,.90,c,.3)
        if 'drum' not in protos:lathe('drum',[(1,0,0),(1,.2,0),(.78,.24,1),(.74,.1,1)],[mat('steel','#b9bec2',.25,1),mat('door','#20262b',.12)],32)
        put('drum',x,-.80,.46,(.22,.22,.2),pitch=math.pi/2);boxat(x,-.803,.80,.6,.006,.07,'#d4d8d8',.4);boxat(x+.2,-.808,.815,.10,.004,.035,'#1f3a44',.2)
def phones():
    stage('#c9ccca','#b3aea3')
    boxat(0,-.03,.95,5.8,.04,1.55,'#d3d2cb',.5)
    for j in range(6):
        for i in range(34):
            if R.random()<.07:continue
            x=-2.76+i*.168;z=1.02+j*.25;c=R.choice(INK+['#1d2024','#1d2024','#f2f0ea','#f2f0ea']);boxat(x,-.07,z,.085,.014,.175,c,.25);boxat(x-.02,-.08,z+.13,.03,.006,.032,'#101214',.2);boxat(x,-.055,z+.18,.10,.004,.035,'#dfe3e2',.4)
    counter(0,5.6,.82,'#dfe3e4','#f7f6f1')
    for i in range(15):boxat(-2.5+i*.357,-1.05,.865,.08,.16,.01,R.choice(['#16181b','#e9e7e0','#7b8ea0']),.12)
def hardware():
    stage('#b7b2a4','#77736a');boxat(-1.5,-.03,1.0,2.9,.03,1.5,'#c9a877',.8);steel=mat('steel','#b9bec2',.25,1)
    if 'rod' not in protos:lathe('rod',[(1,0,0),(1,1,0)],[steel],12);cube('blade',[steel],bevel=0)
    for j in range(4):
        for i in range(15):
            x=-2.85+i*.195;z=1.12+j*.36;h=R.choice(['#b5342c','#d9a52b','#23272a','#2f6c9e']);k=(i//3+j)%4
            if k==0:put('rod',x,-.08,z+.12,(.006,.006,.15));boxat(x,-.08,z,.034,.03,.13,h,.35)
            elif k==1:boxat(x,-.08,z,.03,.025,.20,h,.5);put('blade',x,-.08,z+.20,(.11,.035,.04))
            elif k==2:put('blade',x-.02,-.08,z+.12,(.02,.012,.15),roll=.12);put('blade',x+.02,-.08,z+.12,(.02,.012,.15),roll=-.12);boxat(x-.022,-.08,z,.022,.02,.13,h,.4);boxat(x+.022,-.08,z,.022,.02,.13,h,.4)
            else:put('blade',x,-.08,z,(.028,.012,.25));boxat(x,-.08,z,.03,.02,.11,h,.4)
    fill(rack(1.5,.08,2.86,2.4,7,cols=3),lambda q,x,y,z,h:(carton if q.random()<.5 else bottle)(q,x,y,z,h));counter(-1.5,2.8,.84,'#7d6a4f')
def flowers():
    stage('#cfd3c4','#8d8a7c')
    for k,(z,y,n) in enumerate(((.12,-1.0,13),(.62,-.66,13),(1.14,-.36,13),(1.72,-.2,13))):
        boxat(0,y,z-.05,5.9,.32,.05,'#7d6246',.7)
        if k<3:boxat(0,y+.1,0,5.8,.04,z-.05,'#57432f',.8)
        for i in range(n):bunch(-2.72+i*.453+R.uniform(-.03,.03),y,z,0)
def bakery():
    stage('#e2d3b4','#a98d69');loaf=['#b9763a','#a8622c','#cf9650','#c5843f'];ball('loaf',.55)
    for x in(-1.5,1.5):
        for a,b,z,h in rack(x,.9,2.9,1.5,4,frame='#a9774a',back='#e6d2ab',cols=2):
            k=a+.10;t=R.randint(0,2)
            while k<b-.09:
                if t==0:put('loaf',k,-.2,z+.05,(.085,.11,.065),colour=R.choice(loaf));k+=.185
                elif t==1:
                    put('loaf',k,-.2,z+.045,(.13,.07,.05),.3,R.choice(loaf));
                    for s in(-.06,0,.06):put('loaf',k+s,-.235,z+.085,(.008,.05,.008),.5,'#ecd09a')
                    k+=.28
                else:boxat(k,-.2,z,.13,.24,.13,R.choice(loaf),.6);put('loaf',k,-.2,z+.13,(.07,.125,.04),colour=R.choice(loaf));k+=.17
            boxat((a+b)/2,-.345,z-.035,.3,.004,.045,'#f6f0e0',.6)
    counter(0,5.9,.84,'#b98b57','#f0e6cf')
    for i in range(20):put('loaf',-2.75+i*.29,-1.05,.94,(.07,.09,.05),colour=R.choice(loaf+['#d9b56c','#6b3d22']))
def tea():
    stage('#8d6c4a','#6c5138')
    def tin(q,x,y,z,h):
        w=.15
        if x is not None:
            if 'tin' not in protos:lathe('tin',[(.96,0,0),(1,.02,0),(1,.74,0),(.97,.76,0),(1.01,.77,0),(1.01,.95,0),(.5,1,0)],[mat('tinb',None,.28,.45)])
            c=q.choice(['#9d2f2a','#2d5a45','#b98b38','#25282b','#31506e','#c4b28a']);t=h*.84;put('tin',x,y+.06,z,(.068,.068,t),colour=c);boxat(x,y-.011,z+t*.25,.065,.004,t*.36,'#eadfbd',.6);boxat(x,y-.014,z+t*.3,.014,.003,t*.24,'#7c2a22',.6)
        return w
    for x in(-2.0,0,2.0):fill(rack(x,.9,1.94,1.55,5,frame='#5a3a22',back='#a9835a'),tin,gap=.012,tags=False)
    counter(0,5.9,.84,'#4f321d','#7c5733')
    for i in range(8):
        ball('pot2',.3);x=-2.5+i*.72;c=R.choice(['#7a3b28','#e5e0d2','#35413c']);put('pot2',x,-1.05,.95,(.085,.075,.065),colour=c);put('pot2',x,-1.05,1.02,(.03,.03,.018),colour=c);boxat(x+.09,-1.05,.95,.07,.022,.022,c,.3)
def toys():
    stage('#dfe2df','#a8a498');ball('toy',.4)
    def toy(q,x,y,z,h):
        k=q.randint(0,3);c=q.choice(INK);w=[.20,.17,.19,.22][k]
        if x is not None:
            if k==0:carton(q,x,y,z,h)
            elif k==1:put('toy',x,y+.06,z+.08,(.08,.08,.08),colour=c)
            elif k==2:
                f=q.choice(['#a9774a','#d9b78a','#8c8f94','#d99aa8'])
                for dx,dz,s in((0,.065,.062),(0,.155,.05),(-.038,.198,.02),(.038,.198,.02),(-.055,.03,.028),(.055,.03,.028),(-.06,.10,.024),(.06,.10,.024)):put('toy',x+dx,y+.05,z+dz,(s,s*.85,s),colour=f)
                put('toy',x,y+.005,z+.145,(.02,.015,.016),colour='#f1e4cc')
                for dx in(-.018,.018):put('toy',x+dx,y+.004,z+.168,(.006,.006,.006),colour='#111315')
            else:
                boxat(x,y+.05,z+.03,.20,.09,.05,c,.25);boxat(x-.01,y+.05,z+.08,.11,.08,.045,'#20282e',.15)
                for dx in(-.06,.06):put('toy',x+dx,y+.005,z+.03,(.028,.012,.028),colour='#17181a')
        return w
    for x in(-2.0,0,2.0):fill(rack(x,.1,1.94,2.3,7,frame='#e8e4d8',back='#b8c4c9'),toy,gap=.014)
def fruit():
    stage('#c9c2ad','#837a69')
    F=[(['#c4342b','#a92a28'],.042),(['#de8a2b','#e39a3a'],.042),(['#7fa03c','#93b04b'],.044),(['#d9b93a','#e2c650'],.038),(['#5c2f4a','#47263c'],.022),(['#4e7d3a','#3f6b33'],.085),(['#d9787a','#e29a86'],.044)]
    for k,(z,y) in enumerate(((.42,-1.25),(.86,-.82),(1.30,-.45))):
        for i in range(8):c,r=F[(i*3+k*2)%7];crate(-2.62+i*.75,y,z,.70,c,r);boxat(-2.62+i*.75,y-.27,z+.02,.2,.006,.11,'#f3eccb' if i%2 else '#d8b93a',.7)
        boxat(0,y+.1,0,5.9,.05,z-.1,'#6d5334',.8)
    fill(rack(0,1.9,5.9,.62,2,cols=3),carton)
def optician():
    stage('#bcc8cb','#aba597');ball('eye',.1,20);glow=mat('led','#fff4dc',.5,0,2.2);cube('led',[glow],bevel=0);f=mat('frame',None,.2)
    n=24;v=[];g=[]
    for i in range(n):
        a=2*math.pi*i/n
        for k in range(6):b=2*math.pi*k/6;r=1+.09*math.cos(b);v.append((r*math.cos(a),.09*math.sin(b),r*math.sin(a)*.8))
    for i in range(n):
        for k in range(6):g.append((i*6+k,((i+1)%n)*6+k,((i+1)%n)*6+(k+1)%6,i*6+(k+1)%6))
    mesh('rim',v,g,[f],smooth=True)
    for x in(-2.0,0,2.0):
        for a,b,z,h in rack(x,.95,1.94,1.5,6,depth=.22,frame='#f0eee8',back='#cfcdc4'):
            put('led',(a+b)/2,-.19,z+h+.01,(b-a,.02,.008));k=a+.12
            while k<b-.08:
                c=R.choice(['#1c1e21','#1c1e21','#6e4326','#a8803f','#8b2f38','#3c556b'])
                for s in(-.033,.033):put('rim',k+s*1.25,-.14,z+.06,(.039,.07,.043),colour=c)
                boxat(k,-.143,z+.05,.014,.005,.005,c,.2)
                for s in(-.063,.063):boxat(k+s,-.09,z+.05,.004,.10,.005,c,.2)
                k+=.19
    counter(0,5.6,.84,'#cfd8da','#f5f4ef')
def watches():
    stage('#5b4a3c','#4b3b30','#8a6a42');ball('dial',.2,20);lathe('face',[(1,0,0),(1,.22,0),(.86,.25,1)],[mat('caseown',None,.2,.9),mat('dialw','#efe9da',.3)],24);glow=mat('led','#ffe9c0',.5,0,2.5);cube('led',[glow],bevel=0)
    for x in(-2.0,0,2.0):
        for a,b,z,h in rack(x,.95,1.94,1.5,5,depth=.24,frame='#8a6336',back='#2b231e'):
            put('led',(a+b)/2,-.2,z+h+.01,(b-a,.02,.01));k=a+.10
            while k<b-.06:
                c=R.choice(['#c9ced2','#c9a24e','#c9ced2','#a87c5a']);s=R.choice(['#2a2320','#6e4326','#b9bec2','#1d2733']);boxat(k,-.15,z,.09,.07,.05,'#e7dcc4',.8);boxat(k,-.16,z+.05,.028,.012,.15,s,.5);put('face',k,-.163,z+.125,(.030,.030,.05),colour=c,pitch=math.pi/2);boxat(k,-.178,z+.125,.002,.002,.020,'#15171a',.4);k+=.155
    counter(0,5.8,.84,'#5b3c25','#8d6138')
kinds={f.__name__:f for f in(grocer,pharmacy,books,clothes,shoes,bags,electric,phones,hardware,flowers,bakery,tea,toys,fruit,optician,watches)}
for i,(name,draw) in enumerate(kinds.items()):
    if only and name not in only:continue
    reset(100+i);draw();shoot(name);print('SHOT',name,len(bpy.data.objects))
