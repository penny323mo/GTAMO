import {Quaternion,Vector3} from 'three'
import {THROW_DURATION,THROW_RELEASE,carryPoint,type EncounterCarry} from '../actors/encounter-pose-carry.ts'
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
  const scale=new Vector3(),home=new Vector3(),goal=new Vector3()
  const lift={from:new Quaternion(),amount:0}
  const frame={x:0,y:0,z:0,yaw:0,speed:0}
  const reach={phase:0,distance:0}
  let pickupAge=0,throwAge=-1,remaining=0,from=0,heading=0,pitch=0,aim=0
  let carry:EncounterCarry|undefined,yaw:number|undefined
  const nearest=(p:ThrowPlayer)=>props.reachable(p)
  function pickup(p:ThrowPlayer){
    if(carry||!props.pickup(p,true))return false
    const held=props.held!
    home.copy(held.position);lift.from.copy(held.mesh.quaternion);lift.amount=0
    pickupAge=0;reach.phase=0;reach.distance=Math.hypot(home.x-p.x,home.z-p.z)
    heading=reach.distance>.01?Math.atan2(home.x-p.x,home.z-p.z):p.yaw
    yaw=from=p.yaw
    carry={kind:held.kind,centre:held.position,pickup:reach}
    return true
  }
  function start(p:ThrowPlayer,direction:number,elevation=0){
    if(!props.held||throwAge>=0||!Number.isFinite(direction+elevation))return false
    if(!carry)carry={kind:props.held.kind,centre:props.held.position}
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
          pickupAge=Math.min(1,pickupAge+1/(throwAge<0?96:38))
          if(pickupAge>1-1e-9)pickupAge=1
          reach.phase=pickupAge
          lift.amount=smooth(.475,1,pickupAge)
          const turn=smooth(0,.312,pickupAge),back=smooth(.55,.992,pickupAge)
          yaw=from+angle(heading-from)*turn+angle((throwAge>=0?aim:p.yaw)-heading)*back
          if(pickupAge===1)carry.pickup=undefined
        }else yaw=throwAge>=0?aim:p.yaw
        overlay.measure(scale)
        carryPoint(goal,held.kind,carry.phase??0,scale)
        const s=Math.sin(yaw),c=Math.cos(yaw),x=goal.x*scale.x,z=goal.z*scale.z
        goal.set(p.x+x*c+z*s,p.y+goal.y*scale.y,p.z+z*c-x*s)
        if(carry.pickup){
          goal.lerpVectors(home,goal,lift.amount)
          goal.y+=.078*Math.sin(lift.amount*Math.PI)
        }
        frame.x=p.x;frame.y=p.y;frame.z=p.z;frame.yaw=yaw;frame.speed=p.speed??0
        props.step(tick,frame,people,goal,carry.pickup?lift:undefined)
        if(throwAge===letGo){
          released=props.throw(aim,pitch);carry.centre=undefined
        }
      }else props.step(tick,p,people)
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
