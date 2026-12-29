import {Vector3} from 'three'
import {intersects,type Solid} from '../render/chase.ts'
import type {Vec3} from '../sim/physics.ts'
import {clamp} from './encounter-pose-ik.ts'

// A short acceleration and deceleration with a steady middle avoids a
// speed spike just as the driver bends below the roof.
function travel(u:number){
  const t=clamp(u),r=.18
  return (t<r?t*t/(2*r):t>1-r?1-r-(1-t)**2/(2*r):t-r/2)/(1-r)
}

// A rear approach can see the handle and sill from the open side before
// easing onto the road boom. Plan both legs against the same street solids
// as DoorBoard. Leave a deliberate orbit or a crowded kerb on its own path.
export function curbView(car:Vec3&{yaw:number},side:number,eye:Vector3,aim:Vector3,
  rear:Vector3,focus:Vector3,solids:Solid[],approach:number){
  const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
  const dx=eye.x-car.x,dz=eye.z-car.z
  if(dx*s+dz*c> -1.25||side*(dx*c-dz*s)<-.15)return
  const local=(x:number,y:number,z:number)=>new Vector3(car.x+c*x*side+s*z,car.y+y,car.z-s*x*side+c*z)
  const mid=local(2.92,1.67,-1.78),door=local(1.15,.99,-.01)
  const cut=approach+.32,end=approach+1.49
  const blocked=(out:Vector3,target:Vector3)=>solids.some(b=>
    intersects(b,out,target,target.y-.1,target.y+.1,.145)||intersects(b,out,out,out.y,out.y,.2))
  const out=new Vector3(),target=new Vector3()
  // The walking lens has a smaller margin at a parking meter. Resolve
  // that difference once, before easing over the post.
  let lift=0
  out.copy(eye)
  while(blocked(out,aim)&&lift<.09){lift+=.015;out.y+=.015}
  const view=(time:number,to:Vector3,at:Vector3,out:Vector3,target:Vector3)=>{
    const a=travel(time/cut),b=travel((time-cut)/(end-cut))
    out.lerpVectors(eye,mid,a).lerp(to,b)
    out.y+=(lift+1.26*a)*(1-a)
    target.lerpVectors(aim,door,a).lerp(at,b)
  }
  for(let i=1;i<=96;i++){
    view(end*i/96,rear,focus,out,target)
    if(blocked(out,target))return
  }
  return view
}
