import {CanvasTexture,DoubleSide,Group,MeshStandardMaterial,RepeatWrapping,SRGBColorSpace,ShapeUtils,Vector2} from 'three'
import type {Point} from '../world/types.ts'
import {arcadeLevel,layArcades} from '../world/arcade-floor.ts'
import {Furniture,bedOf,box,planted,round} from './square-kit.ts'
import {Stone,lilau} from './old-landmarks.ts'
import type {Solid} from './ponte-horta.ts'

/** Largo do Lilau, after open photographs: two old banyans in round planters with a
 * seat about them, a green kiosk, tables under parasols, brick waves in white stone. */
const y0=arcadeLevel
/** Bands of brick run along the terrace wall at the back of the square. */
const along:Point=[.957,-.29],across:Point=[.29,.957]
export const banyans=[{x:-1713.2,z:-584.2,reach:8.2,turn:.4},{x:-1716.6,z:-574.6,reach:7,turn:2.1}] as const
const kiosk:Point=[-1706,-579.2]
const tables:readonly Point[]=[[-1708.6,-591.2],[-1705.2,-585],[-1707.8,-574.8]]
const lamps:readonly Point[]=[[-1720.6,-593.6],[-1712.3,-596.3],[-1722.6,-579.6],[-1701.9,-575.6]]
const row=(a:Point,b:Point,gap:number)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.round(l/gap);return Array.from({length:n+1},(_,i):Point=>[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n])}
const posts=[...row([-1725.3,-573.4],[-1723.5,-589.8],2),...row([-1721.9,-597],[-1712.4,-599.8],2)]
/** Garden wall of the yellow house, a stride before its front. */
const garden={a:[-1706.3,-599.9] as Point,b:[-1701,-588.1] as Point}
const gl=Math.hypot(garden.b[0]-garden.a[0],garden.b[1]-garden.a[1]),gyaw=Math.atan2(-(garden.b[1]-garden.a[1]),garden.b[0]-garden.a[0])
/** The white wall with a round gate between the two courts of the Mandarin's House. */
const moon={x:-1760.4,n:-630,s:-623.3,z:-626.65,r:1.5}
const seats=row([-1772,-630.5],[-1786,-631.4],14)
export const lilauSolids:readonly Solid[]=[
  ...banyans.flatMap(t=>[...round(t.x,t.z,3.1,y0+.46),...round(t.x,t.z,2.3,y0+.86),...round(t.x,t.z,.8,5)]),
  ...round(...kiosk,1.75,3.2),...tables.map(([x,z])=>box(x,z,.8,.8,y0+.74)),
  ...lamps.map(([x,z])=>box(x,z,.34,.34,4)),...posts.map(([x,z])=>box(x,z,.2,.2,.95)),
  box((garden.a[0]+garden.b[0])/2,(garden.a[1]+garden.b[1])/2,gl,.26,1.35,gyaw),
  box(moon.x,(moon.n+moon.z-moon.r+.15)/2,.4,moon.z-moon.r+.15-moon.n,3.4),box(moon.x,(moon.s+moon.z+moon.r-.15)/2,.4,moon.s-moon.z-moon.r+.15,3.4),
  box((seats[0]![0]+seats[1]![0])/2,(seats[0]![1]+seats[1]![1])/2,14,.45,.5,Math.atan2(.9,-14)),
  box(-1789.5,-632.5,1.1,1.1,.8),
]
function stones(brick:boolean){
  const n=256,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d')!
  let s=brick?77:41;const r=()=>{s=Math.imul(s^(s>>>15),0x2c1b3c6d);s=Math.imul(s^(s>>>12),0x297a2d39);s^=s>>>15;return (s>>>0)/4294967296}
  g.fillStyle=brick?'#5d463d':'#8f8a7d';g.fillRect(0,0,n,n)
  const nx=brick?8:20,ny=brick?16:20,w=n/nx,h=n/ny
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=r(),q=brick?[116+k*34,86+k*26,76+k*22]:[172+k*44,168+k*42,154+k*40];g.fillStyle=`rgb(${q.map(Math.round).join()})`
    const x=i*w+(brick&&j%2?w/2:0);for(const e of [x,x-n])g.fillRect(e+.8+r()*.8,j*h+.8,w-1.9-r()*.8,h-1.8)}
  const t=new CanvasTexture(c);t.colorSpace=SRGBColorSpace;t.wrapS=t.wrapT=RepeatWrapping;t.anisotropy=8;return t
}
/** Where a line across the bands enters and leaves the square. */
function span(u:number){
  const hit:number[]=[]
  for(let i=0;i<lilau.length;i++){const a=lilau[i]!,b=lilau[(i+1)%lilau.length]!,p=(q:Point)=>q[0]*along[0]+q[1]*along[1]-u,s=p(a),e=p(b);if(s>0!==e>0){const t=s/(s-e);hit.push((a[0]+(b[0]-a[0])*t)*across[0]+(a[1]+(b[1]-a[1])*t)*across[1])}}
  return hit.length<2?undefined:[Math.min(...hit),Math.max(...hit)] as const
}
function floor(group:Group,bin:(()=>void)[]){
  const drawn=typeof document!=='undefined',base=new Stone(),brick=new Stone(),scale=(p:Point,k:number)=>[(p[0]*along[0]+p[1]*along[1])/k,(p[0]*across[0]+p[1]*across[1])/k] as const
  for(const t of ShapeUtils.triangulateShape(lilau.map(p=>new Vector2(p[0],p[1])),[])){
    const p=t.map(i=>lilau[i]!) as [Point,Point,Point],up=(p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[1][1]-p[0][1])*(p[2][0]-p[0][0])<0,q=up?p:[p[0],p[2],p[1]]
    base.face(q.map(v=>[v![0],y0,v![1]] as const),0xffffff,q.map(v=>scale(v as Point,1.6)))
  }
  const us=lilau.map(p=>p[0]*along[0]+p[1]*along[1]),vs=lilau.map(p=>p[0]*across[0]+p[1]*across[1]),step=.5
  const edge=(u:number,k:number)=>Math.min(...vs)+2.4+k*6.4+1.25*Math.sin(u*.34+k*1.3),half=(u:number,k:number)=>1.5+.5*Math.sin(u*.21+k*2.1)
  for(let u=Math.min(...us)+.05;u<Math.max(...us)-step;u+=step){const s=span(u),e=span(u+step);if(!s||!e)continue
    for(let k=0;k<7;k++){const at=(w:number,h:readonly [number,number],side:number)=>Math.max(h[0],Math.min(h[1],edge(w,k)+side*half(w,k))),a=at(u,s,-1),b=at(u+step,e,-1),c=at(u+step,e,1),d=at(u,s,1);if(d-a<.02&&c-b<.02)continue
      const q=[[u,d],[u+step,c],[u+step,b],[u,a]].map(([m,n]):Point=>[m!*along[0]+n!*across[0],m!*along[1]+n!*across[1]])
      brick.face(q.map(p=>[p[0],y0+.006,p[1]] as const),0xffffff,q.map(p=>scale(p,1.7)))}
  }
  for(const [s,name] of [[base,'white'],[brick,'brick']] as const){const map=drawn?stones(name==='brick'):null,m=new MeshStandardMaterial({map,roughness:.86});if(name==='brick'){m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-1}group.add(s.mesh(m,'Largo do Lilau · '+name,true));bin.push(()=>map?.dispose())}
}
export function largoDoLilau(){
  const kit=new Furniture(y0),s=kit.s,group=new Group(),bin:(()=>void)[]=[];group.name='Largo do Lilau';floor(group,bin)
  const black=0x1d1f1f,maroon=0x6d2f38
  const ring=(...a:Parameters<Furniture['ring']>)=>kit.ring(...a),put=(x:number,z:number,turn=0)=>kit.put(x,z,turn)
  for(const t of banyans)kit.planter(t.x,t.z)
  kit.kiosk(...kiosk)
  tables.forEach(([x,z],i)=>{
    put(x,z,i*.7);ring(.45,y0+.7,.45,y0+.74,black,12);ring(.45,y0+.74,.01,y0+.74,0x2a2d2d,12);ring(.035,y0,.035,y0+2.45,0x4b3a2c,6);ring(.3,y0+.01,.04,y0+.1,black,10)
    ring(1.6,y0+2.12,1.6,y0+2.24,0x5a2730);ring(1.6,y0+2.24,.03,y0+2.72,maroon);ring(1.58,y0+2.2,.03,y0+2.68,0x4c222a)
    for(let k=0;k<4;k++){put(x,z,i*.7+k*Math.PI/2+.4);s.box(0,y0+.42,.44,.04,.62,1.05,black,true);for(const q of [-1,1]){s.box(q*.2,y0,.035,.42,.64,.675,black,true);s.box(q*.2,y0,.035,.88,1.02,1.055,black,true)}for(let q=0;q<3;q++)s.box(0,y0+.55+q*.13,.4,.05,1.03,1.05,black,true)}
  })
  lamps.forEach(([x,z],i)=>kit.lamp(x,z,i*.9))
  for(const [x,z] of posts)kit.bollard(x,z)
  // The stepped garden wall of the yellow house and the zigzags on it.
  put((garden.a[0]+garden.b[0])/2,(garden.a[1]+garden.b[1])/2,gyaw);const n=8
  for(let k=0;k<n;k++){const u=(k+.5-n/2)*gl/n,h=k===3||k===4?1.05:1.2;s.box(u,0,gl/n,h,-.11,.11,0xddd4a8,true);s.box(u,h,gl/n,.08,-.15,.15,0xe9e6dc,true);for(const q of [-1,1])s.face([[u+q*.3-.18,h-.12,.125],[u+q*.3,h-.5,.125],[u+q*.3+.18,h-.12,.125]],0xe9e6dc);if(k)s.box(u-gl/n/2,0,.24,1.35,-.16,.16,0xe9e6dc,true)}
  // The round gate, and a bench and a table of stone in the court behind it.
  put(moon.x,moon.z,Math.PI/2)
  const L=moon.z-moon.n,top=3.2,mid=1.62
  for(const f of [.2,-.2])for(let i=0;i<32;i++){const a=i*Math.PI/16,b=(i+1)*Math.PI/16,lim=(q:number)=>{const c=Math.cos(q),e=Math.sin(q),k=Math.min(c?Math.abs(L/c):99,e>0?(top-mid)/e:e<0?mid/-e:99);return [k*c,mid+k*e] as const},A=lim(a),B=lim(b),p=(q:number,r:number)=>[r*Math.cos(q),Math.max(y0,mid+r*Math.sin(q))] as const,C=p(a,moon.r),D=p(b,moon.r),E=p(a,moon.r+.16),F=p(b,moon.r+.16)
    s.face([[C[0],C[1],f],[A[0],A[1],f],[B[0],B[1],f],[D[0],D[1],f]],0xd9d6cc);s.face([[C[0],C[1],f*1.1],[E[0],E[1],f*1.1],[F[0],F[1],f*1.1],[D[0],D[1],f*1.1]],0x9c988c);if(f>0)s.face([[C[0],C[1],.22],[D[0],D[1],.22],[D[0],D[1],-.22],[C[0],C[1],-.22]],0xa8a498)}
  for(const k of [-1,1])s.box(k*(L-.3),0,.6,top,-.2,.2,0xd9d6cc,true)
  s.box(0,top,L*2,.16,-.3,.3,0x2f302d,true);for(const q of [-1,1])s.face([[-L,top+.16,q*.45],[L,top+.16,q*.45],[L,top+.5,0],[-L,top+.5,0]],0x6f726d)
  const A=seats[0]!,B=seats[1]!;put((A[0]+B[0])/2,(A[1]+B[1])/2,Math.atan2(-(B[1]-A[1]),B[0]-A[0]));s.box(0,.36,14,.12,-.2,.2,0xa9a593,true);for(let k=-3;k<=3;k++)s.box(k*2.2,0,.34,.36,-.17,.17,0x979384,true)
  put(-1789.5,-632.5);ring(.16,0,.14,.68,0x9b978a,10);ring(.55,.68,.55,.78,0xa5a194,14);ring(.55,.78,.01,.78,0xb0ac9f,14);for(let k=0;k<4;k++){const a=k*1.571+.5;put(-1789.5+.95*Math.sin(a),-632.5+.95*Math.cos(a));ring(.15,0,.19,.2,0x8f8b7e,8);ring(.19,.2,.15,.42,0x9b978a,8);ring(.15,.42,.01,.42,0xa5a194,8)}
  const stone=s.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.7,side:DoubleSide}),'Largo do Lilau · furniture');stone.castShadow=true;group.add(stone)
  bin.push(planted(group,'Largo do Lilau',banyans,banyans.flatMap(t=>bedOf(t.x,t.z,y0+.98,1.5)),y0,31))
  bin.push(layArcades([lilau],true))
  return {group,solids:lilauSolids,dispose(){for(const f of bin)f()}}
}
