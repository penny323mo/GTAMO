/** Macau Stadium and the Olympic pool, after open photographs of 2007 to 2016 and the map.
 * The pool follows the photographs; of the inside of the stadium there was none, so that
 * the colours of its seats and the roof of the main stand are guesses. */
import type {Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {behind,eastRooms,pool,poolAt,poolRing,rise,sportsHall,terraces,tread,walk,type Terrace} from '../world/stadium.ts'
import type {Stone} from './old-landmarks.ts'
import {spread,write,type Parts} from './venues.ts'

const white=0xd8d5ca,grey=0xaeaba1,dark=0x2b3236,red=0x9c3a33,rose=0xa8565a,green=0x2f7f68
const len=(a:Point,b:Point)=>Math.hypot(b[0]-a[0],b[1]-a[1])
/** The same terrace with a corner at least every few paces: one block of seats to each. */
const dense=(t:Terrace):Terrace=>({...t,line:t.line.flatMap((a,i)=>{const b=t.line[i+1];if(!b)return [a];const n=Math.max(1,Math.round(len(a,b)/8));return Array.from({length:n},(_,k):Point=>[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])})})
const stands=terraces.map(dense)
export const stadiumFeet=stands.flatMap(t=>t.line.slice(1).flatMap((_,i)=>{
  const ring=(d0:number,d1:number)=>[behind(t,i,d0),behind(t,i+1,d0),behind(t,i+1,d1),behind(t,i,d1)] as Point[]
  return Array.from({length:2*t.rows},(_,k)=>{const r=k>>1;return k%2?{y:rise*(r+1),ring:ring(r*tread,(r+1)*tread+(r===t.rows-1?walk:.1))}:{y:rise*r+rise/2,ring:ring(r*tread-.36,r*tread+.04)}})
}))
const box=(a:Point,b:Point,depth:number,height:number,base=0):Obstacle=>({x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,yaw:Math.atan2(-(b[1]-a[1]),b[0]-a[0]),width:len(a,b),depth,base,height})
const turn=Math.atan2(pool.s,pool.c),E=pool.half-pool.end,bays=13
const columns=Array.from({length:bays+1},(_,i)=>-pool.half+.6+i*(E+pool.half-1.2)/bays)
export const stadiumSolids:readonly Obstacle[]=[
  ...stands.flatMap(t=>[0,t.line.length-1].map(i=>box(behind(t,i,2.4),behind(t,i,t.rows*tread+walk),.3,t.rows*rise*.6))),
  ...columns.map(u=>{const [x,z]=poolAt(u,-.45);return {x,z,width:.9,depth:.9,yaw:turn,base:0,height:10}}),
  ...[-.5,-10,-20].map(v=>{const [x,z]=poolAt(pool.half-.6,v);return {x,z,width:.9,depth:.9,yaw:turn,base:0,height:14}}),
  {...box(poolAt(8,-2),poolAt(E-4,-2),1.5,2.2)},
]
/** A piece of wall or roof with both its faces. */
function both(s:Stone,p:readonly (readonly [number,number,number])[],hex:number){s.face(p,hex);s.face([...p].reverse(),hex)}
const flat=(s:Stone)=>{s.f={x:0,z:0,c:1,s:0}}
const at=(t:Terrace,i:number,d:number,y:number)=>{const [x,z]=behind(t,i,d);return [x,y,z] as const}
const paint=[0x2f6f9c,0x2f6f9c,0xc9cbc6,0x2f7a58,0x2f7a58] as const
function* terrace(p:Parts,t:Terrace,k:number):Generator<void,void>{
  const {w}=p,s=w.solid,n=t.line.length-1,top=t.rows*rise,edge=t.rows*tread+walk
  for(let i=0;i<n;i++){
    for(let r=0;r<t.rows;r++){
      const d=r*tread,y=rise*(r+1),l=w.frame(behind(t,i,d),behind(t,i+1,d)),u=l/2-.62;s.quad(-l/2,y-rise,l/2,y,0,0xa9a69c)
      // Half steps in the gangways, where two blocks meet.
      if(r)s.box(l/2,y-rise,1.1,rise/2,0,.34,0xc8c5ba)
      if(u>.8){const hex=paint[(i+k)%5]!;p.strip.f=p.chairs.f=s.f
        for(const [o,only] of [[p.strip,false],[p.chairs,true]] as const){const m=only?Math.floor(2*u/.6):1,q=2*u/m,e=only?.05:0;for(let j=0;j<m;j++){const a=-u+j*q+e,b=-u+(j+1)*q-e;o.face([[a,y+.42,-.26],[b,y+.42,-.26],[b,y+.42,-.62],[a,y+.42,-.62]],hex);o.quad(a,y+.42,b,y+.82,-.62,hex);}}}
      flat(s);const e=r===t.rows-1?d+tread+walk:d+tread;s.face([at(t,i,d,y),at(t,i+1,d,y),at(t,i+1,e,y),at(t,i,e,y)],0xb6b3a8)
    }
    // The rooms at the back: dark doors to the seats, ribs and openings to the street.
    flat(s);s.face([at(t,i,edge,t.high),at(t,i+1,edge,t.high),at(t,i+1,t.deep,t.high),at(t,i,t.deep,t.high)],0x8b8c86)
    let l=w.frame(behind(t,i,edge),behind(t,i+1,edge));s.quad(-l/2,top,l/2,t.high,0,white);if(i%2&&l>3)s.quad(-1.2,top,1.2,Math.min(t.high-.4,top+2.3),.03,dark);s.box(0,t.high-.1,l,.9,-.2,.12,white,true)
    l=w.frame(behind(t,i+1,t.deep),behind(t,i,t.deep));s.quad(-l/2,0,l/2,t.high,0,0xc9c6bb);s.box(0,t.high-.9,l,1.7,-.1,.5,white,true);s.box(-l/2,0,.7,t.high,0,.9,white,true)
    for(let y=.3;y+3<t.high;y+=4.4)if(l>4)w.glass.quad(-l/2+1,y+(y>1?1.1:0),l/2-.6,y+3,.04,0x35423f)
    yield
  }
  flat(s);for(const i of [0,n]){both(s,[at(t,i,0,0),at(t,i,edge-walk,0),at(t,i,edge-walk,top)],white);both(s,[at(t,i,edge-walk,0),at(t,i,edge,0),at(t,i,edge,top),at(t,i,edge-walk,top)],white);both(s,[at(t,i,edge,0),at(t,i,t.deep,0),at(t,i,t.deep,t.high),at(t,i,edge,t.high)],white)}
}
/** The long roof of the main stand, hung from masts behind it. */
function canopy(p:Parts,t:Terrace){
  const s=p.w.solid,n=t.line.length-1;flat(s)
  for(let i=0;i<n;i++){const q=[[t.deep,17],[14,18.4],[4,20.4]] as const;for(let j=1;j<3;j++){const [d0,y0]=q[j-1]!,[d1,y1]=q[j]!;s.face([at(t,i,d0,y0),at(t,i,d1,y1),at(t,i+1,d1,y1),at(t,i+1,d0,y0)],0xe4e2da);s.face([at(t,i,d0,y0-.5),at(t,i+1,d0,y0-.5),at(t,i+1,d1,y1-.5),at(t,i,d1,y1-.5)],0xc4d6ea)}
    both(s,[at(t,i,4,19.9),at(t,i+1,4,19.9),at(t,i+1,4,20.5),at(t,i,4,20.5)],white)}
  for(let i=0;i<=n;i+=2){const m=at(t,i,t.deep-1.5,0),f=at(t,i,5,20.3),g=at(t,i,14,18.5),b=at(t,i,t.deep-1.5,26.5);p.w.bar([m[0],t.high,m[2]],b,.7,0xc9ccca);p.w.bar(b,f,.14,0x8f9698);p.w.bar(b,g,.14,0x8f9698);p.w.bar(at(t,i,t.deep-1,16.8),f,.3,0xc9ccca)}
}
function tower(p:Parts,[x,z]:Point,base:number,high:number){
  const s=p.w.solid,l=Math.hypot(-1353-x,3598-z),dx=(-1353-x)/l,dz=(3598-z)/l;s.f=p.lamp.f={x,z,c:dz,s:dx};s.box(0,base,.9,high-base,-.45,.45,0xc3c6c4,true)
  for(let k=0;k<4;k++){const y=high-6+k*1.9;s.box(0,y,7,.16,.4,.56,0x8f9698,true);for(let i=0;i<6;i++){const u=-3+i*1.2;s.box(u,y+.12,.9,.85,.42,.75,0x4c5254,true);p.lamp.quad(u-.38,y+.22,u+.38,y+.86,.77,0xffffff)}}
}
function* swimming(p:Parts):Generator<void,void>{
  const {w}=p,s=w.solid,h=pool.half,f=()=>w.frame(poolAt(-h,0),poolAt(h,0)),L=E+h,mid=(E-h)/2,back=-pool.porch
  spread(p.sand,[poolAt(-h-1,1),poolAt(h+1,1),poolAt(h+1,-22),poolAt(-h-1,-22)],[],.006,0x8f8a80)
  // Curved walls of white ribs towards the roundabout.
  poolRing.forEach((a,i)=>{const b=poolRing[(i+1)%poolRing.length]!,l=w.frame(a,b),high=i?9.6:8;s.quad(-l/2,0,l/2,high,0,0xbdbab0);for(let u=-l/2+.4;u<l/2-.2;u+=.95)s.post(u,.25,.42,high-.5,0,.26,0xdcd9cf);if(i)s.box(0,high-.3,l,.7,-.2,.4,white,true)})
  w.flat(poolRing,9.5,0x8b8c86);yield
  f()
  for(let i=0;i<bays;i++){const a=columns[i]!,b=columns[i+1]!,u=(a+b)/2;for(const k of [-1.5,-.5,.5,1.5]){s.quad(u+k*.62-.2,.9,u+k*.62+.2,2.6,back+.29,dark);s.quad(u+k*.62-.2,3.4,u+k*.62+.2,7,back+.29,dark)}
    w.glass.face([[a+.5,10.6,-.1],[b-.5,10.6,-.1],[b-.5,13.6,.25],[a+.5,13.6,.25]],green);for(const k of [1,2,3])s.box(a+(b-a)*k/4,10.6,.1,3,.02,.26,0x24483f);s.box(u,12.2,b-a,.1,.06,.26,0x24483f)}
  for(const u of columns){s.box(u,0,.9,8,-.9,0,white,true);s.box(u,10.6,1,3,-.3,.3,white,true)}
  s.box(mid,8,L,2.6,-.5,0,white,true);s.face([[-h,8,-.5],[E,8,-.5],[E,8,back],[-h,8,back]].reverse() as [number,number,number][],0xc4d6ea)
  // The rose gutter, the green glass above it, and the red roofs that fall away behind.
  s.face([[-h,13.6,-.2],[E,13.6,-.2],[E,14.3,1.5],[-h,14.3,1.5]],rose);s.face([[-h,14.3,1.5],[E,14.3,1.5],[E,15.1,1.5],[-h,15.1,1.5]],rose);s.face([[-h,15.1,1.5],[E,15.1,1.5],[E,15.1,1],[-h,15.1,1]],rose)
  w.glass.face([[-h,15.1,1],[E,15.1,1],[E,19.4,-9],[-h,19.4,-9]],0x3b8a76)
  const on=(v:number)=>15.1+(1-v)*.43;for(let u=-h;u<=E+.1;u+=2.5)s.face([[u-.06,on(1)+.05,1],[u+.06,on(1)+.05,1],[u+.06,on(-9)+.05,-9],[u-.06,on(-9)+.05,-9]],0x24483f);for(const v of [-1.5,-4,-6.5])s.face([[-h,on(v)+.06,v],[E,on(v)+.06,v],[E,on(v-.14)+.06,v-.14],[-h,on(v-.14)+.06,v-.14]],0x24483f)
  s.box(mid,19.2,L+.4,.6,-9.7,-8.9,rose,true);yield
  f()
  const slope=(v0:number,y0:number,v1:number,y1:number)=>{s.face([[-h,y0,v0],[E,y0,v0],[E,y1,v1],[-h,y1,v1]],red);for(let u=-h;u<E;u+=1.5)s.face([[u-.07,y0+.08,v0],[u+.07,y0+.08,v0],[u+.07,y1+.08,v1],[u-.07,y1+.08,v1]],0xb04a40)}
  slope(-9.4,19.5,-30,15.4);slope(-30,13,-47,9.9)
  const r=w.frame(poolAt(E,-30),poolAt(-h,-30));s.quad(-r/2,12.9,r/2,15.5,0,red);for(let u=-r/2+.6;u<r/2-7;u+=8.2)w.glass.quad(u,13.3,u+7.6,15,.05,green)
  // Both ends closed under the line of the roof.
  f();const line=[[.9,15.1],[-9.4,19.5],[-30,15.4],[-30,13],[-47,9.9]] as const;for(const u of [-h,E])for(let i=1;i<line.length;i++){const [v0,y0]=line[i-1]!,[v1,y1]=line[i]!,foot=i===1?8:9.4;if(v0-v1>.1)both(s,[[u,foot,v0],[u,foot,v1],[u,y1,v1],[u,y0,v0]],i<3?rose:red)}
  p.ink.f=s.f;yield
  // Open frames at the corner, with the stairs slanting through them.
  for(const v of [-.5,-10,-20]){s.box(h-.6,0,.9,14.4,v-.45,v+.45,white,true);for(const y of [4,8,11,13.6])s.box((E+h)/2,y,pool.end,.9,v-.35,v+.35,white,true)}
  for(const y of [4,8,11,13.6])s.box(h-.6,y,.7,.9,-20,-.5,white,true)
  for(const [v0,v1] of [[-1.6,-4.6],[-11,-15]] as const){both(s,[[E,13,v0],[h-1.4,4,v0],[h-1.4,4,v1],[E,13,v1]],rose);for(const v of [v0,v1])both(s,[[E,13,v],[h-1.4,4,v],[h-1.4,5,v],[E,14,v]],rose);both(s,[[E,8.4,v0],[h-3,0,v0],[h-3,0,v1],[E,8.4,v1]],grey)}
  s.box((E+h)/2+.4,.3,pool.end-2,2.6,-1,-.9,0xa33a56,true)
  // The ramp along the front.
  for(const [a,b,y0,y1] of [[-h+1,-22,3.5,3.5],[-22,E-4,3.5,.1]] as const){both(s,[[a,y0,-1.3],[b,y1,-1.3],[b,y1+1,-1.3],[a,y0+1,-1.3]],white);both(s,[[a,y0,-2.7],[b,y1,-2.7],[b,y1+1,-2.7],[a,y0+1,-2.7]],white);both(s,[[a,y0+.1,-1.3],[b,y1+.1,-1.3],[b,y1+.1,-2.7],[a,y0+.1,-2.7]],grey)}
  for(let u=-h+6;u<14;u+=9)s.box(u,0,.5,Math.min(3.5,3.5-(u+22)/(E+18)*3.4),-2.3,-1.7,white,true)
  for(const u of [E-3,E+3,E+9]){s.box(u,0,.13,17,2.2,2.33,0xc9ccca,true)}
}
/** Everything on this ground, a piece at a time. */
export function* stadium(p:Parts):Generator<void,void>{
  const {w}=p,s=w.solid
  for(const [k,t] of stands.entries()){yield* terrace(p,t,k);yield}
  const main=stands[0]!,east=stands[2]!,m=main.line.length-1;canopy(p,main);yield
  for(const q of [behind(main,1,main.deep-3),behind(main,m-1,main.deep-3)])tower(p,q,main.high,40)
  for(const q of [behind(east,3,east.deep-1),behind(stands[1]!,1,15)])tower(p,q,7.6,36)
  w.frame(behind(main,(m>>1)+1,main.deep),behind(main,m>>1,main.deep));write(p,'澳門運動場　ESTÁDIO DE MACAU',0,main.high-.05,1.3,.56,0x2b4a63)
  const face=(r:readonly Point[],high:number,step:number)=>{r.forEach((a,i)=>{const b=r[(i+1)%r.length]!,l=w.frame(a,b);s.quad(-l/2,0,l/2,high,0,0xc6c3b8);s.box(0,high-.9,l,1.3,-.2,.4,white,true);if(l<5)return;const n=Math.round(l/step);for(let k=0;k<n;k++){const u=-l/2+(k+.5)*l/n;s.post(u-l/n/2,0,.5,high,0,.35,white);for(let y=1;y+2.4<high-1;y+=4.2)w.glass.quad(u-l/n*.34,y,u+l/n*.34,y+2,.05,0x35504a)}});w.flat(r,high-.1,0x7f8a80)}
  const out=(r:readonly Point[])=>r.reduce((t,q,i)=>{const e=r[(i+1)%r.length]!;return t+q[0]*e[1]-e[0]*q[1]},0)>0?[...r].reverse():[...r]
  face(out(eastRooms),8.8,7);const hall=out(sportsHall);face(hall,15,5);yield
  {let best=0,i0=0;hall.forEach((a,i)=>{const l=len(a,hall[(i+1)%hall.length]!);if(l>best){best=l;i0=i}});w.frame(hall[i0]!,hall[(i0+1)%hall.length]!);write(p,'室內體育館　PAVILHÃO DESPORTIVO',0,13.1,1.2,.45,0x2b4a63)}
  yield* swimming(p)
  w.frame(poolAt(-pool.half,0),poolAt(pool.half,0));write(p,'奧林匹克體育中心－游泳館',E-11,9.65,1.15,.05,0x6b5a30);write(p,'Centro Desportivo Olímpico - Piscina Olímpica',E-11,8.65,.6,.05,0x6b5a30)
  yield
}
