/** The resorts of Cotai, after open photographs and the mapped outlines. Towers that the
 * map does not outline stand where the photographs show them; their sizes are estimates. */
import {CanvasTexture,Group,LinearMipmapLinearFilter,Mesh,MeshStandardMaterial,RepeatWrapping,SRGBColorSpace,ShapeUtils,Vector2} from 'three'
import {OldTown,Stone,type Front,type Landmark,shade} from './old-landmarks.ts'

import {approachPalms} from '../roma/amaral-approach-palms.ts'
import {freestanding} from '../world/resort-lots.ts'
import {stripPalms} from '../world/vacant-lots.ts'

type Point=readonly [number,number]
type Outline={id:number;points:readonly Point[]}
const white=0xefeade,along:Point=[-.409,.912],across:Point=[.912,.409]
/** Corners in the order in which every wall looks outwards. */
const outward=(r:readonly Point[])=>r.reduce((t,p,i)=>{const q=r[(i+1)%r.length]!;return t+p[0]*q[1]-q[0]*p[1]},0)>0?[...r].reverse():[...r]
const slab=(x:number,z:number,len:number,wide:number,d:Point=along):Point[]=>{const [a,b]=[d[0]*len/2,d[1]*len/2],[c,e]=[-d[1]*wide/2,d[0]*wide/2];return outward([[x-a-c,z-b-e],[x+a-c,z+b-e],[x+a+c,z+b+e],[x-a+c,z-b+e]])}
/** A curved slab: part of a ring round x,z. */
const bow=(x:number,z:number,r:number,wide:number,from:number,to:number,n=14):Point[]=>{const o:Point[]=[],i:Point[]=[];for(let k=0;k<=n;k++){const a=from+(to-from)*k/n;o.push([x+(r+wide)*Math.sin(a),z+(r+wide)*Math.cos(a)]);i.unshift([x+r*Math.sin(a),z+r*Math.cos(a)])}return outward([...o,...i])}
const shrink=(ring:readonly Point[],m:number):Point[]=>{const n=ring.length,o=outward(ring);return o.map((p,i)=>{const a=o[(i+n-1)%n]!,b=o[(i+1)%n]!,u=Math.hypot(p[0]-a[0],p[1]-a[1])||1,v=Math.hypot(b[0]-p[0],b[1]-p[1])||1,nx=-(p[1]-a[1])/u-(b[1]-p[1])/v,nz=(p[0]-a[0])/u+(b[0]-p[0])/v,l=Math.max(.5,(nx*nx+nz*nz)/2);return [p[0]-nx*m/l,p[1]-nz*m/l]})}

const sheetBays=8
/** Where on the sheet a wall begins, so that no two walls show the same row of curtains. */
const sheetStart=(x:number,z:number):Point=>{const n=Math.abs(Math.round(x*7)+Math.round(z*13));return [n%sheetBays/sheetBays,(n>>>3)%sheetBays/sheetBays]}
/** What one resort is made of: plain stone, hotel walls with windows, and glass. */
export class Works{
  readonly solid=new Stone();readonly hotel=new Stone();readonly glass=new Stone();readonly letters=new OldTown()
  frame(a:Point,b:Point){const l=Math.hypot(b[0]-a[0],b[1]-a[1]),f={x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,c:(b[0]-a[0])/l,s:-(b[1]-a[1])/l};for(const s of [this.solid,this.hotel,this.glass])s.f=f;this.letters.use(f);return l}
  walls(s:Stone,ring:readonly Point[],y0:number,y1:number,hex:number|((i:number)=>number),bay=3.6,floor=3.6){
    ring.forEach((a,i)=>{const b=ring[(i+1)%ring.length]!;if(Math.hypot(b[0]-a[0],b[1]-a[1])<.05)return;const l=this.frame(a,b),n=Math.max(1,Math.round(l/bay))/sheetBays,m=Math.max(1,Math.round((y1-y0)/floor))/sheetBays,[p,q]=sheetStart(a[0],a[1]);s.face([[-l/2,y0,0],[l/2,y0,0],[l/2,y1,0],[-l/2,y1,0]],typeof hex==='number'?hex:hex(i),[[p,q],[p+n,q],[p+n,q+m],[p,q+m]])})
  }
  /** What a grid of windows hangs on: piers that stand out between every few bays, and a string course every so many floors. */
  ribs(ring:readonly Point[],y0:number,y1:number,hex:number,bay:number,turn:number){
    const every=[3,4,2][turn%3]!,out=.55,course=3.6*[8,6,10][turn%3]!
    ring.forEach((a,i)=>{const b=ring[(i+1)%ring.length]!,l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<bay*2.5)return
      this.frame(a,b);const n=Math.max(1,Math.round(l/bay)),w=.9
      for(let k=every;k<n;k+=every){const u=(k/n-.5)*l
        this.solid.face([[u-w/2,y0,out],[u+w/2,y0,out],[u+w/2,y1,out],[u-w/2,y1,out]],hex)
        this.solid.face([[u-w/2,y0,0],[u-w/2,y0,out],[u-w/2,y1,out],[u-w/2,y1,0]],hex);this.solid.face([[u+w/2,y0,out],[u+w/2,y0,0],[u+w/2,y1,0],[u+w/2,y1,out]],hex)}
      for(let y=y0+course;y<y1-5;y+=course){const d=out+.12
        this.solid.face([[-l/2,y,d],[l/2,y,d],[l/2,y+.7,d],[-l/2,y+.7,d]],hex);this.solid.face([[-l/2,y,0],[l/2,y,0],[l/2,y,d],[-l/2,y,d]],hex);this.solid.face([[-l/2,y+.7,d],[l/2,y+.7,d],[l/2,y+.7,0],[-l/2,y+.7,0]],hex)}})
  }
  flat(ring:readonly Point[],y:number,hex=0x8f8b83,down=false){
    this.solid.f={x:0,z:0,c:1,s:0}
    for(const t of ShapeUtils.triangulateShape(ring.map(p=>new Vector2(p[0],p[1])),[])){const p=t.map(i=>ring[i]!) as [Point,Point,Point],up=(p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[1][1]-p[0][1])*(p[2][0]-p[0][0])<0,q=up!==down?p:[p[0],p[2],p[1]];this.solid.face(q.map(v=>[v![0],y,v![1]] as const),hex)}
  }
  band(ring:readonly Point[],y:number,h:number,out:number,hex:number){const r=out?shrink(ring,-out):ring;ring.forEach((a,i)=>{const b=r[(i+1)%r.length]!,c=r[i]!;void a;const l=this.frame(c,b);this.solid.face([[-l/2,y,0],[l/2,y,0],[l/2,y+h,0],[-l/2,y+h,0]],hex)});if(out){this.flat(r,y+h,hex);this.flat(r,y,hex,true)}}
  /** A hotel tower: walls of windows between a base course and a cornice. */
  tower(ring:readonly Point[],y0:number,y1:number,hex:number,trim=white,glass=false,bay=3.6){this.walls(glass?this.glass:this.hotel,ring,y0,y1,hex,bay);if(!glass&&y1-y0>40)this.ribs(ring,y0,y1,shade(hex,1.07),bay,Math.round(Math.abs(ring[0]![0]+y1)));this.band(ring,y1,2.2,.9,trim);this.flat(ring,y1+.1)}
  /** Steep slates round the top of a French or English roof. */
  mansard(ring:readonly Point[],y:number,h:number,m:number,hex:number){
    const o=outward(ring),r=shrink(o,m);this.solid.f={x:0,z:0,c:1,s:0}
    o.forEach((a,i)=>{const j=(i+1)%o.length,b=o[j]!,c=r[j]!,d=r[i]!;this.solid.face([[a[0],y,a[1]],[b[0],y,b[1]],[c[0],y+h,c[1]],[d[0],y+h,d[1]]],hex)
      const l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.floor(l/7);this.frame(a,b);for(let k=0;k<n;k++){const u=-l/2+(k+.5)*l/n;this.solid.box(u,y+.6,1.9,2.9,-m*.55,.1,white);this.glass.quad(u-.6,y+1,u+.6,y+3,.14,0x2f3b44);this.solid.gable(u,y+3.5,2.3,.9,-m*.6,.2,white,white,.15)}this.solid.f={x:0,z:0,c:1,s:0}})
    this.flat(r,y+h,0x6f7479)
  }
  /** Round or many-sided turret, dome and lantern from rings of r,y. */
  turned(x:number,z:number,steps:readonly (readonly [number,number,number])[],n=12,turn=0){
    this.solid.f={x,z,c:1,s:0}
    for(let k=1;k<steps.length;k++){const [r0,y0]=steps[k-1]!,[r1,y1,hex]=steps[k]!;for(let i=0;i<n;i++){const a=i*Math.PI*2/n+turn,b=(i+1)*Math.PI*2/n+turn;this.solid.face([[r0*Math.sin(a),y0,r0*Math.cos(a)],[r0*Math.sin(b),y0,r0*Math.cos(b)],[r1*Math.sin(b),y1,r1*Math.cos(b)],[r1*Math.sin(a),y1,r1*Math.cos(a)]],hex)}}
  }
  /** A straight bar of square section between two points in space. */
  bar(p:readonly [number,number,number],q:readonly [number,number,number],t:number,hex:number){
    const d=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],l=Math.hypot(...d)||1,flat=Math.hypot(d[0]!,d[2]!),s=flat>.01?[-d[2]!/flat,0,d[0]!/flat]:[1,0,0],u=[(d[1]!*s[2]!-d[2]!*s[1]!)/l,(d[2]!*s[0]!-d[0]!*s[2]!)/l,(d[0]!*s[1]!-d[1]!*s[0]!)/l]
    this.solid.f={x:0,z:0,c:1,s:0}
    const c=(e:readonly number[],i:number)=>{const a=[1,1,-1,-1][i%4]!*t/2,b=[1,-1,-1,1][i%4]!*t/2;return [e[0]!+s[0]!*a+u[0]!*b,e[1]!+s[1]!*a+u[1]!*b,e[2]!+s[2]!*a+u[2]!*b] as const}
    for(let i=0;i<4;i++)this.solid.face([c(p,i),c(p,i+1),c(q,i+1),c(q,i)],hex)
  }
  sign(t:string,a:Point,b:Point,y:number,h:number,hex:number,most=99,out=.4){this.frame(a,b);this.letters.text(t,0,y,h,out,hex,most)}
}
type Ring=(id:number)=>readonly Point[]
export type Resort={name:string;rings:readonly number[];height:number;at:Point;reach:number;wall:number;trim:number;front:Front;build:(w:Works,ring:Ring)=>void}
const arch=(w:number,h:number,sill:number,fill:'dark'|'glass',tint:number,deep=.5)=>({shape:'arch' as const,w,h,sill,fill,deep,tint,ring:0xf3ecdc})
const rect=(w:number,h:number,sill:number,tint:number)=>({shape:'rect' as const,w,h,sill,fill:'glass' as const,deep:.35,tint})
/** The longest wall that looks the way of d. */
const facing=(ring:readonly Point[],d:Point)=>{let best:[Point,Point]=[ring[0]!,ring[1]!],most=-1;ring.forEach((a,i)=>{const b=ring[(i+1)%ring.length]!,l=Math.hypot(b[0]-a[0],b[1]-a[1]),f=l?(-(b[1]-a[1])*d[0]+(b[0]-a[0])*d[1])/l:0;if(f>.75&&l>most){most=l;best=[a,b]}});return best}

const venice=(w:Works)=>{
  const c=[-925,4560] as const,tint=0xe9d3b8
  for(const [a,len,top] of [[.15,104,138],[2.3,98,138],[4.45,112,138]] as const){
    const d:Point=[Math.sin(a),Math.cos(a)],r=slab(c[0]+d[0]*len/2,c[1]+d[1]*len/2,len,25,d);w.tower(r,30,top,tint,0xf3e7d2)
    // Every wing ends in a taller pavilion.
    const e=slab(c[0]+d[0]*(len-8),c[1]+d[1]*(len-8),18,29,d);w.tower(e,30,top+11,0xf0dfc6,0xf7eddc);w.mansard(e,top+13,5,4,0x9a6a50)
    const f=facing(r,[-d[1],d[0]]);w.sign('THE VENETIAN',f[0],f[1],top-4,7,0x5a3f2a)
  }
  w.tower(slab(c[0],c[1],34,34,[1,0]),30,142,tint,0xf3e7d2)
  // The campanile: brick, a white belfry and a green spire.
  const [x,z]=freestanding[0]!,shaft=slab(x,z,12,12),foot=slab(x,z,17,17);w.walls(w.solid,foot,0,8.5,0xe9e3d6);w.band(foot,8,1,.5,white);w.flat(foot,9,0xcfc8b8);foot.forEach((a,i)=>{const l=w.frame(a,foot[(i+1)%4]!);for(const u of [-1,0,1]){w.solid.quad(u*l/3.3-1.9,.1,u*l/3.3+1.9,5.4,.04,0x4b413a);w.solid.face(Array.from({length:9},(_,k)=>[u*l/3.3+1.9*Math.cos(Math.PI*k/8),5.4+1.9*Math.sin(Math.PI*k/8),.04] as const),0x4b413a)}});w.walls(w.solid,shaft,0,62,0x9b4a36);for(let i=0;i<4;i++){const a=shaft[i]!,b=shaft[(i+1)%4]!;w.frame(a,b);for(const u of [-4.9,-2.4,0,2.4,4.9])w.solid.box(u,2,.7,58,0,.35,0xa95641)}
  w.band(shaft,60,2,.7,white);const bell=slab(x,z,11,11);w.walls(w.solid,bell,62,72,0xe9e3d6);for(let i=0;i<4;i++){w.frame(bell[i]!,bell[(i+1)%4]!);for(const u of [-3.3,-1.1,1.1,3.3])w.solid.quad(u-.75,63.5,u+.75,70,.06,0x3d3a38)}
  w.band(bell,72,1.6,.9,white);w.walls(w.solid,slab(x,z,9.5,9.5),73.6,80,0xa95641);w.turned(x,z,[[7,80,0],[.3,97,0x5f8f7c],[.05,100,0xd9b45a]],4,Math.PI/4-.42)
}
const london=(w:Works,ring:Ring)=>{
  for(const [i,[x,z]] of ([[-508,4818],[-556,4928],[-604,5038]] as const).entries()){
    const r=slab(x,z,104,25,across),top=[138,150,142][i]!;w.tower(r,30,top,[0xe6dcc2,0xb79a70,0xaebbc4][i]!,0xe9dfc8,i===2)
    const e=slab(x-across[0]*44,z-across[1]*44,20,30,across);w.tower(e,30,top+9,[0xefe6cf,0xc4a67a,0xc6d0d6][i]!);w.mansard(e,top+11,6,4,0x59646c)
  }
  const f=facing(ring(747481241),[-across[0],-across[1]]),l=w.frame(f[0],f[1]),s=w.solid,stone=0xcaa468
  // Parliament's pinnacles along the whole front, and the porch of glass and iron.
  for(let u=-l/2+4;u<l/2;u+=11.25){s.box(u,0,1.5,29,0,1,stone);s.box(u,29,1,4,.1,.9,stone,true);s.face([[u-.6,33,1],[u+.6,33,1],[u,37,.5]],stone);s.face([[u+.6,33,0],[u-.6,33,0],[u,37,.5]],stone);s.face([[u+.6,33,1],[u+.6,33,0],[u,37,.5]],stone);s.face([[u-.6,33,0],[u-.6,33,1],[u,37,.5]],stone)}
  s.gable(0,27,26,12,-1,1.1,stone,0xdcc08a,.5);w.letters.text('THE LONDONER　倫敦人',0,24.4,3.4,1.15,0x3a2b18,30)
  for(let k=0;k<9;k++){const u=-22+k*5.5;s.box(u,0,.25,6,8.8,9.05,0x26332e,true);w.glass.face([[u-2.7,6,9],[u+2.7,6,9],[u+2.7,8,0],[u-2.7,8,0]],0x8fa7a5)}
  // The clock tower stands before it.
  const [a,b]=freestanding[1]!,t=slab(a,b,12.5,12.5);w.walls(w.solid,t,0,56,stone)
  for(let i=0;i<4;i++){const q=w.frame(t[i]!,t[(i+1)%4]!);for(let k=0;k<=8;k++)s.box(-q/2+q*k/8,1,k%8?.35:1.1,55,0,k%8?.3:.5,0xd8b67a);for(let y=7;y<54;y+=7.6){s.quad(-q/2,y-.35,q/2,y+.35,.34,0xb8935a);for(let k=0;k<8;k++)s.quad(-q/2+(k+.3)*q/8,y+1,-q/2+(k+.7)*q/8,y+5.6,.02,0x4d4436)}}
  w.band(t,56,1.4,.9,0xd8b67a);const face=slab(a,b,13.4,13.4);w.walls(w.solid,face,57.4,70,stone)
  for(let i=0;i<4;i++){w.frame(face[i]!,face[(i+1)%4]!);const disc=(r:number,v:number,hex:number,g=s)=>g.face(Array.from({length:28},(_,k)=>[r*Math.cos(k*Math.PI/14),63.7+r*Math.sin(k*Math.PI/14),v] as const),hex);disc(5.3,.1,0xb9923f);disc(4.7,.16,0xf2efe2);disc(3.1,.2,0xe3dfcf);for(let k=0;k<12;k++){const q=k*Math.PI/6;s.face([[4.5*Math.sin(q)-.12*Math.cos(q),63.7+4.5*Math.cos(q)+.12*Math.sin(q),.24],[3.3*Math.sin(q)-.12*Math.cos(q),63.7+3.3*Math.cos(q)+.12*Math.sin(q),.24],[3.3*Math.sin(q)+.12*Math.cos(q),63.7+3.3*Math.cos(q)-.12*Math.sin(q),.24],[4.5*Math.sin(q)+.12*Math.cos(q),63.7+4.5*Math.cos(q)-.12*Math.sin(q),.24]],0x23262b)}
    s.quad(-.16,63.4,.16,67.8,.28,0x1d2b44);s.face([[-.2,63.5,.3],[2.5,62.4,.3],[2.6,62.8,.3],[0,64,.3]],0x1d2b44)}
  w.band(face,70,1.2,.8,0xd8b67a);const bell=slab(a,b,11.5,11.5);w.walls(w.solid,bell,71.2,77,0x6d5d41);for(let i=0;i<4;i++){const q=w.frame(bell[i]!,bell[(i+1)%4]!);for(let k=0;k<=7;k++)s.box(-q/2+q*k/7,71.2,.5,5.8,0,.4,0xd8b67a)}
  const turn=Math.atan2(along[0],along[1])+Math.PI/4;w.turned(a,b,[[9,77,0],[9,77.6,0xd8b67a],[5,84,0x4b5761],[5,88,0xb9923f],[5.6,88.4,0xd8b67a],[.4,101,0x4b5761],[.05,106,0xd9b45a]],4,turn)
}
const paris=(w:Works,ring:Ring)=>{
  const main=slab(-1000,4998,118,26),wing=slab(-1078,4985,112,26,across)
  for(const r of [wing,main]){w.tower(r,28,112,0xe8dcc0,0xf3ead4);w.mansard(r,114.2,13,5,0x5f6d78)}
  for(const k of [-1,1]){const e=slab(-1000+along[0]*54*k+across[0]*2,4998+along[1]*54*k+across[1]*2,20,30);w.tower(e,28,116,0xeee3c9);w.mansard(e,118.2,17,7,0x566470)}
  const f=facing(main,across);w.sign('THE PARISIAN　巴黎人',f[0],f[1],107,6,0x8a6a33,70)
  // Half the height of the one in Paris.
  const q=ring(442462677),cx=(Math.min(...q.map(p=>p[0]))+Math.max(...q.map(p=>p[0])))/2,cz=(Math.min(...q.map(p=>p[1]))+Math.max(...q.map(p=>p[1])))/2,iron=0x8d6b4a
  const half=(y:number)=>31*Math.exp(-y/36.5)+1.1*(1-y/170),leg=(y:number)=>Math.min(half(y),Math.max(1,6.6*Math.exp(-y/60))),at=(u:number,v:number,y:number)=>[cx+u*across[0]+v*along[0],y,cz+u*across[1]+v*along[1]] as const
  const levels=[0,5,10,15,20,25,29,35,41,47,53,58,66,74,82,90,98,106,114,122,130,138]
  for(let i=1;i<levels.length;i++){const a=levels[i-1]!,b=levels[i]!,t=i<6?.7:i<12?.55:.4
    if(a<58)for(const p of [-1,1])for(const r of [-1,1]){const c=(y:number,j:number)=>{const h=half(y),g=Math.max(0,h-2*leg(y));return at(p*(j===1||j===2?g:h),r*(j>1?g:h),y)};for(let j=0;j<4;j++){w.bar(c(a,j),c(b,j),t,iron);w.bar(c(a,j),c(b,(j+1)%4),t*.5,iron);w.bar(c(a,(j+1)%4),c(b,j),t*.5,iron);w.bar(c(b,j),c(b,(j+1)%4),t*.5,iron)}}
    else{const c=(y:number,j:number)=>at([1,1,-1,-1][j%4]!*half(y),[1,-1,-1,1][j%4]!*half(y),y);for(let j=0;j<4;j++){w.bar(c(a,j),c(b,j),t*1.3,iron);w.bar(c(a,j),c(b,j+1),t*.6,iron);w.bar(c(a,j+1),c(b,j),t*.6,iron);w.bar(c(b,j),c(b,j+1),t*.6,iron)}}}
  for(const [y,h] of [[28,2.4],[57,2],[137,2.2]] as const){const r=slab(cx,cz,2*half(y)+3,2*half(y)+3);w.walls(w.solid,r,y,y+h,0x7c5d40);w.flat(r,y+h,0x6e5239);w.flat(r,y,0x6e5239,true)}
  // The arches under the first platform are drawn, as in Paris.
  for(let k=0;k<4;k++)for(let i=0;i<12;i++){const p=(j:number)=>{const e=Math.PI*j/12,u=-17*Math.cos(e),y=9+17*Math.sin(e),h=half(y)-.5;return k%2?at((k>1?1:-1)*h,u,y):at(u,(k?1:-1)*h,y)};w.bar(p(i),p(i+1),.9,iron)}
  w.turned(cx,cz,[[2.4,139,0],[2.4,143,0x7c5d40],[.5,147,iron],[.35,158,iron],[.05,162,iron]],8)
}
const studio=(w:Works)=>{
  const at=(u:number):Point=>[-1108+along[0]*u,5322+along[1]*u],tan=0xc2a06a,deep=30
  for(const u of [-62,62])w.tower(slab(...at(u),62,deep),26,136,tan,0xe0c48c)
  for(const [u,wide,y0,y1] of [[0,64,26,50],[0,64,128,136],[0,10,50,54]] as const)w.walls(w.hotel,slab(...at(u),wide,deep-3),y0,y1,0xb8945e)
  // The golden eight between the towers.
  const d=slab(...at(0),62,deep),f=facing(d,across);for(const side of [0,1]){w.frame(...(side?facing(d,[-across[0],-across[1]]):f));const s=w.solid
    s.quad(-31,50,31,136,-1.4,0xa98250);for(const y of [72,107])for(const [r0,r1,hex,v] of [[0,17,0x8fb2c4,-.9],[17,20.5,0xe6c46c,.6]] as const)for(let i=0;i<32;i++){const a=i*Math.PI/16,b=(i+1)*Math.PI/16;s.face([[r0*Math.cos(a),y+r0*Math.sin(a),v],[r1*Math.cos(a),y+r1*Math.sin(a),v],[r1*Math.cos(b),y+r1*Math.sin(b),v],[r0*Math.cos(b),y+r0*Math.sin(b),v]].slice(r0?0:1) as [number,number,number][],hex)}
    w.letters.text('STUDIO CITY　新濠影滙',0,131.5,5,.2,0x6b4b22,56)}
  for(const u of [-90,-34,34,90]){const c=at(u);for(let k=0;k<3;k++)w.walls(w.solid,slab(c[0],c[1],7-k*1.6,deep+2-k*4),136+k*6,142+k*6,0xe0c48c);w.flat(slab(c[0],c[1],7,deep+2),142,0xe0c48c)}
}
const turret=(w:Works,p:Point,y:number,k=1)=>{w.turned(p[0],p[1],[[7.4*k,24,0],[7.4*k,y,0xf1ecdd],[8.4*k,y+1,0xf1ecdd],[8.4*k,y+2,0xd9b355],[5.6*k,y+2.4,0xf1ecdd],[5.6*k,y+8,0xf1ecdd],[7*k,y+8.4,0xd9b355],[6.2*k,y+11,0xd6a33c],[4*k,y+13.6,0xd6a33c],[2*k,y+14.8,0xe2b94f],[2*k,y+17,0xf1ecdd],[.3,y+19.6,0xd6a33c],[.05,y+25,0xe2b94f]],12)}
const galaxy=(w:Works,ring:Ring)=>{
  const gold=(i:number)=>i%2?0xd8b766:0xf3eee0
  for(const r of [bow(-1540,4290,186,24,-.42,.42),bow(-1640,4130,120,24,-1.9,-1.05)]){
    // White piers with gold glass between them.
    r.forEach((a,i)=>{const b=r[(i+1)%r.length]!,l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(l/7));for(let k=0;k<n*2;k++){const t=(j:number):Point=>[a[0]+(b[0]-a[0])*j/(2*n),a[1]+(b[1]-a[1])*j/(2*n)],p=t(k),q=t(k+1),m=w.frame(p,q);if(k%2)w.hotel.face([[-m/2,24,0],[m/2,24,0],[m/2,122,0],[-m/2,122,0]],gold(0),[[0,0],[.25,0],[.25,6.75],[0,6.75]]);else w.glass.face([[-m/2,24,0],[m/2,24,0],[m/2,122,0],[-m/2,122,0]],gold(1),[[0,0],[.25,0],[.25,6.75],[0,6.75]])}})
    w.band(r,122,2.6,1,0xf3eee0);w.flat(r,122.2);const n=r.length/2;for(const j of [0,n>>1,n-1]){const a=r[j]!,b=r[2*n-1-j]!;turret(w,[(a[0]+b[0])/2,(a[1]+b[1])/2],j===(n>>1)?130:124,j===(n>>1)?1.15:1)}
  }
  w.tower(outward(ring(205784404)),24.3,104,0xefe5cd);for(const p of ring(205784404).filter((_,i)=>i%5===0))turret(w,p,102,.6)
  w.tower(outward(ring(1136872236)),24.3,104,0xb7c4c6,0xe6dfcf,true);w.tower(outward(ring(1209273741)),24.3,78,0xc7b48f,0xe6dfcf,true)
  const f=facing(ring(333975805),along);w.sign('GALAXY　澳門銀河',f[0],f[1],20,7,0xe0b64c,60,1.4)
}
const dreams=(w:Works)=>{
  // A wall of glass in a white net, with three holes through it.
  const [x,z]=[-262,4742],long=across,len=72,deep=36,r=slab(x,z,len,deep,long),at=(u:number,v:number,y:number)=>[x+long[0]*u-long[1]*v,y,z+long[1]*u+long[0]*v] as const
  for(const k of [-1,1])w.walls(w.glass,slab(x+long[0]*k*25,z+long[1]*k*25,22,deep-3,long),0,158,0x8ea3ad,3.2)
  for(const [y0,y1] of [[0,44],[74,86],[112,158]] as const){const m=slab(x,z,30,deep-5,long);w.walls(w.glass,m,y0,y1,0x7f95a1,3.2);w.flat(m,y1,0xdfe3e4);if(y0)w.flat(m,y0,0xdfe3e4,true)}
  w.band(r,157,2.6,.2,0xf2f3f1);w.flat(r,159,0xd9dcdc)
  const hole=(u:number,y:number)=>Math.abs(u)<11&&(y>46&&y<72||y>88&&y<110)
  for(const side of [-1,1]){const n=8,m=16,h=158/m,g=(i:number,j:number)=>at(-len/2+len*i/n,side*deep/2,j*h);for(let j=0;j<m;j++)for(let i=0;i<n;i++){const u=-len/2+len*(i+.5)/n;if(hole(u,(j+.5)*h))continue;w.bar((i+j)%2?g(i,j):g(i+1,j),(i+j)%2?g(i+1,j+1):g(i,j+1),1.5,0xf4f5f3)}
    const e=(i:number,j:number)=>at(side*len/2,-deep/2+deep*i/4,j*h);for(let j=0;j<m;j++)for(let i=0;i<4;i++)w.bar((i+j)%2?e(i,j):e(i+1,j),(i+j)%2?e(i+1,j+1):e(i,j+1),1.5,0xf4f5f3)}
  w.sign('MORPHEUS',...facing(r,[-long[1],long[0]]),8,4,0x2b2f33,30,1.2)
  w.tower(bow(-470,4700,70,24,2.25,3.5),24,142,0x4f6f86,0x9fb0ba,true);w.tower(slab(-395,4625,58,26,across),24,132,0x5b4a42,0x8b7768,true)
  for(const [a,b] of [[-215,4612],[-190,4672]] as const)w.tower(bow(a-20,b-120,120,22,-.28,.28),24,112,0x86a5b4,0xdfe5e6,true)
}
const wynn=(w:Works,ring:Ring)=>{
  const r=bow(-165,4945,172,25,.62,2.52,22),top=112;w.walls(w.glass,r,24,top,0x7a4534,3.6)
  for(let y=34;y<top;y+=11.2)w.band(r,y,1.3,.35,0xe9dcc4);w.band(r,top-7,7,.5,0xd8b06c);w.band(r,top,2,1,0xefe4cd);w.flat(r,top+2.1)
  const mid=slab(-165+172,4945,13,7,[0,1]),f=facing(mid,[-1,0]);w.walls(w.solid,mid,24,top+10,0xd8b06c);w.band(mid,top+10,2,.8,0xefe4cd);w.sign('WYNN PALACE　永利皇宮',f[0],f[1],top+5,6.5,0x6b2a22,46,1)
  const q=ring(498346215),lake=q.filter(p=>p[0]<-20&&p[1]>4820);for(const p of lake.filter((_,i)=>i%4===0))w.turned(p[0]+6,p[1],[[6.5,0,0],[6.5,24,0xefe6d2],[7.4,24.6,0xefe6d2],[7,27,0xb23a34],[4.5,30,0xa8332e],[.3,32,0xb23a34],[.05,35,0xd9b45a]],12)
}
const mgm=(w:Works)=>{
  const at=(u:number,v=0):Point=>[-322+along[0]*u+across[0]*v,5040+along[1]*u+across[1]*v],gold=0xd2a13e,brown=0x4a342a,blue=0x86a9c2,silver=0xb7c5cd
  for(const [u,len,y0,y1,hex,v] of [[-76,56,20,48,brown,0],[-34,28,20,48,blue,0],[30,46,20,48,gold,1],[78,50,20,48,blue,0],[-52,92,48,79,silver,3],[56,76,48,76,brown,-2],[-74,50,79,110,gold,-1],[-36,26,79,104,0x6f8798,0],[22,86,76,106,silver,1]] as const){const r=slab(...at(u,v),len,33);w.walls(w.glass,r,y0,y1,hex,3);w.flat(r,y1,0x77726a);w.flat(r,y0,0x4a4641,true);if(hex===gold&&y0>70)for(const s of [1,-1])w.sign('MGM 美獅美高梅',...facing(r,[across[0]*s,across[1]*s]),105,6,0x3a2a12,30)}
}
const lisboa=(w:Works)=>{
  const tan=0xdcc59a
  for(const [x,z,l,d,top] of [[172,5378,230,[1,.03],58],[172,5545,210,[1,.03],58],[48,5462,150,[.05,1],54],[300,5462,150,[.05,1],54]] as const){const r=slab(x,z,l,30,d);w.tower(r,24,top,tan,0xf0e3c6);w.mansard(r,top+2.2,7,5,0x66706f)}
  for(const [x,z,wide,top] of [[172,5374,74,92],[172,5549,74,92],[52,5462,40,76],[296,5462,40,76]] as const){const r=slab(x,z,wide,40,wide>50?[1,.03]:[.05,1]);w.tower(r,24,top,0xe6d2aa,0xf4ead2,false,3);w.mansard(r,top+2.2,11,6,0x5b6667);for(const s of [0,2]){const f=s?facing(r,wide>50?[0,1]:[1,0]):facing(r,wide>50?[0,-1]:[-1,0]);w.frame(...f);w.solid.box(0,top+2,16,9,-3,1,0xf0e3c6);w.solid.gable(0,top+11,18,4.5,-3,1.2,0xf0e3c6,0xf7eed8,.5);if(wide>50)w.letters.text('GRAND LISBOA PALACE　上葡京',0,30,4.4,.9,0x8a6527,52)}}
  w.turned(172,5462,[[19,24,0],[19,31,0xefe4cb],[20,32,0xefe4cb],[17.5,40,0xa83236],[12,47,0xa83236],[5,51,0xb23a3c],[4,55,0xefe4cb],[.3,59,0xb23a3c],[.05,63,0xd9b45a]],20)
}
const seasons=(w:Works)=>{const r=slab(-858,4905,96,26,across);w.tower(r,26,118,0xc3a47b,0xe4d2b0);w.mansard(r,120.2,8,5,0x8d6a50);w.tower(slab(-800,4790,40,24,across),26,104,0xcdb088,0xe4d2b0)}

const renaissance:Front={pitch:7.4,end:.8,storeys:[{h:9,open:arch(4.6,6.8,.1,'glass',0x2e3a40,.6)},{h:8.5,open:arch(3.2,6,1.2,'glass',0x3b4750)},{h:7.5,open:rect(2.3,4,1.6,0x3b4750)}],crown:'balustrade'}
const gothic:Front={pitch:5.62,end:.6,storeys:[{h:9,open:arch(3.6,6.9,.1,'glass',0x2f3a38,.6)},{h:11,open:arch(2.7,8.4,1.2,'glass',0x4a5552)},{h:8,open:arch(1.9,5.4,1,'glass',0x4a5552)}],crown:'plain'}
const palace:Front={pitch:7.8,end:.8,storeys:[{h:8.5,open:arch(4.4,6.5,.1,'glass',0x2e3a40,.6)},{h:8,open:rect(3,5.2,1.1,0x3d4a52)},{h:7.5,open:arch(2.6,5,1.1,'glass',0x3d4a52)}],crown:'balustrade'}
const modern:Front={pitch:9,end:.4,storeys:[{h:7,open:rect(7.8,5.4,.3,0x36505c)},{h:13,open:rect(8,11.6,.5,0x4d6f7e)}],crown:'plain'}
export const resorts:readonly Resort[]=[
  {name:'澳門威尼斯人',rings:[192095915,192095888,192095884,424248210,192095887,424248213,424248207,1194508209],height:25,at:[-980,4640],reach:280,wall:0xdcc2a2,trim:white,front:renaissance,build:venice},
  {name:'澳門四季',rings:[424248230],height:25,at:[-865,4840],reach:130,wall:0xd2b48c,trim:white,front:renaissance,build:seasons},
  {name:'澳門倫敦人',rings:[747481241],height:28,at:[-566,4955],reach:260,wall:0xcaa468,trim:0xe0c590,front:gothic,build:london},
  {name:'澳門巴黎人',rings:[442462674,442462677],height:24,at:[-1030,5050],reach:180,wall:0xe6d8b8,trim:white,front:palace,build:paris},
  {name:'新濠影滙',rings:[389178769,424248224],height:20,at:[-1220,5280],reach:280,wall:0xb9a07a,trim:0xe0c48c,front:modern,build:studio},
  {name:'澳門銀河',rings:[333975805,333975741,205784404,1136872236,1050168782,1209273741],height:24,at:[-1540,4400],reach:420,wall:0xefe9da,trim:0xd9b766,front:palace,build:galaxy},
  {name:'新濠天地',rings:[378848866,192095881],height:20,at:[-350,4690],reach:260,wall:0xa9b4b8,trim:0xe4e7e6,front:modern,build:dreams},
  {name:'永利皇宮',rings:[498346215],height:24,at:[80,4960],reach:300,wall:0xeee3cb,trim:0xfaf4e4,front:palace,build:wynn},
  {name:'美獅美高梅',rings:[747484359],height:20,at:[-330,5050],reach:220,wall:0x8d9a8c,trim:0xd2b26a,front:modern,build:mgm},
  {name:'上葡京',rings:[908131558],height:24,at:[172,5462],reach:190,wall:0xdcc59a,trim:0xf4ead2,front:palace,build:lisboa},
]
/** Outlines that nobody else should draw. */
export const resortIds:ReadonlySet<number>=new Set(resorts.flatMap(r=>r.rings))

/** Eight bays by eight floors: rooms with every sort of curtain in a pale wall, or a skin of glass. */
function sheet(glass:boolean,lit:boolean){
  const q=lit?64:96,n=sheetBays*q,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d')!;let s=5;const r=()=>{s=Math.imul(s^(s>>>15),0x2c1b3c6d);s=Math.imul(s^(s>>>12),0x297a2d39);s^=s>>>15;return (s>>>0)/4294967296}
  const fill=(x:number,y:number,w:number,h:number,tone:string)=>{g.fillStyle=tone;g.fillRect(x*q,y*q,w*q,h*q)},grey=(v:number,a=1)=>`rgba(${Math.round(v)},${Math.round(v*1.02)},${Math.round(v*1.05)},${a})`
  const slope=(x:number,y:number,w:number,h:number,from:string,to:string)=>{const e=g.createLinearGradient(0,y*q,0,(y+h)*q);e.addColorStop(0,from);e.addColorStop(1,to);g.fillStyle=e;g.fillRect(x*q,y*q,w*q,h*q)}
  g.fillStyle=lit?'#000':glass?'#e9eef0':'#f4f1ea';g.fillRect(0,0,n,n)
  for(let j=0;j<sheetBays;j++)for(let i=0;i<sheetBays;i++){
    const on=r()>.66,k=r(),kind=r(),drawnTo=r(),x=i,y=j
    if(lit){if(on){g.globalAlpha=.3+.5*r();glass?fill(x+.05,y+.2,.9,.7,k>.3?'#ffc987':'#dfe6ff'):fill(x+.2,y+.2,.6,.56,k>.3?'#ffc987':'#dfe6ff');g.globalAlpha=1}continue}
    if(glass){
      const t=128+k*84;slope(x+.02,y+.02,.96,.96,grey(t*1.12),grey(t*.8));fill(x+.02,y+.76,.96,.2,grey(t*.58))
      if(kind<.3)fill(x+.02,y+.02,.96,.2+drawnTo*.4,'rgba(236,232,220,.26)');else if(kind>.85)fill(x+.02,y+.22,.96,.54,'rgba(24,30,36,.34)')
      fill(x+.02,y+.02,.96,.05,'rgba(255,255,255,.2)');fill(x+.495,y+.02,.012,.74,'rgba(20,28,34,.5)');continue
    }
    // Wall: a course at each floor, a sunk panel below the window, damp at its corners.
    fill(x,y+.93,1,.07,'#cfc9bb');fill(x,y+.92,1,.012,'rgba(40,34,26,.35)')
    fill(x+.17,y+.79,.66,.12,j%2?'#dcd5c6':'#e6dfd0');fill(x+.17,y+.79,.66,.014,'rgba(40,34,26,.3)')
    for(const e of [.15,.83])slope(x+e,y+.78,.022,.16+.05*k,'rgba(52,44,34,.32)','rgba(52,44,34,0)')
    // Surround, then the opening with its own shadow at head and jamb.
    fill(x+.12,y+.12,.76,.67,'#fffdf6');fill(x+.1,y+.77,.8,.035,'#fffdf6')
    const d=34+k*40;slope(x+.17,y+.17,.66,.6,`rgb(${Math.round(d*1.3)},${Math.round(d*1.62)},${Math.round(d*1.86)})`,`rgb(${Math.round(d*.72)},${Math.round(d*.84)},${Math.round(d*.92)})`)
    const cloth=['#e6dcc4','#cfc0a0','#b7a68c','#efe9da'][Math.floor(r()*4)]!
    if(kind<.24)fill(x+.17,y+.17,.66,.6,cloth)
    else if(kind<.6){const w=.08+drawnTo*.2;fill(x+.17,y+.17,w,.6,cloth);fill(x+.83-w*(kind<.42?1:.5),y+.17,w*(kind<.42?1:.5),.6,cloth)}
    else if(kind<.76)fill(x+.17,y+.17,.66,.1+drawnTo*.3,cloth)
    if(kind<.6)for(let f=0;f<5;f++)fill(x+.19+f*.13,y+.17,.012,.6,'rgba(60,46,30,.16)')
    fill(x+.17,y+.17,.66,.05,'rgba(10,12,14,.55)');fill(x+.17,y+.17,.03,.6,'rgba(10,12,14,.4)')
    fill(x+.49,y+.17,.022,.6,'#e6e1d5');fill(x+.17,y+.34,.66,.016,'#e6e1d5')
  }
  const t=new CanvasTexture(c);t.wrapS=t.wrapT=RepeatWrapping;t.colorSpace=SRGBColorSpace;t.anisotropy=8;t.minFilter=LinearMipmapLinearFilter;return t
}
/** A curved wall is many short lengths. Where one is too short for the usual bay it gets a narrower one:
 * left as they were, whole bends stood there without a single window. */
export function fitted(f:Front,len:number):Front{
  const end=f.end??.55
  if(Math.floor((len-2*end)/f.pitch+.25)>=1||len<1.9)return f
  const pitch=len-.5,w=pitch-.55
  return {...f,end:.25,pitch,storeys:f.storeys.map(q=>q.open?{...q,open:{...q.open,w:Math.min(q.open.w,w),...(q.open.shape==='arch'?{h:Math.max(q.open.h,w)}:{})}}:q)}
}
/** A way in from the street: a canopy with lamps under it, glass doors with brass pulls, mats,
 * and framed show bills on both sides. The frame of the wall must be set. */
function entrance(t:OldTown,trim:number,turn:number){
  const s=t.stone,brass=0xc79a45,dark=0x1f2a2e,bills=[[0x8c1f3d,0xf0c65a,0xf6ead0],[0x16335f,0x58b6d6,0xf2e4c4],[0x3a1b52,0xe06aa0,0xffe39a]] as const
  s.box(0,0,13.6,5.3,.1,.3,shade(trim,.92));s.box(0,.02,11.4,4.5,.28,.36,dark)
  for(let i=0;i<8;i++){const u=-4.9+i*1.4;s.box(u,.08,1.26,3.1,.36,.4,0x4f6a72);s.box(u,3.28,1.26,1.1,.36,.4,0x6d8790);s.box(u+(i%2?-.5:.5),.95,.05,1.1,.4,.52,brass)}
  for(let i=0;i<=8;i++)s.box(-5.6+i*1.4,.02,.1,4.4,.36,.46,brass);s.box(0,3.16,11.3,.12,.36,.46,brass)
  s.box(0,5.3,15,.5,.1,4.2,shade(trim,1.02),true);s.box(0,5.42,15.1,.14,4.18,4.28,brass,true)
  for(let i=0;i<6;i++)for(const v of [1.2,2.9])s.box(-6.2+i*2.48,5.24,.5,.06,v-.25,v+.25,0xfff0c8,true)
  for(const u of [-3.4,3.4])s.box(u,.012,4.6,.02,.5,2.7,0x6a1d22,true)
  for(const k of [-1,1])for(const j of [0,1]){
    const u=k*(9.3+j*3.5),[back,light,pale]=bills[(turn+j+(k>0?1:0))%3]!
    s.box(u,1,2.7,4,.1,.24,brass);s.box(u,1.12,2.46,3.76,.24,.27,back)
    // A lit disc, a figure and lines of type, as such bills have.
    s.face(Array.from({length:18},(_,i)=>[u+.85*Math.cos(i*Math.PI/9),3.45+.85*Math.sin(i*Math.PI/9),.285] as const),light)
    s.face([[u-.55,1.95,.3],[u+.55,1.95,.3],[u+.2,3.3,.3],[u-.2,3.3,.3]],pale);s.box(u,3.3,.34,.4,.28,.31,pale)
    for(let i=0;i<3;i++)s.box(u,1.3+i*.17,1.9-i*.35,.08,.27,.285,pale)
  }
}
type Site={plan:Resort;rings:Map<number,readonly Point[]>;mass?:Group;skirt?:Mesh;near?:{group:Group;night?:(k:number)=>void};work?:Generator<void,void>}
/** Whatever can be seen of Cotai from where the picture is taken. */
export class Resorts extends Group{
  private readonly sites:Site[]
  private readonly stone=new MeshStandardMaterial({vertexColors:true,roughness:.82})
  private readonly wall:MeshStandardMaterial;private readonly pane:MeshStandardMaterial
  private palms?:(x:number,z:number)=>void
  constructor(outlines:readonly Outline[]){
    super();this.name='Cotai resorts'
    const byId=new Map(outlines.map(o=>[o.id,outward(o.points)])),drawn=typeof document!=='undefined'
    this.wall=new MeshStandardMaterial({vertexColors:true,roughness:.8,map:drawn?sheet(false,false):null,emissive:0xffffff,emissiveMap:drawn?sheet(false,true):null,emissiveIntensity:0})
    this.pane=new MeshStandardMaterial({vertexColors:true,roughness:.22,metalness:.35,map:drawn?sheet(true,false):null,emissive:0xffffff,emissiveMap:drawn?sheet(true,true):null,emissiveIntensity:0})
    this.sites=resorts.filter(p=>p.rings.every(id=>byId.has(id))).map(plan=>({plan,rings:new Map(plan.rings.map(id=>[id,byId.get(id)!]))}))
  }
  get ready(){return this.sites.filter(s=>s.mass).length}
  private *raise(s:Site):Generator<void,void>{
    const w=new Works(),p=s.plan,skirt=new Works()
    for(const r of s.rings.values()){if(r===s.rings.get(442462677))continue;skirt.walls(skirt.hotel,r,0,p.height,p.wall,7.4,7.4);w.flat(r,p.height+.05);w.band(r,p.height-.6,1.4,0,p.trim)}
    yield
    p.build(w,id=>s.rings.get(id)!);yield
    const g=new Group();g.name=p.name
    for(const [part,m] of [[w.solid,this.stone],[w.hotel,this.wall],[w.glass,this.pane]] as const)if(part.index.length){const q=part.mesh(m,p.name,true);q.castShadow=true;g.add(q);yield}
    if(w.letters.ink.index.length){const q=w.letters.group();g.add(q.group)}
    s.skirt=skirt.hotel.mesh(this.wall,p.name+' · base',true);g.add(s.skirt);g.updateMatrixWorld(true);g.traverse(o=>{o.matrixAutoUpdate=false})
    s.mass=g;this.add(g)
  }
  /** The carved fronts of the lower floors, for whoever walks along them. */
  private *carve(s:Site):Generator<void,void>{
    const t=new OldTown(),p=s.plan,spec:Landmark={name:p.name,wall:p.wall,trim:p.trim,front:p.front};t.plainer=true
    for(const [id,r] of s.rings){if(id===442462677)continue;for(let i=0;i<r.length;i++){const a=r[i]!,b=r[(i+1)%r.length]!;const len=Math.hypot(b[0]-a[0],b[1]-a[1]);t.wall([a[0],a[1]],[b[0],b[1]],spec,fitted(p.front,len),i*7)
      // Long fronts have ways in, one about every eighty metres.
      if(len>44){const n=Math.max(1,Math.round(len/80)),c=(b[0]-a[0])/len,q=-(b[1]-a[1])/len;for(let k=0;k<n;k++){const u=(k+.5)/n;t.use({x:a[0]+(b[0]-a[0])*u,z:a[1]+(b[1]-a[1])*u,c,s:q});entrance(t,p.trim,i+k)}}
      if(i%3===2||len>40)yield}}
    const q=t.group();yield;q.group.name=p.name+' · fronts';this.add(q.group);s.near=q
  }
  /** Once a picture: at most one small step of building. */
  update(x:number,z:number,night=0){
    this.wall.emissiveIntensity=1.1*night;this.pane.emissiveIntensity=.8*night
    if(Math.hypot(x+700,z-4830)<900){this.palms??=approachPalms(this,stripPalms.map(p=>[p[0],p[1]]));this.palms?.(x,z)}
    let busy=false
    for(const s of this.sites){
      const d=Math.hypot(x-s.plan.at[0],z-s.plan.at[1])-s.plan.reach
      if(!busy&&d<1500){
        if(!s.work&&!s.mass)s.work=this.raise(s)
        else if(!s.work&&!s.near&&d<330)s.work=this.carve(s)
        if(s.work){busy=true;const until=performance.now()+2.5;while(performance.now()<until)if(s.work.next().done){s.work=undefined;break}}
      }
      if(s.mass)s.mass.visible=d<1750
      const close=!!s.near&&d<430;if(s.near){s.near.group.visible=close;s.near.night?.(night)}
      if(s.skirt)s.skirt.visible=!close
    }
  }
}
