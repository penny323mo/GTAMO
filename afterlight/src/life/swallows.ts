import type {Vec3} from '../sim/physics.ts'
import {vehicleFootprint} from './traffic.ts'

const tall={car:1.55,bike:1.75,bus:3.25}
/** Whether the lens is inside a vehicle, or within `pad` of its skin. */
export function swallows(c:Vec3&{yaw:number;kind:keyof typeof tall},eye:Vec3,pad:number){
  const x=eye.x-c.x,z=eye.z-c.z,s=Math.sin(c.yaw),k=Math.cos(c.yaw),{side,half}=vehicleFootprint(c)
  return eye.y<c.y+tall[c.kind]+pad&&eye.y>c.y-pad&&Math.abs(x*k-z*s)<side+pad&&Math.abs(x*s+z*k)<half+pad
}
