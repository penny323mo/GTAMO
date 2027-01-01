import {DoubleSide,Group,MeshStandardMaterial} from 'three'
import type {Point} from '../world/types.ts'
import {arcadeLevel,layArcades} from '../world/arcade-floor.ts'
import {turf as lawn,weather} from '../render/weathering.ts'
import {calcada,monteRing as ring,monteStairs,type Stone} from './old-landmarks.ts'
import {stand} from './church-fronts.ts'
import type {Solid} from './ponte-horta.ts'
import {Furniture,bedOf,box,planted,type Banyan} from './square-kit.ts'

/** The Monte Fort after open photographs of 2013 to 2025: dark walls with the
 * plaster coming off in sheets, guns in the gaps, a lawn and old trees on top,
 * and steps up through the western wall. */
const y0=arcadeLevel,rise=.15,count=60,tread=.4
export const fortTop=y0+count*rise
const dark=0x66635b,plaster=0xb2ada0,pale=0xaba699,stone=0x8b877c,iron=0x24272a
const {x:gate,z0,z1}=monteStairs,mid=(z0+z1)/2
/** Edges of the wall, each walked with the outside on the right hand; the gate cuts one in two. */
type Edge={a:Point;b:Point;l:number}
const edges:readonly Edge[]=ring.flatMap((a,i)=>{const b=ring[(i+1)%ring.length]!,on=Math.abs(a[0]-b[0])<5&&Math.min(a[1],b[1])<z0&&Math.max(a[1],b[1])>z1&&a[0]<-690,at=(z:number):Point=>[a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]),z]
  const list:[Point,Point][]=on?(a[1]>b[1]?[[a,at(z1)],[at(z0),b]]:[[a,at(z0)],[at(z1),b]]):[[a,b]];return list.map(([p,q])=>({a:p,b:q,l:Math.hypot(q[0]-p[0],q[1]-p[1])}))})
const span=(a:Point,b:Point,d:number,h:number,base=0)=>box((a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(b[0]-a[0],b[1]-a[1]),d,h,Math.atan2(-(b[1]-a[1]),b[0]-a[0]),base)
export const fortSteps=Array.from({length:count-1},(_,i)=>({y:fortTop-rise*(i+1),x1:gate-tread*i,x0:gate-tread*(i+1)}))
const turrets:readonly Point[]=[[-703.4,-1246.2],[-710.2,-1152.4],[-598.6,-1125.6],[-611,-1225.2]]
const trees:readonly Banyan[]=[{x:-690,z:-1172,reach:5,turn:.4},{x:-622,z:-1136,reach:5.2,turn:1.3},{x:-662,z:-1161,reach:4.6,turn:2.2},{x:-628,z:-1216,reach:4.4,turn:.9}]
/** Guns stand back from the gaps, looking out. */
const guns=edges.filter(e=>e.l>11).flatMap(e=>{const n=Math.max(1,Math.round(e.l/13)),c=(e.b[0]-e.a[0])/e.l,s=-(e.b[1]-e.a[1])/e.l;return Array.from({length:n},(_,i)=>{const t=gap(e,Math.round(count2(e)*(i+.5)/n));return {x:e.a[0]+c*t-s*1.5,z:e.a[1]-s*t-c*1.5,yaw:Math.atan2(s,c)}})})
function count2(e:Edge){return Math.max(1,Math.round(e.l/3.3))}
function gap(e:Edge,i:number){return e.l*Math.min(count2(e)-1,Math.max(1,i))/count2(e)}
const slope:readonly Point[]=[[-733,-1167],[-722,-1160],[-735,-1202],[-721,-1213],[-737,-1243],[-722,-1244],[-712,-1207],[-733,-1152]]
export const fortSolids:readonly Solid[]=[
  ...slope.map(([x,z])=>box(x,z,1.5,1.5,5)),  ...edges.map(e=>span(e.a,e.b,.9,fortTop+1.4,fortTop-.6)),...guns.map(g=>box(g.x,g.z,1,1.7,fortTop+.9,g.yaw,fortTop)),
  ...[z0-.25,z1+.25].flatMap(z=>Array.from({length:6},(_,i)=>{const a=fortSteps[i*10]!,b=fortSteps[Math.min(count-2,i*10+9)]!;return span([a.x1,z],[b.x0,z],.4,a.y+.85)})),
  ...turrets.map(([x,z])=>box(x,z,1.6,1.6,fortTop+3,0,fortTop)),...trees.map(t=>box(t.x,t.z,1.6,1.6,fortTop+5,0,fortTop)),
]
function side(s:Stone,e:Edge,seed:number){
  let n=seed*7919+13;const r=()=>(n=n*48271%2147483647)/2147483647
  const l=stand(s,e.a,e.b),H=fortTop,half=l/2
  s.quad(-half,0,half,H,.13,dark);for(let j=1;j*.7<H;j++){const q=j*.7;s.quad(-half,q,half,q+.03,.135,0x57554e);for(let u=-half+(j%2?.5:1.1);u<half;u+=1.5)s.quad(u,q-.68,u+.03,q,.135,0x57554e)}
  // What is left of the plaster, in torn sheets; more of it high up, under the rim.
  const many=Math.round(l*H/5.2);for(let i=0;i<many;i++){
    const w=Math.min(half-.15,.9+1.9*r()),h=.5+1.1*r(),u=-half+w+(l-2*w)*r(),y=Math.min(H-.5-h,Math.max(.35+h,H*(.1+.9*Math.sqrt(r())))),k=11,v=.14+.0015*i
    if(w<.3)continue
    const tone=[plaster,0xbfbaac,0xa09b8e,0xa9a496][Math.floor(r()*4)]!;s.face(Array.from({length:k},(_,j)=>{const a=j*Math.PI*2/k,q=.62+.38*r();return [u+w*q*Math.cos(a),y+h*q*Math.sin(a),v] as const}),tone)}
  s.box(0,H-.75,l+.3,.26,-.1,.42,pale)
  // Merlons and the low sills between them, where the guns look out.
  const c=count2(e),pitch=l/c;for(let i=0;i<c;i++){const a=-half+i*pitch+(i?.45:0),b=-half+(i+1)*pitch-(i<c-1?.45:0);if(b-a<.1)continue;s.box((a+b)/2,H,b-a,1.35,-.75,.2,i%3===1?0xb4afa2:stone,true);s.box((a+b)/2,H+1.35,b-a+.08,.1,-.8,.26,pale,true);if(i<c-1)s.box(-half+(i+1)*pitch,H,.9,.5,-.75,.2,stone,true)}
}
function cannon(kit:Furniture,g:{x:number;z:number;yaw:number}){
  const s=kit.s,y=fortTop;kit.put(g.x,g.z,g.yaw)
  for(const k of [-1,1]){s.box(k*.3,y+.16,.14,.5,-.75,.55,0x4a3626,true);for(const v of [-.5,.35])for(let i=0;i<10;i++){const a=i*Math.PI/5,b=a+Math.PI/5,w=k*.44;s.face([[w,y+.2,v],[w,y+.2+.2*Math.sin(a),v+.2*Math.cos(a)],[w,y+.2+.2*Math.sin(b),v+.2*Math.cos(b)]],0x3a2a1e)}}
  const P=[[-.95,.08],[-.9,.2],[-.3,.19],[.6,.15],[1.5,.12],[1.55,.16],[1.68,.16],[1.68,.07]] as const,up=(v:number)=>y+.78+v*.07
  for(let j=1;j<P.length;j++)for(let i=0;i<10;i++){const a=i*Math.PI/5,b=a+Math.PI/5,[v0,r0]=P[j-1]!,[v1,r1]=P[j]!;s.face([[r0*Math.cos(a),up(v0)+r0*Math.sin(a),v0],[r0*Math.cos(b),up(v0)+r0*Math.sin(b),v0],[r1*Math.cos(b),up(v1)+r1*Math.sin(b),v1],[r1*Math.cos(a),up(v1)+r1*Math.sin(a),v1]],iron)}
}
export function monteFort(){
  const kit=new Furniture(y0),s=kit.s,group=new Group();group.name='Monte Fort'
  edges.forEach((e,i)=>side(s,e,i+1));for(const g of guns)cannon(kit,g)
  for(const [x,z] of turrets){kit.put(x,z);const t=fortTop,w=(a:number,p:number,b:number,q:number,hex:number)=>kit.ring(a,p,b,q,hex,12);w(.3,t-1.9,1.1,t-.5,stone);w(1.1,t-.5,1.1,t+.1,pale);w(.95,t+.1,.95,t+2.3,plaster);w(1.15,t+2.3,1.15,t+2.45,pale);w(.95,t+2.3,1.15,t+2.3,pale);w(1.15,t+2.45,.95,t+2.8,0xbdb8ab);w(.95,t+2.8,.45,t+3.25,0xbdb8ab);w(.45,t+3.25,.1,t+3.45,0xbdb8ab);w(.1,t+3.45,.12,t+3.7,pale);w(.12,t+3.7,.01,t+3.8,pale);for(let i=0;i<4;i++){kit.put(x,z,i*Math.PI/2+.4);s.quad(-.09,t+1.1,.09,t+1.8,.955,0x1c1b19)}}
  s.f={x:0,z:0,c:1,s:0}
  for(const [k,q] of fortSteps.entries())s.box((q.x0+q.x1+.1)/2,Math.max(0,q.y-.7),q.x1-q.x0+.1,Math.min(.7,q.y),z0,z1,k%2?0xa19c8f:0x979286,true)
  // Walls beside the steps, their tops going up with them.
  const a=fortSteps[0]!,b=fortSteps.at(-1)!;for(const z of [z0-.25,z1+.25]){
    for(const k of [-1,1]){const v=z+k*.2;s.face([[b.x0,0,v],[a.x1,0,v],[a.x1,a.y+.8,v],[b.x0,b.y+.8,v]],stone);s.face([[b.x0,b.y+.8,v+k*.08],[a.x1,a.y+.8,v+k*.08],[a.x1,a.y+.95,v+k*.08],[b.x0,b.y+.95,v+k*.08]],pale)}
    s.face([[b.x0,b.y+.95,z-.28],[b.x0,b.y+.95,z+.28],[a.x1,a.y+.95,z+.28],[a.x1,a.y+.95,z-.28]],pale);for(const [x,y] of [[b.x0,y0],[a.x1,fortTop]] as const)s.box(x,y===y0?0:y-.6,.7,y===y0?1.25:2,z-.35,z+.35,pale,true)}
  // Lawns with a stone edge, apart from the paved walks.
  const lawns:readonly Point[][]=[[[-695,-1184],[-650,-1184],[-641,-1180],[-641,-1168],[-668,-1169],[-695,-1157]],[[-634,-1183],[-630,-1183],[-623,-1143],[-606,-1146],[-602,-1130],[-622,-1135],[-622,-1150],[-634,-1162]]],turf=lawns.map(r=>calcada(r,1,0,'plain'))
  for(const [i,f] of turf.entries()){(f.floor.material as MeshStandardMaterial).map=null;f.floor.material=lawn(new MeshStandardMaterial({roughness:1}));f.floor.position.y=fortTop-y0+.03;group.add(f.floor);const r=lawns[i]!;r.forEach((p,j)=>{const q=r[(j+1)%r.length]!,l=stand(s,p,q);s.box(0,fortTop,l,.1,-.1,.1,pale,true)})}
  const top=calcada(ring,1,.05,'plain');top.floor.position.y=fortTop-y0;group.add(top.floor)
  const mesh=s.mesh(weather(new MeshStandardMaterial({vertexColors:true,roughness:.93,side:DoubleSide}),1,1),'Monte Fort · walls');mesh.castShadow=true;group.add(mesh)
  const green=planted(group,'Monte Fort',trees,[[-700,-1160],[-603,-1128],[-640,-1142],[-690,-1236],[-640,-1222]].flatMap(([x,z])=>bedOf(x!,z!,fortTop+.25,1,7)),fortTop,977)
  // The slope towards St Paul's is a wood.
  const wood=planted(group,'Monte slope',slope.map(([x,z],i)=>({x,z,reach:3.9+.3*(i%3),turn:i*1.3})),[[-729,-1160],[-716,-1172],[-728,-1207],[-715,-1219],[-730,-1237],[-741,-1160]].flatMap(([x,z])=>bedOf(x!,z!,.3,1.3,7)),0,1451)
  const lift=[layArcades([ring],true,fortTop),...fortSteps.map(q=>layArcades([[[q.x0,z0],[q.x1+.1,z0],[q.x1+.1,z1],[q.x0,z1]]],true,q.y)),layArcades([[[gate-.1,z0],[gate+1.6,z0],[gate+1.6,z1],[gate-.1,z1]]],true,fortTop)]
  return {group,solids:fortSolids,dispose(){for(const f of lift)f();green();wood();top.drop();for(const f of turf)f.drop();mesh.geometry.dispose()}}
}
/** Where the middle of the steps lies, for whoever walks up. */
export const fortWay=mid
