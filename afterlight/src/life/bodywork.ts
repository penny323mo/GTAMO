import type {VehicleKind} from '../actors/index.ts'
import type {Position} from '../world/types.ts'
import {vehicleFootprint,type VehicleFit} from './traffic.ts'

type Vehicle=Position&VehicleFit&{y:number;yaw:number;kind?:VehicleKind}
/** Whether somebody standing here is inside a vehicle's body, and the shortest
 * way out of it. Vehicles are not part of the street's fixed solids. */
export function insideVehicle(at:Position&{y:number},cars:Iterable<Vehicle>,room=.2){
  let out:{x:number;z:number;depth:number}|undefined
  for(const v of cars){
    const dx=at.x-v.x,dz=at.z-v.z
    if(Math.abs(dx)>7||Math.abs(dz)>7||Math.abs(at.y-v.y)>1.2)continue
    const body=vehicleFootprint(v),s=Math.sin(v.yaw),k=Math.cos(v.yaw)
    const along=dx*s+dz*k,side=dx*k-dz*s
    const f=body.half+room-Math.abs(along),w=body.side+room-Math.abs(side),depth=Math.min(f,w)
    if(depth<=0||out&&out.depth>=depth)continue
    const g=(w<=f?side:along)>=0?1:-1
    out=w<=f?{x:k*g,z:-s*g,depth}:{x:s*g,z:k*g,depth}
  }
  return out
}
