import {DoubleSide,Group,MeshStandardMaterial} from 'three'
import type {Point} from '../world/types.ts'
import {arcadeLevel,layArcades} from '../world/arcade-floor.ts'
import {OldTown,fungAt,fungYard,kunAt,kunYard,temple,type Stone} from './old-landmarks.ts'
import type {Solid} from './ponte-horta.ts'
import type {Bough} from './leaf-sprays.ts'
import {Furniture,box,planted,round,type Banyan} from './square-kit.ts'

/** The forecourts of the two great temples of the north, after open photographs:
 * Lin Fung by the old road to the border, and Kun Iam Tong under Mong Ha hill. */
const y0=arcadeLevel,granite=0xa8a395,pale=0xbab5a6,red=0xa82f25,iron=0x2e312f,gold=0xd9b45a
type At=(u:number,v:number)=>Point
const turn=(at:At)=>{const a=at(0,0),b=at(1,0);return Math.atan2(-(b[1]-a[1]),b[0]-a[0])}
const fung=turn(fungAt),kun=turn(kunAt)

/** Halls of Lin Fung side by side: middle, width, how far the front stands back, depth. */
export const fungHalls=[{name:'蓮峯廟',u:0,w:13,v:0,d:29},{name:'觀音殿',u:-15,w:11,v:-.9,d:25},{name:'關帝殿',u:15,w:11,v:-.9,d:25}] as const
const lanes=[-8,8],trees:readonly Point[]=[[-17.5,11.5],[17.5,11.5]]
const burner:Point=[0,10.5],ovens=[-7.2,7.2],lions=[-3.3,3.3],edge=17.9,gate=3.4
const fence=[[-23,-gate],[gate,23]] as const
export const fungSolids:readonly Solid[]=[
  ...fungHalls.map(h=>box(...fungAt(h.u,h.v-h.d/2),h.w,h.d,6.4,fung)),...lanes.map(u=>box(...fungAt(u,-2.2),3,.5,3.5,fung)),
  ...round(...fungAt(...burner),1.15,5.6),...ovens.map(u=>box(...fungAt(u,10.5),3.9,1.3,2.9,fung)),
  ...lions.map(u=>box(...fungAt(u,2.4),.9,1.1,2.2,fung)),
  ...trees.flatMap(p=>{const [x,z]=fungAt(...p);return [...round(x,z,3.1,y0+.46),...round(x,z,2.3,y0+.86),...round(x,z,.8,5)]}),
  ...fence.map(([a,b])=>box(...fungAt((a+b)/2,edge),b-a,.3,1.35,fung)),...[-gate,gate].map(u=>box(...fungAt(u,edge),.5,.5,2.3,fung)),
]
/** The gatehouse of Kun Iam Tong, walked through, and its court. */
export const gateHalf=1.9,gateWide=12,gateFrom=19,gateDeep=10
const pots=[6.4,9.2,12].flatMap(v=>[-5.2,-8.6,5.2,8.6].map((u):Point=>[u,v])),censer:Point=[0,9],guards=[-3.1,3.1]
const gateMid=gateFrom+gateDeep/2,wing=gateWide/2-gateHalf
export const kunSolids:readonly Solid[]=[
  ...[-1,1].map(k=>box(...kunAt(k*(gateHalf+wing/2),gateMid-.7),wing,gateDeep-1.4,5.2,kun)),...[-1,1].map(k=>box(...kunAt(k*(gateHalf+.1),gateFrom+gateDeep-.35),.4,.4,4.6,kun)),
  ...round(...kunAt(...censer),.85,3),...pots.map(p=>box(...kunAt(...p),.95,.95,1.5,kun)),...guards.map(u=>box(...kunAt(u,2.2),.8,.9,1.9,kun)),
  ...[-1,1].map(k=>box(...kunAt(k*(gateWide/2+4.4),gateFrom+1),8.6,.4,2.9,kun)),
]
/** Square slabs of granite, each of its own grey, and a lighter way down the middle. */
function slabs(s:Stone,u0:number,u1:number,v0:number,v1:number,way:number,tones:readonly number[]){
  const m=1.5,nu=Math.round((u1-u0)/m),nv=Math.round((v1-v0)/m),a=(u1-u0)/nu,b=(v1-v0)/nv
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
    const u=u0+i*a,v=v0+j*b;const k=(i*7+j*13+(i*j)%5)%tones.length,hex=Math.abs(u+a/2)<way?pale:tones[k]!
    s.face([[u,y0,v+b],[u+a,y0,v+b],[u+a,y0,v],[u,y0,v]],0x6f6c64);s.face([[u+.02,y0+.004,v+b-.02],[u+a-.02,y0+.004,v+b-.02],[u+a-.02,y0+.004,v+.02],[u+.02,y0+.004,v+.02]],hex)
  }
}
/** A seated lion on a carved block. */
function lion(kit:Furniture,at:At,yaw:number,u:number,v:number,hex:number){
  const s=kit.s;kit.put(...at(u,v),yaw)
  s.box(0,y0,.9,.16,-.55,.55,granite,true);s.box(0,y0+.16,.74,.62,-.45,.45,pale,true);s.box(0,y0+.78,.84,.12,-.5,.5,granite,true)
  s.box(0,y0+.9,.46,.34,-.36,.3,hex,true);s.box(0,y0+1.2,.42,.38,-.16,.24,hex,true)
  for(const k of [-1,1])s.box(k*.14,y0+.9,.13,.46,.2,.34,hex,true)
  kit.ring(.2,y0+1.48,.3,y0+1.66,hex,8);kit.ring(.3,y0+1.66,.27,y0+1.9,hex,8);kit.ring(.27,y0+1.9,.05,y0+2.06,hex,8);s.box(0,y0+1.56,.26,.22,.2,.42,hex,true);s.box(0,y0+1.62,.2,.05,.42,.43,0x3a342c)
  s.box(0,y0+1.1,.12,.5,-.44,-.34,hex,true)
}
/** Seven iron storeys with bells at their corners, over a tripod of fire. */
function pagoda(kit:Furniture,at:At,yaw:number,p:Point){
  const r=(...a:Parameters<Furniture['ring']>)=>kit.ring(...a);kit.put(...at(...p),yaw)
  r(1.15,y0,1.15,y0+.35,granite,8);r(1.15,y0+.35,.9,y0+.35,pale,8);r(.9,y0+.35,.85,y0+.8,granite,8);r(.95,y0+.8,.95,y0+.9,pale,8);r(.95,y0+.9,.01,y0+.9,pale,8)
  let y=y0+.9,w=.62
  for(let i=0;i<7;i++){
    const h=.52-.02*i,n=6
    r(w,y,w*.94,y+h,i?iron:0x3a302a,n,0);r(w*1.42,y+h+.02,w*.9,y+h+.2,0x3d433f,n,0);r(w*1.42,y+h-.03,w*1.42,y+h+.02,0x4b524d,n,0);r(w*.94,y+h,w*1.42,y+h-.03,0x242725,n,0)
    for(let k=0;k<n;k++){const a=k*Math.PI/3;kit.s.box(w*1.4*Math.sin(a),y+h-.16,.05,.12,w*1.4*Math.cos(a)-.025,w*1.4*Math.cos(a)+.025,0x8a7440,true)}
    for(let k=0;k<n;k++){const a=(k+.5)*Math.PI/3;kit.put(...at(...p),yaw+a);kit.s.quad(-.1,y+.08,.1,y+h*.72,w*.87,i?0x0f1110:0xc4622a)}
    kit.put(...at(...p),yaw);y+=h+.17;w*=.9
  }
  r(.2,y-.05,.13,y+.25,iron,6);r(.16,y+.25,.2,y+.42,gold,6);r(.2,y+.42,.01,y+.8,gold,6)
}
/** A long trough of sand for incense under a roof of its own. */
function oven(kit:Furniture,town:OldTown,at:At,yaw:number,u:number,v:number){
  const s=kit.s;kit.put(...at(u,v),yaw)
  s.box(0,y0,3.5,.3,-.5,.5,granite,true);s.box(0,y0+.3,3.2,.62,-.42,.42,0x4a3b30,true);s.box(0,y0+.92,3.4,.1,-.5,.5,0x6b5638,true);s.box(0,y0+1.02,3.1,.02,-.38,.38,0x9a9184,true)
  for(let i=0;i<22;i++)s.box(-1.45+i*.138,y0+1.03,.016,.34+.05*(i%3),(i%5-2)*.12-.008,(i%5-2)*.12+.008,i%4?0xb0492f:0xc98a3c,true)
  for(const k of [-1,1])for(const q of [-1,1])s.box(k*1.68,y0+.3,.14,1.95,q*.44-.07,q*.44+.07,red,true)
  s.box(0,y0+2.1,3.5,.16,-.5,.5,0x7c2b22,true);town.use(s.f);town.tiles(0,y0+2.26,4.3,1.9,.62,0x3f6f62,0,0x8b897f)
}
/** Red cards of wishes on a frame under a tree. */
function wishes(kit:Furniture,at:At,yaw:number,u:number,v:number){
  const s=kit.s;kit.put(...at(u,v),yaw)
  for(const k of [-1,1])s.box(k*1.2,y0,.08,1.9,-.04,.04,0x7c2b22,true)
  for(let j=0;j<3;j++){s.box(0,y0+1.72-j*.46,2.4,.04,-.02,.02,0x7c2b22,true);for(let i=0;i<14;i++){const x=-1.1+i*.17,h=.3+.05*((i*3+j)%3);s.box(x,y0+1.72-j*.46-h,.12,h,.01+.03*(i%2),.025+.03*(i%2),(i+j)%4?0xc23a2c:0xd9a23c,true)}}
}
const close=(name:string,kit:Furniture,town:OldTown,yard:readonly Point[],group:Group,floor:Furniture)=>{
  const mesh=kit.s.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.8,side:DoubleSide}),name+' · court');mesh.castShadow=mesh.receiveShadow=true
  const ground=floor.s.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.88}),name+' · paving');ground.receiveShadow=true
  const halls=town.group();group.add(mesh,ground,halls.group);const lift=layArcades([yard],true)
  return ()=>{lift();halls.dispose()}
}
export function linFung(){
  const kit=new Furniture(y0),floor=new Furniture(y0),s=kit.s,town=new OldTown(),group=new Group();group.name='Lin Fung temple'
  for(const h of fungHalls)town.hall([fungAt(h.u-h.w/2,h.v),fungAt(h.u+h.w/2,h.v),fungAt(h.u+h.w/2,h.v-h.d),fungAt(h.u-h.w/2,h.v-h.d)],temple(h.name))
  // Small gates between the halls, and walls with the dragon and the phoenix.
  for(const u of lanes){
    kit.put(...fungAt(u,-2),fung)
    s.box(0,0,3,3.1,-.4,0,0x8f9088,true);s.box(0,0,1.5,2.55,0,.1,granite);s.quad(-.55,.05,.55,2.3,.11,0x2b1a15);for(const k of [-1,1])s.quad(k*.29-.24,.1,k*.29+.24,2.25,.12,0x7c2b22)
    s.box(0,2.62,1.3,.34,0,.13,red);town.use(s.f);town.tiles(0,3.1,3.3,1.3,.5,0x4a6056,-.2,0x8f9088)
  }
  floor.put(...fungAt(0,0),fung);slabs(floor.s,-23,23,0,edge+.2,1.6,[0x918d83,0x8e8a80,0x959186,0x8b877d,0x938f84])
  pagoda(kit,fungAt,fung,burner);for(const u of ovens)oven(kit,town,fungAt,fung,u,10.5);for(const u of lions)lion(kit,fungAt,fung,u,2.4,0x8d897e)
  for(const k of [-1,1])wishes(kit,fungAt,fung,k*12.6,8.4)
  // Black railings along the street, and yellow lanterns in rows over the way in.
  for(const [a,b] of fence){
    kit.put(...fungAt((a+b)/2,edge),fung);const l=b-a
    s.box(0,0,l,.42,-.14,.14,granite,true);for(const y of [.62,1.22])s.box(0,y,l,.05,-.025,.025,iron,true);for(let i=0,n=Math.round(l/.2);i<=n;i++)s.box(-l/2+i*l/n,.42,.025,.95,-.012,.012,iron,true)
  }
  for(const k of [-1,1]){kit.put(...fungAt(k*gate,edge),fung);s.box(0,0,.5,2,-.25,.25,granite,true);s.box(0,2,.62,.14,-.31,.31,pale,true);kit.ring(.18,2.14,.24,2.34,pale,8);kit.ring(.24,2.34,.03,2.56,pale,8)}
  for(const k of [-1,1]){kit.put(...fungAt(0,0),fung);for(const v of [5.2,15.6]){s.box(k*3.4,0,.09,3.7,v-.045,v+.045,0x7c2b22,true)}for(let i=0;i<8;i++){const v=5.2+i*1.486;lantern(s,k*3.4,3.1-.18*Math.sin(Math.PI*i/7),v,i%2?0xd9a62e:0xe2b64a)}s.box(k*3.4,3.62,.03,.03,5.2,15.6,0x3a3430,true)}
  const grown:Banyan[]=trees.map((p,i)=>{const [x,z]=fungAt(...p);kit.planter(x,z);return {x,z,reach:7+i*.5,turn:.8+i*2}});const bark=planted(group,'Lin Fung banyans',grown,[],y0,61)
  const shut=close('Lin Fung temple',kit,town,fungYard,group,floor)
  return {group,solids:fungSolids,dispose(){shut();bark()}}
}
function lantern(s:Stone,u:number,y:number,v:number,hex:number){
  for(let i=0;i<8;i++){const a=i*Math.PI/4,b=a+Math.PI/4,p=(r:number,t:number,h:number)=>[u+r*Math.sin(t),y+h,v+r*Math.cos(t)] as const
    for(const [r0,h0,r1,h1,c] of [[.1,-.04,.27,.1,0xa82f25],[.27,.1,.27,.34,hex],[.27,.34,.1,.48,0xa82f25]] as const)s.face([p(r0,a,h0),p(r0,b,h0),p(r1,b,h1),p(r1,a,h1)],c)}
}
export function kunIam(){
  const kit=new Furniture(y0),floor=new Furniture(y0),s=kit.s,town=new OldTown(),group=new Group();group.name='Kun Iam Tong'
  floor.put(...kunAt(0,0),kun);slabs(floor.s,-15,15,0,gateFrom+gateDeep+.6,2.1,[0x7b7973,0x7f7d77,0x787670,0x817f78])
  // Gatehouse: brick either side of the way through, two granite pillars, two roofs.
  const f=gateFrom+gateDeep
  kit.put(...kunAt(0,0),kun)
  for(const k of [-1,1]){
    const u=k*(gateHalf+wing/2);s.box(u,0,wing,5,gateFrom,f-1.4,0x86877f,true);s.box(u,0,wing+.06,.8,gateFrom-.03,f-1.37,granite,true)
    s.box(u,1.3,1.1,2.1,f-1.4,f-1.34,0x5f6a63);s.box(u,1,.9,2.7,f-1.34,f-1.31,0xb4322a);s.box(k*(gateWide/2-.15),0,.3,4.8,f-1.4,f,0x86877f,true)
    s.box(k*(gateHalf+.1),0,.36,4.5,f-.53,f-.17,granite,true);s.box(k*(gateHalf+.1),0,.56,.5,f-.63,f-.07,pale,true)
    s.box(k*(gateHalf-.04),0,.08,4.2,gateFrom+1.6,gateFrom+1.9,0x6b231b,true);s.box(k*(gateHalf-.06),.1,.07,3.7,gateFrom+1.9,gateFrom+3.3,0x7c2b22,true)
    for(let i=0;i<3;i++)for(let j=0;j<2;j++)lantern(s,u+(i-1)*.72,2.7+j*.62,f-.6,0xc62f2a)
  }
  s.box(0,4.2,gateWide,.5,f-.5,f-.2,0x5b3326,true);s.box(0,3.8,gateHalf*2,1.2,gateFrom+1.5,gateFrom+1.75,0x86877f,true)
  town.use({...s.f,x:s.f.x+(f-1.4)*s.f.s,z:s.f.z+(f-1.4)*s.f.c});s.box(0,3.5,3,.8,f-1.4,f-1.28,0x26352f);town.text('普濟禪院',0,3.9,.62,.14,0xd9b45a,2.6);s.box(0,4.3,gateHalf*2,.7,f-1.5,f-1.38,0x86877f,true)
  town.use(s.f);for(const v of [gateFrom+2.3,f-2.6])town.tiles(0,4.85,gateWide+1,v>gateMid?6.2:5.4,v>gateMid?1.8:1.5,0x3f6f5c,v,0x86877f)
  // A wall either side of it.
  for(const k of [-1,1]){const u=k*(gateWide/2+4.4);s.box(u,0,8.6,2.5,gateFrom+.85,gateFrom+1.15,0xb7b4a8,true);s.box(u,0,8.64,.4,gateFrom+.82,gateFrom+1.18,0x5d5d58,true);town.tiles(u,2.5,8.8,.9,.34,0x3f6f5c,gateFrom+1,0xb7b4a8)}
  // The bronze burner on three feet, under its own small roof.
  const r=(...a:Parameters<Furniture['ring']>)=>kit.ring(...a),bronze=0x5d5f4f,dark=0x484a3e;kit.put(...kunAt(...censer),kun)
  r(.95,y0,.95,y0+.12,pale,16);r(.95,y0+.12,.8,y0+.12,granite,16);r(.8,y0+.12,.8,y0+.22,granite,16);r(.8,y0+.22,.01,y0+.22,pale,16)
  for(let i=0;i<3;i++){const a=i*Math.PI*2/3;s.box(.4*Math.sin(a),y0+.22,.16,.5,.4*Math.cos(a)-.08,.4*Math.cos(a)+.08,dark,true)}
  r(.3,y0+.66,.62,y0+.9,bronze,14);r(.62,y0+.9,.66,y0+1.25,bronze,14);r(.66,y0+1.25,.5,y0+1.45,dark,14);r(.5,y0+1.45,.62,y0+1.55,bronze,14);r(.62,y0+1.55,.01,y0+1.5,0x9a9184,14)
  for(const k of [-1,1]){s.box(k*.7,y0+1.3,.08,.5,-.1,.1,dark,true);for(const q of [-1,1])s.box(k*.36,y0+1.5,.07,.75,q*.3-.035,q*.3+.035,dark,true)}
  r(.85,y0+2.2,.45,y0+2.5,bronze,6,0);r(.45,y0+2.5,.4,y0+2.68,dark,6,0);r(.6,y0+2.66,.06,y0+2.95,bronze,6,0);r(.06,y0+2.95,.01,y0+3.2,gold,6,0)
  for(const u of guards)lion(kit,kunAt,kun,u,2.2,0xa09b8e)
  // Little trees clipped into clouds, in fluted white pots; flags by the steps.
  const clouds:Bough[]=[]
  for(const [i,p] of pots.entries()){
    kit.put(...kunAt(...p),kun+i);r(.24,y0,.5,y0+.4,0xd6d2c6,12);r(.5,y0+.4,.42,y0+.62,0xe2dfd4,12);r(.42,y0+.62,.01,y0+.58,0x3b3424,12);s.box(0,y0+.58,.1,.55,-.05,.05,0x5a4632,true)
    const [x,z]=kunAt(...p);for(const [a,y,b,q] of [[0,1.3,0,.52],[.4,1.05,.22,.34],[-.38,1.12,-.18,.36],[.04,1.66,.05,.34]] as const)clouds.push({at:[x+a,y0+y,z+b],size:[q,q*.55,q],light:.95+.1*(i%3),minor:true})
  }
  for(const u of [-2.1,2.1,-7,7]){kit.put(...kunAt(u,1.4),kun);s.box(0,y0,.05,3.1,-.025,.025,0xb9b4a6,true);for(const [i,hex] of [0x3f66a8,0xd9b23c,0xb83a30,0xe9e6da].entries())s.quad(.03+i*.17,y0+1.9,.2+i*.17,y0+3,.01,hex)}
  const grown:Banyan[]=[-12.2,12.2].map((u,i)=>{const [x,z]=kunAt(u,8);return {x,z,reach:6,turn:1.3+i*2.4}});const bark=planted(group,'Kun Iam banyans',grown,clouds,y0,83)
  const shut=close('Kun Iam Tong',kit,town,kunYard,group,floor)
  return {group,solids:[...kunSolids,...grown.flatMap(t=>round(t.x,t.z,.7,5))],dispose(){shut();bark()}}
}
