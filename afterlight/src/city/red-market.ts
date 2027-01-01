import {DoubleSide,Group,MeshStandardMaterial} from 'three'
import type {Point} from '../world/types.ts'
import {arcadeLevel} from '../world/arcade-floor.ts'
import {weather} from '../render/weathering.ts'
import type {Stone} from './old-landmarks.ts'
import {oval,stand} from './church-fronts.ts'
import type {Solid} from './ponte-horta.ts'
import {Furniture} from './square-kit.ts'

/** The Red Market of 1936 after open photographs of 2007 to 2025: a low brick
 * wall with a rounded porch on every corner, the hall set back above it with
 * bands of dark windows between brick piers, stepped corner towers, a clock. */
const brick=0x864449,shade=0x70383d,white=0xd6d2c8,grey=0x959a9d,glass=0x23292c,steel=0x4b5052
type Ring=readonly Point[]
const plot:Ring=[[-35.56,-1945.38],[-48.98,-1972.12],[-104.88,-1954.21],[-90.93,-1926.11]]
const unit=(a:Point,b:Point):Point=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [(b[0]-a[0])/l,(b[1]-a[1])/l]}
/** The plot drawn in by so much on every side. Walked with the outside at (-dz,dx). */
function inset(r:Ring,d:number):Ring{
  const n=r.length,at=(i:number)=>r[(i+n)%n]!
  return r.map((p,i)=>{const e=unit(at(i-1),p),f=unit(p,at(i+1)),a:Point=[p[0]+e[1]*d,p[1]-e[0]*d],b:Point=[p[0]+f[1]*d,p[1]-f[0]*d],t=((b[0]-a[0])*f[1]-(b[1]-a[1])*f[0])/(e[0]*f[1]-e[1]*f[0]);return [a[0]+e[0]*t,a[1]+e[1]*t]})
}
/** Corners cut off: edges 0,2,4,6 are the cuts, 1,3,5,7 the sides. */
function cut(r:Ring,d:number):Ring{const n=r.length;return r.flatMap((p,i)=>{const e=unit(r[(i+n-1)%n]!,p),f=unit(p,r[(i+1)%n]!);return [[p[0]-e[0]*d,p[1]-e[1]*d],[p[0]+f[0]*d,p[1]+f[1]*d]] as Point[]})}
export const marketRing=cut(plot,5)
export const marketDoors=[0,2,4,6].map(i=>[(marketRing[i]![0]+marketRing[i+1]![0])/2,(marketRing[i]![1]+marketRing[i+1]![1])/2] as Point)
export const marketWall=4.2
const eave=10.4,hall=cut(inset(plot,4.4),3.4),middle:Point=[-70.1,-1949.5]
const sides=(r:Ring)=>r.map((a,i)=>({a,b:r[(i+1)%r.length]!,door:i%2===0}))
/** A brick pier with a white cap like a little roof. */
function pier(s:Stone,u:number,w:number,h:number,v:number,foot=.9){
  s.box(u,0,w+.1,foot,-.25,v+.05,grey);s.box(u,foot,w,h-foot,-.25,v,brick,true);s.box(u,h,w+.16,.14,-.33,v+.08,white,true)
  const k=w/2+.02,m=(v-.25)/2,y=h+.14,q=[[u-k,y,v],[u+k,y,v],[u+k,y,-.27],[u-k,y,-.27]] as const;for(let i=0;i<4;i++)s.face([q[i]!,q[(i+1)%4]!,[u,y+.38,m]],white)
}
function clock(s:Stone,y:number,v:number){
  oval(s,0,y,0,.78,v,0xe8e5dc);oval(s,0,y,.78,.9,v+.02,shade);for(let i=0;i<12;i++){const a=i*Math.PI/6,c=Math.cos(a)*.64,e=Math.sin(a)*.64;s.quad(c-.035,y+e-.05,c+.035,y+e+.05,v+.015,0x25282a)}
  s.quad(-.035,y-.1,.035,y+.5,v+.03,0x25282a);s.face([[-.05,y+.03,v+.03],[.02,y-.05,v+.03],[.4,y+.16,v+.03],[.37,y+.22,v+.03]],0x25282a)
}
export function redMarket(){
  const kit=new Furniture(arcadeLevel),s=kit.s,group=new Group();group.name='Red Market'
  for(const {a,b,door} of sides(marketRing)){
    const l=stand(s,a,b),half=l/2
    if(door){
      // The porch: two stepped piers and a slab that swells out over the corner.
      for(const k of [-1,1]){pier(s,k*(half-.35),1.15,4.75,.55);s.box(k*(half-1.15),0,.5,3.5,-.2,.3,brick,true)}
      const n=10,at=(i:number)=>{const t=i/n*2-1;return [t*(half-.9),.45+1.15*(1-t*t)] as const}
      for(let i=0;i<n;i++){const [u,v]=at(i),[p,q]=at(i+1);s.face([[u,3.62,v],[p,3.62,q],[p,4.3,q],[u,4.3,v]],white);s.face([[u,3.9,v+.02],[p,3.9,q+.02],[p,3.98,q+.02],[u,3.98,v+.02]],0xa9a59a);s.face([[u,4.3,-.3],[u,4.3,v],[p,4.3,q],[p,4.3,-.3]],0xbdb9ae);s.face([[u,3.62,v],[u,3.62,-.3],[p,3.62,-.3],[p,3.62,q]],0xaaa69b)}
      continue
    }
    s.quad(-half,0,half,.9,.14,grey);s.box(0,2.95,l,.13,.1,.2,white);s.box(0,marketWall-.16,l,.24,-.3,.24,white,true)
    const n=Math.max(3,Math.round(l/5.4)),p=l/n,gate=l>30?Math.floor(n/2):-9
    for(let i=1;i<n;i++)pier(s,-half+i*p,i===gate||i===gate+1?.95:.6,i===gate||i===gate+1?4.9:4.45,i===gate||i===gate+1?.45:.3)
    for(let i=0;i<n;i++){const u=-half+(i+.5)*p
      if(i===gate){s.quad(u-p/2+.5,.06,u+p/2-.5,3.3,.215,0x17191a);for(let x=u-p/2+.6;x<u+p/2-.5;x+=.17)s.quad(x-.018,.06,x+.018,3.3,.24,steel);for(const y of [.2,1.7,3.2])s.box(u,y,p-1,.07,.22,.27,steel);s.box(u,3.3,p-.9,.6,.1,.4,white);continue}
      // A louvred vent in every bay.
      s.quad(u-.55,2.05,u+.55,2.5,.15,0x3a2023);for(let y=2.1;y<2.5;y+=.1)s.box(u,y,1.1,.03,.14,.19,shade)}
  }
  // The lean-to between the street wall and the hall.
  const inner=hall,outer=marketRing;for(let i=0;i<8;i++){const a=outer[i]!,b=outer[(i+1)%8]!,c=inner[(i+1)%8]!,d=inner[i]!,l=stand(s,a,b),loc=(p:Point,y:number)=>{const x=p[0]-s.f.x,z=p[1]-s.f.z;return [x*s.f.c-z*s.f.s,y,x*s.f.s+z*s.f.c] as const},n=Math.max(1,Math.round(l/.9)),mix=(p:Point,q:Point,t:number):Point=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]
    for(let k=0;k<n;k++)s.face([loc(mix(a,b,k/n),marketWall+.06),loc(mix(a,b,(k+1)/n),marketWall+.06),loc(mix(d,c,(k+1)/n),5),loc(mix(d,c,k/n),5)],k%2?0x8d9294:0x9fa4a5)}
  for(const {a,b,door} of sides(hall)){
    const l=stand(s,a,b),half=l/2,top=door?13.3:eave;s.quad(-half,4,half,eave,0,brick)
    if(door){
      // The corner goes up in steps to one square window.
      s.box(0,eave,l-1.1,top-eave,-3.2,.02,brick,true);for(const k of [-1,1]){s.box(k*(half-.35),eave,.9,1.3,-2.6,.06,brick,true);s.box(k*(half-.35),eave+1.3,1,.14,-2.7,.12,white,true);s.box(k*(half-1),4.6,.55,top-4.6+.5,-.1,.24,brick,true);s.box(k*(half-1),top+.5,.65,.14,-.16,.3,white,true)}
      s.box(0,top,l-1,.16,-3.3,.1,white,true);s.quad(-.8,11.2,.8,12.5,.04,glass);s.box(0,11.05,1.9,.15,0,.14,white);s.box(0,12.5,1.9,.15,0,.14,white);s.quad(-.03,11.2,.03,12.5,.05,steel)
      for(const [y,h] of [[5.2,1],[7.3,2]] as const){s.quad(-half+1.3,y,half-1.3,y+h,.03,glass);s.box(0,y-.28,l-2.5,.28,0,.14,white);for(let u=-half+2;u<half-1.3;u+=.75)s.quad(u-.03,y,u+.03,y+h,.04,steel)}
      continue
    }
    const n=Math.max(4,Math.round(l/3.9)),p=l/n
    for(let i=0;i<=n;i++){const end=i===0||i===n,u=-half+i*p+(i===0?.4:i===n?-.4:0);s.box(u,4,.85,eave+.75-4,-.5,.28,i%2?brick:0x944850,true);s.box(u,eave+.75,.95,.16,-.56,.34,white,true);if(!end)s.box(u,5.6,.3,.0+4.6,.28,.36,shade)}
    for(let i=0;i<n;i++){const u=-half+(i+.5)*p,w=p-.95
      for(const [y,h] of [[5.2,1],[7.3,2]] as const){s.quad(u-w/2,y,u+w/2,y+h,.02,glass);s.box(u,y-.28,w,.28,0,.17,white);for(let k=1;k<4;k++)s.quad(u-w/2+k*w/4-.03,y,u-w/2+k*w/4+.03,y+h,.035,steel);if(h>1){s.quad(u-w/2,y+1.25,u+w/2,y+1.31,.035,steel);if((i*7+n)%3===0)s.face([[u-w/2+.05,y+1.3,.05],[u-w/4,y+1.3,.05],[u-w/4,y+.75,.5],[u-w/2+.05,y+.75,.5]],0x39464a)}}
      s.box(u,9.3,w,.14,0,.12,white);s.box(u,9.75,w*.7,.3,0,.06,white)}
    s.box(0,eave,l,.14,-.35,.12,white,true)
  }
  s.f={x:0,z:0,c:1,s:0};s.face(hall.map(([x,z])=>[x,eave+.02,z] as const),0x77777a)
  // The clock tower over the middle, in three steps.
  const turn=Math.atan2(-(hall[2]![1]-hall[1]![1]),hall[2]![0]-hall[1]![0]),ends:readonly (readonly [number,number,number])[]=[[3.6,eave,12.4],[2.9,12.4,14],[2.25,14,18.2]]
  for(let i=0;i<4;i++){kit.put(middle[0],middle[1],turn+i*Math.PI/2)
    for(const [r,y0,y1] of ends){s.quad(-r,y0,r,y1,r,brick);s.box(0,y1,2*r+.1,.15,r-.5,r+.08,white,true);for(const k of [-1,1])s.box(k*(r-.35),y0,.6,y1-y0+.35,r-.5,r+.16,brick,true)}
    s.box(0,18.2,2.2,.9,1.3,2.3,brick,true);s.box(0,19.1,2.3,.14,1.2,2.38,white,true);clock(s,16.5,2.28);s.box(0,14.5,.9,.8,2.2,2.3,white)}
  kit.put(middle[0],middle[1],turn);for(const [r,,y] of ends)s.face([[-r,y+.1,-r],[-r,y+.1,r],[r,y+.1,r],[r,y+.1,-r]],0x8f8b82)
  const mesh=s.mesh(weather(new MeshStandardMaterial({vertexColors:true,roughness:.88,side:DoubleSide}),1,1),'Red Market · brick');mesh.castShadow=true;group.add(mesh)
  const solids:readonly Solid[]=[]
  return {group,solids,dispose(){mesh.geometry.dispose()}}
}
