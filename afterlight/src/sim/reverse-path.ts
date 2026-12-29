import type {Motor,TurnCheck} from './motor.ts'

/** Compare the rear axle arc and straight reverse at equal travel.
 * The stock controller turns about the centre (rear = 0). The tyre
 * controller rolls about the rear axle, so its nose swings further. */
export function reverseArc(m:Motor,distance:number,k:number,rear:number){
  const s=Math.sin(m.yaw),c=Math.cos(m.yaw),yaw=distance*k,half=Math.sin(yaw/2)
  const side=2*half*half/k-rear*Math.sin(yaw),along=Math.sin(yaw)/k+2*rear*half*half
  const width=m.width,depth=m.length
  return {
    straight:{x:m.x+s*distance,z:m.z+c*distance,width,depth,yaw:m.yaw},
    arc:{x:m.x+s*along+c*side,z:m.z+c*along-s*side,width,depth,yaw:m.yaw+yaw}
  }
}

/** Anticipate the corner sweep before the wheels reach full lock. A
 * single tick of angular clearance can leave the car pointing into a
 * bus with no room to straighten. The actual contact sweep still runs. */
export function reverseTurnBlocked(m:Motor,check:TurnCheck,angle:number,lock:number,base:number,rear:number){
  const target=angle*lock>0&&Math.abs(lock)>Math.abs(angle)?lock:angle
  if(!target)return false
  // Keep the first two distances fixed. At full reverse a speed-based
  // minimum can collapse both onto the end and miss a clearing nose.
  const k=Math.tan(target)/base
  const near=reverseArc(m,-.30,k,rear),mid=reverseArc(m,-.60,k,rear)
  // Look through the time needed to wind on and unwind the road wheels.
  // A fast reversing car otherwise points at the corner before the veto.
  const far=reverseArc(m,-Math.max(.80,-m.speed*(.28+.095)),k,rear)
  return !check(m,far.arc.yaw,{...far,near,mid})
}
