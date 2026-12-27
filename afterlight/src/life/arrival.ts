import type {Physics,Vec3} from '../sim/physics.ts'
import type {View} from '../world/stream.ts'
import {surface} from '../world/street.ts'
import {walkFloor,type Walk} from '../world/walks.ts'
import type {StreetObstacle} from './traffic.ts'

// Largest supported look has a 0.393 m radius, plus the controller skin.
const clearance=.42

// Account for the arriving player's capsule when planning fresh pedestrian
// paths. This is not a Rapier collider and does not displace existing cars.
export function arrivalFixtures(stop:Pick<Walk,'point'>|undefined,fixtures:readonly StreetObstacle[]){
  if(!stop)return fixtures
  const [x,z]=stop.point
  return [...fixtures,{x,z,width:2*clearance,depth:2*clearance,yaw:0,height:1.98}]
}

type TrafficClear=(x:number,y:number,z:number)=>boolean
const directions=[0,8,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6,7,-7]

/** Home may leave a vehicle parked across the canonical start. Read the
 * new district's collision scene and traffic after detaching the driver. */
export function resolveArrival(stop:Pick<Walk,'point'|'yaw'>,view:Pick<View,'district'|'altitude'>,
    physics:Pick<Physics,'isClear'|'sight'>,trafficClear:TrafficClear,parked:readonly StreetObstacle[]=[]):Vec3|undefined{
  const [x,z]=stop.point,{district,altitude}=view
  const ground=surface(district,altitude,x,z,0),y=walkFloor(x,z)??ground.y
  if(ground.kind==='sea'||!Number.isFinite(x+y+z+stop.yaw))return
  const free=(u:number,h:number,w:number)=>physics.isClear(u,h,w,clearance)&&trafficClear(u,h,w)
  if(free(x,y,z))return {x,y,z}
  function level(u:number,w:number){
    const floor=surface(district,altitude,u,w,y),h=walkFloor(u,w)??floor.y
    if(floor.kind!=='sea'&&Math.abs(h-y)<=.14)return h
  }
  // Cast back towards the stop, not out of a vehicle's solid body. Only
  // allow a hit on the parked vehicle that already occupies the stop.
  function inside(b:StreetObstacle,u:number,w:number,pad:number){
    const c=Math.cos(b.yaw),s=Math.sin(b.yaw),i=u-b.x,j=w-b.z
    return Math.abs(i*c-j*s)<=b.width/2+pad&&Math.abs(i*s+j*c)<=b.depth/2+pad
  }
  const covering=parked.filter(b=>(b.height??0)>0&&Math.abs((b.base??0)-y)<.65&&inside(b,x,z,clearance))
  function connected(u:number,w:number,dx:number,dz:number,d:number){
    for(const h of [.48,1.12]){
      const t=physics.sight({x:u,y:y+h,z:w},{x,y:y+h,z})
      if(t<d-.005&&!covering.some(b=>inside(b,u-t*dx,w-t*dz,.005)))return false
    }
    for(let t=.4;t<d;t+=.4)if(level(x+t*dx,z+t*dz)===undefined)return false
    return true
  }
  for(const distance of [.85,1.5,2.2,2.9,3.6,4.4,5.2,6])for(const i of directions){
    const a=stop.yaw+i*Math.PI/8,dx=Math.sin(a),dz=Math.cos(a)
    const u=x+distance*dx,w=z+distance*dz,h=level(u,w)
    if(h===undefined||!free(u,h,w)||!connected(u,w,dx,dz,distance))continue
    // Leave at least one unobstructed first step out of a narrow gap.
    for(let j=0;j<4;j++){
      const b=a+j*Math.PI/2,p=u+.6*Math.sin(b),q=w+.6*Math.cos(b),k=level(p,q)
      if(k!==undefined&&Math.abs(h-k)<=.14&&free(p,k,q))return {x:u,y:h,z:w}
    }
  }
}
