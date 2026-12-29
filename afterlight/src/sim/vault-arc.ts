import type {Obstacle,Vec3} from './physics.ts'

// Span of the obstacle along the actual heading, including oblique cuts
// that enter on the short side and leave through the end of a planter.
export function crossing(from:Vec3,yaw:number,b:Obstacle,entry:number,radius:number){
 const cos=Math.cos(b.yaw),sin=Math.sin(b.yaw),x=from.x-b.x,z=from.z-b.z
 const u=x*cos-z*sin,v=z*cos+x*sin
 const du=Math.sin(yaw-b.yaw),dv=Math.cos(yaw-b.yaw)
 const edge=(offset:number,dir:number,half:number)=>Math.abs(dir)<1e-8?Infinity:(Math.sign(dir)*half-offset)/dir
 const exit=Math.min(edge(u,du,b.width/2),edge(v,dv,b.depth/2))
 const span=exit-entry,top=(b.base??0)+(b.height??0)-from.y
 if(span<-.001||span>3.85||top>1.1)return
 const dist=exit+.82
 if(span<.65)return {dist}
 const margin=radius+.035
 // Enter the upper portion of the arc before the capsule reaches a face.
 const before=(offset:number,dir:number,half:number)=>Math.abs(dir)<1e-8?-Infinity:
   (-Math.sign(dir)*(half+margin)-offset)/dir
 const rise=Math.max(0,before(u,du,b.width/2),before(v,dv,b.depth/2))
 const descend=Math.min(edge(u,du,b.width/2+margin),edge(v,dv,b.depth/2+margin))
 if(descend>dist-.12)return
 return {dist,arc:{rise,descend,top}}
}
type Span={rise:number;descend:number;top:number}
export function vaultPlan(hit:{dist:number;arc?:Span},speed:number){
 if(!hit.arc)return
 const {rise,descend,top}=hit.arc,landing=hit.dist-descend
 const height=top+.145
 const launch=Math.max(.216,height*.232,rise/5.3),land=Math.max(.225,height*.232,landing/4.9)
 const cruise=Math.min(6.08,5.09+.205*speed)
 const v0=Math.min(2*rise/launch,cruise,speed)
 const v1=Math.min(2*rise/launch-v0,cruise)
 const v3=Math.min(2*landing/land,cruise,speed)
 const v2=Math.min(2*landing/land-v3,cruise)
 // Preserve forward momentum through the middle. The old single
 // cubic eased for the entire span and held the player above a hedge.
 // Integrate a short acceleration before and after constant travel.
 const ramp=Math.min(.059,(descend-rise)/cruise*.32)
 const flight=(descend-rise+ramp*(cruise-.5*(v1+v2)))/cruise
 return {rise,descend,top,height,launch,flight,land,landing,v0,v1,v2,v3,cruise,ramp,duration:launch+flight+land}
}

function progress(t:number,d:number,dt:number,from:number,to:number){
 return (t*t*(3-2*t))*d+dt*t*(1-t)*((1-t)*from-t*to)
}
export function vaultAt(a:NonNullable<ReturnType<typeof vaultPlan>>,age:number){
 if(age<a.launch){
   const t=age/a.launch
   return {distance:progress(t,a.rise,a.launch,a.v0,a.v1),lift:a.height*Math.sin(t*Math.PI/2)}
 }
 if(age<a.launch+a.flight){
   const u=age-a.launch,v=a.flight-u
   const distance=u<a.ramp?a.rise+u*(a.v1+(a.cruise-a.v1)*.5*u/a.ramp):
     v<a.ramp?a.descend-v*(a.v2+(a.cruise-a.v2)*.5*v/a.ramp):
     a.rise+u*a.cruise-(a.cruise-a.v1)*.5*a.ramp
   return {distance,lift:a.height+.205*Math.sin(Math.PI*u/a.flight)**2}
 }
 const t=Math.min(1,(age-a.launch-a.flight)/a.land)
 return {distance:a.descend+progress(t,a.landing,a.land,a.v2,a.v3),lift:a.height*Math.cos(t*Math.PI/2)}
}
