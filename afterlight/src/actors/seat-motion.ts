import {Quaternion,Vector3} from 'three'
import {Arm,Chain,clamp,smooth,type Body} from './encounter-pose-ik.ts'
import {sample} from './driver-exit.ts'
import {mounts,steerControl} from './mounts.ts'

const up=new Vector3(0,1,0),seat=mounts.car.seat

// Keep the open hand in line with the forearm between the latch and rim.
// Both directions are measured in the elbow's frame, after the arm IK.
export function curbWrist(actor:Body,right:boolean){
  const hand=actor.joints[right?'hand.R':'hand.L']!
  const knuckle=hand.getObjectByName((right?'Right':'Left')+'HandMiddle1')
  const arm=hand.position.clone().normalize(),finger=knuckle?.position.clone().normalize()
  const along=new Vector3(),turn=new Quaternion(),rest=new Quaternion()
  return (weight:number)=>{
    if(!weight||!finger)return
    along.copy(finger).applyQuaternion(hand.quaternion)
    const bend=along.angleTo(arm)
    if(bend>.49)hand.quaternion.premultiply(turn.setFromUnitVectors(along,arm).slerp(rest,1-weight*(1-.49/bend)))
  }
}

// Capture before the controller resets the outgoing pose. The authoritative
// root is already in the real seat. Only its local visual offset is animated.
export function seatMotion(actor:Body,from:{x:number;y:number;z:number;yaw:number;runnerY?:number},motor:{steer?:number},leaving=false){
  const {root,joints:j}=actor,hip=j.pelvis!,frame=hip.parent!,size=root.scale.y
  const mirror=from.x>0?-1:1
  const bay=from.runnerY!==undefined,deck=Math.min(0,from.runnerY??0)
  const standing=hip.position.clone(),initial=Object.values(j).map(b=>({b,q:b.quaternion.clone()}))
  const origin=new Vector3(from.x,from.y,from.z)
  const toCar=(p:Vector3)=>p.clone().multiplyScalar(size).applyAxisAngle(up,from.yaw).add(origin)
  const high=clamp((size-1)/.11),low=clamp((1-size)/.13)
  const bend=.49+.12*high
  const seated=.549-.006*high+.033*low
  const depth=seat[2]+.076+.062*high-.035*low
  const rest=.089-.614*high
  const pedal=.678-.093*high
  // Car space, in metres. Plant the lead foot in the footwell first, then
  // tuck the trailing knee through the opening before the door swings shut.
  const body=[
    [0,from.x,from.z,from.yaw,standing.y*size+from.y,0],
    [.16,-1.34,-.032,.83,.83-.06*low,.28],[.32,-1.085,.112,.587,.638,.56],
    [.49,-.779,.084,.31,.574,bend+.13],[.63,-.53,.122+.014*high,.11,seated+.02,bend*.57],
    [.73,seat[0],depth,0,seated,rest+.142],[.88,seat[0],depth,0,seated,rest]
  ]
  // Reflect only the authored car-space keys. The incoming body, foot and
  // wrist poses are real samples and already lie on the selected side.
  if(mirror<0)for(const key of body.slice(1)){key[1]*=-1;key[3]*=-1}
  const limbs=(['L','R'] as const).map(side=>{
    const leg=new Chain(frame,j[`thigh.${side}`]!,j[`knee.${side}`]!,j[`foot.${side}`]!)
    const grip=new Arm(actor,frame,side),arm=grip.chain
    leg.capture();arm.capture()
    const sole=toCar(leg.point),wrist=toCar(arm.point),s=side==='L'?1:-1,left=s*mirror>0
    const foot=left?[
      [.03,sole.x,sole.z,sole.y,from.yaw+.07*mirror],[.17,-1.251,-.092,.275,.63],
      [.31,-.981,.237,.551,.32],[.43,-.61,.47,.562,.21],[.59,-.308,pedal,.5,0]
    ]:[
      [.345,sole.x,sole.z,sole.y,from.yaw-.07*mirror],[.447,-1.377,-.052,.222,.916],
      [.545,-1.077,.185,.489,.75],[.643,-.855,.364,.56,.49],[.76,-.523,pedal,.5,0]
    ]
    const hand=left?[
      [0,wrist.x,wrist.z,wrist.y],[.18,-1.053,.254,1.085],
      [.35,-.742,.37,1.065],[.52,-.46,.321,1.012],[.72,-.248,.396,.935]
    ]:[
      [0,wrist.x,wrist.z,wrist.y],[.21,-1.342-(leaving?.08*low:0),.32,.997],
      [.385,-1.222,.523,.85],[.54,-1.116,.567,.753],[.694,-.815,.44,.81],[.813,-.57,.392,.931]
    ]
    if(mirror<0){
      for(const key of foot.slice(1)){key[1]*=-1;key[4]*=-1}
      for(const key of hand.slice(1))key[1]*=-1
    }
    // The kerb door lining projects into the cabin. Guide the trailing
    // hand along the inside of the pull, clear of its padded armrest.
    if(bay&&!left){hand[2][2]-=.127;hand[3][2]-=.202;hand[4][2]-=.143}
    return {leg,arm,foot,hand,s,grip}
  })
  const steering=new Quaternion(),wheel=new Vector3(),target=new Vector3(),pole=new Vector3(),q=new Quaternion(),base=new Quaternion()
  return (u:number)=>{
    // First sit beneath the near window. With both legs inside, shift
    // across the front cushion and place the two feet on the pedals.
    const slide=mirror<0?smooth(.83,1.45,u):0,shift=2*seat[0]*slide
    const x=sample(body,u,1)+shift,z=sample(body,u,2),yaw=sample(body,u,3)
    root.position.set(x-seat[0],0,z-seat[2]);root.rotation.y=yaw
    const h=sample(body,u,4),lean=sample(body,u,5)
    hip.position.copy(standing);hip.position.y=h/size
    const sit=smooth(.46,.747,u)
    const curve=(.325+.54*high)*sit
    const duck=smooth(.27,.498,u)*(1-smooth(.638,.758,u))*(.256+.744*high)
    j.spine!.rotation.set(lean,0,.36*duck*mirror)
    j.chest!.rotation.set(curve,0,0)
    const glance=bay?smooth(.06,.28,u)*(1-smooth(.60,.90,u)):0
    j.head!.rotation.set(-.56*lean-(.44*lean+curve-.044)*sit+.10*glance,
      (leaving?-1.05:-.51)*glance*mirror,-.152*duck*mirror)
    const point=(track:number[][],across=shift)=>{
      target.set(sample(track,u,1)+across-x,sample(track,u,3),sample(track,u,2)-z)
      return target.applyAxisAngle(up,-yaw).divideScalar(size)
    }
    const settle=smooth(.39,.83,u),m=mounts.car
    steerControl('car',motor.steer??0,steering)
    for(const {leg,arm,foot,hand,s,grip} of limbs){
      q.setFromAxisAngle(up,sample(foot,u,4)-yaw)
      const step=mirror<0?smooth(s<0?.77:.9,s<0?1.31:1.45,u):0
      point(foot,(-.308-.523)*step)
      if(deck&&s*mirror<0)target.y-=deck*smooth(.15,.75,u)*(1-smooth(.35,.48,u))/size
      leg.solve(target,q,pole.set(.091*s,.86*smooth(.185,.41,u),1))
      arm.capture()
      base.copy(arm.rotation)
      // The opening hand has already left the rim. Reacquiring it during
      // the release would twist the elbow toward a parked steering lock.
      const hold=bay&&leaving&&s<0?0:mirror<0?smooth(1.13,1.52,u):smooth(.63,.87,u)
      if(hold){
        wheel.set(s*m.reach[0],0,0).applyQuaternion(steering)
        wheel.x+=m.pivot[0]-x;wheel.y+=m.pivot[1];wheel.z+=m.pivot[2]-z
        wheel.applyAxisAngle(up,-yaw).divideScalar(size)
        q.setFromAxisAngle(up,-yaw).multiply(steering)
        grip.reach(wheel,-.073,.065+.795*hold,.26,0,q)
        arm.capture()
        base.slerp(arm.rotation,hold)
      }
      point(hand).lerp(arm.point,hold)
      // Release the high side of the wheel before the left shoulder
      // crosses it. Clear the rim instead of folding the wrist into the ribs.
      const release=s*mirror>0?smooth(.37,.607,u)*(1-smooth(.69,.865,u)):0
      if(release){
        const reach=mirror*(.136+.047*high)*release/size
        target.x+=reach*Math.cos(yaw)
        target.z+=reach*Math.sin(yaw)
        target.y+=.048*release/size
      }
      const tuck=bay&&s*mirror<0?.48*high*smooth(.24,.38,u)*(1-smooth(.45,.59,u)):0
      arm.solve(target,base,pole.set(s*(.43-.32*settle),-.7-.62*settle,.65-.65*settle-.6*release-tuck))
    }
    const fade=1-smooth(0,.092,u)
    if(fade){
      for(const {b,q} of initial)b.quaternion.slerp(q,fade)
      hip.position.lerp(standing,fade)
    }
  }
}

// Keep the exact same steering-wheel and roof fit after boarding, also
// on a car entered from a different kerb. Other vehicles use their own rigs.
export function driverFit(body:Body){
  const motor={steer:0}
  let fit:ReturnType<typeof seatMotion>|undefined,height=0
  return (steer:number)=>{
    motor.steer=steer
    if(!fit||height!==body.root.scale.y){
      height=body.root.scale.y
      fit=seatMotion(body,{x:-1.48,y:0,z:-.285,yaw:1.1},motor)
    }
    fit(1)
  }
}
