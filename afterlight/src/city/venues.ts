/** Open grounds of Taipa that are seen from one end to the other, so that near and far
 * are the same model. After open photographs of 2007 to 2026 and the mapped outlines. */
import {CanvasTexture,DoubleSide,Group,Mesh,MeshStandardMaterial,SRGBColorSpace,ShapeUtils,Vector2} from 'three'
import type {Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {layArcades} from '../world/arcade-floor.ts'
import {grassTrack,ponds0,ponds1,sandInner,sandOuter,ringInner,ringOuter,stand,standAt,standBody,stables,apron,yardInner,yardOuter} from '../world/racecourse.ts'
import {turf,weather} from '../render/weathering.ts'
import {Stone} from './old-landmarks.ts'
import {Works} from './resorts.ts'
import {stadium,stadiumFeet,stadiumSolids} from './stadium.ts'

export type Ring=readonly Point[]
export const white=0xd8d5ca,shade=0xb9b6ab,dark=0x2b3236,steel=0x8f9698
const areaOf=(r:Ring)=>r.reduce((t,p,i)=>{const q=r[(i+1)%r.length]!;return t+p[0]*q[1]-q[0]*p[1]},0)/2
export const outward=(r:Ring):Point[]=>areaOf(r)>0?[...r].reverse():[...r]
/** The corners of a mapped ring taken off twice, the long straights left as they are. */
export function eased(r:Ring,most=9):Point[]{
  let out=[...r]
  for(let k=0;k<2;k++)out=out.flatMap((p,i)=>{const cut=(q:Point):Point=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1])||1,t=Math.min(most/(k+1),l*.28)/l;return [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]};return [cut(out[(i+out.length-1)%out.length]!),cut(out[(i+1)%out.length]!)]})
  return out
}
/** Points at even steps along a ring. */
export function paces(r:Ring,step:number){
  const out:Point[]=[];let left=0
  r.forEach((a,i)=>{const b=r[(i+1)%r.length]!,l=Math.hypot(b[0]-a[0],b[1]-a[1]);let t=left;for(;t<l;t+=step)out.push([a[0]+(b[0]-a[0])*t/l,a[1]+(b[1]-a[1])*t/l]);left=t-l})
  return out
}
export function spread(s:Stone,outer:Ring,holes:readonly Ring[],y:number,hex:number){
  const v=[outer,...holes].map(r=>r.map(p=>new Vector2(p[0],p[1])));if(!ShapeUtils.isClockWise(v[0]!))v[0]!.reverse()
  for(const h of v.slice(1))if(ShapeUtils.isClockWise(h))h.reverse()
  const all=v.flat();s.f={x:0,z:0,c:1,s:0}
  for(const t of ShapeUtils.triangulateShape(v[0]!,v.slice(1))){const p=t.map(i=>all[i]!) as [Vector2,Vector2,Vector2],up=(p[1].x-p[0].x)*(p[2].y-p[0].y)-(p[1].y-p[0].y)*(p[2].x-p[0].x)<0;s.face((up?p:[p[0],p[2],p[1]]).map(q=>[q.x,y,q.y] as const),hex)}
}
const near=(x:number,z:number,r:Ring)=>{let m=Infinity;r.forEach((a,i)=>{const b=r[(i+1)%r.length]!,dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));m=Math.min(m,Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz))});return m}

const track={outer:eased(sandOuter),inner:eased(sandInner)},oval={outer:eased(ringOuter,3),inner:eased(ringInner,3)},yard={outer:eased(yardOuter,3),inner:eased(yardInner,3)}
const standFrame=(x:number,z:number)=>{const dx=x-stand.x,dz=z-stand.z;return [dx*stand.c-dz*stand.s,dx*stand.s+dz*stand.c] as const}
/** Two ways across the course, where the rails are open. */
const gate=(x:number,z:number)=>{const [u,v]=standFrame(x,z);return Math.abs(u-34)<3.6||Math.abs(v-190)<3.6}
/** White running rails: posts every few paces, and what of them stands in the way. */
type Rail={posts:readonly Point[];closed:boolean}
function railOf(r:Ring,keep:(x:number,z:number)=>boolean,step:number):Rail[]{
  const p=paces(r,step),out:Point[][]=[];let run:Point[]=[]
  for(const q of p)if(keep(...q))run.push(q);else{if(run.length>1)out.push(run);run=[]}
  const closed=run.length===p.length
  if(run.length>1){if(!closed&&out.length&&keep(...p[0]!)&&out[0]![0]===p[0])out[0]=[...run,...out[0]!];else out.push(run)}
  return out.map(posts=>({posts,closed}))
}
const open=(x:number,z:number)=>!gate(x,z)
export const rails:readonly Rail[]=[
  ...railOf(track.outer,open,4),...railOf(track.inner,open,4),
  ...railOf(eased(outward(grassTrack)),(x,z)=>open(x,z)&&near(x,z,sandOuter)>11,4),
  ...railOf(oval.outer,(x,z)=>x<-1690||z>3262,3),...railOf(oval.inner,()=>true,3),...railOf(yard.outer,(x,z)=>x>-1634||z>3256,3),
]
const middle:Point=[-1905,3382]
/** Floodlights stand just inside the sand, and look over it. */
export const masts=paces(track.inner,76).filter(p=>open(...p)).map(([x,z])=>{const l=Math.hypot(middle[0]-x,middle[1]-z);return {x:x+(middle[0]-x)/l*5,z:z+(middle[1]-z)/l*5,to:[(x-middle[0])/l,(z-middle[1])/l] as Point}})
const board={at:[-1766,3338.6] as Point,half:50,c:-.931,s:.3649}
const complex:Ring=[[-1720.5,3217.3],[-1650.8,3245.1],[-1639.2,3216.1],[-1709,3188.3]]
export const wallBox=(a:Point,b:Point,depth:number,height:number,base=0):Obstacle=>({x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,yaw:Math.atan2(-(b[1]-a[1]),b[0]-a[0]),width:Math.hypot(b[0]-a[0],b[1]-a[1]),depth,base,height})
export const courseSolids:readonly Obstacle[]=(()=>{
  const out:Obstacle[]=[]
  for(const {posts,closed} of rails){
    const p=closed?[...posts,posts[0]!]:posts;let from=0
    for(let i=1;i<p.length;i++){
      const a=p[from]!,b=p[i]!,c=p[i+1];if(c){const q=Math.atan2(b[1]-a[1],b[0]-a[0]),r=Math.atan2(c[1]-b[1],c[0]-b[0]);if(Math.abs(Math.sin(q-r))<.03&&i-from<8)continue}
      out.push(wallBox(a,b,.12,1.15));from=i
    }
  }
  for(const m of masts)out.push({x:m.x,z:m.z,width:.9,depth:.9,yaw:0,base:0,height:26})
  for(const u of [-1,1])out.push(wallBox(standAt(u*(stand.half+.2),.6),standAt(u*(stand.half+.2),-12),.5,9))
    return out
})()
export const standSteps=Array.from({length:2*stand.rows},(_,i)=>{const row=i>>1,half=i%2===0,v1=-row*stand.tread+(half?.36:0),v0=half?v1-.4:-(row+1)*stand.tread-.1;return {y:stand.rise*row+(half?stand.rise/2:stand.rise),ring:[standAt(-stand.half,v0),standAt(stand.half,v0),standAt(stand.half,v1),standAt(-stand.half,v1)] as Point[]}})

/** A flat piece of wall across the building, seen from both sides. */
/** Names on the walls. */
const names=['澳門賽馬會','澳門賽馬會　MACAU JOCKEY CLUB','澳門賽馬會賽事大樓　RACING COMPLEX','澳門賽馬會行政大樓','奧林匹克體育中心－游泳館','Centro Desportivo Olímpico - Piscina Olímpica','澳門運動場　ESTÁDIO DE MACAU','室內體育館　PAVILHÃO DESPORTIVO']
const width=(t:string)=>Math.min(1000,Array.from(t).reduce((n,c)=>n+(c.charCodeAt(0)>0x2e80?46:25),20))
/** Writes a name into the frame that the walls stand in just now. */
export function write(p:Parts,t:string,u:number,y:number,h:number,v:number,hex:number){
  const i=names.indexOf(t),w=width(t),n=names.length,a=.5-w/2048,b=.5+w/2048,k=h*w/64/2;if(i<0)return
  p.ink.f=p.w.solid.f;p.ink.face([[u-k,y-h/2,v],[u+k,y-h/2,v],[u+k,y+h/2,v],[u-k,y+h/2,v]],hex,[[a,1-(i+1)/n],[b,1-(i+1)/n],[b,1-i/n],[a,1-i/n]])
}
function lettering(){
  const c=document.createElement('canvas');c.width=1024;c.height=64*names.length;const g=c.getContext('2d')!;g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle'
  names.forEach((t,i)=>{g.font='600 44px "Heiti TC","Noto Sans TC",Arial,sans-serif';g.fillText(t,512,64*(i+.5),width(t)-8)})
  const t=new CanvasTexture(c);t.colorSpace=SRGBColorSpace;t.anisotropy=8;return t
}
function plate(s:Stone,u:number,thick:number,p:readonly (readonly [number,number])[],hex:number){
  for(const k of [-1,1]){const q=p.map(([v,y])=>[u+k*thick/2,y,v] as const);s.face(q,hex)}
  for(const k of [-1,1])s.face([...p].reverse().map(([v,y])=>[u+k*thick/2,y,v] as const),hex)
  p.forEach(([v,y],i)=>{const [w,z]=p[(i+1)%p.length]!,a=u-thick/2,b=u+thick/2;s.face([[a,y,v],[b,y,v],[b,z,w],[a,z,w]],hex);s.face([[a,z,w],[b,z,w],[b,y,v],[a,y,v]],hex)})
}
const seats=[0x2f7a58,0xcf9f36,0xbf5a30,0x2f7a58,0xcf9f36] as const
const section=stand.half*2/17
/** One open ground while it is being built. `chairs` are the seats close by, `strip` the same from afar. */
export type Parts={w:Works;ink:Stone;lawn:Stone;sand:Stone;water:Stone;lamp:Stone;fine:Stone;strip:Stone;chairs:Stone}
function* grounds(p:Parts):Generator<void,void>{
  spread(p.lawn,eased(outward(grassTrack)),[],-.006,0xffffff);yield
  spread(p.lawn,track.inner,[eased(ponds0,3),eased(ponds1,3)],-.006,0xe6e2c4);yield
  for(const r of [oval.inner,yard.inner])spread(p.lawn,r,[],.03,0xffffff)
  spread(p.sand,track.outer,[track.inner],.006,0x9a8a70);yield
  for(const r of [oval,yard])spread(p.sand,r.outer,[r.inner],.024,0x9a8a70)
  // The sand lies paler along both rails.
  for(const [r,k] of [[track.outer,1],[track.inner,-1]] as const){const o=outward(r);o.forEach((a,i)=>{const n=o.length,at=(j:number):Point=>{const q=o[(j+n)%n]!,e=o[(j+n-1)%n]!,f=o[(j+1)%n]!,l=Math.hypot(f[0]-e[0],f[1]-e[1])||1;return [q[0]+(f[1]-e[1])/l*k*2.6,q[1]-(f[0]-e[0])/l*k*2.6]},b=o[(i+1)%n]!,c=at(i+1),d=at(i);p.sand.f={x:0,z:0,c:1,s:0};const q=[a,b,c,d].map(v=>[v[0],.012,v[1]] as const);p.sand.face(k>0?q:[...q].reverse(),0xb3a88f)})}
  spread(p.sand,apron,[],.004,0x8f8d86)
  for(const r of [ponds0,ponds1])spread(p.water,eased(r,3),[],-.03,0xffffff)
  yield
  const s=p.fine
  for(const {posts,closed} of rails){posts.forEach((a,i)=>{
    const b=posts[i+1]??(closed?posts[0]:undefined),c=b??posts[i-1]!,l=Math.hypot(c[0]-a[0],c[1]-a[1]);s.f={x:a[0],z:a[1],c:(c[0]-a[0])/l,s:-(c[1]-a[1])/l}
    s.box(0,0,.07,1.06,-.035,.035,white,true);if(!b)return
    for(const [y,h,d] of [[1.03,.11,.06],[.55,.05,.02]] as const){s.face([[0,y,d],[l,y,d],[l,y+h,d],[0,y+h,d]],0xe6e4dc);s.face([[l,y,-d],[0,y,-d],[0,y+h,-d],[l,y+h,-d]],0xe6e4dc);s.face([[0,y+h,d],[l,y+h,d],[l,y+h,-d],[0,y+h,-d]],0xe6e4dc)}
  });yield}
}
function* lights(p:Parts):Generator<void,void>{
  const s=p.w.solid
  for(const m of masts){
    const [x,z]=m.to;s.f=p.lamp.f={x:m.x,z:m.z,c:z,s:x}
    s.box(0,0,.95,1.1,-.48,.48,shade,true);s.box(0,1.1,.5,12,-.25,.25,0xc3c6c4,true);s.box(0,13,.34,13,-.17,.17,0xc3c6c4,true)
    for(let k=0;k<3;k++){const y=21.4+k*1.9;s.box(0,y,4.6,.14,.1,.24,steel,true);for(let i=0;i<4;i++){const u=-1.8+i*1.2;s.box(u,y+.1,.86,.8,.12,.42,0x4c5254,true);p.lamp.quad(u-.36,y+.2,u+.36,y+.8,.44,0xffffff)}}
  }
  yield
}
function* greatStand(p:Parts):Generator<void,void>{
  const {w}=p,s=w.solid,h=stand.half,back=-stand.rows*stand.tread,top=stand.rows*stand.rise
  // Behind and beside the seats: offices and lifts, with the windows of the street side.
  standBody.forEach((a,i)=>{const b=standBody[(i+1)%standBody.length]!,l=w.frame(a,b);if(i===0)s.quad(-l/2,top-.3,l/2,9.3,0,dark);else if(i===1||i===standBody.length-1)s.quad(-l/2,0,l/2,30,0,white);else{w.hotel.face([[-l/2,5,0],[l/2,5,0],[l/2,28.6,0],[-l/2,28.6,0]],0xd9d6cc,[[0,0],[Math.round(l/4)/4,0],[Math.round(l/4)/4,1.5],[0,1.5]]);s.quad(-l/2,0,l/2,5,0,shade);s.box(0,4.8,l,.5,0,.5,white);s.box(0,28.6,l,1.6,-.2,.3,white,true)
    for(let u=-l/2+4;u<l/2-3;u+=8){w.glass.quad(u-2.6,.3,u+2.6,3.9,.06,0x3a474d);s.box(u+4,0,.7,4.8,0,.35,white)}}})
  w.flat(standBody,29.2,0x8b8c86);yield
  const f=()=>w.frame(standAt(-h,0),standAt(h,0));f();for(const q of [p.strip,p.chairs])q.f=s.f
  // The bare steps.
  for(let i=0;i<stand.rows;i++){const y=stand.rise*(i+1),v=-i*stand.tread;s.quad(-h,y-stand.rise,h,y,v,0xa9a69c);s.face([[-h,y,v],[h,y,v],[h,y,v-stand.tread],[-h,y,v-stand.tread]],0xb6b3a8)}
  for(let k=0;k<17;k++){const u=-h+(k+.5)*section,m=section/2-.6,hex=seats[k%5]!
    // Half steps in the gangways between the blocks.
    if(k)for(let i=1;i<stand.rows;i++)s.box(u-section/2,stand.rise*i,1,.2,-i*stand.tread,-i*stand.tread+.36,0xc8c5ba)
    for(let i=0;i<stand.rows;i++){const y=stand.rise*(i+1),v=-i*stand.tread-.62;if(k===8&&i<5)continue
      for(const [t,only] of [[p.strip,false],[p.chairs,true]] as const){const n=only?Math.floor(2*m/.52):1,q=2*m/n,e=only?.05:0;for(let j=0;j<n;j++){const a=u-m+j*q+e,b=u-m+(j+1)*q-e;t.face([[a,y+.42,v+.36],[b,y+.42,v+.36],[b,y+.42,v],[a,y+.42,v]],hex);t.quad(a,y+.42,b,y+.82,v,hex);}}}
    yield}
  f()
  // Three balconies that step back, dark boxes behind them, and the long roof.
  for(const [y,v,d] of [[9.3,-5,8],[15.6,-7,7.5],[21.9,-9,7]] as const){
    s.face([[-h,y,v],[h,y,v],[h,y-.6,v-13],[-h,y-.6,v-13]].reverse() as [number,number,number][],0xc4d6ea)
    s.box(0,y,2*h,1.5,v-.25,v,white,true);s.face([[-h,y+.3,v-.2],[h,y+.3,v-.2],[h,y+.9,v-d],[-h,y+.9,v-d]],0x8c8a81)
    w.glass.face([[-h,y+.9,v-d],[h,y+.9,v-d],[h,y+5.7,v-d],[-h,y+5.7,v-d]],0x6a787e,[[0,0],[9,0],[9,.25],[0,.25]])
    for(let k=1;k<17;k++)s.box(-h+k*section,y+.5,.34,5.4,v-d,v-d+.4,white)
    for(let k=1;k<6;k++)s.box(-h+k*2*h/6,y+1.4,.22,4.8,v-1,v-.7,white)
    yield
  }
  f();s.box(0,28.2,2*h+1,1.5,-34,-2,white,true);s.box(0,27.8,2*h,.4,-3,-2.2,0xa29f95,true);s.face([[-h,28.18,-16.5],[h,28.18,-16.5],[h,28.18,-3],[-h,28.18,-3]],0xc4d6ea)
  for(const k of [-1,1]){plate(s,k*(h+.1),.5,[[.9,0],[-12.4,0],[-12.4,9],[-4.6,9],[.9,1.6]],white);plate(s,k*(h+.1),.5,[[-4.6,9],[-15,9],[-15,28.4],[-2,28.4],[-7,20]],white)}
  // On the roof: domes of the cameras and the lamps that light the straight.
  for(const u of [-38,-26,-19,10,33])w.turned(...standAt(u,-20),[[1.5,29.7,0],[1.5,30.4,0xdedcd4],[1.1,31.3,0xdedcd4],[.05,31.8,0xdedcd4]],10)
  f();p.lamp.f=s.f;for(let u=-h+4;u<h;u+=5.6){s.box(u,29.7,.9,.7,-2.6,-2.1,0x4c5254,true);p.lamp.quad(u-.38,29.8,u+.38,30.3,-2.08,0xffffff)}
  write(p,'澳門賽馬會',0,28.95,1.5,-1.9,0x27406f)
  const [a,b]=[standBody[4]!,standBody[5]!];w.frame(a,b);write(p,'澳門賽馬會　MACAU JOCKEY CLUB',0,26.9,2,.4,0x27406f)
  yield
}
function* houses(p:Parts):Generator<void,void>{
  const {w}=p,s=w.solid
  const [a,b]=[complex[0]!,complex[1]!]
  complex.forEach((q,i)=>{if(!i)return;const e=complex[(i+1)%4]!,l=w.frame(q,e);s.quad(-l/2,0,l/2,29.5,0,white);if(i===2)for(let y=3;y<27;y+=4.4)for(let u=-l/2+5;u<l/2-4;u+=7)w.glass.quad(u-2.4,y,u+2.4,y+1.5,.05,0x3c474c)})
  w.flat(complex,29.3,0x8b8c86)
  const l=w.frame(a,b),h=l/2,to=h-15;s.quad(to,0,h,29.5,0,white);s.quad(-h,0,to,6.4,0,0xcfccc1)
  for(let k=0;k<5;k++){const y=6.4+k*4.5;s.box((to-h)/2,y,to+h,1.9,-.3,.9,white,true);w.glass.face([[-h,y+1.9,-1.4],[to,y+1.9,-1.4],[to,y+4.5,-1.4],[-h,y+4.5,-1.4]],k===2?0xa99672:0x59666c,[[0,0],[5,0],[5,.25],[0,.25]])
    s.face([[-h,y+1.9,.2],[to,y+1.9,.2],[to,y+1.9,-1.4],[-h,y+1.9,-1.4]],shade);for(let i=0;i<=5;i++)s.box(-h+.3+i*(to+h-.6)/5,y+1.9,.5,2.6,-1.4,-.2,white)}
  s.box(0,28.9,l,1.3,-.5,.9,white,true)
  // The covered stairs before it, and the way in under them.
  s.box(-9,0,26,.5,0,7,shade,true);s.box(-9,4.3,27,.5,0,7.6,white,true);for(const u of [-21,-15,-9,-3,3])s.box(u,.5,.5,3.8,6.4,6.9,white,true);w.glass.quad(-21,.5,3,4.2,.1,0x4b5960)
  for(const k of [-1,1]){const u=-9+k*13.5;s.face([[u,5.2,3],[u+k*9,.6,3],[u+k*9,.6,6],[u,5.2,6]],0x3b4042);s.face([[u,5.2,6],[u+k*9,.6,6],[u+k*9,.6,3],[u,5.2,3]],0x3b4042);for(const v of [3,6]){const q=[[u,4.9,v],[u+k*9,.3,v],[u+k*9,1,v],[u,5.6,v]] as const;s.face(q,0x2f3436);s.face([...q].reverse(),0x2f3436)}}
  w.frame(a,b);write(p,'澳門賽馬會賽事大樓　RACING COMPLEX',-9,4.55,.5,7.66,0x27406f);yield
  // The offices: a white block with small windows.
  const office=outward([[-1542.3,3293.6],[-1528.9,3257.1],[-1486.4,3274.5],[-1501.4,3311.2]]);office.forEach((q,i)=>{const e=office[(i+1)%4]!,l=w.frame(q,e);s.quad(-l/2,0,l/2,23.3,0,white);s.box(0,22.9,l,1.2,-.3,.3,white,true);for(let y=5;y<21;y+=4.6)for(let u=-l/2+3.5;u<l/2-2;u+=5.5){s.box(u,y-.14,2.7,.14,0,.2,shade);w.glass.quad(u-1.2,y,u+1.2,y+1.5,.05,0x39444a)}for(let u=-l/2+4;u<l/2-3;u+=7.5)w.glass.quad(u-2.7,.2,u+2.7,3.4,.05,0x36444a)});w.flat(office,23.2,0x8b8c86)
  w.frame(office[0]!,office[1]!);write(p,'澳門賽馬會行政大樓',0,21.9,1.3,.1,0x27406f)
  const club=outward([[-1516.9,3337.3],[-1486.5,3349.4],[-1492.6,3364.7],[-1518,3354.6],[-1514.1,3344.8],[-1519.1,3342.8]]);w.walls(w.hotel,club,0,7.2,0xd9d0bd,3.6,3.6);w.band(club,7,1,.9,0x6f4034);w.flat(club,7.9,0x7a4a3d);yield
  // Long stables: pink walls, rust-brown eaves, a door to every box.
  for(const r of stables){
    const o=outward(r);o.forEach((q,i)=>{const e=o[(i+1)%o.length]!,l=w.frame(q,e),n=Math.max(1,Math.round(l/5)),g=l/n;s.quad(-l/2,0,l/2,6.6,0,0xc39d97);s.box(0,3.2,l,.22,0,.3,0xd7c5bd,true);s.box(0,6.2,l,1.3,-.3,.75,0x7a4a38,true)
      for(let k=0;k<n;k++){const u=-l/2+(k+.5)*g;s.quad(u-.85,0,u+.85,2.5,.04,0x2b211d);s.quad(u-.85,0,u+.85,1.25,.07,0x3f5a48);w.glass.quad(u-1.5,4.1,u+1.5,5.3,.04,0x2f393d);s.box(u,4.65,3,.07,.04,.09,0xd7c5bd)}})
    w.flat(o,7.4,0x5f4a42);yield}
}
function* course(p:Parts):Generator<void,void>{
  const {w}=p,s=w.solid
  // The great board by the pond: a screen in the middle, the odds on both sides.
  const [x,z]=board.at;s.f=w.glass.f=p.lamp.f={x,z,c:board.c,s:board.s};
  s.box(0,2.4,2*board.half,10.6,-.9,.5,0xd2d0c8,true);s.box(0,12.9,2*board.half+.6,.5,-1.1,.8,0x4b5a6d,true)
  for(let k=0;k<17;k++){const u=-board.half+2+k*6;s.box(u,0,.5,2.5,-.6,.2,steel,true);s.face([[u-.1,0,-3.4],[u+.1,0,-3.4],[u+.1,9,-.9],[u-.1,9,-.9]],steel);s.face([[u-.1,9,-.9],[u+.1,9,-.9],[u+.1,0,-3.4],[u-.1,0,-3.4]],steel)}
  s.quad(-31,3.2,31,11.9,.53,0x15191b);for(const k of [-1,1])for(let i=0;i<2;i++)for(let j=0;j<5;j++)s.box(k*(35.5+i*8.2),3.3+j*1.75,7.4,1.5,.5,.56,[0xc9c6bb,0xbfc8c4][(i+j)%2]!)
  write(p,'澳門賽馬會',0,10.75,1.6,.62,0xe9d9a2);yield
  // The winning post, red and white, on both sides of the sand.
  for(const v of [52,90]){const [px,pz]=standAt(20,v);s.f={x:px,z:pz,c:stand.c,s:stand.s};for(let k=0;k<8;k++)s.box(0,k*.9,.24,.9,-.12,.12,k%2?white:0xb02c2a,true);w.turned(px,pz,[[.02,7.2,0],[.6,7.6,0xb02c2a],[.75,8.1,0xb02c2a],[.6,8.6,0xb02c2a],[.02,9,0xb02c2a]],12)}
  yield
}
/** What the board says tonight. Names and numbers are made up. */
function tote(){
  const c=document.createElement('canvas');c.width=1024;c.height=216;const g=c.getContext('2d')!;g.fillStyle='#0c0f10';g.fillRect(0,0,1024,216)
  const names=['濠江快車','松山之光','蓮花仔','路環好友','夜行者','鏡海飛馬'];g.textBaseline='middle'
  const column=(x:number,head:string,from:number)=>{g.fillStyle='#f0d27a';g.font='600 24px "Heiti TC","Noto Sans TC",sans-serif';g.fillText(head,x+12,22);for(let i=0;i<6;i++){const y=54+i*28;g.fillStyle='#ff8a3c';g.fillText(String(from+i),x+14,y);g.fillStyle='#e7efe6';g.fillText(names[(i*5+from)%6]!,x+48,y);g.fillStyle='#9be07a';g.fillText((2.4+((i*37+from*11)%90)/7).toFixed(1),x+218,y)}}
  column(0,'第五場　1200 米　獨贏',1);column(724,'第六場　1500 米　獨贏',1)
  // In the middle the straight as the camera sees it.
  const sky=g.createLinearGradient(0,0,0,100);sky.addColorStop(0,'#4c7fb0');sky.addColorStop(1,'#c9d8d8');g.fillStyle=sky;g.fillRect(345,64,334,60);g.fillStyle='#3f6f38';g.fillRect(345,112,334,40);g.fillStyle='#c6a268';g.fillRect(345,148,334,60);g.fillStyle='#fff';g.fillRect(345,144,334,4)
  for(let i=0;i<5;i++){const x=390+i*52,y=150+(i%3)*10;g.fillStyle=['#4a2c1c','#6b4024','#2a1d18','#7d5433','#3a2418'][i]!;g.beginPath();g.ellipse(x,y,20,8,0,0,7);g.fill();g.fillRect(x-16,y,4,20);g.fillRect(x-6,y,4,18);g.fillRect(x+8,y,4,20);g.fillRect(x+15,y-16,7,14);g.fillRect(x+18,y-18,13,6);g.fillStyle=['#d33','#3a7bd5','#f2c230','#37a05a','#e9e9e9'][i]!;g.fillRect(x-4,y-20,9,13)}
  const t=new CanvasTexture(c);t.colorSpace=SRGBColorSpace;t.anisotropy=8;return t
}
type Built={mass:Group;fine:Group;strip?:Mesh;chairs?:Mesh;drop:()=>void}
type Site={name:string;at:Point;far:number;detail:number;seats:readonly [x:number,z:number,within:number];build:(p:Parts)=>Generator<void,void>;feet:readonly {y:number;ring:Point[]}[];board?:boolean;work?:Generator<void,void>;done?:Built}
function* racecourse(p:Parts){yield* grounds(p);yield* lights(p);yield* greatStand(p);yield* houses(p);yield* course(p)}
export const venueSolids:readonly Obstacle[]=[...courseSolids,...stadiumSolids]
/** Raised piece by piece when somebody comes near enough to see them. */
export class Venues extends Group{
  readonly sites:Site[]=[
    {name:'Taipa racecourse',at:[-1850,3350],far:2100,detail:950,seats:[stand.x,stand.z,150],build:racecourse,feet:standSteps,board:true},
    {name:'Olympic centre',at:[-1430,3620],far:1800,detail:420,seats:[-1355,3598,150],build:stadium,feet:stadiumFeet},
  ]
  private readonly lamp=new MeshStandardMaterial({color:0xe9ecec,roughness:.3,emissive:0xfff1d6,emissiveIntensity:0})
  private screen?:MeshStandardMaterial
  private ink?:MeshStandardMaterial
  constructor(){super();this.name='Open grounds of Taipa'}
  get ready(){return this.sites.every(s=>s.done)}
  private *raise(site:Site):Generator<void,void>{
    const p:Parts={w:new Works(),ink:new Stone(),lawn:new Stone(),sand:new Stone(),water:new Stone(),lamp:new Stone(),fine:new Stone(),strip:new Stone(),chairs:new Stone()}
    yield* site.build(p)
    const mass=new Group(),fine=new Group(),n=site.name;mass.name=n;fine.name=n+' · close by'
    const put=(s:Stone,m:MeshStandardMaterial,name:string,to:Group,shadow=true)=>{if(!s.index.length)return;const o=s.mesh(m,n+' · '+name,true);o.castShadow=shadow;to.add(o);return o}
    const flat=(k:number)=>({vertexColors:true,roughness:1,polygonOffset:true,polygonOffsetFactor:-k,polygonOffsetUnits:-2*k})
    put(p.lawn,turf(new MeshStandardMaterial(flat(1))),'grass',mass,false);yield
    put(p.sand,weather(new MeshStandardMaterial(flat(2)),.7,0),'sand',mass,false)
    const pond=put(p.water,new MeshStandardMaterial({color:0x3c4a40,roughness:.2,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}),'ponds',mass,false);if(pond)pond.position.y=.026;yield
    put(p.w.solid,weather(new MeshStandardMaterial({vertexColors:true,roughness:.85}),.45),'walls',mass);yield
    put(p.w.hotel,panes(.8),'windows',mass);put(p.w.glass,new MeshStandardMaterial({vertexColors:true,roughness:.25,metalness:.25}),'glass',mass,false);put(p.lamp,this.lamp,'lamps',mass,false)
    if(typeof document!=='undefined'){
      this.ink??=new MeshStandardMaterial({map:lettering(),vertexColors:true,transparent:true,alphaTest:.3,roughness:.6});put(p.ink,this.ink,'names',mass,false)
      if(site.board){const s=new Stone(),t=tote();s.f={x:board.at[0],z:board.at[1],c:board.c,s:board.s};s.face([[-29.6,3.2,.62],[29.6,3.2,.62],[29.6,9.6,.62],[-29.6,9.6,.62]],0xffffff,[[0,0],[1,0],[1,1],[0,1]])
        this.screen=new MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.5,roughness:.5});put(s,this.screen,'board',mass,false)}
    }
    yield
    const thin=new MeshStandardMaterial({vertexColors:true,roughness:.6});put(p.fine,thin,'rails',fine);yield
    const strip=put(p.strip,thin,'seats afar',mass,false),chairs=put(p.chairs,new MeshStandardMaterial({vertexColors:true,roughness:.6,side:DoubleSide}),'seats',fine,false);yield
    const feet:(()=>void)[]=[];for(let i=0;i<site.feet.length;i++){feet.push(layArcades([site.feet[i]!.ring],true,site.feet[i]!.y));if(i%40===39)yield}
    for(const g of [mass,fine]){g.updateMatrixWorld(true);g.traverse(o=>{o.matrixAutoUpdate=false});this.add(g)}
    site.done={mass,fine,strip,chairs,drop:()=>{for(const f of feet)f()}}
  }
  /** Once a picture: at most one small step of building. */
  update(x:number,z:number,night=0){
    this.lamp.emissiveIntensity=5*night;if(this.screen)this.screen.emissiveIntensity=.45+.7*night
    let busy=false
    for(const s of this.sites){
      const d=Math.hypot(x-s.at[0],z-s.at[1])
      if(!s.done){if(!busy&&d<s.far-200){busy=true;s.work??=this.raise(s);const until=performance.now()+2.5;while(performance.now()<until)if(s.work.next().done){s.work=undefined;break}}continue}
      const {mass,fine,strip,chairs}=s.done,near=Math.hypot(x-s.seats[0],z-s.seats[1])<s.seats[2]
      mass.visible=d<s.far;fine.visible=d<s.detail;if(strip)strip.visible=!near;if(chairs)chairs.visible=near
    }
  }
  dispose(){for(const s of this.sites)s.done?.drop();this.traverse(o=>{if(o instanceof Mesh){o.geometry.dispose();for(const m of [o.material].flat())m.dispose()}});this.removeFromParent()}
}
/** Plain rows of windows in a pale wall, four by four to the sheet. */
function panes(roughness:number){
  let map:CanvasTexture|null=null
  if(typeof document!=='undefined'){
    const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d')!;g.fillStyle='#f3f1ea';g.fillRect(0,0,256,256)
    for(let j=0;j<4;j++)for(let i=0;i<4;i++){const x=i*64,y=j*64,k=(i*7+j*13)%5;g.fillStyle='#cfccc2';g.fillRect(x,y+56,64,8);g.fillStyle=`rgb(${46+k*7},${56+k*7},${62+k*7})`;g.fillRect(x+6,y+14,52,32);g.fillStyle='#d8d6ce';g.fillRect(x+31,y+14,3,32);g.fillStyle='rgba(255,255,255,.12)';g.fillRect(x+6,y+14,52,9)}
    map=new CanvasTexture(c);map.colorSpace=SRGBColorSpace;map.anisotropy=8;map.wrapS=map.wrapT=1000
  }
  return weather(new MeshStandardMaterial({vertexColors:true,roughness,map}),.45)
}
