import {Quaternion,Vector3} from 'three'
import {Arm,Chain,clamp,smooth,type Body} from './encounter-pose-ik.ts'
import {seatMotion,curbWrist} from './seat-motion.ts'
import {pullLocal} from './door-pull.ts'
import {mounts} from './mounts.ts'

type Mark={x:number;y:number;z:number;yaw:number}
const up=new Vector3(0,1,0),driver=pullLocal(1),seat=mounts.car.seat
const passenger={x:-driver.x,z:driver.z,yaw:-driver.yaw}
const handleSide=(p:Mark)=>p.x>0?passenger:driver
export const bayDuration=(side:number)=>side>0?2.16:1.49
const wrap=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n))
export function runUp(p:Mark){
  const home=handleSide(p)
  return Math.max(.54,Math.hypot(p.x-home.x,p.z-home.z)/1.65,Math.abs(wrap(home.yaw-p.yaw))*.205)
}
export const bayOpening=(elapsed:number,approach:number)=>
  smooth(approach+.025,approach+.355,elapsed)*(1-smooth(approach+1.16,approach+1.477,elapsed))

// Capture the last drawn skeleton before it gets reset into the car. The
// moving body is parented to the real seat runners, not the vehicle centre.
// Walk the measured gap to the selected handle with alternating foot plants.
export function curbEntry(body:Body,from:Mark,motor:{steer?:number}){
  const {root,joints}=body,hip=joints.pelvis!,frame=hip.parent!,size=root.scale.y
  const runner=root.parent!.position.clone()
  const offset=runner.clone().sub(new Vector3(...seat))
  const capture=()=>Object.values(joints).map(b=>({b,p:b.position.clone(),q:b.quaternion.clone()}))
  const standing=capture(),fitted=capture()
  let fittedAt=-1
  const home=handleSide(from),mirror=from.x>0?-1:1
  const sit=seatMotion(body,{...home,y:0,runnerY:runner.y},motor)
  const align=curbWrist(body,mirror===1)
  const arms=[new Arm(body,frame,'L'),new Arm(body,frame,'R')]
  const hand=arms[mirror===1?1:0],wheelAxis=new Vector3(0,0,1)
  const column=root.parent!.parent?.getObjectByName('driver-control')
  const centre=column?.position.clone().sub(runner).divideScalar(size)
  const legs=(['L','R'] as const).map(side=>{
    const leg=new Chain(frame,joints['thigh.'+side as 'thigh.L'|'thigh.R']!,
      joints['knee.'+side as 'knee.L'|'knee.R']!,joints['foot.'+side as 'foot.L'|'foot.R']!)
    leg.capture()
    return {leg,foot:leg.point.clone().multiplyScalar(size),turn:leg.rotation.clone(),sign:side==='L'?1:-1}
  })
  const approach=runUp(from),duration=approach+bayDuration(from.x)
  const strides=approach>.78?4:2
  const start=new Vector3(from.x,from.y,from.z),goal=new Vector3(home.x,0,home.z)
  const spin=wrap(home.yaw-from.yaw)
  const here=new Vector3(),target=new Vector3(),base=new Vector3(),pole=new Vector3(),yawQ=new Quaternion()
  const wrist=new Vector3(),orientation=new Quaternion(),handle=new Vector3(-.91*mirror,.845,.149)
  const hinge=new Vector3(-.863*mirror,.69,1.04)
  return (progress:number)=>{
    const elapsed=progress*duration,t=clamp(elapsed/approach),u=Math.max(0,(elapsed-approach-.33)/1.16)
    // The road saloon and a kerb car have different seat runners and columns.
    // Return both approaches to the live drive pose, including the articulated
    // rim. A snapshot taken at the handle would freeze the passenger's hands.
    const seated=mirror<0?smooth(1.18,1.52,u):smooth(.67,.98,u)
    if(seated&&(seated===1||u!==fittedAt)){
      yawQ.setFromAxisAngle(wheelAxis,mounts.car.ratio*clamp(motor.steer??0,-.67,.67))
      if(centre)for(const arm of arms){
        target.set(arm.s*.168/size,0,0).applyQuaternion(yawQ)
        target.add(centre)
        arm.reach(target,-.073,.86,.26,0,yawQ)
      }
      if(seated===1){root.position.set(0,0,0);root.rotation.set(0,0,0);return}
      fittedAt=u
      for(const {b,p,q} of fitted){p.copy(b.position);q.copy(b.quaternion)}
    }
    for(const {b,p,q} of standing){b.position.copy(p);b.quaternion.copy(q)}
    let yaw=from.yaw+spin*smooth(0,1,t)
    if(u>0){
      sit(u)
      root.position.addScaledVector(offset,smooth(.15,.75,u)-1)
      here.copy(root.position).add(runner)
      yaw=root.rotation.y
      align(smooth(.07,.25,u)*(1-smooth(.69,.88,u)))
      if(seated){
        root.position.multiplyScalar(1-seated)
        for(const {b,p,q} of fitted){
          b.position.lerp(p,seated);b.quaternion.slerp(q,seated)
        }
      }
    }else{
      const phase=t*strides,shift=smooth(0,1,t)
      here.lerpVectors(start,goal,shift)
      const follow=Math.sin(Math.PI*phase)*Math.sin(t*Math.PI)
      const weight=.022*follow
      here.x+=Math.cos(yaw)*weight;here.z-=Math.sin(yaw)*weight
      root.rotation.set(0,yaw,0)
      root.position.copy(here).sub(runner)
      hip.position.y-=.026*follow*follow/size
      joints.spine!.rotation.y+=.12*follow
      joints.spine!.rotation.x+=.115*smooth(.44,.98,t)
      for(const {leg,foot,turn,sign} of legs){
        // Foot keys are in car space. Interpolate only the swinging leg.
        const first=sign===1?0:1
        const step=Math.max(first,Math.min(strides-2+first,first+2*Math.floor((phase-first)/2)))
        const v=clamp(phase-step)
        const a=smooth(0,1,step===first?0:(step-.5)/strides)
        const b=smooth(0,1,step>=strides-2?1:(step+1.5)/strides)
        const s=a+(b-a)*smooth(0,1,v)
        const toe=from.yaw+spin*s
        target.copy(foot).applyAxisAngle(up,toe).add(base.lerpVectors(start,goal,s)).sub(here)
        target.y+=.084*Math.sin(v*Math.PI)**2
        target.applyAxisAngle(up,-yaw).divideScalar(size)
        yawQ.setFromAxisAngle(up,toe-yaw).multiply(turn)
        leg.solve(target,yawQ,pole.set(sign*.12,.08,1))
      }
      const release=1-smooth(0,.12,t)+smooth(.91,1,t)
      if(release)for(const {b,p,q} of standing){b.position.lerp(p,release);b.quaternion.slerp(q,release)}
    }
    const lean=smooth(approach-.325,approach,elapsed)*(1-smooth(approach+.038,approach+.245,elapsed))
    if(lean){
      for(const {leg} of legs)leg.capture()
      hip.position.z+=.14*lean/size
      hip.position.y-=(.091+.24*(size-1))*lean/size
      joints.spine!.rotation.x+=.56*lean
      joints.chest!.rotation.y+=.41*lean*mirror
      joints.head!.rotation.x-=.24*lean
      for(const {leg,sign} of legs)leg.solve(leg.point,leg.rotation,pole.set(sign*.12,.08,1))
    }
    // Track the same rotating handle as the clipped metal/glass leaf.
    const hold=smooth(approach-.29,approach+.012,elapsed)*(1-smooth(approach+.244,approach+.421,elapsed))
    if(hold){
      const angle=bayOpening(elapsed,approach)*1.052*mirror
      // Let the wrist pass behind the free edge as the hinge comes round.
      const edge=smooth(.055,.252,elapsed-approach)
      handle.x=-mirror*(.916+.075*size+.112*edge);handle.z=.149-.231*edge
      hand.chain.capture()
      wrist.copy(hand.chain.point);orientation.copy(hand.chain.rotation)
      target.copy(handle).sub(hinge).applyAxisAngle(up,angle).add(hinge).sub(here)
      target.applyAxisAngle(up,-yaw).divideScalar(size)
      hand.reach(target,-.11,.79,.41,.16*mirror,yawQ.setFromAxisAngle(up,angle-yaw))
      hand.chain.capture()
      wrist.lerp(hand.chain.point,hold);orientation.slerp(hand.chain.rotation,hold)
      hand.chain.solve(wrist,orientation,pole.set(-.5*mirror,-.9,.03))
    }
  }
}
