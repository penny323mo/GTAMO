import {DoubleSide,Group,MeshStandardMaterial} from 'three'
import type {Point} from '../world/types.ts'
import {arcadeLevel,layArcades} from '../world/arcade-floor.ts'
import {OldTown,agostinho,calcada,seminaryGate,type Front,type Landmark} from './old-landmarks.ts'
import type {Solid} from './ponte-horta.ts'
import {Furniture,bedOf,box,planted,round,type Banyan} from './square-kit.ts'

/** Largo de Santo Agostinho, after open photographs: black waves on white stone between the
 * yellow church, the green theatre, the library's arches and the seminary's green gate. */
const y0=arcadeLevel,mint=0xa5bcae,white=0xe6e4da
const tree:Banyan={x:-1255.9,z:-858.9,reach:7.8,turn:1.2},kiosk:Point=[-1250.6,-855.4],palm:Point=[-1242.6,-863.4]
/** Along the wall of the church that looks at the square, and out from it. */
const c0:Point=[-1252.7,-844.2],along:Point=[.684,-.729],out:Point=[-.729,-.684]
const by=(u:number,v:number):Point=>[c0[0]+along[0]*u+out[0]*v,c0[1]+along[1]*u+out[1]*v]
const churchYaw=Math.atan2(out[0],out[1])
const benches=[5,12,19,26].map(u=>by(u,.75)),pots=[1.6,8.5,15.5,22.5,29.5].map(u=>by(u,.7)),lamps=[by(9,3.2),by(21,3.2),[-1272.6,-858.2] as Point]
/** Ends of the bars that keep cars off the square: the road turns round it. */
const posts:readonly Point[]=[[-1237.1,-866.4],[-1239.6,-865.8],[-1246,-864.3],[-1248.5,-863.7],[-1251,-863.2],[-1260,-856.8],[-1260,-854.4],[-1258.7,-851.8],[-1257.1,-849.7],[-1255.5,-847.6]]
/** The library's garden wall of six arches, and the gate of the seminary beside it. */
const arches:readonly [Point,Point]=[[-1269.1,-867.5],[-1288.3,-863.1]]
const gate=seminaryGate
const wallBox=(a:Point,b:Point,depth:number,height:number)=>box((a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(b[0]-a[0],b[1]-a[1]),depth,height,Math.atan2(-(b[1]-a[1]),b[0]-a[0]))
const on=(t:number):Point=>{const l=Math.hypot(gate.b[0]-gate.a[0],gate.b[1]-gate.a[1]);return [gate.a[0]+(gate.b[0]-gate.a[0])*t/l,gate.a[1]+(gate.b[1]-gate.a[1])*t/l]}
const gateLong=Math.hypot(gate.b[0]-gate.a[0],gate.b[1]-gate.a[1])
/** The low wall round the terrace before the theatre. */
const terrace:readonly Point[]=[[-1241.4,-814.2],[-1239.6,-806.4],[-1242,-801.6],[-1255.2,-796.9]]
export const agostinhoSolids:readonly Solid[]=[
  ...round(tree.x,tree.z,2.7,y0+.46),...round(tree.x,tree.z,1.9,y0+.86),...round(tree.x,tree.z,.8,5),...round(palm[0],palm[1],1.9,y0+.46),...round(palm[0],palm[1],1.1,y0+.86),
  ...round(...kiosk,1.75,3.2),...benches.map(([x,z])=>box(x,z,1.7,.5,y0+.46,churchYaw)),...pots.map(([x,z])=>box(x,z,.6,.6,.7)),
  ...lamps.map(([x,z])=>box(x,z,.34,.34,4)),...posts.map(([x,z])=>box(x,z,.2,.2,.95)),
  wallBox(arches[0],arches[1],.5,5.4),wallBox(on(0),on(gate.at-gate.half),.5,6),wallBox(on(gate.at+gate.half),on(gateLong),.5,6),
  ...terrace.slice(1).map((b,i)=>wallBox(terrace[i]!,b,.3,1.2)),
]
export function largoDeSantoAgostinho(){
  const kit=new Furniture(y0),s=kit.s,group=new Group(),town=new OldTown();group.name='Largo de Santo Agostinho'
  const ring=(...a:Parameters<Furniture['ring']>)=>kit.ring(...a),put=(x:number,z:number,turn=0)=>kit.put(x,z,turn)
  kit.planter(tree.x,tree.z,2.7);kit.planter(palm[0],palm[1],1.9);kit.kiosk(kiosk[0],kiosk[1],0x1f2a29,0x141c1c,0x26302f,0x24302e)
  lamps.forEach(([x,z],i)=>kit.lamp(x,z,churchYaw+i*.3));for(const [x,z] of posts)kit.bollard(x,z)
  for(const [x,z] of benches){put(x,z,churchYaw);for(const k of [-.7,.7]){s.box(k,y0,.06,.42,-.22,.2,0x1a3b2d,true);s.box(k,y0+.42,.06,.42,-.24,-.18,0x1a3b2d,true)}for(let q=0;q<4;q++)s.box(0,y0+.42,1.7,.035,-.2+q*.11,-.11+q*.11,0x23513d,true);for(let q=0;q<3;q++)s.box(0,y0+.52+q*.12,1.7,.08,-.25,-.21,0x23513d,true)}
  for(const [x,z] of pots){put(x,z);ring(.2,y0,.34,y0+.3,0xd9d6cc,12);ring(.34,y0+.3,.3,y0+.5,0xe2dfd5,12);ring(.35,y0+.5,.26,y0+.52,0xe8e5db,12);ring(.26,y0+.47,.01,y0+.49,0x3b3424,12)}
  // Arches of the library wall, drawn like the front of a house and plain behind.
  const yellow:Landmark={name:'',wall:0xd9ad55,trim:white,stone:0xb9ab90,front:{pitch:3.2,end:.45,storeys:[{h:4.5,open:{shape:'arch',w:2.05,h:3.45,sill:.05,fill:'dark',deep:.35,ring:white,tint:0x1c2a24}}],pilasters:white,crown:'balustrade'}}
  const blank:Front={pitch:99,storeys:[{h:4.5}],crown:'plain'},[p,q]=arches,dx=q[0]-p[0],dz=q[1]-p[1],l=Math.hypot(dx,dz),n:Point=[-dz/l*.24,dx/l*.24],side=n[1]>0?1:-1
  const near=(v:Point):Point=>[v[0]+n[0]*side,v[1]+n[1]*side],far=(v:Point):Point=>[v[0]-n[0]*side,v[1]-n[1]*side]
  if(side>0){town.wall(near(p),near(q),yellow,yellow.front,5);town.wall(far(q),far(p),yellow,blank,5)}else{town.wall(near(q),near(p),yellow,yellow.front,5);town.wall(far(p),far(q),yellow,blank,5)}
  // The seminary: one green wall, a doorway under a small gable, names in iron letters.
  const ux=(gate.b[0]-gate.a[0])/gateLong,uz=(gate.b[1]-gate.a[1])/gateLong,mid=on(gate.at),f={x:mid[0],z:mid[1],c:ux,s:-uz}
  s.f=f;town.use(f);const g=gate.half,h=5.6,green=0x9dbdae
  const left=-gate.at,right=gateLong-gate.at
  s.box((left-g)/2,0,-g-left,h,-.24,.24,green,true);s.box((right+g)/2,0,right-g,h,-.24,.24,green,true);s.box(0,3.7,g*2,h-3.7,-.24,.24,green,true)
  s.box((left+right)/2,h,right-left,.14,-.3,.3,white,true);s.box((left+right)/2,0,0,0,0,0,green)
  for(const v of [1,-1])s.gable(0,h+.1,6,1.6,v>0?0:-.3,v>0?.3:0,green,white,.2);s.face([[3,h+.1,-.1],[-3,h+.1,-.1],[0,h+1.7,-.1]],green)
  s.box(0,h+.45,.12,.85,.1,.2,white,true);s.box(0,h+.88,.5,.12,.1,.2,white,true)
  for(const k of [-1,1]){s.box(k*(g+.12),0,.24,3.8,.2,.3,white,true);for(let i=0;i<7;i++)s.box(k*g,.1,.03,3.4,-.3-i*.22,-.27-i*.22,0x1c2422,true);s.box(k*g,1.1,.04,.05,-1.75,-.25,0x1c2422,true);s.box(k*g,3.3,.04,.05,-1.75,-.25,0x1c2422,true)}
  s.box(0,3.75,g*2+.5,.16,.2,.32,white,true)
  town.text('SEMINÁRIO DE S. JOSÉ',0,4.25,.95,.27,0x26302c,g*2+1.2);Array.from('聖若瑟修院').forEach((t,i)=>town.text(t,-g-1,3.5-i*.62,.85,.27,0x26302c))
  // Balustrade of the theatre's terrace.
  terrace.slice(1).forEach((b,i)=>{const a=terrace[i]!,L=Math.hypot(b[0]-a[0],b[1]-a[1]);put((a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(-(b[1]-a[1]),b[0]-a[0]));s.box(0,0,L,.38,-.17,.17,mint,true);s.box(0,1.04,L,.14,-.18,.18,white,true);for(let k=0,m=Math.round(L/.3);k<m;k++)s.post(-L/2+(k+.5)*L/m,.38,.13,.66,-.07,.07,white);for(let k=0,m=Math.round(L/2.6);k<=m;k++)s.box(-L/2+L*k/m,0,.36,1.3,-.21,.21,mint,true)})
  const stone=s.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.72,side:DoubleSide}),'Largo de Santo Agostinho · furniture');stone.castShadow=true;group.add(stone)
  const drawn=town.group();group.add(drawn.group);const paved=calcada(agostinho,along[0],along[1],false);group.add(paved.floor)
  const shrubs=[...bedOf(tree.x,tree.z,y0+.98,1.15,9),...bedOf(palm[0],palm[1],y0+1.1,.45,5),{at:[palm[0],y0+1.5,palm[1]] as [number,number,number],size:[.8,.55,.8] as [number,number,number],light:1,minor:false},...pots.map(([x,z])=>({at:[x,y0+.66,z] as [number,number,number],size:[.34,.22,.34] as [number,number,number],light:1,minor:true}))]
  const felled=planted(group,'Largo de Santo Agostinho',[tree],shrubs,y0,83),lift=layArcades([agostinho],true)
  return {group,solids:agostinhoSolids,dispose(){lift();felled();paved.drop();drawn.dispose()}}
}
