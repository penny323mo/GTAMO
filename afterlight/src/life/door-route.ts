import type {Vec3} from '../sim/physics.ts'
import type {ParkedVehicle} from './traffic.ts'
import {pullLocal} from '../actors/door-pull.ts'
import {driverExitPoint} from './driver-escape.ts'

type Clear=(x:number,y:number,z:number)=>boolean
type Car=ParkedVehicle&{speed:number}
export function doorPoint(car:ParkedVehicle,x:number,z:number){
  const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
  return {x:car.x+c*x+s*z,y:car.y,z:car.z-s*x+c*z}
}
export function gripPoint(car:ParkedVehicle,t:number){
  const {x,z,yaw}=pullLocal(t)
  return {...doorPoint(car,x,z),yaw:car.yaw+yaw}
}
export const gap=(a:Vec3,b:Vec3)=>Math.hypot(a.x-b.x,a.z-b.z)
export function pullSpace(car:ParkedVehicle,clear:Clear){
  const end=driverExitPoint(car)
  if(!clear(end.x,end.y,end.z))return false
  for(const t of [0,.13,.33,.5,.57,.71,.89]){
    const q=gripPoint(car,t)
    if(!clear(q.x,q.y,q.z))return false
  }
  return true
}

/** The interaction radius covers either side. Sweep an upright player around
 * the actual saloon instead of crossing the bonnet on a passenger-side stop. */
export function doorRoute(p:Vec3,car:Car,clear:Clear,reach=3.48){
  if(car.kind!=='car'||car.speed!==0||gap(p,car)>reach||Math.abs(p.y-car.y)>.16||!pullSpace(car,clear))return
  const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
  const outside=(x:number,z:number)=>Math.max(Math.abs((x-car.x)*c-(z-car.z)*s)-1.28,Math.abs((x-car.x)*s+(z-car.z)*c)-2.59)
  // A player leaning on the bonnet starts inside the margin. Only let the
  // first steps lead away from the bodywork.
  const pressed=Math.max(-.4,Math.min(0,outside(p.x,p.z)))
  const ok=(a:Vec3,b:Vec3)=>{
    const count=Math.max(1,Math.ceil(gap(a,b)/.095))
    for(let i=1;i<=count;i++){
      const x=a.x+(b.x-a.x)*i/count,z=a.z+(b.z-a.z)*i/count
      const margin=outside(x,z)
      if(margin<0&&!(a===p&&margin>=pressed-1e-6&&gap(p,{x,y:car.y,z})<.75))return false
      if(!clear(x,car.y,z))return false
    }
    return true
  }
  const start=pullLocal(0),goal=doorPoint(car,start.x,start.z)
  if(ok(p,goal))return [goal]
  const routes:Vec3[][]=[]
  for(const z of [2.82,-2.82]){
    const far=doorPoint(car,-1.47,z)
    routes.push([far,goal],[doorPoint(car,1.47,z),far,goal])
  }
  const length=(list:Vec3[])=>list.reduce((l,b,i)=>l+gap(i?list[i-1]:p,b),0)
  const safe=(r:Vec3[])=>r.every((b,i)=>ok(i?r[i-1]:p,b))
  const path=routes.sort((a,b)=>length(a)-length(b)).find(safe)
  if(!path)return
  // Round each bumper corner while retaining the same swept clearance.
  // In a narrow gap the validated, square route remains available.
  const rounded:Vec3[]=[]
  for(let i=0;i<path.length-1;i++){
    const a=i?path[i-1]:p,b=path[i],c=path[i+1]
    const span=Math.min(.57,.43*gap(a,b),.43*gap(b,c))
    if(span<.16){rounded.push(b);continue}
    for(let j=0;j<=5;j++){
      const u=j/5,incoming=span*(1-u)**2/gap(a,b),outgoing=span*u*u/gap(b,c)
      rounded.push({x:b.x+(a.x-b.x)*incoming+(c.x-b.x)*outgoing,y:b.y,
        z:b.z+(a.z-b.z)*incoming+(c.z-b.z)*outgoing})
    }
  }
  rounded.push(goal)
  return safe(rounded)?rounded:path
}
