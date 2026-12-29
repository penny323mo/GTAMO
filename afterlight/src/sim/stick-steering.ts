import type {VehicleKind} from './motor.ts'
import {approach} from './walk.ts'
import {clamp} from '../world/types.ts'

// Maximum heading rate (rad/s) and lateral acceleration (m/s²) at full
// thumb travel. The geometry still sets the turning circle when parking.
const limits={
  car:{yaw:1.05,lateral:11.4},
  bike:{yaw:1.16,lateral:12},
  bus:{yaw:.77,lateral:8.8}
}

export function stickSteering(kind:VehicleKind,wheelbase:number,maxSteer:number,speed:number,
    current:number,right:number,dt:number){
  const {yaw,lateral}=limits[kind],v=Math.abs(speed)
  // In the bicycle model yaw rate is v*tan(steer)/wheelbase. Bound both
  // that rate and its product with speed, including short-wheelbase bikes.
  const lock=Math.min(maxSteer,Math.atan2(wheelbase*yaw,v),Math.atan2(wheelbase*lateral,v*v))
  const u=clamp((Math.abs(right)-.06)/.94,0,1)
  const goal=-Math.sign(right)*u*(.45+.55*u)*lock
  const centre=lock/.095,apply=lock/.28
  // Use one wheel angle for physics, tyres and camera. Unwind the previous
  // bend before applying the opposite one, using only the time left over.
  if(current*goal<0){
    const left=dt-Math.abs(current)/centre
    return left>0?approach(0,goal,apply*left):approach(current,0,centre*dt)
  }
  return approach(current,goal,(Math.abs(goal)<Math.abs(current)?centre:apply)*dt)
}
