import {strideBrakeFirst,strideBrakeLast,strideBrakeHz,strideBrakeContacts,strideBrakePath,strideBrakeEntrySpeed} from './stride-brake-path.ts'

// The capsule owns distance. Advance toward the landing from the actual
// velocity change, then let the balance recovery finish at source rate.
// No trajectory is applied to the skin or added back to Walker.
const landing=strideBrakeContacts.L[0][0]
const seconds=(strideBrakeLast-strideBrakeFirst)/strideBrakeHz
/** Metres the recorded body needs to stop from its own entry speed. */
export const strideBrakeExtent=strideBrakePath[strideBrakePath.length-1]*.001
// Marker noise in the hips becomes jolts of several g once it drives the
// body. Average the speed over 1/12 s; the distance and duration stay.
const path=(()=>{
  const n=strideBrakePath.length-1,step=(i:number)=>{const k=Math.max(0,Math.min(n-1,i));return strideBrakePath[k+1]-strideBrakePath[k]}
  const out=[0]
  for(let i=0;i<n;i++){let sum=0;for(let j=-5;j<=5;j++)sum+=step(i+j);out.push(out[i]+sum/11)}
  const fit=strideBrakePath[n]/out[n]*.001
  return out.map(v=>v*fit)
})()
function travelled(age:number){
  const at=Math.max(0,Math.min(age/seconds,1))*(path.length-1),i=Math.min(path.length-2,Math.floor(at))
  return path[i]+(path[i+1]-path[i])*(at-i)
}
export class StrideStop {
  age=0
  distance=0
  frame=strideBrakeFirst as number
  speed:number
  deceleration=0
  private recoveredAt?:number
  readonly entry:number
  readonly yaw:number
  /** The body covers the recorded distance, so pose and road share one clock. */
  readonly recorded:boolean
  constructor(entry:number,yaw:number,recorded=false){this.speed=this.entry=entry;this.yaw=yaw;this.recorded=recorded}
  /** Speed for the coming tick on the recorded path. */
  request(dt:number){
    return (travelled(this.age+dt)-travelled(this.age))/dt*this.entry/strideBrakeEntrySpeed
  }
  step(dt:number,speed:number){
    this.age+=dt
    this.distance+=speed*dt
    this.deceleration=(this.speed-speed)/dt
    this.speed=speed
    const load=1-Math.min(1,speed/this.entry)
    if(speed<.01)this.recoveredAt??=this.age
    if(this.recorded){
      this.frame=Math.min(strideBrakeLast,strideBrakeFirst+this.age*strideBrakeHz)
      return this.age<seconds-1e-6
    }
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
  approach(departed:number){return this.caught?1:Math.min(1,(this.age-departed)/Math.max(.1,(this.recorded?(landing-strideBrakeFirst)/strideBrakeHz:.18)-departed))}
  get phase(){return (this.frame-strideBrakeFirst)/(strideBrakeLast-strideBrakeFirst)}
  support(side:'L'|'R'){
    return strideBrakeContacts[side].some(([start,end])=>this.frame>=start&&this.frame<=end)
  }
}
