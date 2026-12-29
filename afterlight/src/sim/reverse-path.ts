import type {Physics} from './physics.ts'
import {clamp} from '../world/types.ts'
import {separation} from './parking-impact.ts'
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
export function reverseTurnRoom(m:Motor,check:TurnCheck|undefined,angle:number,lock:number,
    base:number,rear:number,world?:Physics,speed=m.speed){
  const target=angle*lock>0&&Math.abs(lock)>Math.abs(angle)?lock:angle
  if(!target)return 1
  // Keep the first two distances fixed. At full reverse a speed-based
  // minimum can collapse both onto the end and miss a clearing nose.
  const k=Math.tan(target)/base
  const near=reverseArc(m,-.30,k,rear),mid=reverseArc(m,-.60,k,rear)
  // Look through the time needed to wind on and unwind the road wheels.
  // A fast reversing car otherwise points at the corner before the veto.
  const distance=Math.max(.80,-m.speed*(.28+.095)),far=reverseArc(m,-distance,k,rear)
  // Even at walking pace, a splayed bay can trap the rear quarter once
  // the driver commits to the arc. Also check half a body length of
  // travel without losing the short corner samples.
  const exit=m.kind==='car'?reverseArc(m,-m.length/2,k,rear):undefined
  if(check&&!check(m,far.arc.yaw,{...far,near,mid,exit}))return 0
  if(!exit||!world?.visitSolids)return 1
  // Test fixed bays in the same pass as the short tyre clearance. A
  // blocked quarter needs a straight exit before the steering winds up.
  const reach=Math.hypot(m.width,m.length)/2+Math.max(m.length/2,distance)
  const probes=[near,mid,far,exit]
  const {arc,straight}=reverseArc(m,-Math.max(.3,-speed*.15),Math.tan(angle)/base,rear)
  let fraction=1
  world.visitSolids({x:m.x,y:m.y+.77,z:m.z},{x:reach,y:.64,z:reach},box=>{
    const floor=box.base??0
    if(!fraction||floor>=m.y+1.41||floor+(box.height??32)<=m.y+.13)return
    for(const sample of probes){
      // Resolve the first blocked section. A longer hypothetical turn
      // must not prevent the steering needed to clear a near corner.
      const gap=separation(sample.arc,box),direct=separation(sample.straight,box)
      if(direct<.025&&gap>direct+.00001)break
      if(gap<.025&&gap+.00001<direct){fraction=0;return}
    }
    const gap=separation(arc,box)
    if(gap>=.025)return
    const free=separation(straight,box)
    if(free>gap+.00001)fraction=Math.min(fraction,clamp((free-.025)/(free-gap),0,1))
  })
  return fraction
}

export function reverseTurnBlocked(m:Motor,check:TurnCheck|undefined,angle:number,lock:number,
    base:number,rear:number,world?:Physics){
  return reverseTurnRoom(m,check,angle,lock,base,rear,world)<1
}
