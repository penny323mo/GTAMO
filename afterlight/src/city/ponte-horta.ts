import {Color,DoubleSide,Group,InstancedMesh,Matrix4,MeshStandardMaterial} from 'three'
import type {Point} from '../world/types.ts'
import {arcadeLevel,layArcades} from '../world/arcade-floor.ts'
import {sprays,sharedSprays,type Bough} from './leaf-sprays.ts'
import {Stone,OldTown,calcada,ponte as ponteRing} from './old-landmarks.ts'
import {barkMap,foliageMap,streetTree} from './street-trees.ts'

/** Praça de Ponte e Horta, after open photographs: a terrace of dark stone one climbs by
 * steps from the harbour, two rows of trees, seats, a playground, waves of calçada round it. */
const o:Point=[-1446,-1120.3],d:Point=[.65,.76],rise=.16,steps=6,top=arcadeLevel+rise*steps,half=7.1,front=6,back=73.5
/** From along and across the square to the map. */
const at=(u:number,v:number):Point=>[o[0]+u*d[0]-v*d[1],o[1]+u*d[1]+v*d[0]]
const plate=(u0:number,u1:number,v0:number,v1:number):Point[]=>[at(u0,v0),at(u1,v0),at(u1,v1),at(u0,v1)]
const yaw=Math.atan2(-d[1],d[0])
export type Solid={x:number;z:number;width:number;depth:number;yaw:number;base:number;height:number}
export const levels:readonly {ring:Point[];y:number}[]=[
  ...Array.from({length:steps-1},(_,k)=>({ring:plate(front-.42*(steps-1-k),front-.42*(steps-2-k),-4.5,4.5),y:arcadeLevel+rise*(k+1)})),
  {ring:plate(front,back,-half,half),y:top},
  // Three low stages in the middle, where the fountain was.
  ...[4.6,3.7,2.8].map((r,k)=>({ring:plate(38-r,38+r,-r,r),y:top+.14*(k+1)})),
]
const solid=(u:number,v:number,along:number,wide:number,base:number,height:number):Solid=>{const [x,z]=at(u,v);return {x,z,width:along,depth:wide,yaw,base,height}}
const trees=Array.from({length:12},(_,i)=>i).flatMap(i=>[-1,1].map(s=>[10+i*5.7,s*5.3] as const)).filter(([u])=>Math.abs(u-66.8)>3)
const benches=trees.filter((_,i)=>i%4<2).map(([u,v])=>[u+2.85,v*.94] as const).filter(([u])=>u<59)
const play=[[50,-2.2],[54,1.6]] as const
const posts=[...Array.from({length:10},(_,i)=>[1.3,-9.6+i*2.13] as const),...Array.from({length:25},(_,i)=>i).flatMap(i=>[-1,1].map(s=>[4+i*3,s*11.1] as const))]
export const ponteSolids:readonly Solid[]=[
  ...[-1,1].map(s=>solid((front+back)/2,s*(half-.17),back-front,.34,0,top+.34)),solid(back-.17,0,.34,half*2,0,top+.34),
  ...[-1,1].map(s=>solid(front+.17,s*(4.5+(half-4.5)/2),.34,half-4.5,0,top+.34)),...[-1,1].map(s=>solid(front-1.1,s*4.7,2.2,.4,0,top)),
  ...trees.map(([u,v])=>solid(u,v,.34,.34,top,4)),...benches.map(([u,v])=>solid(u,v,1.9,.5,top,.46)),...posts.map(([u,v])=>solid(u,v,.3,.3,0,.85)),
  ...play.flatMap(([u,v])=>[-1,1].flatMap(a=>[-1,1].map(b=>solid(u+a*.9,v+b*.9,.12,.12,top,2.6)))),
]
export function ponteHorta(){
  const s=new Stone(),group=new Group(),ink=new OldTown();group.name='Praça de Ponte e Horta'
  const frame={x:o[0],z:o[1],c:d[0],s:-d[1]};s.f=frame;ink.use(frame)
  const dark=0x4d5450,paler=0x6b716b,flag=0x9a9890
  // Worn flags laid in courses with broken joints, no two quite alike, and a darker course every few metres.
  const dice=(n:number)=>{n=Math.imul(n^(n>>>15),0x2c1b3c6d);n=Math.imul(n^(n>>>12),0x297a2d39);return ((n^(n>>>15))>>>0)/4294967296}
  const flags=[0x9a9890,0x8f8d85,0xa3a198,0x92908a,0x878780,0x9d998d,0x84837c]
  for(let u=front,i=0;u<back-.1;u+=.52,i++)for(let v=-half-(i%2)*.31,j=0;v<half-.02;v+=.62,j++){
    const n=dice(i*977+j*131+7),e=Math.min(back,u+.508),g=Math.max(-half,v),f=Math.min(half,v+.608),y=top-n*.003
    // A narrow drain runs down either side.
    const hex=Math.abs(Math.abs((g+f)/2)-5.1)<.16&&i%2?0x4a4d4a:i%16===0?0x6f746d:n>.965?0x6c6a63:flags[Math.floor(n*211)%7]!
    s.face([[u,y,f],[e,y,f],[e,y,g],[u,y,g]],hex)
  }
  for(const q of [-1,1]){s.face([[front,top+.002,q*5.1+.11],[back,top+.002,q*5.1+.11],[back,top+.002,q*5.1-.11],[front,top+.002,q*5.1-.11]],0x5a5d59);for(let u=front+.1;u<back-.1;u+=.16)s.face([[u,top+.004,q*5.1+.08],[u+.07,top+.004,q*5.1+.08],[u+.07,top+.004,q*5.1-.08],[u,top+.004,q*5.1-.08]],0x1f2120)}
  s.face([[front,top-.006,half],[back,top-.006,half],[back,top-.006,-half],[front,top-.006,-half]],0x6a6c66)
  for(let k=0;k<steps;k++){const u=front-.42*(steps-1-k),y=arcadeLevel+rise*k,e=u+.42;s.face([[u,y,-4.5],[u,y,4.5],[u,y+rise,4.5],[u,y+rise,-4.5]],paler);if(k<steps-1)s.face([[u,y+rise,4.5],[e,y+rise,4.5],[e,y+rise,-4.5],[u,y+rise,-4.5]],0x8a8f88)}
  const wall=(w:Solid,hex:number)=>{const [dx,dz]=[w.x-o[0],w.z-o[1]],u=dx*d[0]+dz*d[1],v=-dx*d[1]+dz*d[0];s.box(u,w.base,w.width,w.height,v-w.depth/2,v+w.depth/2,hex,true)}
  for(const w of ponteSolids.slice(0,7)){wall(w,dark);wall({...w,width:w.width+.08,depth:w.depth+.08,base:w.base+w.height-.09,height:.1},paler)}
  // Joints between the big slabs of the wall.
  for(let u=front+2.4;u<back;u+=2.4)for(const q of [-1,1])s.box(u,.1,.03,top+.1,q>0?half-.01:-half-.012,q>0?half+.012:-half+.01,0x363c39,true)
  for(const [i,r] of [4.6,3.7,2.8].entries())s.box(38,top+.14*i,r*2,.14,-r,r,i%2?0xa5a299:0x7b807a,true)
  for(const b of ponteSolids.slice(7+trees.length,7+trees.length+benches.length)){wall({...b,base:b.base+.36,height:.1},0xb9b5a9);for(const q of [-.7,.7]){const c=Math.cos(yaw),n=Math.sin(yaw);wall({...b,x:b.x+q*c,z:b.z-q*n,width:.28,height:.36},paler)}}
  for(const [u,v] of posts){const n=8,r=.15,ring=(q:number,y:number)=>(i:number)=>[u+q*Math.sin(i*Math.PI*2/n),y,v+q*Math.cos(i*Math.PI*2/n)] as const;for(const [q0,y0,q1,y1] of [[r,.1,r,.68],[r*.8,.68,r*.8,.74],[r,.74,r,.84],[r,.84,.03,.94]] as const){const a=ring(q0,y0),b=ring(q1,y1);for(let i=0;i<n;i++)s.face([a(i),a(i+1),b(i+1),b(i)],0x9b978c)}}
  // Hedges behind a low lattice of brown wood, and the soft red floor of the playground.
  for(const q of [-1,1])for(let u=front+1;u<back-1;u+=.9)s.box(u+.45,top,.07,.86,q*6.42-.035,q*6.42+.035,0x6c4630,true);
  for(const q of [-1,1])for(const h of [.3,.8])s.box((front+back)/2,top+h,back-front-2,.06,q*6.42-.03,q*6.42+.03,0x6c4630,true);
  for(const q of [-1,1])for(let u=front+1;u<back-1;u+=.45)for(const k of [-1,1]){const y=top+.3;s.face([[u,y+(k>0?0:.5),q*6.42],[u+.05,y+(k>0?0:.5),q*6.42],[u+.95,y+(k>0?.5:0),q*6.42],[u+.9,y+(k>0?.5:0),q*6.42]],0x6c4630);s.face([[u+.9,y+(k>0?.5:0),q*6.42],[u+.95,y+(k>0?.5:0),q*6.42],[u+.05,y+(k>0?0:.5),q*6.42],[u,y+(k>0?0:.5),q*6.42]],0x6c4630)}
  s.face([[47.5,top+.012,4.4],[57,top+.012,4.4],[57,top+.012,-4.6],[47.5,top+.012,-4.6]],0xa85a45)
  play.forEach(([u,v],i)=>{const roof=[0xe7b52e,0x2f62a8][i]!,green=0x2c6a45
    for(const a of [-1,1])for(const b of [-1,1])s.box(u+a*.9,top,.1,2.6,v+b*.9-.05,v+b*.9+.05,green,true)
    s.box(u,top+1.05,1.9,.08,v-.95,v+.95,0xc8452f,true)
    for(let k=0;k<4;k++){const p=(j:number)=>[u+1.15*[1,1,-1,-1][j%4]!,top+2.55,v+1.15*[1,-1,-1,1][j%4]!] as const;s.face([p(k),p(k+1),[u,top+3.35,v]],roof)}
    const e=i?-1:1;s.face([[u+e*.95,top+1.1,v+.3],[u+e*.95,top+1.1,v-.3],[u+e*2.9,top+.12,v-.3],[u+e*2.9,top+.12,v+.3]],0xe2b43a);s.face([[u+e*2.9,top+.12,v+.3],[u+e*2.9,top+.12,v-.3],[u+e*.95,top+1.1,v-.3],[u+e*.95,top+1.1,v+.3]],0xe2b43a)
    for(const q of [-.34,.34])s.box(u-e*1.05,top,.06,1.9,v+q-.03,v+q+.03,0x2f62a8,true);for(let y=.25;y<1.1;y+=.28)s.box(u-e*1.05,top+y,.05,.05,v-.34,v+.34,0x2f62a8,true)})
  // The name in blue on white tiles, on the wall that looks at the harbour.
  for(const q of [-1,1]){const c=at(front-.02,q*5.85);s.f={x:c[0],z:c[1],c:-d[1],s:-d[0]};ink.use(s.f)
    s.quad(-.62,.36,.62,1.06,.03,0xf1eee6);s.quad(-.56,.41,.56,1.01,.036,0x2b4f97);s.quad(-.53,.44,.53,.98,.04,0xf1eee6);ink.text('柯邦迪前地（司打口）',0,.72,.2,.05,0x24468f,.96);ink.text('PRAÇA DE PONTE E HORTA',0,.47,.17,.05,0x24468f,.96)}
  const stone=s.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.72,side:DoubleSide}),'Praça de Ponte e Horta · stone');stone.castShadow=true;group.add(stone)
  const paved=calcada(ponteRing,d[0],d[1],false);group.add(paved.floor);const signs=ink.group();group.add(signs.group)
  const drawn=typeof document!=='undefined',boughs:Bough[]=[],tree=streetTree(false,1,boughs);if(drawn){tree.leaves.dispose();tree.leaves=sprays(boughs,false,4177)}
  const mask=drawn?sharedSprays():foliageMap(),bark=drawn?barkMap():undefined,leaf=new MeshStandardMaterial({vertexColors:true,map:mask,alphaTest:.42,side:DoubleSide,roughness:.82})
  const wood=new InstancedMesh(tree.trunk,new MeshStandardMaterial({vertexColors:true,map:bark??null,roughness:.95,color:drawn?0xb9d0e2:0xffffff}),trees.length),crown=new InstancedMesh(tree.leaves,leaf,trees.length),m=new Matrix4(),c=new Color()
  trees.forEach(([u,v],i)=>{const [x,z]=at(u,v),k=.92+(i*37%11)*.022;m.makeRotationY(i*2.399);const e=m.elements;for(const j of [0,2,5,8,10])e[j]!*=k;m.setPosition(x,top,z);wood.setMatrixAt(i,m);crown.setMatrixAt(i,m);crown.setColorAt(i,c.setRGB(.72+(i*13%7)*.03,.84,.62))})
  const low:Bough[]=[{at:[0,.34,0],size:[.95,.42,.42],light:1,minor:false},{at:[.85,.3,.05],size:[.7,.38,.38],light:.94,minor:true}],hedge=new InstancedMesh(sprays(low,false,907),leaf,drawn?84:0)
  if(drawn)for(let i=0;i<84;i++){const [x,z]=at(front+1.4+(i>>1)*1.63,(i%2?1:-1)*6.68);m.makeRotationY(yaw);m.setPosition(x,top,z);hedge.setMatrixAt(i,m);hedge.setColorAt(i,c.setRGB(.66,.8,.55))}
  wood.name='Praça de Ponte e Horta · trunks';crown.name='Praça de Ponte e Horta · leaves';hedge.name='Praça de Ponte e Horta · hedges';crown.castShadow=true
  for(const q of [wood,crown,hedge]){q.receiveShadow=true;q.computeBoundingSphere();group.add(q)}
  const lift=[layArcades([ponteRing],true),...levels.map(l=>layArcades([l.ring],true,l.y))]
  return {group,solids:ponteSolids,dispose(){for(const f of lift)f();paved.drop();signs.dispose?.();bark?.dispose();if(!drawn)mask.dispose()}}
}
