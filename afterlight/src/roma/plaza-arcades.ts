/** Original open-sided pergolas for Parque Dr. Carlos d'Assumpção.
 * Surveyed centres © OpenStreetMap contributors, ODbL 1.0. See design/plaza-arcades.md. */
import {DoubleSide,Group,LOD,Mesh,MeshStandardMaterial} from 'three'
import type {Obstacle} from '../sim/physics.ts'
import type {Point} from '../world/types.ts'
import {Form,add,mul,random,sub,tau,type V} from './furnish-form.ts'
import {plazaWays} from './plaza-data.ts'

const [cx,cz]=plazaWays[405596066][1]
const diagonals=[plazaWays[405596066][2],plazaWays[405596067][0],
 plazaWays[405596066][0],plazaWays[405596067][2]]
// Nodes 13621898554…61 in source order. Each pair flanks a mapped diagonal.
const seats:Point[]=[[-195.14,43.24],[-192.90,45.56],[-180.13,44.89],[-176.93,42.02],
 [-177.78,30.91],[-180.39,27.95],[-191.95,27.70],[-194.71,30.14]]
const steel=0x17467d,edge=0x2863a0,shade=0x193857,iron=0x252e34
const granite=0xbab1a1,shadow=0x817966,bronze=0xb89865
const blend=(a:V,b:V,t:number)=>add(a,mul(sub(b,a),t))
const start=3.22

// Span u runs away from the main walk. Negative depth faces the central square.
function wing([x,z]:Point){
 const xWall=Math.abs(x-cx)>Math.abs(z-cz)
 const sx=Math.sign(x-cx),sz=Math.sign(z-cz)
 const back=Math.abs(xWall?x-cx:z-cz)+.535
 const end=back-1.76,seat=Math.abs(xWall?z-cz:x-cx)
 const at=(u:number,y:number,d=0):V=>xWall?[cx+sx*(back+d),y,cz+sz*u]:[cx+sx*u,y,cz+sz*(back+d)]
 const size=(length:number,depth:number):[number,number]=>xWall?[depth,length]:[length,depth]
 return {at,end,seat,size}
}
type Wing=ReturnType<typeof wing>

function screen(f:Form,side:Wing,solids:Obstacle[]){
 const {at,end,size}=side
 const mid=(start+end)/2,span=end-start
 const piece=(u:number,y:number,w:number,h:number,d:number,c:number,off=0)=>{
  const [a,b]=size(w,d)
  f.block(...at(u,y,off),a,h,b,c)
 }
 const [x,,z]=at(mid,0),[width,depth]=size(span+.394,.394)
 solids.push({x,z,width,depth,height:2.81,yaw:0})
 piece(mid,.202,span,.412,.306,0x99917f)
 piece(mid,.049,span,.117,.327,0x777265)
 piece(mid,.416,span,.06,.344,granite)
 piece(mid,2.609,span,.302,.322,granite)
 piece(mid,2.775,span+.27,.062,.36,shadow)
 for(const u of [start,end]){
  piece(u,1.393,.373,2.804,.373,shadow)
  for(let k=0;k<4;k++)piece(u,.345+k*.696,.397,.688,.397,[0x9e9684,0xb8af9d,0xb1a993,0xc0b6a4][k])
  piece(u,.055,.428,.126,.426,0x827d70)
  piece(u,2.81,.416,.065,.418,granite)
  const [px,,pz]=at(u,0)
  f.column(px,pz,[[2.84,.047],[2.89,.07],[2.937,.045],[2.952,.017]],bronze,7)
 }
 piece(mid,1.455,.134,2.048,.204,0xb9b5aa)
 for(const [lo,hi] of [[start+.205,mid-.08],[mid+.08,end-.205]]){
  for(const u of [lo,hi])piece(u,1.455,.058,2.014,.122,steel)
  for(const y of [.479,2.421])piece((lo+hi)/2,y,hi-lo,.068,.117,edge)
  // Intersect the two sets of slanted rails with each bay. The sky and
  // planting really show through the diamonds, including the corner cuts.
  for(const m of [-.88,.88]){
   const u0=lo-Math.max(0,m*1.94),u1=hi-Math.min(0,m*1.94)
   for(let u=u0+.25;u<u1;u+=.66){
    const a=(lo-u)/m,b=(hi-u)/m
    const from=Math.max(0,Math.min(a,b)),to=Math.min(1.94,Math.max(a,b))
    if(to-from<.04)continue
    const point=(t:number)=>at(u+m*t,.48+t,m*.034)
    f.pipe(point(from),point(to),.042,.042,m>0?edge:steel,4,false)
   }
  }
 }
}

function seatAndArms(f:Form,{at,seat,size}:Wing,solids:Obstacle[]){
 const point=(u:number,y:number,d:number)=>at(seat+u,y,d-.535)
 const [x,,z]=point(0,0,0),[width,depth]=size(1.716,.602)
 solids.push({x,z,width,depth,height:.924,yaw:0})
 const plank=(d:number,h:number,thickness:number,rise:number,c:number)=>{
  const [w,l]=size(1.71,thickness)
  f.block(...point(0,h,d),w,rise,l,c)
 }
 for(let i=-2;i<=2;i++)plank(i*.099,.442,.086,.054,i%2?0x915035:0x9f5f3b)
 for(let i=0;i<3;i++)plank(.194+i*.038,.574+i*.133,.051,.112,i%2?0x985839:0x87492f)
 for(const u of [-.763,.763]){
  for(const d of [-1,1]){
   f.pipe(point(u,.01,d*.224),point(u,.408,d*.143),.037,.029,iron,6)
   f.pipe(point(u,-.009,d*.224),point(u,.052,d*.224),.075,.058,iron,6)
  }
  f.line([point(u,.391,-.235),point(u,.391,.183),point(u,.918,.322)],.028,iron,6)
  f.line([point(u,.411,-.19),point(u,.611,-.176),point(u,.662,-.115),
    point(u,.668,.139),point(u,.64,.236)],.022,iron,6)
 }
}
function bin(f:Form,{at,size}:Wing,solids:Obstacle[]){
 const [x,,z]=at(start-.12,0,-.521)
 f.casting(x,z,[[-.007,.432,.409,.047],[.896,.432,.409,.047],[.983,.383,.362,.067]],0x1569ac)
 f.block(x,.991,z,.327,.018,.193,iron)
 f.block(x,.042,z,.448,.072,.425,0x252f3b)
 const panel=(y:number,w:number,h:number,c:number,d:number)=>{
  const [a,b]=size(w,.027)
  f.block(...at(start-.12,y,d),a,h,b,c)
 }
 panel(.79,.349,.181,0x15385c,-.735)
 panel(.801,.292,.093,0x9cc1cb,-.743)
 panel(.671,.218,.021,0x3479b8,-.736)
 solids.push({x,z,width:.45,depth:.43,height:1,yaw:0})
}
function waterPoint(f:Form,solids:Obstacle[]){
 const x=-189.64,z=38.57 // OSM node 12084974982
 f.casting(x,z,[[-.007,.422,.444,.046],[.103,.428,.446,.047],[.143,.36,.401,.044],
  [1.184,.36,.401,.045],[1.248,.314,.386,.052]],0x89969a)
 f.block(x+.183,.874,z,.026,.555,.331,iron)
 f.column(x+.113,z,[[.74,.134],[.808,.211],[.837,.211]],0xbecac9,12)
 f.column(x+.145,z,[[.839,.127],[.845,.127]],0x414c56,10)
 f.line([[x+.162,.962,z],[x+.276,.962,z],[x+.276,.918,z]],.024,0xd5d9cf,6)
 f.block(x+.185,1.116,z,.026,.093,.182,steel)
 solids.push({x,z,width:.62,depth:.459,height:1.25,yaw:0})
}

function tendril(f:Form,a:V,b:V,rng:()=>number,count:number){
 let last=a
 const leaf=[0x355331,0x53703a,0x708c45,0x2c5534,0x4a7136]
 for(let i=1;i<=count;i++){
  const p=add(blend(a,b,i/count),[(rng()-.5)*.19,(rng()-.36)*.206,(rng()-.5)*.19])
  f.pipe(last,p,.016,.013,0x56492d,4,false);last=p
  for(let j=0;j<6;j++){
   const t=rng()*tau,s=Math.sin(t),c=Math.cos(t),gain=.162+rng()*.213
   const stem=add(p,[c*.031,(rng()-.24)*.165,s*.031])
   const tip=add(stem,[c*gain,gain*(rng()*1.12-.98),s*gain])
   const mid=blend(stem,tip,.45),col=leaf[Math.floor(rng()*leaf.length)]
   // Two folds catch highlights from above and break up the eave silhouette.
   const v=f.vertex(stem,col,.74),w=f.vertex(add(mid,[-s*gain*.39,.011,c*gain*.39]),col)
   const end=f.vertex(tip,col,.91),e=f.vertex(add(mid,[s*gain*.39,.004,-c*gain*.39]),col,.88)
   if(gain<.307){f.tri(v,w,end);f.tri(v,end,e)}
   else{
    const ridge=f.vertex(add(mid,[0,.044,0]),col,1.12)
    f.tri(v,w,ridge);f.tri(w,end,ridge);f.tri(end,e,ridge);f.tri(e,v,ridge)
   }
  }
 }
}

function canopy(f:Form,lights:Form,vines:Form,wings:Wing[],direction:Point,rng:()=>number){
 // Keep the ridge directly over the mapped walk even with unequal wings.
 const dx=direction[0]-cx,dz=direction[1]-cz
 const ridge=(a:V,b:V):V=>{
  const [x,y,z]=blend(a,b,.5)
  const t=((x-cx)*dx+(z-cz)*dz)/(dx*dx+dz*dz)
  return [cx+t*dx,y,cz+t*dz]
 }
 const front=ridge(wings[0].at(start,4.084),wings[1].at(start,4.084))
 const rear=ridge(wings[0].at(wings[0].end,3.53),wings[1].at(wings[1].end,3.53))
 const beam=(a:V,b:V,r:number,color:number)=>f.pipe(a,b,r,r,color,5,false)
 beam(front,rear,.097,shade)
 const lamp=(p:V)=>{
  const [x,h,z]=p
  f.column(x,z,[[h-.185,.067],[h-.116,.108],[h-.055,.066]],bronze,7)
  lights.column(x,z,[[h-.239,.044],[h-.222,.067],[h-.186,.064]],0xffdca6,7)
 }
 lamp(front)
 for(const {at,end} of wings){
  const a=at(start-.086,2.88),b=at(end+.115,2.88)
  beam(a,b,.082,steel);beam(a,front,.079,edge);beam(b,rear,.078,steel)
  lamp(blend(a,front,.47))
  for(let i=1;i<12;i++){
   const k=i/12
   beam(blend(a,b,k),blend(front,rear,k),.043,shade)
  }
  for(let i=1;i<=5;i++){
   const k=i/6
   beam(add(blend(a,front,k),[0,.04,0]),add(blend(b,rear,k),[0,.04,0]),.035,steel)
  }
  const stem=at(start+.27,.02,.245),elbow=at(start+.68,1.86,.214)
  f.line([stem,at(start+.443,.84,.234),elbow,at(start+.46,2.45,.221),a],.032,0x504631,6)
  tendril(vines,elbow,a,rng,5)
  const face=(p:V):V=>[p[0]+(cx-p[0])*.016,p[1]+.085,p[2]+(cz-p[2])*.016]
  tendril(vines,face(a),face(front),rng,24)
  tendril(vines,a,b,rng,10)
  const trail=face(blend(a,front,.21+rng()*.55))
  tendril(vines,trail,add(trail,[.14,-.32-rng()*.46,.03]),rng,6)
  const corner=at(start+(end-start)*(.36+rng()*.49),2.85,.202)
  tendril(vines,corner,add(corner,[.06,-.33-rng()*.61,.05]),rng,6)
 }
 tendril(vines,front,rear,rng,10)
}

export function plazaArcades(parent:Group,metal:Form,lens:Form,colliders:Obstacle[]):void{
 const plants=new Form(),rng=random(405596066)
 for(let i=0;i<seats.length;i+=2){
  const pair=[wing(seats[i]),wing(seats[i+1])]
  for(const side of pair){
   screen(metal,side,colliders)
   seatAndArms(metal,side,colliders)
  }
  bin(metal,pair[0],colliders)
  canopy(metal,lens,plants,pair,diagonals[i/2],rng)
 }
 waterPoint(metal,colliders)
 // Reuse the park hardware and lamp draws. Only close vines need a matte
 // material. Their LOD is centred here, not at the world origin in Rua de Roma.
 const leaves=new Mesh(plants.geometry().translate(-cx,0,-cz),
  new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.92}))
 leaves.name='park · arcade vines'
 leaves.castShadow=leaves.receiveShadow=true
 const lod=new LOD()
 lod.position.set(cx,0,cz);lod.addLevel(leaves,0);lod.addLevel(new Group(),87,.09)
 parent.add(lod)
}
