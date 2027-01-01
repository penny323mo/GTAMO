import {DoubleSide,Group,MeshStandardMaterial} from 'three'
import type {Point} from '../world/types.ts'
import {arcadeLevel,layArcades} from '../world/arcade-floor.ts'
import {weather} from '../render/weathering.ts'
import {OldTown,calcada,paulAt as at,paulFrame,paulYard,type Stone} from './old-landmarks.ts'
import {cross,oval,stand} from './church-fronts.ts'
import type {Bough} from './leaf-sprays.ts'
import type {Solid} from './ponte-horta.ts'
import {Furniture,bedOf,box,planted} from './square-kit.ts'

/** The Ruins of St Paul's after open photographs of 2009 to 2026: a front of granite
 * and nothing behind it, at the head of four flights of steps, with the patterned
 * bed beside them. Everything is measured from the foot of the middle door: u along
 * the front to the right, v out towards the steps. */
const y0=arcadeLevel,count=48,rise=.15,tread=.5,rest=3.2,brow=19
export const paulTop=y0+count*rise
const yaw=Math.atan2(paulFrame.s,paulFrame.c),left=-8.2,right=4.7,bed=12.3
/** Height and front edge of every step, from the street up. */
export const paulSteps=(()=>{const out:{y:number;v0:number;v1:number}[]=[];let v=brow;for(let k=count-1;k>0;k--){const v1=v+tread+(k%12?0:rest);out.push({y:y0+k*rise,v0:v,v1});v=v1}return out.reverse()})()
const foot=paulSteps[0]!.v1,slope=(v:number)=>v<=brow?paulTop:v>=foot?y0:(paulSteps.find(q=>v<=q.v1&&v>=q.v0)?.y??y0)
const back={u0:-10.5,u1:-5.5,v:-20,tread:.34}
const plate=(...p:Point[])=>p.map(([u,v])=>at(u,v))
const courtEdge:readonly Point[]=[[-13.4,brow],[-13.4,-20],[bed,-20],[bed,brow]]
/** Parapets of the terrace; the steps before and behind stay open. */
const walls:readonly [Point,Point][]=[[[left-.3,brow],[-13.4,brow]],[[-13.4,brow],[-13.4,-20]],[[-13.4,-20],[back.u0,-20]],[[back.u1,-20],[bed,-20]],[[bed,-20],[bed,brow]]]
/** The low walls that go down beside the steps and the bed, in short pieces. */
const falls:{u:number;v0:number;v1:number;y:number}[]=[left-.3,right+.3,bed].flatMap(u=>Array.from({length:12},(_,i)=>{const v0=brow+(foot-brow)*i/12,v1=brow+(foot-brow)*(i+1)/12;return {u,v0,v1,y:Math.max(slope(v0+.1),slope((v0+v1)/2))}}))
const rear=Array.from({length:count-1},(_,i)=>({y:paulTop-rise*(i+1),v1:back.v-back.tread*i,v0:back.v-back.tread*(i+1)}))
const piers:readonly Point[]=[[-11.6,-8.05],[-5.75,-1.35],[1.35,5.75],[8.05,11.6]]
const wallBox=(a:Point,b:Point,d:number,h:number,base=0)=>{const p=at(...a),q=at(...b);return box((p[0]+q[0])/2,(p[1]+q[1])/2,Math.hypot(q[0]-p[0],q[1]-p[1]),d,h,Math.atan2(-(q[1]-p[1]),q[0]-p[0]),base)}
const lamps:readonly Point[]=[[-9.6,brow+.9],[-9.6,foot-.6]],studs=[-7,-4.6,-2.2,.2,2.6].map(u=>at(u,86))
const pots:readonly Point[]=[[-11.5,-17],[10.5,-17],[-11.6,16.6],[10.6,16.6]]
export const paulSolids:readonly Solid[]=[
  ...pots.map(([u,v])=>box(...at(u,v),2.1,2.1,paulTop+.5,yaw,paulTop)),
  ...walls.map(([a,b])=>wallBox(a,b,.5,paulTop+.95)),...falls.map(f=>wallBox([f.u,f.v0],[f.u,f.v1],.5,f.y+.75)),
  ...[back.u0-.25,back.u1+.25].flatMap(u=>Array.from({length:6},(_,i)=>{const n=rear.length/6,a=rear[Math.floor(i*n)]!,b=rear[Math.min(rear.length-1,Math.floor((i+1)*n)-1)]!;return wallBox([u,a.v1],[u,b.v0],.4,a.y+.8)})),
  ...piers.map(([a,b])=>wallBox([a,-1],[b,-1],2.4,paulTop+9,paulTop)),
  ...studs.map(([x,z])=>box(x,z,.2,.2,.9)),...lamps.map(([u,v])=>box(...at(u,v),.4,.4,3.6)),
]
const stone=0x8f8b81,pale=0xaaa69b,deep=0x74716a,shade=0x56534c,bronze=0x2f332e
type Hole={u:number;w:number;y:number;h:number;round?:boolean}
/** One storey of wall with daylight through its openings. */
function pierced(s:Stone,y:number,h:number,half:number,holes:readonly Hole[],v0:number,v1:number,hex:number){
  let from=-half
  for(const o of [...holes].sort((a,b)=>a.u-b.u)){
    const a=o.u-o.w/2,b=o.u+o.w/2;s.box((from+a)/2,y,a-from,h,v0,v1,hex,true);from=b
    if(o.y>y)s.box(o.u,y,o.w,o.y-y,v0,v1,hex,true)
    const n=o.round?10:1,r=o.w/2,spring=o.y+o.h-(o.round?r:0)
    for(let i=0;i<n;i++){const x0=-r+o.w*i/n,x1=-r+o.w*(i+1)/n,m=(x0+x1)/2,low=o.round?spring+Math.sqrt(r*r-m*m):spring;s.box(o.u+m,low,x1-x0+.002,y+h-low,v0,v1,hex,true)}
  }
  s.box((from+half)/2,y,half-from,h,v0,v1,hex,true)
}
function facade(kit:Furniture){
  const s=kit.s,H=paulTop,base={x:paulFrame.x,z:paulFrame.z,c:paulFrame.c,s:paulFrame.s},home=()=>{s.f=base}
  const spin=(u:number,v:number,p:readonly (readonly [number,number])[],hex:number,n=10)=>{const q=at(u,v);kit.put(q[0],q[1],yaw);for(let i=1;i<p.length;i++)kit.ring(p[i-1]![0],p[i-1]![1],p[i]![0],p[i]![1],hex,n);home()}
  const sides=(f:(k:number)=>void)=>{f(-1);f(1)}
  /** A round column clear of the wall, on its block and under its cap. */
  const column=(u:number,y:number,h:number,r:number,block:number)=>{
    s.box(u,y,r*2+.5,block,-.1,r*2+.5,stone);s.box(u,y+block,r*2+.3,.12,0,r*2+.4,pale);s.box(u,y+.1,r*2+.56,.1,-.1,r*2+.56,pale)
    spin(u,r+.14,[[r+.08,y+block+.12],[r+.08,y+block+.24],[r,y+block+.34],[r*.86,y+h-.5],[r*.86,y+h-.42],[r+.1,y+h-.22],[r+.1,y+h-.14]],pale,12);s.box(u,y+h-.14,r*2+.34,.14,0,r*2+.38,pale)}
  /** Mouldings over a storey, stepping out above every column. */
  const entablature=(y:number,half:number,out:readonly number[],big:number)=>{
    for(const [d,h,v] of [[0,.22,.16],[.22,.42,.08],[.64,.14,.34],[.78,.16,.58]] as const){const hex=d===.22?stone:d>.7?deep:pale;s.box(0,y+d*big,half*2+v*1.2,h*big,-2.2,v,hex,true);for(const u of out)s.box(u,y+d*big,.92,h*big,0,v+.62,hex)}}
  const figure=(u:number,y:number,v:number,h:number)=>{spin(u,v,[[.3*h/1.7,y],[.26*h/1.7,y+.2*h],[.2*h/1.7,y+.55*h],[.25*h/1.7,y+.74*h],[.1*h/1.7,y+.82*h],[.12*h/1.7,y+.9*h],[.01,y+h]],bronze,8);s.box(u+.16*h/1.7,y+.5*h,.12,.26*h,v+.1,v+.34,bronze)}
  /** A shell niche: dark hollow, ribs over it, a frame. */
  const niche=(u:number,y:number,w:number,h:number,tall:number)=>{
    s.quad(u-w/2,y,u+w/2,y+h-w/2,.03,shade);oval(s,u,y+h-w/2,0,w/2,.03,shade,1,0,Math.PI);for(let i=1;i<8;i++){const a=i*Math.PI/8;oval(s,u+Math.cos(a)*w*.3,y+h-w/2+Math.sin(a)*w*.3,0,.05,.06,pale)}
    oval(s,u,y+h-w/2,w/2,w/2+.13,.1,pale,1,0,Math.PI);sides(k=>s.box(u+k*(w/2+.07),y,.14,h-w/2,0,.1,pale));s.box(u,y-.22,w+.5,.22,0,.46,pale);figure(u,y,.22,tall)}
  const lozenges=(u:number,y:number,w:number,h:number,n:number)=>{for(let i=0;i<n;i++){const c=y+h*(i+.5)/n,q=h/n*.42;for(const [k,v,hex] of [[1,.07,pale],[.72,.09,deep],[.5,.11,stone]] as const)s.face([[u-w/2*k,c,v],[u,c-q*k,v],[u+w/2*k,c,v],[u,c+q*k,v]],hex)}}
  const relief=(u:number,y:number,w:number,h:number,seed:number)=>{s.box(u,y,w,h,0,.06,deep);s.box(u,y+.08,w-.16,h-.16,0,.07,stone);let n=seed;const r=()=>(n=n*16807%2147483647)/2147483647;oval(s,u,y+h*.5,0,Math.min(w,h)*.3,.16,pale,1.5);oval(s,u,y+h*.78,0,Math.min(w,h)*.13,.18,pale);for(let i=0;i<11;i++)oval(s,u+(r()-.5)*w*.78,y+h*(.12+.76*r()),0,.07+.12*r(),.1+.08*r(),r()<.5?pale:deep,.7+r())}
  const joints=(y:number,h:number,half:number,v:number,holes:readonly Hole[])=>{for(let j=0;j*.62<h;j++){const q=y+j*.62;for(let u=-half+(j%2?.55:0);u<half-.2;u+=1.1)if(!holes.some(o=>Math.abs(o.u-(u+.5))<o.w/2+.65&&q+.6>o.y&&q<o.y+o.h)){s.quad(u,q,Math.min(half,u+1.08),q+.014,v,shade);s.quad(u,q,u+.014,Math.min(y+h,q+.6),v,shade)}}}
  home()
  // Ground storey: three doors between ten columns.
  const main=[2.15,3.55,5.45,8.75,10.3],all=main.flatMap(u=>[-u,u]),doors:Hole[]=[{u:-6.9,w:2.3,y:H,h:4.3},{u:0,w:2.7,y:H,h:5},{u:6.9,w:2.3,y:H,h:4.3}]
  pierced(s,H,7.9,11.5,doors,-2.2,0,stone);joints(H,7.9,11.4,.012,doors);joints(H,7.9,11.4,-2.214,doors)
  for(const o of doors){sides(k=>s.box(o.u+k*(o.w/2+.16),H,.32,o.h,-.1,.16,pale));s.box(o.u,H+o.h,o.w+.7,.34,-.1,.2,pale);s.box(o.u,H+o.h+.34,o.w+.3,.1,0,.28,deep)}
  s.box(0,H+5.75,3.1,.85,0,.1,pale);s.box(0,H+5.85,2.9,.65,0,.12,stone);for(let i=0;i<7;i++)s.box(-1.05+i*.35,H+6,.16,.36,.1,.16,pale)
  sides(k=>{const u=k*6.9;s.box(u,H+5.1,2.3,1.5,0,.08,pale);s.box(u,H+5.2,2.1,1.3,0,.1,stone);oval(s,u,H+5.85,.52,.62,.14,pale,.8);for(let i=0;i<20;i++){const a=i*Math.PI/10;oval(s,u+.8*Math.cos(a),H+5.85+.56*Math.sin(a),0,.06,.13,pale)}for(const d of [-.28,0,.3])s.box(u+d,H+5.63,d===0?.24:.07,.44,.1,.16,pale);s.quad(u-.05,H+5.63,u+.05,H+5.8,.165,stone);s.quad(u-.05,H+5.89,u+.05,H+6.07,.165,stone);lozenges(k*9.52,H+1.2,.95,6.2,4);lozenges(k*4.5,H+1.2,.95,6.2,4);for(let i=0;i<7;i++)s.box(k*2.85,H+1.2+i*.9,.5,.66,0,.08,pale)})
  for(const u of all)column(u,H,7.9,.3,1.75);entablature(H+7.9,11.5,all,1.25)
  // First floor: three windows open to the sky, four saints.
  const A=H+9.1,windows:Hole[]=[{u:-6.95,w:1.15,y:A+.5,h:3.2,round:true},{u:0,w:1.55,y:A+.3,h:3.9,round:true},{u:6.95,w:1.15,y:A+.5,h:3.2,round:true}]
  pierced(s,A,5.7,11.1,windows,-1.9,0,stone);joints(A,5.7,11,.012,windows);joints(A,5.7,11,-1.914,windows)
  for(const o of windows){const w=o.w+1,t=o.y+o.h;sides(k=>s.box(o.u+k*(o.w/2+.24),o.y-.2,.48,o.h-o.w/2+.2,-1.8,.05,0xc9c5ba));s.box(o.u,t+.16,w,.5,-.2,.05,0xc9c5ba);for(let i=0;i<8;i++){const r=o.w/2,x=-r+o.w*(i+.5)/8,l=o.y+o.h-r+Math.sqrt(r*r-x*x);s.box(o.u+x,l,o.w/8+.002,t+.17-l,-.2,.05,0xc9c5ba)}s.box(o.u,t+.7,w+.3,.12,0,.2,pale)}
  sides(k=>{niche(k*9.5,A+1.5,.95,2.5,1.75);niche(k*4.5,A+1.5,.95,2.5,1.75);lozenges(k*2.85,A+1.3,.5,3.4,3);for(const u of [9.5,4.5])oval(s,k*u,A+4.5,0,.24,.14,pale)})
  for(const u of all)column(u,A,5.7,.24,1.25);entablature(A+5.7,11.1,all,1.05)
  // Second floor: the Virgin in the middle, reliefs each side, and a sweep down to the corners.
  const B=A+6.7,upper=[2,3.35,5.1].flatMap(u=>[-u,u]),shrine:Hole={u:0,w:1.35,y:B+.5,h:2.7,round:true}
  pierced(s,B,3.9,5.6,[shrine],-1.5,0,stone);joints(B,3.9,5.5,.012,[shrine]);joints(B,3.9,5.5,-1.514,[]);s.box(0,B+.3,1.7,3.2,-1.4,-.9,shade,true);figure(0,B+.55,-.35,1.8);oval(s,0,B+2.53,.68,.9,.1,pale,1,0,Math.PI);s.box(0,B+.34,1.9,.18,0,.4,pale);sides(k=>{s.box(k*.78,B+.5,.18,2,0,.1,pale);for(let i=0;i<4;i++)relief(k*1.32,B+.55+i*.8,.62,.74,71+i*13+k);relief(k*2.68,B+.5,.8,3.1,31+k);relief(k*4.22,B+.5,1.25,3.1,57+k)})
  for(const u of upper)column(u,B,3.9,.19,.45);entablature(B+3.9,5.5,upper,.8)
  const sweep=(u0:number,u1:number,y:number,h:number,v0:number,bend:number)=>sides(k=>{const n=12,p=(t:number)=>[k*(u0+(u1-u0)*t),y+h*(.16+.84*(1-t)**bend)] as const;for(let i=0;i<n;i++){const a=p(i/n),b=p((i+1)/n),[l,r]=k>0?[a,b]:[b,a];s.face([[l[0],y,0],[r[0],y,0],[r[0],r[1],0],[l[0],l[1],0]],stone);s.face([[r[0],y,v0],[l[0],y,v0],[l[0],l[1],v0],[r[0],r[1],v0]],stone);s.face([[l[0],l[1],.14],[r[0],r[1],.14],[r[0],r[1],v0],[l[0],l[1],v0]],pale);s.face([[l[0],l[1]-.2,.14],[r[0],r[1]-.2,.14],[r[0],r[1],.14],[l[0],l[1],.14]],pale)}})
  s.box(0,B,21.8,.55,-1.2,.1,stone,true);sweep(5.5,8.6,B+.5,2.9,-.9,2.1);sides(k=>{oval(s,k*8.1,B+.95,.18,.34,.12,pale);oval(s,k*6.3,B+1.25,0,.3,.12,pale,.7);oval(s,k*7.1,B+.85,0,.2,.13,deep)})
  const obelisk=(u:number,y:number,h:number)=>{s.box(u,y,.62,.75,-.5,.12,pale,true);spin(u,-.19,[[.24,y+.75],[.17,y+.75+h],[.2,y+.8+h],[.24,y+.98+h],[.17,y+1.16+h],[.02,y+1.22+h]],pale,8)},spike=(u:number,y:number,h:number)=>{s.box(u,y,.6,.3,-.5,.1,pale,true);spin(u,-.2,[[.34,y+.3],[.06,y+.3+h],[.11,y+.42+h],[.01,y+.56+h]],stone,4)}
  sides(k=>{obelisk(k*10.45,B+.5,1.9);obelisk(k*8.85,B+.5,1.9);spike(k*9.65,B+.5,1);spike(k*7.3,B+1.25,.9);s.box(k*11.1,B-.1,.7,.34,-.3,.3,deep,true);s.box(k*11.5,B+.02,.4,.3,-.18,.18,deep,true)})
  // Third floor and the gable with the dove.
  const C=B+4.7,top=[1.75,3].flatMap(u=>[-u,u])
  s.box(0,C,7,2.5,-1.2,0,stone,true);joints(C,2.5,3.4,.012,[]);niche(0,C+.5,.72,1.5,1.05);sides(k=>{relief(k*1.15,C+.35,.6,1.7,91+k);relief(k*2.38,C+.35,.7,1.7,17+k)});for(const u of top)column(u,C,2.5,.16,.35);entablature(C+2.5,3.4,top,.62)
  sweep(3.4,5.2,C,2.1,-.8,2);sides(k=>{obelisk(k*5.1,C,1);oval(s,k*4.2,C+.5,0,.24,.12,pale)})
  const D=C+3.1;s.gable(0,D,7.4,2.2,-1,.05,stone,pale,.2);sides(k=>{const a=[k*3.9,D+.05] as const,b=[0,D+2.42] as const;s.face([[a[0],a[1],.3],[b[0],b[1],.3],[b[0],b[1],-1],[a[0],a[1],-1]],deep);s.face([[a[0],a[1]-.16,.3],[b[0],b[1]-.18,.3],[b[0],b[1],.3],[a[0],a[1],.3]],pale)})
  oval(s,0,D+.85,0,.17,.2,bronze,1.5);sides(k=>s.face([[0,D+.78,.18],[k*.35,D+1.12,.2],[k*.95,D+1.02,.18],[k*.42,D+.72,.18]],bronze));sides(k=>{obelisk(k*3.05,D+.35,.5);obelisk(k*1.7,D+1.15,.45)});s.box(0,D+2.3,.5,.4,-.6,0,pale,true);cross(s,0,D+2.7,1.15,-.3,0x2c2f2c)
}
/** Granite wall with a coping, from the street to a hand above what it holds up. */
function holding(s:Stone,a:Point,b:Point,ya:number,yb:number,posts:boolean){
  const l=stand(s,at(...a),at(...b)),v=.24,h=l/2,wall=0x8a877e,low=0x75726a
  for(const k of [-1,1]){const p:[number,number,number][]=[[-h,0,k*v],[h,0,k*v],[h,yb,k*v],[-h,ya,k*v]];s.face(k>0?p:p.reverse(),wall)
    for(let j=1;j*.6<Math.max(ya,yb);j++){const q=j*.6,t=yb===ya?0:(q-ya)/(yb-ya),x0=ya>=yb?-h:-h+l*Math.max(0,t),x1=ya>=yb?(ya===yb?h:-h+l*Math.min(1,t)):h;if(x1>x0)s.quad(x0,q,x1,q+.02,k*(v+.006),low);for(let u=x0+(j%2?.45:1.05);u<x1;u+=1.2)s.quad(u,q-.58,u+.018,q,k*(v+.006),low)}}
  for(const [d,w] of [[0,.34],[.14,.28]] as const){s.face([[-h,ya+d,w],[h,yb+d,w],[h,yb+d+.14,w],[-h,ya+d+.14,w]],pale);s.face([[h,yb+d,-w],[-h,ya+d,-w],[-h,ya+d+.14,-w],[h,yb+d+.14,-w]],pale);s.face([[-h,ya+d+.14,w],[h,yb+d+.14,w],[h,yb+d+.14,-w],[-h,ya+d+.14,-w]],pale)}
  if(posts)for(let u=-h;u<=h+.01;u+=l/Math.max(1,Math.round(l/6)))s.box(u,ya,.6,.5,-.36,.36,pale,true)
}
export function largoDeSaoPaulo(){
  const kit=new Furniture(y0),s=kit.s,group=new Group(),ink=new OldTown();group.name='Ruins of St Paul’s'
  facade(kit);const home={x:paulFrame.x,z:paulFrame.z,c:paulFrame.c,s:paulFrame.s};s.f=home
  const mid=(left+right)/2,width=right-left
  for(const [k,q] of paulSteps.entries()){s.box(mid,Math.max(0,q.y-.6),width,Math.min(.6,q.y)-.05,q.v0-.2,q.v1-.03,0x857c6c);s.box(mid,q.y-.05,width,.05,q.v0-.2,q.v1,k%2?0xaaa08d:0xa0967f)}
  s.box(mid,paulTop-.6,width,.55,brow-.5,brow-.03,0x857c6c);s.box(mid,paulTop-.05,width,.056,brow-.7,brow,0xaaa08d)
  const bm=(back.u0+back.u1)/2,bw=back.u1-back.u0;for(const [k,q] of rear.entries())s.box(bm,Math.max(0,q.y-.6),bw,Math.min(.6,q.y),q.v0,q.v1+.2,k%2?0xaaa08d:0xa0967f,true)
  for(const [a,b] of walls)holding(s,a,b,paulTop+.68,paulTop+.68,true)
  for(const u of [left-.3,right+.3,bed])for(let i=0;i<4;i++){const v0=brow+(foot-brow)*i/4,v1=brow+(foot-brow)*(i+1)/4;holding(s,[u,v0],[u,v1],Math.max(y0,slope(v0))+.5,(i===3?y0:slope(v1))+.5,false);const q=at(u,v1);kit.put(q[0],q[1],yaw);const y=(i===3?y0:slope(v1))+.5;s.box(0,i===3?0:y-.4,.66,i===3?y+.5:.9,-.33,.33,pale,true);kit.ring(.2,y+.5,.3,y+.62,pale);kit.ring(.3,y+.62,.27,y+.85,pale);kit.ring(.27,y+.85,.02,y+1,pale)}
  for(const u of [back.u0-.25,back.u1+.25])holding(s,[u,-20],[u,rear.at(-1)!.v0],paulTop+.5,y0+.5,false)
  // The sloping bed: clipped rows in loops of pale and dark leaves, round bushes at its edge.
  s.f=home;const earth=(v:number)=>paulTop+(y0-paulTop)*(v-brow)/(foot-brow),b0=right+.55,b1=bed-.25
  s.face([[b0,paulTop+.06,brow],[b0,y0+.06,foot],[b1,y0+.06,foot],[b1,paulTop+.06,brow]],0x4d6a2c)
  const row=(p:readonly Point[],w:number,h:number,hex:number)=>{for(let i=1;i<p.length;i++){const [u0,v0]=p[i-1]!,[u1,v1]=p[i]!,l=Math.hypot(u1-u0,v1-v0)||1,a=-(v1-v0)/l*w/2,b=(u1-u0)/l*w/2,y=(v:number,d:number)=>earth(v)+d,top=(hex>>1&0x7f7f7f)+(hex&0xfefefe)
    s.face([[u0-a,y(v0,h),v0-b],[u0+a,y(v0,h),v0+b],[u1+a,y(v1,h),v1+b],[u1-a,y(v1,h),v1-b]],top&0xffffff);for(const k of [-1,1])s.face([[u0+k*a,y(v0,0),v0+k*b],[u1+k*a,y(v1,0),v1+k*b],[u1+k*a,y(v1,h),v1+k*b],[u0+k*a,y(v0,h),v0+k*b]],hex)}}
  const c=(b0+b1)/2,loop=(v:number,r:number,t:number,w:number,h:number,hex:number)=>row(Array.from({length:19},(_,i)=>{const a=i*Math.PI/9;return [c+r*Math.cos(a),v+r*t*Math.sin(a)] as Point}),w,h,hex)
  for(let i=0;i<4;i++){const v=brow+4.3+i*(foot-brow-8)/3;loop(v,2.9,1.15,.5,.34,0x41611f);loop(v,2,1.15,.45,.28,0x4b1f2a);loop(v,1.1,1.15,.5,.34,0x4c7024)}
  for(const k of [-1,1])row(Array.from({length:12},(_,i)=>[c+k*(b1-b0-.5)/2,brow+.4+(foot-brow-1)*i/11] as Point),.5,.42,0x35541c)
  const leaves:Bough[]=[];for(let i=0;i<7;i++){const v=brow+2+i*(foot-brow-4)/6;for(const u of [b0+.9,b1-.9]){const p=at(u,v);leaves.push({at:[p[0],earth(v)+.55,p[1]],size:[.6,.62,.6],light:1,minor:true})}}
  for(const [u,v] of pots){const p=at(u,v);kit.put(p[0],p[1],yaw);s.box(0,paulTop,2.1,.5,-1.05,1.05,pale,true);leaves.push(...bedOf(p[0],p[1],paulTop+.75,.6,6))}
  for(const [u,v] of lamps){const p=at(u,v);kit.put(p[0],p[1]);if(v<foot-2){const lift=new Furniture(paulTop);lift.lamp(p[0],p[1],yaw);merge(s,lift.s)}else kit.lamp(p[0],p[1],yaw)}
  for(const [x,z] of studs)kit.bollard(x,z)
  // The name of the square in blue on white, low on the wall beside the steps.
  s.f=home;const sign=at(left-.3-.27,foot-3.2);s.f={x:sign[0],z:sign[1],c:-paulFrame.s,s:paulFrame.c};s.f={x:sign[0],z:sign[1],c:Math.cos(yaw-Math.PI/2),s:Math.sin(yaw-Math.PI/2)}
  ink.use(s.f);s.quad(-.75,.55,.75,1.2,.02,0xf1eee6);s.quad(-.7,.6,.7,1.15,.026,0x2b4f97);s.quad(-.67,.63,.67,1.12,.03,0xf1eee6);ink.text('耶穌會紀念廣場',0,.97,.19,.04,0x24468f,1.25);ink.text('LARGO DA COMPANHIA DE JESUS',0,.75,.13,.04,0x24468f,1.25)
  const mesh=s.mesh(weather(new MeshStandardMaterial({vertexColors:true,roughness:.9,side:DoubleSide}),.8,0),'Ruins of St Paul’s · stone');mesh.castShadow=true;group.add(mesh)
  const signs=ink.group();group.add(signs.group)
  const low=calcada(paulYard,paulFrame.c,-paulFrame.s,'plain'),high=calcada(plate(...courtEdge),paulFrame.c,-paulFrame.s,'plain');high.floor.position.y=paulTop-y0;group.add(low.floor,high.floor)
  const green=planted(group,'Ruins of St Paul’s',[{x:at(9.6,56.6)[0],z:at(9.6,56.6)[1],reach:3.7,turn:.7}],leaves,y0,733)
  const lift=[layArcades([paulYard],true),layArcades([plate(...courtEdge)],true,paulTop),...paulSteps.map(q=>layArcades([plate([left,q.v0-.1],[left,q.v1],[bed,q.v1],[bed,q.v0-.1])],true,q.y)),...rear.map(q=>layArcades([plate([back.u0,q.v1+.1],[back.u0,q.v0],[back.u1,q.v0],[back.u1,q.v1+.1])],true,q.y))]
  return {group,solids:paulSolids,dispose(){for(const f of lift)f();green();low.drop();high.drop();signs.dispose?.();mesh.geometry.dispose()}}
}
const merge=(to:Stone,from:Stone)=>{const first=to.at.length/3;for(const k of ['at','normal','color','uv'] as const)for(const v of from[k])to[k].push(v);for(const i of from.index)to.index.push(first+i)}
