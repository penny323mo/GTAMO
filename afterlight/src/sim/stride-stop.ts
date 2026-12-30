import {strideBrakeFirst,strideBrakeLast,strideBrakeHz,strideBrakeContacts} from './stride-brake-path.ts'

// The capsule owns distance. Advance toward the landing from the actual
// velocity change, then let the balance recovery finish at source rate.
// No trajectory is applied to the skin or added back to Walker.
const landing=strideBrakeContacts.L[0][0]
export class StrideStop {
  age=0
  distance=0
  frame=strideBrakeFirst as number
  speed:number
  deceleration=0
  private recoveredAt?:number
  readonly entry:number
  readonly yaw:number
  constructor(entry:number,yaw:number){this.speed=this.entry=entry;this.yaw=yaw}
  step(dt:number,speed:number){
    this.age+=dt
    this.distance+=speed*dt
    this.deceleration=(this.speed-speed)/dt
    this.speed=speed
    const load=1-Math.min(1,speed/this.entry)
    if(speed<.01)this.recoveredAt??=this.age
    const caught=this.recoveredAt
    const position=caught===undefined?
      strideBrakeFirst+(landing-strideBrakeFirst)*(.6*load+.4*Math.min(1,this.age/.176)):
      landing+(this.age-caught)*strideBrakeHz
    this.frame=Math.max(this.frame,Math.min(strideBrakeLast,position))
    return position<=strideBrakeLast+1e-6
  }
  get frontTouch(){return this.frame>=strideBrakeContacts.R[0][0]||this.age>=.05-1e-6}
  get caught(){return this.frame>=landing}
  // The leading toe only brushes the road on the recording. With
  // less distance left, let it roll on until the catch shoe lands.
  approach(departed:number){return this.caught?1:Math.min(1,(this.age-departed)/Math.max(.1,.18-departed))}
  get phase(){return (this.frame-strideBrakeFirst)/(strideBrakeLast-strideBrakeFirst)}
  support(side:'L'|'R'){
    return strideBrakeContacts[side].some(([start,end])=>this.frame>=start&&this.frame<=end)
  }
}
