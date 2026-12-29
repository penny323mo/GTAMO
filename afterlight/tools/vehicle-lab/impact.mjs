import {car,clamp,project,resolve} from './common.mjs'

// Local X is left, local Z is forward. The contact normal points from B into A.
function extent(b,nx,nz){
 const c=Math.cos(b.yaw),s=Math.sin(b.yaw)
 return (Math.abs(nx*c-nz*s)*(b.width??car.width)+Math.abs(nx*s+nz*c)*(b.depth??car.length))/2
}
function support(b,nx,nz){
 const c=Math.cos(b.yaw),s=Math.sin(b.yaw)
 const side=nx*c-nz*s,front=nx*s+nz*c
 const u=Math.abs(side)<1e-6?0:Math.sign(side)*car.width/2
 const v=Math.abs(front)<1e-6?0:Math.sign(front)*car.length/2
 return {x:u*c+v*s,z:v*c-u*s}
}
function normal(a,b,allowance){
 const x=a.x-b.x,z=a.z-b.z
 let best=Infinity,nx=0,nz=0
 for(const yaw of [a.yaw,b.yaw]){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  for(const [u,v] of [[c,-s],[s,c]]){
   const projection=x*u+z*v
   const depth=extent(a,u,v)+extent(b,u,v)-Math.abs(projection)
   if(depth< -allowance)return
   if(depth<best){
    const sign=projection<0?-1:1
    best=depth;nx=u*sign;nz=v*sign
   }
  }
 }
 return {nx,nz,depth:best}
}
// Discrete OBB impulse for the isolated comparisons. A peer is free to translate
// and rotate. A wall has zero inverse mass. No scripted speed or reset on hit.
export function impact(a,b,fixed=false,allowance=0){
 const hit=normal(a,b,allowance)
 if(!hit)return
 const {nx,nz,depth}=hit,inv=1/car.mass,invYaw=1/car.inertia
 const va=project(a),vb=fixed?{x:0,z:0}:project(b)
 const ra=support(a,-nx,-nz)
 // Clamp the contact along the finite face of the other vehicle.
 if(!fixed){
  const q=support(b,nx,nz)
  const offset=(b.x+q.x-a.x-ra.x)*nz-(b.z+q.z-a.z-ra.z)*nx
  const shift=clamp(offset*.5,-car.width/2,car.width/2)
  ra.x+=shift*nz;ra.z-=shift*nx
 }
 const rb={x:a.x+ra.x-b.x,z:a.z+ra.z-b.z}
 function solve(x,z,scale,limit){
  const ha=x*ra.z-z*ra.x,hb=fixed?0:x*rb.z-z*rb.x
  const closing=(va.x-vb.x)*x+(va.z-vb.z)*z+a.r*ha-(fixed?0:b.r*hb)
  const j=clamp(-scale*closing/((fixed?1:2)*inv+invYaw*(ha*ha+hb*hb)),limit===Infinity?0:-limit,limit)
  va.x+=x*j*inv;va.z+=z*j*inv;a.r+=j*ha*invYaw
  if(!fixed){vb.x-=x*j*inv;vb.z-=z*j*inv;b.r-=j*hb*invYaw}
  return j
 }
 const j=solve(nx,nz,1.1,Infinity)
 if(j>0){
  solve(nz,-nx,1,.28*j)
  resolve(a,va.x,va.z)
  if(!fixed)resolve(b,vb.x,vb.z)
  a.contact=true;a.normalImpulse+=j
 }
 const push=Math.max(0,depth+.0001)*(fixed?1:.5)
 a.x+=nx*push;a.z+=nz*push
 if(!fixed){b.x-=nx*push;b.z-=nz*push}
}
