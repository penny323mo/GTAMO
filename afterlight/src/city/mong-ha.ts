import {DoubleSide,Group,MeshStandardMaterial} from 'three'
import type {Point} from '../world/types.ts'
import {arcadeLevel,layArcades} from '../world/arcade-floor.ts'
import {hillHeight} from '../world/hills.ts'
import {weather} from '../render/weathering.ts'
import {OldTown,calcada,type Stone} from './old-landmarks.ts'
import {stand} from './church-fronts.ts'
import {palm} from './church-squares.ts'
import type {Solid} from './ponte-horta.ts'
import {Furniture,bedOf,box,planted} from './square-kit.ts'

/** The fort on Mong Ha hill, after open photographs: a wall of rough stone under a
 * white parapet lined in yellow, a granite door of 1866, and steps behind it
 * that come up through the terrace between white walls. */
export const haTop=44.6
const tread=.24,west=299.1,east=301.9,south=-2086.15,sill=35.45
const count=Math.ceil((haTop-sill)/.17),rise=(haTop-sill)/count,north=south-.3-count*tread
/** The outline from the map, cut open where the steps rise. */
export const haRing:readonly Point[]=[[296,-2100],[292,-2101],[289,-2100],[286,-2098],[285,-2094],[285,-2091],[288,-2088],[291,-2087],[295,-2087],[west,-2086.3],[west,north],[east,north],[east,-2086],[306,-2086],[308,-2084],[326,-2102],[312,-2116]]
const inner=new Set([9,10,11])
type Edge={a:Point;b:Point;l:number}
const edges:readonly Edge[]=haRing.map((a,i)=>({a,b:haRing[(i+1)%haRing.length]!,i})).filter(e=>!inner.has(e.i)).map(({a,b})=>({a,b,l:Math.hypot(b[0]-a[0],b[1]-a[1])}))
export const haSteps=Array.from({length:count},(_,i)=>({y:sill+rise*(i+1),z1:south-.3-i*tread,z0:south-.3-(i+1)*tread}))
const gunAt:readonly (readonly [number,number,number])[]=[[290.4,-2096.5,-1.35],[290.6,-2090.6,-.75],[311.5,-2090.6,.75],[320.5,-2100.2,.8],[311.6,-2111.8,2.4]]
const mast:Point=[307.5,-2105.5],palms:readonly (readonly [number,number,number])[]=[[296.4,-2083.2,7.4],[297.9,-2082.1,8.2],[304.6,-2082.4,7]]
const span=(a:Point,b:Point,d:number,top:number,base:number)=>box((a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(b[0]-a[0],b[1]-a[1]),d,top,Math.atan2(-(b[1]-a[1]),b[0]-a[0]),base)
/** Asked for once the hills are in, as the palms stand on them. */
export const haSolids=():readonly Solid[]=>[
  ...edges.map(e=>span(e.a,e.b,.7,haTop+1.1,24)),
  ...[west-.2,east+.2].map(x=>span([x,south],[x,north],.4,haTop+.95,30)),
  box((west+east)/2,south-.35,east-west,.7,haTop+1.1,0,sill+2.9),
  ...gunAt.map(([x,z,yaw])=>box(x,z,1.1,1.9,haTop+1,yaw,haTop)),box(...mast,.5,.5,haTop+11,0,haTop),
  ...[[304.5,-2096.6,.62],[303.6,-2108.2,-.5]].map(([x,z,yaw])=>box(x!,z!,5,1.5,haTop+.62,yaw!,haTop)),
  ...palms.map(([x,z])=>box(x,z,.45,.45,hillHeight(x,z)+7,0,24)),
]
/** Rough blocks, some of them the colour of rust, under the white rim. */
function wall(s:Stone,e:Edge,seed:number){
  let n=seed*7919+13;const r=()=>(n=n*48271%2147483647)/2147483647
  const l=stand(s,e.a,e.b),half=l/2,low=Math.min(hillHeight(...e.a),hillHeight(...e.b))-2.5,rim=haTop-1.25
  s.quad(-half,low,half,rim,.06,0x5c574d)
  for(let y=rim-.36,j=0;y>low;y-=.38,j++)for(let u=-half;u<half-.05;){const w=Math.min(half-u,.5+.75*r()),k=r(),hex=k<.14?0x8f7c60:k<.28?0x857459:k<.6?0x8f8b80:k<.85?0x7d796f:0x9c988b;s.quad(u+.02,y+.02+.03*r(),u+w-.02,y+.35,.075+.02*r(),hex);u+=w}
  s.box(0,rim-.12,l+.1,.2,-.2,.24,0x9a968a,true);s.box(0,rim+.08,l+.06,2.27,-.3,.1,0xcfccc1,true);s.box(0,haTop+1.02,l+.1,.1,-.36,.16,0xdad7cc,true)
  // Long panels lined in yellow, and narrow slits above them.
  const m=Math.max(1,Math.round(l/3.1)),p=l/m;if(l>1.6)for(let i=0;i<m;i++){const u=-half+(i+.5)*p,w=p*.8;for(const q of [.28,.84])s.box(u,rim+q,w,.05,.1,.125,0xc79a3c);for(const k of [-1,1])s.box(u+k*(w/2-.025),rim+.28,.05,.61,.1,.125,0xc79a3c);s.quad(u+p*.5-.06,haTop+.3,u+p*.5+.06,haTop+.8,.105,0x35332e)}
}
function gun(kit:Furniture,[x,z,yaw]:readonly [number,number,number]){
  const s=kit.s,y=haTop,black=0x1e2021;kit.put(x,z,yaw)
  // A stepped iron carriage on four small wheels.
  for(const k of [-1,1]){
    for(const [v,w,h] of [[-.62,.44,.34],[-.2,.5,.56],[.28,.56,.78]] as const)s.box(k*.32,y+.2,.1,h,v-w/2,v+w/2,black,true)
    for(const v of [-.6,.42])for(let i=0;i<12;i++){const a=i*Math.PI/6,b=a+Math.PI/6,q=k*.5,c=k*.38;s.face([[q,y+.24,v],[q,y+.24+.24*Math.sin(a),v+.24*Math.cos(a)],[q,y+.24+.24*Math.sin(b),v+.24*Math.cos(b)]],0x2b2d2d);s.face([[q,y+.24+.24*Math.sin(a),v+.24*Math.cos(a)],[c,y+.24+.24*Math.sin(a),v+.24*Math.cos(a)],[c,y+.24+.24*Math.sin(b),v+.24*Math.cos(b)],[q,y+.24+.24*Math.sin(b),v+.24*Math.cos(b)]],0x17191a)}
  }
  s.box(0,y+.22,.6,.1,-.7,.6,0x6b3f26,true)
  const P=[[-1.12,.03],[-1.05,.09],[-.98,.09],[-.92,.2],[-.3,.19],[-.28,.215],[-.18,.215],[-.16,.17],[.95,.13],[1.3,.115],[1.34,.16],[1.46,.16],[1.47,.07],[1.1,.06]] as const,up=(v:number)=>y+.98+v*.16
  for(let j=1;j<P.length;j++)for(let i=0;i<12;i++){const a=i*Math.PI/6,b=a+Math.PI/6,[v0,r0]=P[j-1]!,[v1,r1]=P[j]!;s.face([[r0*Math.cos(a),up(v0)+r0*Math.sin(a),v0],[r0*Math.cos(b),up(v0)+r0*Math.sin(b),v0],[r1*Math.cos(b),up(v1)+r1*Math.sin(b),v1],[r1*Math.cos(a),up(v1)+r1*Math.sin(a),v1]],black)}
}
/** Steps laid on the hillside from the end of the ramp to the door. */
const climb:readonly Point[]=[[303,-2071.6],[301.1,-2080],[300.5,-2085.9]]
export const haClimb=(()=>{
  const out:{y:number;p:readonly Point[]}[]=[];let y=hillHeight(...climb[0]!)-.04,from:Point=climb[0]!,gone=0
  for(let i=1;i<climb.length;i++){const a=climb[i-1]!,b=climb[i]!,l=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l
    for(let t=.05;t<=l;t+=.05){gone+=.05;const p:Point=[a[0]+dx*t,a[1]+dz*t],h=Math.min(sill,Math.max(i===climb.length-1?sill-(l-t)*1.2:0,hillHeight(p[0]-dz*1.3,p[1]+dx*1.3),hillHeight(p[0]+dz*1.3,p[1]-dx*1.3))+.32);if(h-y>=.16&&gone>.09||i===climb.length-1&&t+.05>l){const w=1.35,q=(c:Point,k:number):Point=>[c[0]-dz*k*w,c[1]+dx*k*w];y=Math.min(h,y+.175);gone=0;out.push({y,p:[q(from,1),q(p,1),q(p,-1),q(from,-1)]});from=p}}}
  return out
})
export function mongHa(){
  const kit=new Furniture(haTop),s=kit.s,town=new OldTown(),group=new Group(),cx=(west+east)/2;group.name='Mong Ha fort'
  edges.forEach((e,i)=>wall(s,e,i+1));for(const g of gunAt)gun(kit,g)
  // The door in its granite frame with the year above it, green leaves folded back.
  s.f={x:cx,z:south,c:1,s:0}
  for(const k of [-1,1]){s.box(k*1.22,sill-1.6,.36,4.5,-.7,.22,0x9b968a,true);s.box(k*1.02,sill,.07,2.7,-1.9,-.72,0x1f4a38,true)}
  s.box(0,sill+2.7,2.8,.42,-.7,.24,0x9b968a,true);s.box(0,sill+3.12,3.1,.78,-.7,.2,0xd6d3c8,true);s.box(0,sill+3.9,3.3,.12,-.7,.3,0xc2beb2,true)
  for(const k of [-1,0,1]){s.box(k*.95,sill+3.26,.8,.5,.2,.225,0xc79a3c);s.box(k*.95,sill+3.31,.7,.4,.22,.235,k?0xe0ddd2:0xcaa253)}
  s.box(0,sill+4,2.8,haTop+1.1-sill-4,-.7,0,0xcfccc1,true);s.box(0,sill-1.4,2.1,1.4,-.5,.5,0x8f8a7e,true)
  town.use({...s.f,z:south+.26});town.text('1866',0,sill+3.52,.34,0,0x3a352c)
  // White walls of the cutting, coped in red brick; seen from below the stairs O.P.M. 1887 is over the door.
  for(const k of [-1,1]){const x=k*1.4;for(const v of [x,x+k*.4])s.face([[v,sill-.5,-.7],[v,sill-.5,north-south],[v,haTop+.82,north-south],[v,haTop+.82,-.7]],0xdedbd1);s.box(x+k*.2,haTop+.82,.56,.13,north-south,-.1,0x8a4a36,true);s.box(x+k*.2,haTop,.44,.84,north-south,north-south+.05,0xdedbd1,true)
    for(let i=0;i<12;i++)s.box(x+k*.2,haTop+.952,.56,.012,north-south+1.1*i,north-south+1.1*i+.03,0x6b3728,true)}
  town.use({x:cx,z:south-.72,c:-1,s:0});town.text('O P M',0,sill+4.9,.34,0,0x2b2a27);town.text('1887',0,sill+4.5,.34,0,0x2b2a27)
  s.f={x:cx,z:0,c:1,s:0};s.box(0,sill-.4,2.8,.42,south-.4,south+.45,0x9f9a8d,true)
  for(const [i,q] of haSteps.entries())s.box(0,q.y-.5,2.8,.5,q.z0,q.z1+.03,i%2?0xa39e91:0x999488,true)
  const way=haClimb();for(const [i,q] of way.entries()){const [a,b,c,d]=q.p as [Point,Point,Point,Point],hex=i%2?0xb0ab9d:0xa39e90;s.f={x:0,z:0,c:1,s:0};const at=(p:Point,y:number)=>[p[0],y,p[1]] as const
    s.face([at(a,q.y),at(b,q.y),at(c,q.y),at(d,q.y)],hex)
    // Worn dark where each tread meets the next riser.
    const e=(p:Point,t:Point):Point=>[p[0]+(t[0]-p[0])*.3,p[1]+(t[1]-p[1])*.3];s.face([at(e(b,a),q.y+.004),at(b,q.y+.004),at(c,q.y+.004),at(e(c,d),q.y+.004)],0x5f5b51);s.face([at(d,q.y-.6),at(a,q.y-.6),at(a,q.y),at(d,q.y)],0x6d685d);s.face([at(a,q.y-.6),at(a,q.y),at(b,q.y),at(b,q.y-.6)],0x7d786c);s.face([at(d,q.y-.6),at(c,q.y-.6),at(c,q.y),at(d,q.y)],0x7d786c)}
  // A mast with its crosstree, and two granite roofs over the rooms below.
  kit.put(...mast);kit.ring(.5,haTop,.5,haTop+.3,0xa9a599,12);kit.ring(.5,haTop+.3,.01,haTop+.3,0xb5b1a5,12);kit.ring(.09,haTop+.3,.05,haTop+11,0x2c2f31,8);s.box(0,haTop+7.6,2.6,.07,-.035,.035,0x2c2f31,true);s.box(0,haTop+9.3,1.5,.05,-.025,.025,0x2c2f31,true)
  for(const [x,z,yaw] of [[304.5,-2096.6,.62],[303.6,-2108.2,-.5]] as const){kit.put(x,z,yaw);s.box(0,haTop,5,.55,-.75,.75,0xa5a195,true);s.box(0,haTop+.55,5.1,.07,-.8,.8,0xc4c1b6,true);for(const k of [-1,1])s.box(0,haTop+.62,4.9,.01,k*.68-.04,k*.68+.04,0xc79a3c,true)}
  for(const [i,[x,z,h]] of palms.entries()){const low=new Furniture(0);palm(low,x,z,h,i*1.7);const m=low.s.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.9,side:DoubleSide}),'Mong Ha palm');m.position.y=hillHeight(x,z)-.5;m.castShadow=true;group.add(m)}
  const mesh=s.mesh(weather(new MeshStandardMaterial({vertexColors:true,roughness:.92,side:DoubleSide}),1,1),'Mong Ha fort · walls');mesh.castShadow=true;group.add(mesh);const signs=town.group();group.add(signs.group)
  const top=calcada(haRing,1,.05,'plain');top.floor.position.y=haTop-arcadeLevel;group.add(top.floor)
  const green=planted(group,'Mong Ha fort',[],[[297.2,-2084.6],[304,-2084.2],[295.6,-2085.2]].flatMap(([x,z])=>bedOf(x!,z!,hillHeight(x!,z!)+.35,.7,6)),haTop,431)
  const lift=[layArcades([haRing],true,haTop),layArcades([[[west,south-.4],[east,south-.4],[east,south+.45],[west,south+.45]]],true,sill+.02),...haSteps.map(q=>layArcades([[[west,q.z0],[east,q.z0],[east,q.z1+.02],[west,q.z1+.02]]],true,q.y)),...way.map(q=>layArcades([q.p],true,q.y))]
  return {group,solids:haSolids(),dispose(){for(const f of lift)f();green();top.drop();signs.dispose()}}
}
