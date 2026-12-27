import {DoubleSide,Group,Mesh,MeshStandardMaterial} from 'three'
import type {Obstacle} from '../sim/physics.ts'
import {Form,random,tau,type V} from './furnish-form.ts'
import {groundUV} from './plaza-stone.ts'
import {bridgeAxis,bridgeTop,eastEnd,eastRim,halfWalk,westEnd,westRim} from './xian-waterfront-profile.ts'
import {tileMap} from './xian-waterfront-materials.ts'

const steel=0x5c696a
function footbridge(f:Form,iron:Form,colliders:Obstacle[]){
 const n=24,step=(eastEnd-westEnd)/n
 const at=(i:number,q:number,h=0):V=>{
   const x=westEnd+i*step
   return [x,bridgeTop(x)+h,bridgeAxis(x)+q]
 }
 for(let i=0;i<n;i++){
   const shade=i%4===2?0xc1b69e:0xd5cab6
   f.quad(at(i,-halfWalk),at(i,halfWalk),at(i+1,halfWalk),at(i+1,-halfWalk),shade)
   for(const side of [-halfWalk,halfWalk]){
     const a=side-Math.sign(side)*.115
     f.quad(at(i,side,-.17),at(i,side),at(i+1,side),at(i+1,side,-.17),0x82786d)
     f.quad(at(i,a,.002),at(i,side,.002),at(i+1,side,.002),at(i+1,a,.002),0x8b8478)
     if(i%4===0){
       for(const y of [.34,.69,1.02]){
         const r=y===1.02?.033:.019
         iron.pipe(at(i,side,y),at(i+4,side,y),r,r,steel,8,false)
       }
     }
   }
 }
 for(const side of [-halfWalk,halfWalk]){
   for(let i=0;i<=n;i+=4){
     iron.pipe(at(i,side),at(i,side,1.02),.036,.03,steel,8,false)
     iron.pipe(at(i,side),at(i,side,.095),.072,.056,0x3b4144,8)
   }
   const [x,,z]=at(n/2,side)
   colliders.push({x,z,width:eastEnd-westEnd,depth:.095,height:1.12,yaw:Math.atan2(.05,6.75)})
 }
}

// The west lip follows the mapped oblique shoreline. Only the two deck
// openings interrupt it. Thin joints divide the stone cap every metre.
function coping(f:Form,colliders:Obstacle[],rim:(z:number)=>number,z0:number,z1:number){
 const n=Math.ceil(z1-z0)
 const at=(i:number,d:number,y:number):V=>{
   const z=z0+(z1-z0)*i/n
   return [rim(z)+d,y,z]
 }
 for(const end of [0,n]){
    f.quad(at(end,-.14,-.08),at(end,-.14,.227),at(end,.14,.227),at(end,.14,-.08),0x978575)
    f.quad(at(end,-.16,.227),at(end,-.16,.271),at(end,.16,.271),at(end,.16,.227),0xbfae96)
 }
 const a=rim(z0),b=rim(z1)
 colliders.push({x:(a+b)*.5,z:(z0+z1)*.5,width:.26,depth:Math.hypot(z1-z0,b-a),height:.29,yaw:Math.atan2(b-a,z1-z0)})
 for(let i=0;i<n;i++){
   f.quad(at(i+.989,-.16,.271),at(i+1,-.16,.271),at(i+1,.16,.271),at(i+.989,.16,.271),0x81776a)
   f.quad(at(i,-.16,.271),at(i+.989,-.16,.271),at(i+.989,.16,.271),at(i,.16,.271),i%3?0xc4b59d:0xb4a890)
   for(const d of [-.14,.14]){
     f.quad(at(i,d,-.08),at(i,d,.206),at(i+1,d,.206),at(i+1,d,-.08),i%4?0x988671:0xa38e77)
     f.quad(at(i,d,.206),at(i,d,.227),at(i+1,d,.227),at(i+1,d,.206),0x615445)
     const edge=d/.14*.16
     f.quad(at(i,edge,.227),at(i,edge,.271),at(i+1,edge,.271),at(i+1,edge,.227),0xbfae96)
   }
 }
}
function ripples(){
 const n=256,pixels=new Uint8Array(n*n*4),rng=random(402296680)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const a=tau*i/n,b=tau*j/n,o=(i+n*j)*4
   const u=Math.sin(3*a+9*b+.74*Math.cos(5*a+3*b))
   const v=Math.sin(14*a-7*b+.49*Math.sin(11*b-a))
   const w=Math.sin(3*a-b+u*.58)
   const light=11*u+7*v+13*w+27*Math.max(0,.42*u+.58*v)**7+(rng()-.5)*11
   pixels[o]=71+.71*light;pixels[o+1]=107+light;pixels[o+2]=104+light;pixels[o+3]=255
 }
 return tileMap(pixels,n,4.23,6.7)
}
function fill(pool:Form,z0:number,z1:number){
 // Vertex colour darkens the submerged ledge under each lip. The top stays
 // above the common harbour renderer and below all bridge and coping faces.
 const stops=[0,.064,.19,.55,.87,.95,1],gain=[.38,.71,1,1.05,.93,.65,.38]
 const row=(z:number)=>stops.map((t,i)=>pool.vertex([westRim(z)+(eastRim(z)-westRim(z))*t,-.004,z],0xffffff,gain[i]))
 const a=row(z0),b=row(z1)
 for(let i=1;i<a.length;i++){
   pool.tri(a[i-1],b[i-1],b[i]);pool.tri(a[i-1],b[i],a[i])
 }
}
export function addXianPool(root:Group,fixtures:Form,colliders:Obstacle[]){
 const deck=new Form(),pool=new Form()
 footbridge(deck,fixtures,colliders)
 for(const rim of [eastRim,westRim]){
   coping(fixtures,colliders,rim,-75.06,-3.8)
   const z=bridgeAxis(rim(73.59))
   coping(fixtures,colliders,rim,1.88,z-halfWalk)
   coping(fixtures,colliders,rim,z+halfWalk,rim===westRim?88.18:77.15)
 }
 fill(pool,-75.06,-3.8)
 fill(pool,1.88,77.15)
 // At the museum's southeast corner the pool bends sharply around the hall.
 // Keep the concave shoreline intact rather than flooding the adjacent path.
 const a:V=[westRim(77.15),-.004,77.15],b:V=[158.91,-.004,77.15],c:V=[198.66,-.004,83.76]
 const d:V=[198.23,-.004,88.19],e:V=[152.73,-.004,88.18]
 pool.quad(a,e,d,b,0xffffff)
 pool.tri(pool.vertex(b,0xffffff),pool.vertex(d,0xffffff),pool.vertex(c,0xffffff))
 const map=ripples()
 const water=new Mesh(groundUV(pool.geometry()),new MeshStandardMaterial({
   map,bumpMap:map,bumpScale:.029,roughness:.25,metalness:.19,vertexColors:true,side:DoubleSide
 }))
 const bridge=new Mesh(deck.geometry(),new MeshStandardMaterial({roughness:.77,vertexColors:true,side:DoubleSide}))
 water.name='冼星海 · reflection pools';bridge.name='冼星海 · 417921689'
 water.receiveShadow=bridge.receiveShadow=bridge.castShadow=true
 root.add(water,bridge)
 return (near:boolean,t:number,wet:number)=>{
   bridge.visible=water.visible=near
   if(!near)return
   map.offset.set((.031*t)%1,(.019*t)%1)
   water.material.roughness=.25-.075*wet
   bridge.material.roughness=.77-.44*wet
 }
}
