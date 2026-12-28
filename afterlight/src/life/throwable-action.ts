import {Quaternion,Vector3} from 'three'
import {THROW_DURATION,THROW_RELEASE,carryPoint,liftAround,scoop,type EncounterCarry} from '../actors/encounter-pose-carry.ts'
import type {createEncounterPose} from '../actors/encounter-pose.ts'
import {smooth} from '../actors/encounter-pose-ik.ts'
import type {createThrowables,ThrowPlayer,ThrowTarget} from './throwable-street.ts'
type Street=ReturnType<typeof createThrowables>
type Overlay=ReturnType<typeof createEncounterPose>
const hz=120,tick=1/hz,end=Math.round(THROW_DURATION*hz),letGo=Math.round(end*THROW_RELEASE)
const angle=(v:number)=>Math.atan2(Math.sin(v),Math.cos(v))

/** Own the pickup and release clock in the simulation. Drawing consumes carry
 * and yaw without writing physics, even when a draw skips the release tick. */
export function createThrowableAction(props:Street,overlay:Overlay){
  const scale=new Vector3(),home=new Vector3(),goal=new Vector3(),pivot=new Vector3()
  const lift={from:new Quaternion(),amount:0}
  const resting=new Quaternion(),up=new Vector3(0,1,0)
  const frame={x:0,y:0,z:0,yaw:0,speed:0,gripYaw:0}
  const reach={phase:0,distance:0,direct:false}
  let pickupAge=0,throwAge=-1,remaining=0,from=0,heading=0,pitch=0,aim=0,turnFrom=0,pivotWeight=0
  let carry:EncounterCarry|undefined,yaw:number|undefined
  const nearest=(p:ThrowPlayer)=>props.reachable(p)
  function pickup(p:ThrowPlayer){
    if(carry||!props.pickup(p,true))return false
    const held=props.held!
    home.copy(held.position);resting.copy(held.mesh.quaternion);lift.amount=0
    pickupAge=0;reach.direct=false;reach.phase=0;reach.distance=Math.hypot(home.x-p.x,home.z-p.z)
    heading=reach.distance>.01?Math.atan2(home.x-p.x,home.z-p.z):p.yaw
    yaw=from=p.yaw
    carry={kind:held.kind,centre:held.position,pickup:reach}
    if(held.kind!=='can'){
      // Choose the nearest pair once. Never spin the bin by half a turn
      // through the player's wrists just because we approached its back.
      const right=goal.set(1,0,0).applyQuaternion(resting)
      const side=right.x*Math.cos(heading)-right.z*Math.sin(heading)<0?-1:1
      carry.handles={rotation:held.mesh.quaternion,side,size:held.size}
    }
    return true
  }
  function start(p:ThrowPlayer,direction:number,elevation=0){
    if(!props.held||throwAge>=0||!Number.isFinite(direction+elevation))return false
    if(!carry)carry={kind:props.held.kind,centre:props.held.position}
    reach.direct=!!carry.pickup&&lift.amount===0
    turnFrom=yaw??p.yaw
    pivotWeight=smooth(1.3,2.85,Math.abs(angle(direction-heading)))
    aim=direction;pitch=elevation;throwAge=0
    p.yaw=direction
    return true
  }
  function cancel(){
    if(carry?.pickup&&lift.amount===0)props.unreserve()
    else props.drop()
    carry=undefined;yaw=undefined;throwAge=-1;remaining=0
  }
  function step(p:ThrowPlayer,people:readonly ThrowTarget[]){
    let released=false
    if(throwAge>=0)throwAge++
    if(carry){
      if(throwAge>=0)carry.phase=throwAge/end
      const held=props.held
      if(held){
        if(carry.pickup){
          // A rapid second tap compresses the remaining scoop without
          // shifting the 0.4 s release, even if the first frame was skipped.
          const rate=throwAge<0?1/96:Math.max(1/96,(1-pickupAge)/(letGo-throwAge+1))
          // A long turn needs a little more of the same window for
          // carrying around the body and less for the initial reach.
          const speed=reach.direct&&pickupAge<.475?1+.46*pivotWeight:1
          pickupAge=Math.min(1,pickupAge+rate*speed)
          if(pickupAge>1-1e-9)pickupAge=1
          reach.phase=pickupAge
          lift.amount=reach.direct?scoop((pickupAge-.475)/.525,.125-.062*pivotWeight):smooth(.475,1,pickupAge)
          const turn=smooth(0,.312,pickupAge)
          const back=reach.direct?lift.amount:scoop((pickupAge-.475)/.525)
          yaw=from+angle(heading-from)*turn+angle((throwAge>=0?aim:p.yaw)-heading)*back
          if(pickupAge===1)carry.pickup=undefined
        }else yaw=throwAge>=0?aim:p.yaw
        // A freely rotated camera may face behind the carrier. Pivot the
        // body and the item together, with time left for the final thrust.
        if(throwAge>=0&&!reach.direct)
          yaw=turnFrom+angle(aim-turnFrom)*scoop(throwAge/(letGo-6))
        overlay.measure(scale)
        const direct=carry.pickup?.direct,objectYaw=direct?aim:yaw
        carryPoint(goal,held.kind,direct?THROW_RELEASE:carry.phase??0,scale)
        const s=Math.sin(objectYaw),c=Math.cos(objectYaw),x=goal.x*scale.x,z=goal.z*scale.z
        goal.set(p.x+x*c+z*s,p.y+goal.y*scale.y,p.z+z*c-x*s)
        if(carry.pickup){
          // Hold the chosen side through ±π. Slerping directly from the
          // world-space rest quaternion to a moving target can flip arcs.
          lift.from.setFromAxisAngle(up,yaw-heading).multiply(resting)
          if(direct)liftAround(goal,held.kind,p,home,heading,angle(aim-heading)+Math.atan2(x,z),lift.amount)
          else{
            pivot.copy(home)
            // Let the grounded end lag behind the shoulders. Rotating
            // the entire lever at the hip would whip the object sideways.
            const swing=throwAge<0?angle(yaw-heading):angle(turnFrom-heading)+yaw-turnFrom
            pivot.sub(p).applyAxisAngle(up,swing*.6).add(p)
            goal.lerpVectors(pivot,goal,lift.amount)
            goal.y+=.078*Math.sin(lift.amount*Math.PI)
          }
        }
        frame.x=p.x;frame.y=p.y;frame.z=p.z;frame.yaw=yaw;frame.speed=p.speed??0
        frame.gripYaw=yaw+(carry.handles?.side===-1?Math.PI:0)
        props.step(tick,frame,people,goal,carry.pickup?lift:undefined)
        // Keep the exact, clipped grip through the release frame. On the
        // following tick the object belongs to flight, not to the hands.
        if(throwAge===letGo)released=props.throw(aim,pitch)
      }else{
        carry.centre=undefined;carry.handles=undefined
        props.step(tick,p,people)
      }
      if(throwAge>=end||throwAge<0&&!held){carry=undefined;throwAge=-1;yaw=undefined}
    }else props.step(tick,p,people)
    return released
  }
  function advance(dt:number,p:ThrowPlayer,people:readonly ThrowTarget[]=[]){
    if(!Number.isFinite(dt)||dt<=0)return false
    if(!carry&&remaining===0){props.step(dt,p,people);return false}
    remaining+=Math.min(dt,1)
    let fired=false
    while(remaining+1e-9>=tick){
      remaining-=tick
      if(step(p,people))fired=true
    }
    if(Math.abs(remaining)<1e-9)remaining=0
    return fired
  }
  return {pickup,nearest,throw:start,advance,cancel,
    get busy(){return !!carry?.pickup||throwAge>=0},
    get throwing(){return throwAge>=0},
    get carry(){return carry},get yaw(){return yaw}}
}
