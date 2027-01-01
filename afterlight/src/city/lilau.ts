import {CanvasTexture,DoubleSide,Group,Mesh,MeshStandardMaterial,RepeatWrapping,SRGBColorSpace,ShapeUtils,Vector2} from 'three'
import type {Point} from '../world/types.ts'
import {arcadeLevel,layArcades} from '../world/arcade-floor.ts'
import {sprays,sharedSprays,type Bough} from './leaf-sprays.ts'
import {Form} from './street-form.ts'
import {barkMap} from './street-trees.ts'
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
const box=(x:number,z:number,width:number,depth:number,height:number,yaw=0,base=0):Solid=>({x,z,width,depth,yaw,base,height})
/** An eight-sided block as four crossed boxes. */
const round=(x:number,z:number,r:number,height:number)=>[0,1,2,3].map(k=>box(x,z,r*1.848,r*.765,height,k*Math.PI/4))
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
/** A trunk of many stems, limbs that reach sideways, and roots that hang from them. */
function banyan(wood:Form,boughs:Bough[],t:(typeof banyans)[number],seed:number){
  let n=seed;const r=()=>{n=Math.imul(n^(n>>>15),0x2c1b3c6d);n=Math.imul(n^(n>>>12),0x297a2d39);n^=n>>>15;return (n>>>0)/4294967296}
  const bark=0x8d7a66,y=y0+.8
  for(let i=0;i<9;i++){const a=i*Math.PI*2/9+t.turn,c=Math.cos(a),s=Math.sin(a),q=.5+r()*.25;wood.tube([[t.x+c*q*1.9,y,t.z+s*q*1.9,.1],[t.x+c*q,y+.5,t.z+s*q,.22],[t.x+c*q*.72,y+1.5,t.z+s*q*.72,.25],[t.x+c*.3,y+2.9,t.z+s*.3,.22]],bark,7,0,.16)}
  wood.tube([[t.x,y,t.z,.62],[t.x+.05,y+1.6,t.z,.5],[t.x,y+3,t.z+.05,.44]],bark,9,0,.12)
  for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7+t.turn+(r()-.5)*.35,c=Math.cos(a),s=Math.sin(a),R=t.reach*(.82+r()*.2),h=y+5+r()*1.3,p=(k:number,l:number,w:number):[number,number,number,number]=>{const b=Math.sin(k*5+i)*.35;return [t.x+c*R*k-s*b,l,t.z+s*R*k+c*b,w]}
    wood.tube([p(.03,y+2.3,.26),p(.22,y+3.6,.2),p(.5,h-.5,.14),p(.8,h,.07),p(1,h+.3,.03)],bark,6,0,.1)
    for(const [k,w] of [[1,1.9],[.74,2.1],[.46,2]] as const){const e=p(k,0,0),v=(r()-.5)*1.6;boughs.push({at:[e[0]-s*v,h+(1-k)*2.5+.35+r()*.5,e[2]+c*v],size:[w*(.95+r()*.25),.95+r()*.3,w*(.95+r()*.25)],light:.86+r()*.22,minor:k===1})}
    for(let j=0;j<5;j++){const k=.3+r()*.62,e=p(k,0,0),x=e[0]+(r()-.5)*.7,z=e[2]+(r()-.5)*.7,top=h-.35,low=Math.max(y0+2.35,top-1-r()*2.6);for(let m=0;m<3;m++){const q=m*2.1;wood.tube([[x+.07*Math.cos(q),top+.6,z+.07*Math.sin(q),.016],[x+.1*Math.cos(q+1),(top+low)/2,z+.1*Math.sin(q+1),.014],[x+.13*Math.cos(q+.6),low+m*.22,z+.13*Math.sin(q+.6),.007]],0x8a5a3c,3)}}
  }
  for(let i=0;i<4;i++){const a=i*1.7+t.turn;boughs.push({at:[t.x+1.9*Math.cos(a),y+8+r()*.5,t.z+1.9*Math.sin(a)],size:[2.1,1.15,2.1],light:1.05,minor:false})}
}
export function largoDoLilau(){
  const s=new Stone(),group=new Group(),bin:(()=>void)[]=[];group.name='Largo do Lilau';floor(group,bin)
  const green=0x1d5b45,deep=0x164636,black=0x1d1f1f,maroon=0x6d2f38
  const ring=(r0:number,a0:number,r1:number,a1:number,hex:number,n=8,turn=.3927)=>{for(let i=0;i<n;i++){const a=turn+i*Math.PI*2/n,b=turn+(i+1)*Math.PI*2/n;s.face([[r0*Math.sin(a),a0,r0*Math.cos(a)],[r0*Math.sin(b),a0,r0*Math.cos(b)],[r1*Math.sin(b),a1,r1*Math.cos(b)],[r1*Math.sin(a),a1,r1*Math.cos(a)]],hex)}}
  const put=(x:number,z:number,turn=0)=>{s.f={x,z,c:Math.cos(turn),s:Math.sin(turn)}}
  for(const t of banyans){
    put(t.x,t.z);const n=28
    for(let j=0;j<3;j++)ring(3.05,y0+j*.13,3.05,y0+(j+1)*.13,[0x9a978c,0x86837a,0xa4a196][j]!,n)
    ring(3.05,y0+.39,3.18,y0+.39,0x55564f,n);ring(3.18,y0+.39,3.18,y0+.46,0x62635c,n);ring(3.18,y0+.46,2.3,y0+.46,0x6d6e67,n)
    for(let j=0;j<3;j++)ring(2.3,y0+.46+j*.12,2.3,y0+.46+(j+1)*.12,[0x8a877d,0x9d9a8f,0x84817a][j]!,n)
    ring(2.38,y0+.8,2.38,y0+.88,0x77786f,n);ring(2.38,y0+.88,2,y0+.88,0x8b8c83,n);ring(2,y0+.8,.01,y0+.84,0x3b3424,n)
  }
  // The kiosk: painted panels below, glass above, one roof over another and a spike.
  put(...kiosk)
  ring(1.75,y0,1.75,y0+.14,0x7d7a70);ring(1.7,y0+.14,1.7,y0+.24,deep);ring(1.66,y0+.24,1.66,y0+1,0xe5e2d6);ring(1.66,y0+1,1.95,y0+1.04,green);ring(1.95,y0+1.04,1.95,y0+1.12,green);ring(1.95,y0+1.12,1.5,y0+1.12,green)
  ring(1.5,y0+1.12,1.5,y0+2.35,0x3e4a44);ring(1.52,y0+2.35,1.52,y0+2.8,green)
  for(let i=0;i<8;i++){put(...kiosk,i*Math.PI/4);const w=1.27
    for(const k of [-1,1])s.box(k*.66,y0+.14,.14,2.66,1.47,1.66,green)
    s.box(0,y0+1.72,w,.05,1.4,1.45,deep);if(i%3===0){s.box(0,y0+1.2,.9,.5,1.38,1.42,0xd9c79b);s.box(0,y0+1.85,1,.36,1.38,1.42,0xc8a45a)}
    for(const k of [-1,1])for(let q=0;q<7;q++){const a=q*.75,r=.04+q*.028,x=k*(.28+r*Math.cos(a)),y=y0+.62+r*Math.sin(a);s.quad(x-.02,y-.035,x+.02,y+.035,1.55,0x3b4a44)}
    for(let k=-3;k<=3;k++)s.face([[k*.3-.13,y0+2.62,2.28],[k*.3,y0+2.5,2.28],[k*.3+.13,y0+2.62,2.28]],deep)}
  put(...kiosk);ring(2.5,y0+2.62,2.5,y0+2.72,green);ring(1.5,y0+2.6,2.5,y0+2.62,deep);ring(2.5,y0+2.72,1.15,y0+3.2,0x25694f);ring(1.15,y0+3.2,1.15,y0+3.55,deep);ring(1.5,y0+3.52,1.5,y0+3.6,green);ring(1.5,y0+3.6,.62,y0+3.95,0x25694f);ring(.62,y0+3.95,.42,y0+4.5,0x25694f);ring(.42,y0+4.5,.05,y0+4.85,green);ring(.05,y0+4.85,.015,y0+5.4,deep)
  tables.forEach(([x,z],i)=>{
    put(x,z,i*.7);ring(.45,y0+.7,.45,y0+.74,black,12);ring(.45,y0+.74,.01,y0+.74,0x2a2d2d,12);ring(.035,y0,.035,y0+2.45,0x4b3a2c,6);ring(.3,y0+.01,.04,y0+.1,black,10)
    ring(1.6,y0+2.12,1.6,y0+2.24,0x5a2730);ring(1.6,y0+2.24,.03,y0+2.72,maroon);ring(1.58,y0+2.2,.03,y0+2.68,0x4c222a)
    for(let k=0;k<4;k++){put(x,z,i*.7+k*Math.PI/2+.4);s.box(0,y0+.42,.44,.04,.62,1.05,black,true);for(const q of [-1,1]){s.box(q*.2,y0,.035,.42,.64,.675,black,true);s.box(q*.2,y0,.035,.88,1.02,1.055,black,true)}for(let q=0;q<3;q++)s.box(0,y0+.55+q*.13,.4,.05,1.03,1.05,black,true)}
  })
  for(const [i,[x,z]] of lamps.entries()){
    put(x,z);ring(.24,y0,.24,y0+.28,deep);ring(.24,y0+.28,.13,y0+.42,green);ring(.13,y0+.42,.13,y0+.95,green);ring(.13,y0+.95,.065,y0+1.05,green);ring(.065,y0+1.05,.05,y0+3.5,green)
    for(const k of [-1,1]){put(x,z,i*.9);s.box(k*.24,y0+3.3,.48,.05,-.025,.025,deep,true);const c=Math.cos(i*.9),e=Math.sin(i*.9);put(x+k*.48*c,z-k*.48*e,i*.9);ring(.05,y0+3.28,.1,y0+3.4,deep,4);ring(.1,y0+3.4,.19,y0+3.78,0xf0e2b8,4);ring(.24,y0+3.78,.05,y0+3.98,deep,4);ring(.03,y0+3.98,.01,y0+4.1,deep,4)}
  }
  for(const [x,z] of posts){put(x,z);ring(.09,y0,.09,y0+.2,deep);ring(.06,y0+.2,.05,y0+.7,green);ring(.085,y0+.7,.085,y0+.76,green);ring(.085,y0+.76,.02,y0+.88,green)}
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
  const wood=new Form(),boughs:Bough[]=[],shrubs:Bough[]=[];banyans.forEach((t,i)=>{banyan(wood,boughs,t,31+i*57);for(let k=0;k<11;k++){const a=k*.571;shrubs.push({at:[t.x+1.5*Math.cos(a),y0+.98,t.z+1.5*Math.sin(a)],size:[.55,.26,.55],light:.9+.1*(k%3),minor:true})}})
  const drawn=typeof document!=='undefined',bark=drawn?barkMap():null;if(bark)bin.push(()=>bark.dispose())
  const trunk=new Mesh(wood.geometry(true),new MeshStandardMaterial({vertexColors:true,map:bark,roughness:.95}));trunk.name='Largo do Lilau · banyans';trunk.castShadow=trunk.receiveShadow=true;group.add(trunk)
  if(drawn){
    const leaf=new MeshStandardMaterial({vertexColors:true,map:sharedSprays(),alphaTest:.42,side:DoubleSide,roughness:.82})
    for(const [b,name,k] of [[boughs,'leaves',2207],[shrubs,'shrubs',911]] as const){const m=new Mesh(sprays(b,false,k),leaf);m.name='Largo do Lilau · '+name;m.castShadow=name==='leaves';m.receiveShadow=true;group.add(m)}
  }
  bin.push(layArcades([lilau],true))
  return {group,solids:lilauSolids,dispose(){for(const f of bin)f()}}
}
