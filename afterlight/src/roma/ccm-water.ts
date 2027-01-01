import {
  AdditiveBlending,BufferGeometry,DoubleSide,StaticDrawUsage,Float32BufferAttribute,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,
  Sphere,Vector3
} from 'three'
import type {Obstacle} from '../sim/physics.ts'
import type {Tree} from './plaza-green.ts'
import {Form,random,tau} from './furnish-form.ts'
import {addXianWalk} from './xian-waterfront.ts'
import {addXianPool} from './xian-waterfront-pool.ts'
import {westRim} from './xian-waterfront-profile.ts'

/** Low jets along the west bank. The museum's sculptural installation is
 * excluded. The same nozzles drive the brass fittings and the moving water. */
function plumes(hardware:Form,spill:Form){
 const rng=random(402296681)
 const tips=Array.from({length:45},(_,i)=>{
   const z=4.65+Math.floor(i/9)*13.88+(i%9)*.91,x=westRim(z)+.52
   hardware.pipe([x-.021,-.02,z],[x,.061,z],.046,.027,0x836e4a,6)
   const center=spill.vertex([x,.004,z],0x508bff,1.68)
   for(let k=0;k<12;k++){
     const a=k*tau/12
     spill.vertex([x+.347*Math.cos(a),.004,z+.424*Math.sin(a)],0x334bff,0)
   }
   for(let k=0;k<12;k++)spill.tri(center,center+1+(k+1)%12,center+k+1)
   return {x,z,h:.62+.16*rng(),reach:1.17+.42*rng()}
 })
 const drops=Array.from({length:3600},(_,i)=>{
   const {x,z,h,reach}=tips[i%tips.length]
   const height=h*(.91+.18*rng())
   return {x,z,dx:reach+(rng()-.5)*.2,dz:(rng()-.5)*.157,fall:Math.sqrt(9.81/(8*height)),
      phase:rng(),h:height,width:.008+rng()*.014}
 })
 const g=new BufferGeometry()
 // One indexed triangular jet core and one impact ring per nozzle. Their
 // moving vertices share the droplet buffer so there is no per-frame rebuild.
 const sides=3,sections=14,rays=10,count=drops.length*3,stride=sides*(sections+1)+2*rays
 const p=new Float32BufferAttribute(new Float32Array((count+tips.length*stride)*3),3).setUsage(StaticDrawUsage)
 const indices=Array.from({length:count},(_,j)=>j)
 for(let i=0;i<tips.length;i++){
   const base=count+i*stride
   for(let j=0;j<sections;j++)for(let k=0;k<sides;k++){
     const a=base+j*sides+k,b=base+j*sides+(k+1)%sides
     indices.push(a,b,a+sides,b,b+sides,a+sides)
   }
   for(let j=0;j<rays;j++){
     const a=base+sides*(sections+1)+j*2,b=base+sides*(sections+1)+2*((j+1)%rays)
     indices.push(a,b,a+1,b,b+1,a+1)
   }
 }
 g.setIndex(indices)
 g.setAttribute('position',p)
 g.boundingSphere=new Sphere(new Vector3(154,.48,36),33)
 const m=new MeshBasicMaterial({color:0xe7f8fa,transparent:true,opacity:.68,depthWrite:false,side:DoubleSide})
 const spray=new Mesh(g,m)
 spray.name='文化廣場 · spray'
 // Every drop moves in every picture: nothing to gain from sorting them first.
 spray.userData.restless=true
 function pulse(t:number,wet:number,night:number){
   m.opacity=.61+.08*wet+.11*night
   m.color.setRGB(.81-.66*night,.93-.53*night,.97+.29*night)
   for(let i=0;i<drops.length;i++){
     const d=drops[i]
     const u=(d.phase+t*d.fall)%1
     const x=d.x+d.dx*u,z=d.z+d.dz*u
     const amount=.91+.089*Math.sin(2.6*t+d.z*.87)
     const y=.061*(1-u)+4*u*(1-u)*d.h*amount
     const w=d.width*(.68+.74*u)
     const sx=(i%2?.96:.18)*w,sz=(i%2?-.18:.96)*w
     p.setXYZ(i*3,x-sx,y,z-sz)
     p.setXYZ(i*3+1,x+sx,y,z+sz)
     const v=Math.min(1,u+.034)
     p.setXYZ(i*3+2,d.x+v*d.dx,.061*(1-v)+4*v*(1-v)*d.h*amount+w,d.z+v*d.dz)
   }
   for(let i=0;i<tips.length;i++){
     const {x,z,h,reach}=tips[i],base=count+i*stride
     const amplitude=h*(.91+.089*Math.sin(2.6*t+z*.87))
     for(let j=0;j<=sections;j++){
       const u=j/sections,px=x+u*reach,py=.061*(1-u)+4*u*(1-u)*amplitude
       const d=4*amplitude*(1-2*u)-.061,w=.0125-.006*u,k=w/Math.hypot(d,reach)
       const v=base+j*sides
       p.setXYZ(v,px-d*k,py+reach*k,z)
       p.setXYZ(v+1,px+d*k*.5,py-reach*k*.5,z+.866*w)
       p.setXYZ(v+2,px+d*k*.5,py-reach*k*.5,z-.866*w)
     }
     const progress=(t*1.71+i*.682)%1,r=.047+.182*progress,o=.013-.011*progress
     for(let j=0;j<rays;j++){
       const a=j*tau/rays,v=base+sides*(sections+1)+2*j,c=Math.cos(a),s=Math.sin(a)
       p.setXYZ(v,x+reach+r*c,.003,z+r*s)
       p.setXYZ(v+1,x+reach+(r+o)*c,.004,z+(r+o)*s)
     }
   }
   p.needsUpdate=true
 }
 return {spray,pulse}
}

export function waterCourt(parent:Group,colliders:Obstacle[],trees:Tree[],limestone:MeshStandardMaterial){
 const f=new Form(),spill=new Form()
 const paving=addXianWalk(parent,f,spill,colliders,trees,limestone)
 const pools=addXianPool(parent,f,colliders)
 const {spray,pulse}=plumes(f,spill)
 const wash=new Mesh(spill.geometry(),new MeshBasicMaterial({
   vertexColors:true,depthWrite:false,transparent:true,blending:AdditiveBlending,toneMapped:false
 }))
 wash.name='冼星海 · night spill'
 wash.visible=false
 const fixtures=new Mesh(f.geometry(),new MeshStandardMaterial({vertexColors:true,roughness:.82,side:DoubleSide}))
 fixtures.name='文化廣場 · planters'
 fixtures.castShadow=fixtures.receiveShadow=true
 parent.add(fixtures,spray,wash)
 let last=-Infinity
 return (camera:Vector3,time:number,wet:number,night:number)=>{
   const d=Math.hypot(camera.x-155,Math.max(0,Math.abs(camera.z-37)-34))
   const near=Math.hypot(camera.x-155,Math.max(0,Math.abs(camera.z-7)-83))<280
   paving(near,wet,night)
   pools(near,time,wet)
   wash.visible=night>.008&&d<144
   wash.material.opacity=night*(.29+.11*wet)
   fixtures.visible=near
   fixtures.castShadow=d<74
   fixtures.material.roughness=.82-.35*wet
   spray.visible=d<119
   if(spray.visible&&(d<45||Math.abs(time-last)>.053)){
     pulse(time,wet,night);last=time
   }
 }
}
