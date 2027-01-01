import {DoubleSide,Group,Mesh,MeshStandardMaterial} from 'three'
import type {Point} from '../world/types.ts'
import {arcadeLevel,layArcades} from '../world/arcade-floor.ts'
import {OldTown,calcada,camoesRing,type Stone} from './old-landmarks.ts'
import {sharedSprays,sprays,type Bough} from './leaf-sprays.ts'
import {oval,stand,urn} from './church-fronts.ts'
import type {Solid} from './ponte-horta.ts'
import {Furniture,bedOf,box,planted,round,type Banyan} from './square-kit.ts'

/** Praça de Luís de Camões, after open photographs of 2020 to 2023: a shaded square
 * with a station clock on two green posts, golden trees in stone boxes, seats under
 * the old banyans, and behind it the fence and gate of the garden on its hill.
 * At its corner the gate of Casa Garden, white and rose. */
const y0=arcadeLevel,axis=-816.4,green=0x1d5b45,cream=0xc9c2ae,pale=0xdcd5c2,granite=0x97928a
const clock:Point=[axis-1.4,-1546.5]
const boxes:readonly Point[]=[[axis-5.6,-1551.2],[axis-5.6,-1558.2],[axis-5.6,-1565],[axis+4.6,-1556],[axis+4.6,-1564],[-835,-1543.5],[-843.5,-1561]]
const trees:readonly Banyan[]=[{x:-846,z:-1544.5,reach:5,turn:.3},{x:-833.5,z:-1553,reach:5.2,turn:1.1},{x:-805.2,z:-1560.5,reach:4.2,turn:2},{x:-831.5,z:-1566,reach:4.8,turn:.9}]
const benches:readonly [number,number,number][]=[[axis-8.2,-1551.2,Math.PI/2],[axis-8.2,-1558.2,Math.PI/2],[-833.5,-1557.3,0],[-846,-1548.8,0],[-842.3,-1544.5,Math.PI/2],[axis+7.3,-1556,-Math.PI/2],[-828,-1562,.2],[-838.6,-1566,1.5]]
const lamps:readonly [number,number,number][]=[[axis-3.4,-1554.6,0],[axis+2.9,-1560,0],[-840,-1552,.4],[-827,-1541,.3]]
/** The garden fence, with the gate on the axis of the square. */
const fence:readonly [Point,Point][]=[[[-841.5,-1573.9],[axis-3,-1572.3]],[[axis+3,-1572],[-800,-1571]]]
const casa={at:[-791,-1562.3] as Point,turn:Math.atan2(-2.5,9)+Math.PI,half:2.15}
const beside=(u:number,v=0):Point=>{const c=Math.cos(casa.turn),s=Math.sin(casa.turn);return [casa.at[0]+u*c+v*s,casa.at[1]-u*s+v*c]}
export const camoesSolids:readonly Solid[]=[
  ...[-1,1].map(k=>box(clock[0]+k*.85,clock[1],.24,.24,4.6)),...boxes.map(([x,z])=>box(x,z,2.5,2.5,y0+.78)),...trees.flatMap(t=>round(t.x,t.z,.9,5)),
  ...benches.map(([x,z,a])=>box(x,z,1.8,.6,y0+.46,a)),...lamps.map(([x,z])=>box(x,z,.4,.4,3.6)),
  ...fence.map(([a,b])=>box((a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(b[0]-a[0],b[1]-a[1]),.4,2.9,Math.atan2(-(b[1]-a[1]),b[0]-a[0]))),...[-3,3].map(k=>box(axis+k,-1572.15,.9,.9,3.8)),
  ...[-1,1].map(k=>box(...beside(k*(casa.half+1)),2,1.3,5.2,casa.turn)),
]
function railings(s:Stone,a:Point,b:Point){
  const l=stand(s,a,b),n=Math.round(l/3)
  s.box(0,0,l,.86,-.2,.2,granite,true);s.box(0,.86,l,.12,-.26,.26,pale,true)
  for(const y of [1.12,2.5])s.box(0,y,l,.05,-.025,.025,green,true)
  for(let i=0;i<=n;i++)s.box(-l/2+i*l/n,.98,.09,1.85,-.045,.045,green,true)
  for(let u=-l/2+.17;u<l/2;u+=.17){s.quad(u-.012,.98,u+.012,2.62,.012,green);s.face([[u+.012,.98,-.012],[u-.012,.98,-.012],[u-.012,2.62,-.012],[u+.012,2.62,-.012]],green)}
}
/** Paired round columns in white with rose feet and caps, a deep cornice, a balustrade. */
function casaGate(kit:Furniture,ink:OldTown){
  const s=kit.s,white=0xf3f0ea,rose=0xd98a80,h=casa.half
  kit.put(...casa.at,casa.turn);const f={...s.f}
  for(const k of [-1,1]){
    s.f=f;s.box(k*(h+1),0,2,.55,-.65,.65,0x8d877c,true);s.box(k*(h+1),.55,1.9,4.5,-.5,.5,white,true);s.box(k*(h+.09),.1,.34,3.9,-.56,.56,0x9b9384,true)
    for(const u of [.55,1.45])for(const v of [-.5,.5]){const q={...f,x:f.x+k*(h+u)*f.c+v*f.s,z:f.z-k*(h+u)*f.s+v*f.c};s.f=q;const r=(a:number,b:number,c:number,d:number,hex:number)=>kit.ring(a,b,c,d,hex,12);r(.34,.55,.34,.72,rose);r(.3,.72,.27,.85,rose);r(.25,.85,.22,4.25,white);r(.24,4.25,.3,4.42,rose);r(.34,4.42,.34,4.55,rose)}
  }
  s.f=f;const w=(h+2)*2
  s.box(0,3.9,h*2+.5,.34,-.56,.56,0x9b9384,true);s.box(0,4.24,h*2,.85,-.5,.5,white,true);s.box(0,4.55,w,.5,-.72,.72,white,true);s.box(0,5.05,w+.3,.14,-.86,.86,rose,true);s.box(0,5.19,w,.55,-.62,.62,white,true);s.box(0,5.74,w+.36,.12,-.9,.9,rose,true);s.box(0,5.86,w+.1,.14,-.74,.74,white,true)
  for(const k of [-1,1]){for(const u of [.45,1.55]){s.box(k*(h+u),6,.62,.95,-.4,.4,white,true);for(const v of [-.41,.4])s.box(k*(h+u),6.16,.36,.62,v,v+.01,rose,true)}s.box(k*(h+1),6.82,1.9,.13,-.46,.46,rose,true);for(let i=-2;i<=2;i++)s.box(k*(h+1)+i*.11,6.1,.06,.7,-.05,.05,green,true);s.box(k*(h/2+.05),6,h-.3,.12,-.3,.3,rose,true);for(let i=-3;i<=3;i++)s.box(k*(h/2)+i*.2,6.12,.09,.62,-.06,.06,green,true);s.box(k*(h/2),6.74,h+.1,.16,-.32,.32,white,true);for(const u of [.45,1.55]){urn(s,k*(h+u),6.92,0x8c7a45);s.f=f}}
  for(const v of [0,Math.PI]){kit.put(...beside(0,v?-.745:.745),casa.turn+v);ink.use(s.f);ink.text('FUNDAÇÃO　ORIENTE',0,4.9,.28,.02,0x3b3a36,4);ink.text('東方基金會',0,4.64,.24,.02,0x3b3a36,3)}
}
export function pracaDeCamoes(){
  const kit=new Furniture(y0),s=kit.s,ink=new OldTown(),group=new Group(),ring=(...a:Parameters<Furniture['ring']>)=>kit.ring(...a);group.name='Praça de Luís de Camões'
  // The clock looks down the square and back at the garden.
  for(const k of [-1,1]){kit.put(clock[0]+k*.85,clock[1]);ring(.2,y0,.2,y0+.1,green,12);ring(.16,y0+.1,.11,y0+.55,green,12);ring(.14,y0+.55,.14,y0+.64,green,12);ring(.085,y0+.64,.075,y0+4.3,green,12);ring(.11,y0+4.3,.11,y0+4.38,green,12);ring(.05,y0+4.38,.09,y0+4.52,green,12);ring(.09,y0+4.52,.01,y0+4.75,green,12)}
  for(const turn of [0,Math.PI]){
    kit.put(...clock,turn);const y=y0+3.55
    oval(s,0,y,0,.58,.13,0xf2efe4);oval(s,0,y,.56,.7,.15,green);oval(s,0,y,.7,.86,.09,green,1,-.2,Math.PI+.2);s.box(0,y-.95,1.66,.3,0,.07,green);s.box(0,y+.8,.5,.1,0,.07,green)
    for(let i=0;i<12;i++){const a=i*Math.PI/6,c=Math.cos(a),e=Math.sin(a),q=(r:number,w:number)=>[r*e+w*c,y+r*c-w*e,.14] as const;s.face([q(.4,-.018),q(.4,.018),q(.52,.018),q(.52,-.018)],0x23211d)}
    for(const [a,r,w] of [[5.1,.3,.026],[1.9,.45,.017]] as const){const c=Math.cos(a),e=Math.sin(a),q=(r:number,w:number)=>[r*e+w*c,y+r*c-w*e,.145] as const;s.face([q(-.06,-w),q(-.06,w),q(r,w*.5),q(r,-w*.5)],0x23211d)}
    s.f={...s.f};ink.use(s.f);ink.text('白鴿巢前地',0,y-.72,.2,.1,0xe9e4d0,1.3);ink.text('PRAÇA DE LUÍS DE CAMÕES',0,y-.87,.14,.1,0xe9e4d0,1.5)
  }
  const gold:Bough[]=[],low:Bough[]=[]
  for(const [i,[x,z]] of boxes.entries()){
    kit.put(x,z);s.box(0,y0,2.5,.1,-1.25,1.25,0xa9a290,true);s.box(0,y0+.1,2.36,.52,-1.18,1.18,cream,true);s.box(0,y0+.62,2.6,.16,-1.3,1.3,pale,true);s.box(0,y0+.72,2.1,.07,-1.05,1.05,0x3b3424,true)
    for(let k=0;k<4;k++){kit.put(x,z,k*Math.PI/2);for(const u of [-.6,.6])s.box(u,y0+.2,.95,.32,1.18,1.2,pale)}
    // Three stems from one root, under a flat golden crown.
    kit.put(x,z);for(let k=0;k<3;k++){const a=k*2.1+i,c=Math.cos(a),e=Math.sin(a);for(const [r0,h0,r1,h1,w] of [[.05,.78,.18,1.6,.06],[.18,1.6,.62,2.5,.045]] as const)for(let j=0;j<4;j++){const m=j*Math.PI/2,n=m+Math.PI/2,p=(r:number,h:number,t:number)=>[r*c+w*Math.sin(t),y0+h,r*e+w*Math.cos(t)] as const;s.face([p(r0,h0,m),p(r0,h0,n),p(r1,h1,n),p(r1,h1,m)],0x6b5a46)}}
    for(let k=0;k<5;k++){const a=k*1.257+i,r=k?1:0;gold.push({at:[x+r*Math.cos(a),y0+2.75+.18*(k%2),z+r*Math.sin(a)],size:[1,.55,1],light:1+.08*(k%3),minor:k>2})}
    low.push(...bedOf(x,z,y0+.92,.66,6))
  }
  for(const [x,z,a] of benches){kit.put(x,z,a);for(const k of [-.72,.72]){s.box(k,y0,.07,.42,-.24,.2,0x23282a,true);s.box(k,y0+.42,.06,.46,-.28,-.22,0x23282a,true)}for(let i=0;i<4;i++)s.box(0,y0+.42,1.8,.045,-.2+i*.115,-.1+i*.115,0x9a5f3a,true);for(let i=0;i<3;i++)s.box(0,y0+.53+i*.13,1.8,.1,-.24,-.2,0x9a5f3a,true)}
  for(const [x,z,a] of lamps)kit.lamp(x,z,a)
  for(const [a,b] of fence)railings(s,a,b)
  for(const k of [-1,1]){
    kit.put(axis+k*3,-1572.15);s.box(0,0,.95,.9,-.47,.47,granite,true);s.box(0,.9,.78,2.1,-.39,.39,pale,true);s.box(0,3,1,.18,-.5,.5,granite,true);ring(.2,3.18,.14,3.3,pale,12);for(let j=0;j<4;j++){const p=(t:number)=>[.3*Math.sin(t),3.58-.3*Math.cos(t)] as const,a=p(.35+j*.7),b=p(.35+(j+1)*.7);ring(a[0],a[1],b[0],b[1],pale,12)}
    for(let i=0;i<=8;i++)s.box(-k*.55,.1,.03,2.3+.2*Math.sin(i*Math.PI/8),-.5-i*.26-.015,-.5-i*.26+.015,green,true);for(const y of [.3,1.3,2.2])s.box(-k*.55,y,.045,.06,-2.6,-.4,green,true)
  }
  casaGate(kit,ink)
  // Rings of red stone about the clock, and a red border along the walk to the gate.
  const band=(x:number,z:number,r:number,w:number)=>{kit.put(x,z);ring(r,y0+.008,r-w,y0+.008,0x8e5c4c,40,0)}
  for(const r of [4.2,3.2])band(...clock,r,.3);s.f={x:axis,z:0,c:1,s:0};for(const k of [-2.7,1.9])s.face([[k,y0+.008,-1551.2],[k+.34,y0+.008,-1551.2],[k+.34,y0+.008,-1571.6],[k,y0+.008,-1571.6]],0x8e5c4c)
  const mesh=s.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.78,side:DoubleSide}),'Praça de Camões · stone');mesh.castShadow=true;group.add(mesh)
  const signs=ink.group();group.add(signs.group);const paved=calcada(camoesRing,1,.05,'plain');group.add(paved.floor)
  const leaves=planted(group,'Praça de Camões',trees,low,y0,311)
  if(typeof document!=='undefined'){const look=new MeshStandardMaterial({vertexColors:true,map:sharedSprays(),alphaTest:.42,side:DoubleSide,roughness:.82});look.color.setRGB(3.6,2.3,.75);const m=new Mesh(sprays(gold,false,1207),look);m.name='Praça de Camões · golden crowns';m.castShadow=m.receiveShadow=true;group.add(m)}
  const lift=layArcades([camoesRing],true)
  return {group,solids:camoesSolids,dispose(){lift();leaves();paved.drop();signs.dispose?.();mesh.geometry.dispose()}}
}
