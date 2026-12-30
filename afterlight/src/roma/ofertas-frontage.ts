// © OpenStreetMap contributors, ODbL 1.0. See design/ofertas-frontage.md.
// All colours, surface details and the relief are authored for this game.
import {DoubleSide,Mesh,type Group} from 'three'
import type {Building,Point} from '../world/types.ts'
import {Form,type V} from './furnish-form.ts'
import {edge,layer,locate,type Batch,type Edge} from './sightline-kit.ts'

const outline:Point[]=[[164.94,-72.1],[191.07,-72.12],[191.7,3.62],[191.69,64.58],[165.43,64.61]]
const stone=0x9f9687,basalt=0x625d5a,bronze=0x724432,steel=0x959ea0,shadow=0x3e4343,glass=0x40585c
const cream=0xead7b3,sea=0x26777c,deep=0x24465c,copper=0xbc5e40,coral=0xda7867,gold=0xe7b95e
function emit(batch:Batch,f:Form,label:string,alloy=false){
 const m=batch.lib.material('museum',alloy?'alloy':'masonry',0xfefdfb)
 m.vertexColors=true;m.side=DoubleSide
 const mesh=new Mesh(f.geometry(),m)
 mesh.name='museum:'+label;mesh.castShadow=mesh.receiveShadow=true
 batch.group.add(mesh)
}

// Harbour at Dawn. A separate ceramic composition, modelled in relief with
// stepped enamel ribbons and a scalloped lotus. No sampled image or decal.
function harbour(b:Batch){
 const f=new Form(),p=(x:number,y:number,d=0):V=>[178.56+x,5.06+y,64.73+d]
 for(let row=0;row<10;row++)for(let col=0;col<22;col++){
   const x=26.2*col/22-13.1,y=row*1.25,u=26.2*(col+1)/22-13.1
   f.quad(p(x,y),p(u,y),p(u,y+1.25),p(x,y+1.25),cream,.95+.027*Math.cos(col*52.7+row*10.6))
 }
 // The setting sun and two interrupted concentric rings.
 for(const [r,w,d,tint] of [[4.59,.105,.016,sea],[4.2,.21,.022,copper],[3.73,.21,.025,gold],[3.44,3.43,.032,coral]]){
   const at=(i:number,q:number)=>p(5.61+q*Math.cos(i*Math.PI/28),7.27+q*Math.sin(i*Math.PI/28),d)
   for(let j=0;j<56;j++){
     if(r>4&&j%14===0)continue
     f.quad(at(j,r-w),at(j,r),at(j+1,r),at(j+1,r-w),tint,.89+.105*Math.cos(j*.55))
   }
 }
 for(let i=0;i<12;i++){
   const x=-12.55+.84*i,y=6.9+1.28*Math.cos(i*.83)+.91*Math.sin(i*2.1)
   f.quad(p(x,3,.038),p(x+.64,3,.038),p(x+.64,y,.038),p(x,y,.038),i%2?sea:deep)
   f.quad(p(x,y-.45,.045),p(x+.64,y-.45,.045),p(x+.64,y-.35,.045),p(x,y-.35,.045),gold)
 }
 for(let i=0;i<7;i++){
   const line=(x:number)=>.26+i*.67+.19*Math.sin(.64*x-i*.34)+.054*i*Math.sin(x*.97)
   const z=.055+.002*i,tint=[deep,sea,deep,coral,sea,deep,copper][i]
   for(let j=0;j<46;j++){
     const x=-13.08+j*26.16/46,u=x+26.16/46,y=line(x),v=line(u)
     f.quad(p(x,y,z),p(u,v,z),p(u,v+.47,z),p(x,y+.47,z),tint)
     f.quad(p(x,y+.47,z),p(u,v+.47,z),p(u,v+.47,z-.022),p(x,y+.47,z-.022),gold)
   }
 }
 for(let i=-3;i<=3;i++){
   const a=i*.365,span=8.79-.35*Math.abs(i),d=.131-.017*Math.abs(i)
   const at=(step:number,side:number):V=>{
     const t=step/14,u=side*1.44*Math.sin(Math.PI*t)*(.5+t),v=t*span
     return p(-1.46+v*Math.sin(a)+u*Math.cos(a),2.72+v*Math.cos(a)-u*Math.sin(a),d+.024*(1-Math.abs(side)))
   }
   for(let j=0;j<14;j++)for(const sign of [-1,1]){
     const tint=sign<0?(i%2?gold:copper):(i%2?coral:cream)
     const u=at(j,0),v=at(j+1,0),a=at(j,sign),b=at(j+1,sign)
     if(j>0)f.tri(f.vertex(u,tint),f.vertex(a,tint),f.vertex(v,tint))
     if(j<13)f.tri(f.vertex(a,tint),f.vertex(b,tint),f.vertex(v,tint))
     f.quad(a,b,[b[0],b[1],b[2]-.018],[a[0],a[1],a[2]-.018],deep)
   }
 }
 emit(b,f,'harbour-relief')
 for(const y of [4.926,17.694])b.box(178.56,y,64.75,26.54,.18,.29,shadow,'alloy')
 for(const x of [165.38,191.74])b.box(x,11.32,64.74,.142,12.91,.29,steel,'alloy')
}

const on=(e:Edge,s:number,y:number,w:number):V=>{
 const [x,z]=locate(e,s,w)
 return [x,y,z]
}
function returns(b:Batch,d:Batch,front:Edge){
 const f=new Form(),north=edge(outline[1],outline[0]),south=edge(outline[4],outline[3])
 // Both ends turn beneath the cornice. The solid returns sit over the
 // original storage core. No wall is added to a mapped footpath.
 for(const end of [north,south]){
   const top=end===north?16:4
   const at=(s:number,y:number,out=.105)=>on(end,s,y,out)
   for(let i=0;i<16;i++){
     const a=i*end.l/16,u=(i+1)*end.l/16
     for(let j=0;j<top;j++){
       const y=4.52+j*.75
       f.quad(at(a,y),at(u-.022,y),at(u-.022,y+.733),at(a,y+.733),stone,.86+.036*Math.cos(7.7*i+3.8*j))
     }
     if(i>=3&&i<13)for(let j=0;j<7;j++){
       const y=.052+j*.633
       f.quad(at(a,y),at(u-.02,y),at(u-.02,y+.612),at(a,y+.612),0x897f71,.87+.048*Math.sin(i*15+j*.64))
     }
   }
   if(end===north){
     // Mortar is a narrow recessed line. Keep the granite value coherent
     // across courses, with isolated local weathering at drains.
     for(let j=0;j<16;j++){
       const y=4.52+.75*j
       f.quad(at(0,y,.118),at(end.l,y,.118),at(end.l,y+.019,.118),at(0,y+.019,.118),basalt)
     }
     for(let i=1;i<16;i++){
       const s=i*end.l/16
       f.quad(at(s,4.52,.117),at(s+.018,4.52,.117),at(s+.018,16.49,.117),at(s,16.49,.117),basalt)
     }
   }
   for(let i=0;i<4;i++){
     const s=1.78+i*7.51
     b.panel(end,s,18.12,.12,.52,3.28,1.46,stone)
     d.panel(end,s,18.12,.86,.14,3.25,.025,basalt)
   }
   b.panel(end,end.l*.5,19.8,.73,end.l+.61,.48,2.26,0x5e605d,'alloy')
   b.panel(end,end.l*.5,20.25,1.83,end.l+.87,.54,.21,0xadb3b3,'alloy')
   for(const s of [1.91,23.97]){
     b.panel(end,s,2.22,.012,3.34,4.4,.114,glass,'window')
     b.wall(end,s,.012,3.34,.3,4.5)
     for(let i=0;i<4;i++)d.panel(end,s-1.44+i*.96,2.23,.114,.055,4.41,.128,shadow,'alloy')
   }
 }
 // The transverse opening is 5.55 m across. Model the soffit panels,
 // recessed light wells and side reveals while keeping its full headroom.
 for(let i=0;i<17;i++){
   const x=164.64+i*1.602
   f.quad([x,4.462,-3.99],[x+1.589,4.462,-3.99],[x+1.589,4.462,1.54],[x,4.462,1.54],stone,i%2?.91:.84)
   if(i%3===0)for(const z of [-3.18,.66]){
     d.box(x+.8,4.439,z,.46,.042,.4,shadow,'alloy')
     d.box(x+.8,4.406,z,.28,.032,.26,0xffedc3,'lit')
   }
 }
 for(const z of [-3.933,1.483]){
   for(let i=0;i<7;i++)d.box(178.56,.38+.615*i,z,25.23,.598,.115,i%2?0x887d70:0x968b7b)
   d.box(178.56,.15,z+.065*(z<0?1:-1),25.3,.27,.058,basalt)
 }
 // Deep pilasters, scored courses and rain traces on the pool elevation.
 for(let i=0;i<14;i++){
   const a=(i+.5)*front.l/14,z=front.z+a
   if(z>=-25&&z<=3)continue
   for(let j=0;j<7;j++){
     const y=.066+.622*j
     f.quad(on(front,a-.6,y,.413),on(front,a+.6,y,.413),on(front,a+.6,y+.597,.413),on(front,a-.6,y+.597,.413),stone,.83+.12*Math.sin(i*3+j*17))
   }
   for(const side of [-1,1])for(let k=0;k<3;k++)
     d.panel(front,a+side*(.83+1.53*k),2.38,-.338,.072,4.14,.137,0x343c3d,'alloy')
   d.panel(front,a,3.75,-.297,8.92,.087,.108,steel,'alloy')
 }
 for(const [a,u] of [[0,48],[74,136]]){
   for(let i=a+3;i<u;i+=8.56){
     const base=4.59+4.91*(1+.68*Math.cos(i*3.61))
     const x=on(front,i,base,1.395),z=on(front,i+.55,base-.42,1.395)
     const p=f.vertex(x,0x94897b),q=f.vertex(z,0x93897d)
     const r=f.vertex(on(front,i+.68,16.36,1.395),0x756e65),t=f.vertex(on(front,i-.12,16.36,1.395),0x74695e)
     f.tri(p,q,r);f.tri(p,r,t)
   }
 }
 emit(d,f,'stone-returns')
}

function arrival(d:Batch){
 const f=new Form()
 for(const [x,z] of [[164.92,-18.95],[164.92,-12.85],[164.92,-9.25]]){
   for(const y of [.29,.56]){
     f.pipe([x-3.02,y+.14,z],[x+.55,y+1.29,z],.023,.023,0x969d9f,6)
   }
   f.pipe([x-3.06,.96,z],[x-3.06,.39,z],.036,.035,steel,7)
   f.pipe([x+.54,2.12,z],[x+.54,1.19,z],.036,.035,steel,7)
 }
 for(const [j,z] of [-16.98,-15.11,-12.26,-10.46].entries()){
   const c=j%2?0x3c585a:0x293c41
   d.box(165.304,2.64,z,.083,2.92,1.755,c,'window')
   d.box(165.216,3.81,z,.125,.092,1.77,shadow,'alloy')
   d.box(165.197,2.16,z,.074,.07,1.77,0xb9cfcc,'alloy')
   const s=z+(j%2?-.74:.74)
   f.pipe([165.076,1.92,s],[165.076,2.67,s],.033,.033,steel,6)
   for(const y of [1.92,2.67])f.pipe([165.076,y,s],[165.29,y,s],.025,.025,steel,6)
 }
 for(const z of [-23.02,-21.5,-19.98,-8.32,-6.8,-5.28]){
   d.box(165.24,2.25,z,.12,4.42,1.503,stone)
   for(let k=0;k<6;k++)d.box(165.168,.57+.64*k,z,.032,.021,1.5,basalt)
 }
 // Bright lintel, shaded transom, work lights under the entrance canopy.
 for(const z of [-17.94,-13.74,-9.79]){
   d.box(164.63,4.29,z,1.75,.098,3.85,0x524f45,'alloy')
   d.box(164.39,4.22,z,.16,.07,2.72,0xffebc9,'lit')
 }
 for(const i of [0,1,2,5,6])d.box(161.693,i*.6+.30,-6.94,.026,.568,.017,0x645b52)
 emit(d,f,'arrival-metal',true)
}

function east(b:Batch,d:Batch){
 const f=new Form()
 // The east wall has a small kink at x 191.70, z 3.62. Retain it.
 for(const e of [edge(outline[3],outline[2]),edge(outline[2],outline[1])]){
   const n=Math.ceil(e.l/2.44),width=e.l/n
   for(let i=0;i<n;i++){
     const a=width*i,u=a+width-.023,z=e.z-a
     b.panel(e,(a+u)*.5,10.58,.132,u-a,11.86,.185,0x8a8274)
     if(z>12.5||z< -22)for(let j=0;j<12;j++){
       const y=4.77+j*.963
       const damp=Math.max(0,Math.cos((a+e.z)*.69))**6
       const tone=.82+.026*Math.cos(i*10.72+j*9.86)-.218*damp*j/11
       f.quad(on(e,a,y,.234),on(e,u,y,.234),on(e,u,y+.93,.234),on(e,a,y+.93,.234),stone,tone)
     }
   }
   b.panel(e,e.l*.5,19.58,.67,e.l,.4,2.31,shadow,'alloy')
   b.panel(e,e.l*.5,19.99,1.75,e.l,.65,.22,0xb5babb,'alloy')
   for(let i=0;i<15;i++){
     const z=-72.12+(i+.5)*(64.58+72.12)/15
     const a=(z-e.z)/e.v
     if(a<=0||a>=e.l)continue
     b.panel(e,a,17.91,.56,.66,3,1.58,stone)
     d.panel(e,a,10.61,.252,.065,11.84,.046,basalt)
     for(const side of [-1,1])d.panel(e,a+side*.44,15.23,.255,.054,2.49,.042,basalt)
   }
   for(let j=0;j<=12;j++){
     const y=4.75+j*.963
     f.quad(on(e,0,y,.24),on(e,e.l,y,.24),on(e,e.l,y+.023,.24),on(e,0,y+.023,.24),0x665e54)
   }
   for(let i=1;i<n;i++){
     const a=i*width
     f.quad(on(e,a,4.74,.243),on(e,a+.022,4.74,.243),on(e,a+.022,16.35,.243),on(e,a,16.35,.243),0x655e58)
     d.panel(e,a,18,.161,.061,2.89,.39,0x2e4042,'alloy')
   }
   d.panel(e,e.l*.5,16.55,.54,e.l,.178,1.22,shadow,'alloy')
 }
 const back=edge([191.71,10.8],[191.71,-19.8])
 b.panel(back,15.3,10.52,.49,30.6,11.93,.42,0x233033,'window')
 for(let i=0;i<=14;i++){
   const a=i*30.6/14
   b.panel(back,a,10.51,1.03,.135,12.05,1.14,shadow,'alloy')
   if(i<14){
     const u=a+30.6/14
     f.quad(on(back,a,4.7,.732),on(back,u,4.7,.732),on(back,u,16.38,.732),on(back,a,16.38,.732),glass,i%2?.86:.94)
   }
 }
 for(const y of [4.6,10.53,16.46])b.panel(back,15.3,y,.92,30.72,.16,1.59,steel,'alloy')
 for(let j=0;j<49;j++){
   const y=4.79+.237*j
   const point=(s:number,q:number,w:number)=>on(back,s,y+q,w)
   f.quad(point(0,0,1.56),point(30.6,0,1.56),point(30.6,.12,1.56),point(0,.12,1.56),bronze)
   f.quad(point(0,.12,1.56),point(30.6,.12,1.56),point(30.6,.149,1.22),point(0,.149,1.22),0x9c765c)
 }
 emit(d,f,'east-screen')
}

function square(parent:Group,b:Batch){
 const group=layer(parent,'ofertas-square'),frame=b.lib.batch(group,'museum')
 const close=b.lib.batch(group,'museum',[228,1,180]),f=new Form()
 // These are the two square lawns east of the museum, not roof additions.
 for(const [cx,cz] of [[236.34,-43.51],[221.89,48.3]]){
   const at=(a:number,h:number,q:number):V=>[cx+.984*a-.179*q,h,cz+.179*a+.984*q]
   const beam=(a:number,q:number,u:number,v:number,h:number,w:number,finish:Batch)=>{
     finish.beam(at(a,h,q),at(u,h,v),w,shadow)
   }
   for(const a of [-8.4,8.4]){
     beam(a,-16,a,16,14.62,.34,frame)
     for(const q of [-12.31,0,12.31]){
       const [x,,z]=at(a,0,q)
       frame.box(x,7.18,z,.37,14.42,.37,0x495455,'alloy',-.18)
       b.lib.colliders.push({x,z,width:.5,depth:.5,height:14.5,yaw:-.18})
       close.box(x,.16,z,.58,.32,.58,basalt,'alloy',-.18)
       close.box(x,14.24,z,.53,.72,.53,steel,'alloy',-.18)
     }
   }
   for(let i=0;i<7;i++)beam(-10.25,-14.66+i*4.88,10.25,-14.66+i*4.88,14.93,.27,frame)
   for(let i=0;i<37;i++)beam(-9.4+i*.521,-15.39,-9.4+i*.521,15.39,15.17,.113,close)
   for(let j=0;j<12;j++)beam(-10,-14+j*2.55,10,-14+j*2.55,15.29,.071,close)
 }
 // The wave paving ends before the bending edge of basin 402296681 and
 // the existing east promenade. It covers the mapped south path at grade.
 f.quad([159.62,.013,64.98],[159.62,.013,76.92],[198.44,.013,76.92],[198.44,.013,64.98],0xd8ceba)
 for(let j=0;j<5;j++){
   const p=(i:number,v:number):V=>{
     const x=159.62+38.82*i/72
     return [x,.018,66.01+j*2.23+.63*Math.sin(x*1.078)+v]
   }
   for(let i=0;i<72;i++){
     f.quad(p(i,0),p(i,.56),p(i+1,.56),p(i+1,0),0x544f49,.86+.14*Math.cos(i*17+j))
   }
 }
 emit(close,f,'south-paving')
}

export function addOfertas(parent:Group,building:Building,b:Batch,d:Batch,front:Edge){
 if(building.id!==192179909||building.height!==20.8||building.base!==0||building.points.length!==outline.length||
    outline.some(([x,z],i)=>building.points[i][0]!==x||building.points[i][1]!==z))return
 harbour(b);returns(b,d,front);arrival(d);east(b,d);square(parent,b)
}
