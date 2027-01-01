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
 if(span<-.001||span>3.85||top>(b.rail?1.25:1.1))return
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
export function vaultPlan(hit:{dist:number;arc?:Span},speed:number,strideVault=false){
 if(!hit.arc)return
 if(strideVault&&hit.arc.descend-hit.arc.rise>=2.8)return runningCrossing(hit.dist,hit.arc,speed)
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

// Fit two loaded running steps into the usable portion of a broad deck.
const pushTime=.09
function runningCrossing(dist:number,arc:Span,speed:number){
 const {top}=arc
 // The rounded ends of the capsule can rise and fall through part of
 // the inflated margin. Keep the original limits for the feet. A toe at
 // the near face gets no run-in, and a diagonal cut has less run-out.
 const rise=arc.rise+.132*Math.min(1,Math.max(0,(arc.rise-.21)/.32))
 const descend=arc.descend-Math.min(.245,dist-arc.descend),landing=dist-descend
 const height=top+.079,cruise=Math.min(6.06,5.62+.11*speed)
 const v0=Math.min(speed,cruise),v3=Math.min(speed,4.38)
 // Reach a steady pace after 90 ms. Integrating the launch and the
 // reversed landing separately avoids braking to a stop at the far lip.
 // The vertical sine reaches at most pi/(2*.232) m/s.
 const launch=Math.max(.188,height*.232,(rise-.5*pushTime*v0)/cruise+.5*pushTime)
 const land=Math.max(.188,height*.232,(landing-.5*pushTime*v3)/cruise+.5*pushTime)
 const start=Math.min(v0,2*rise/launch),end=Math.min(v3,1.2*landing/land)
 const v1=(rise-.5*pushTime*start)/(launch-.5*pushTime)
 const v2=(landing-.5*pushTime*end)/(land-.5*pushTime)
 const ramp=.072,flight=(descend-rise+ramp*(cruise-.5*(v1+v2)))/cruise
 return {rise,descend,top,height,launch,flight,land,landing,v0:start,v1,v2,v3:end,cruise,ramp,
  duration:launch+flight+land,stride:arc}
}

function impulse(time:number,from:number,to:number){
 const dt=Math.min(time,pushTime)
 return dt*(from+(to-from)*dt/(2*pushTime))+(time-dt)*to
}

function progress(t:number,d:number,dt:number,from:number,to:number){
 return (t*t*(3-2*t))*d+dt*t*(1-t)*((1-t)*from-t*to)
}
export function vaultAt(a:NonNullable<ReturnType<typeof vaultPlan>>,age:number){
 if(age<a.launch){
   const t=age/a.launch
   const distance='stride'in a?impulse(age,a.v0,a.v1):progress(t,a.rise,a.launch,a.v0,a.v1)
   return {distance,lift:a.height*Math.sin(t*Math.PI/2)}
 }
 if(age<a.launch+a.flight){
   const u=age-a.launch,v=a.flight-u
   const distance=u<a.ramp?a.rise+u*(a.v1+(a.cruise-a.v1)*.5*u/a.ramp):
     v<a.ramp?a.descend-v*(a.v2+(a.cruise-a.v2)*.5*v/a.ramp):
     a.rise+u*a.cruise-(a.cruise-a.v1)*.5*a.ramp
   if('stride'in a){
    const d=distance-(a.rise+a.descend)*.5
    return {distance,lift:a.height+.068*Math.cos(Math.PI*d/(a.descend-a.rise))**2}
   }
   return {distance,lift:a.height+.205*Math.sin(Math.PI*u/a.flight)**2}
 }
 const t=Math.min(1,(age-a.launch-a.flight)/a.land)
 const distance='stride'in a?a.descend+a.landing-impulse((1-t)*a.land,a.v3,a.v2):
   a.descend+progress(t,a.landing,a.land,a.v2,a.v3)
 return {distance,lift:a.height*Math.cos(t*Math.PI/2)}
}
