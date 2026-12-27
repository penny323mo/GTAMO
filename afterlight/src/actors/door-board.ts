import {Quaternion,Vector3,type PerspectiveCamera,type Object3D} from 'three'
import {Chain,clamp,smooth,type Body} from './encounter-pose-ik.ts'
import {sample} from './driver-exit.ts'
import {mounts,steerControl} from './mounts.ts'
import {pullLocal} from './door-pull.ts'
import {indexSolids,intersects,type Solid} from '../render/chase.ts'
import type {Motor} from '../sim/motor.ts'
import type {Vec3,Obstacle} from '../sim/physics.ts'

type Car=Pick<Motor,'x'|'y'|'z'|'yaw'|'door'|'seated'|'kind'|'steer'>
type Walker=Vec3&{yaw:number}
const none:Obstacle[]=[]
const up=new Vector3(0,1,0),seat=mounts.car.seat,home=pullLocal(1)
const angle=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n))

// Keep the actors in profile during the extraction. Ease into a parallel
// rear view before boarding, avoiding a second orbit around the vacated car.
export function doorLook(p:Vec3,car:Vec3&{yaw:number},progress:number,elapsed:number,look:{yaw:number;pitch:number}){
  const x=(p.x-car.x)*Math.cos(car.yaw)-(p.z-car.z)*Math.sin(car.yaw)
  const turn=progress<0?clamp(-x*.16,-.37,.235):.235*(1-smooth(.58,.96,progress))
  const weight=progress<0?smooth(0,.35,elapsed):1
  const pitch=.28+.105*smooth(.16,.59,progress)*(1-smooth(.72,1,progress))
  return {yaw:look.yaw+angle(car.yaw+turn-look.yaw)*weight,pitch:look.pitch+(pitch-look.pitch)*weight}
}

function relative(car:Car,p:Walker){
  const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
  return {x:(p.x-car.x)*c-(p.z-car.z)*s,z:(p.x-car.x)*s+(p.z-car.z)*c,
    y:p.y-car.y,yaw:angle(p.yaw-car.yaw)}
}
function near(p:ReturnType<typeof relative>){
  return Math.hypot(p.x-home.x,p.z-home.z)<.2&&Math.abs(p.y)<.14&&Math.abs(angle(p.yaw-home.yaw))<.48
}

// Capture before the controller resets the outgoing pose. The authoritative
// root is already in the real seat. Only its local visual offset is animated.
function entry(actor:Body,from:ReturnType<typeof relative>,motor:Car){
  const {root,joints:j}=actor,hip=j.pelvis!,frame=hip.parent!,size=root.scale.y
  const standing=hip.position.clone(),initial=Object.values(j).map(b=>({b,q:b.quaternion.clone()}))
  const origin=new Vector3(from.x,from.y,from.z)
  const toCar=(p:Vector3)=>p.clone().multiplyScalar(size).applyAxisAngle(up,from.yaw).add(origin)
  const high=clamp((size-1)/.11),low=clamp((1-size)/.13)
  const bend=.39+.28*high
  const seated=.535-.036*high+.047*low-.041*high*(1-high)
  // Car space, in metres. Plant the lead foot in the footwell first, then
  // tuck the trailing knee through the opening before the door swings shut.
  const body=[
    [0,from.x,from.z,from.yaw,standing.y*size+from.y,0],
    [.16,-1.34,-.032,.83,.83-.06*low,.28],[.32,-1.085,.112,.587,.638,.56],
    [.49,-.779,.155,.31,.522,bend+.2],[.63,-.53,.143,.11,seated-.016,bend],
    [.73,seat[0],seat[2],0,seated,bend*.64],[.88,seat[0],seat[2],0,seated,-.177+.64*high]
  ]
  const limbs=(['L','R'] as const).map(side=>{
    const leg=new Chain(frame,j[`thigh.${side}`]!,j[`knee.${side}`]!,j[`foot.${side}`]!)
    const arm=new Chain(frame,j[`shoulder.${side}`]!,j[`elbow.${side}`]!,j[`hand.${side}`]!)
    leg.capture();arm.capture()
    const sole=toCar(leg.point),wrist=toCar(arm.point),left=side==='L',s=left?1:-1
    const foot=left?[
      [.03,sole.x,sole.z,sole.y,from.yaw+.07],[.17,-1.251,-.092,.275,.63],
      [.31,-.981,.237,.551,.32],[.43,-.61,.47,.562,.21],[.59,-.308,.695,.487,0]
    ]:[
      [.345,sole.x,sole.z,sole.y,from.yaw-.07],[.447,-1.377,-.052,.222,.916],
      [.545,-1.077,.185,.489,.75],[.643,-.855,.364,.56,.49],[.76,-.523,.695,.487,0]
    ]
    const hand=left?[
      [0,wrist.x,wrist.z,wrist.y],[.18,-1.053,.254,1.085],
      [.35,-.742,.37,1.065],[.52,-.46,.321,1.012],[.72,-.248,.396,.935]
    ]:[
      [0,wrist.x,wrist.z,wrist.y],[.21,-1.342,.32,.997],
      [.385,-1.222,.523,.85],[.54,-1.116,.567,.753],[.694,-.815,.44,.81],[.813,-.57,.392,.931]
    ]
    return {leg,arm,foot,hand,s}
  })
  const steering=new Quaternion(),wheel=new Vector3(),target=new Vector3(),pole=new Vector3(),q=new Quaternion(),base=new Quaternion()
  return (u:number)=>{
    const x=sample(body,u,1),z=sample(body,u,2),yaw=sample(body,u,3)
    root.position.set(x-seat[0],0,z-seat[2]);root.rotation.y=yaw
    const h=sample(body,u,4),lean=sample(body,u,5)
    hip.position.copy(standing);hip.position.y=h/size
    j.spine!.rotation.set(lean,0,0)
    j.head!.rotation.set(-.55*lean,0,0)
    const point=(track:number[][])=>{
      target.set(sample(track,u,1)-x,sample(track,u,3),sample(track,u,2)-z)
      return target.applyAxisAngle(up,-yaw).divideScalar(size)
    }
    const settle=smooth(.39,.83,u),m=mounts.car
    steerControl('car',motor.steer??0,steering)
    for(const {leg,arm,foot,hand,s} of limbs){
      q.setFromAxisAngle(up,sample(foot,u,4)-yaw)
      leg.solve(point(foot),q,pole.set(.091*s,.86*smooth(.185,.41,u),1))
      arm.capture()
      base.copy(arm.rotation)
      wheel.set(s*m.reach[0],0,0).applyQuaternion(steering)
      wheel.x+=m.pivot[0]-x+s*.007;wheel.y+=m.pivot[1]+.006;wheel.z+=m.pivot[2]-.08-z
      wheel.applyAxisAngle(up,-yaw).divideScalar(size)
      point(hand).lerp(wheel,smooth(.63,.87,u))
      arm.solve(target,base,pole.set(s*(.43-.32*settle),-.7-.62*settle,.65-.65*settle))
    }
    const fade=1-smooth(0,.092,u)
    if(fade){
      for(const {b,q} of initial)b.quaternion.slerp(q,fade)
      hip.position.lerp(standing,fade)
    }
  }
}

/** The only eligible ride is the one transferred by a completed pull. */
export class DoorBoard{
  private readonly motor:Car
  private elapsed=0
  private motion?:ReturnType<typeof entry>
  private readonly eye=new Vector3()
  private readonly aim=new Vector3()
  private solids?:Solid[]
  private readonly point=new Vector3()
  private readonly target=new Vector3()
  private released=false
  private items?:readonly Obstacle[]
  private extra?:readonly Obstacle[]
  constructor(motor:Car){this.motor=motor}
  get progress(){return this.motion?clamp(this.elapsed/1.16):0}
  get locked(){return !!this.motion&&this.progress<.73}
  get look(){return {yaw:this.motor.yaw,pitch:.28}}
  get door(){return this.motor.door}
  begin(car:Car,hero:Body,p:Walker,camera:PerspectiveCamera,focus:Vector3){
    const from=relative(car,p)
    if(this.motor!==car||car.kind!=='car'||!car.seated||!near(from)||this.motion)return false
    this.motion=entry(hero,from,car);this.elapsed=0
    this.eye.copy(camera.position);this.aim.copy(focus)
    return true
  }
  tick(dt:number,p:Walker){
    this.elapsed+=dt
    if(!this.motion){
      if(!near(relative(this.motor,p)))return false
      this.motor.door=1;return true
    }
    if(!this.motor.seated)return false
    this.motor.door=1-smooth(.74,.994,this.progress)
    return true
  }
  pose(){this.motion?.(this.progress)}
  private release(){
    this.items=undefined;this.extra=undefined;this.solids=undefined;this.released=true
  }
  // MotorCamera computes the safe end view, including passing vehicles.
  // Recheck the intermediate eye and the sight ray against nearby solids.
  camera(camera:PerspectiveCamera,focus:Vector3,items:readonly Obstacle[],extra:readonly Obstacle[]=none){
    const u=this.progress
    if(!this.motion||this.released)return
    if(u>=.94){this.release();return}
    const car=this.motor
    if(!this.solids||items!==this.items||extra!==this.extra){
      this.items=items;this.extra=extra
      this.solids=indexSolids(items).concat(indexSolids(extra)).filter(b=>
        Math.abs(b.x-car.x)<b.reachX+14&&Math.abs(b.z-car.z)<b.reachZ+14)
    }
    const w=smooth(.16,.94,u)
    const eye=this.point.copy(this.eye).lerp(camera.position,w),aim=this.target.copy(this.aim).lerp(focus,w)
    // Never alternate between the transition and the fallback in tight bays.
    if(this.solids.some(b=>intersects(b,eye,aim,aim.y-.1,aim.y+.1,.145)||intersects(b,eye,eye,eye.y,eye.y,.2))){
      this.release();return
    }
    camera.position.copy(eye);focus.copy(aim);camera.lookAt(focus);camera.updateMatrixWorld()
  }
}

// Debug only. Read the rendered world matrices, including the visual lead
// offset after the controller changes from the walker to the vehicle centre.
export function doorFrame(lead:Body,life:Object3D|undefined,grab?:{car:{id:number;door:number}},board?:DoorBoard){
  if(!grab&&(!board||board.progress>=1))return
  const car=grab&&life?.children.find(c=>c.userData.role==='traffic-vehicle'&&c.userData.id===grab.car.id)
  const person=car?.children.find(c=>c.userData.role==='driver')
  const point=(b?:Object3D)=>b&&new Vector3().setFromMatrixPosition(b.matrixWorld).toArray()
  return {leaf:grab?.car.door??board?.door,root:point(lead.root),hip:point(lead.joints.pelvis),
    right:point(lead.root.getObjectByName('RightHandMiddle1')),left:point(lead.root.getObjectByName('LeftHandMiddle1')),
    driver:person&&{hip:point(person.getObjectByName('pelvis')),shoulder:point(person.getObjectByName('shoulder.R')),
      elbow:point(person.getObjectByName('elbow.R')),footL:point(person.getObjectByName('foot.L')),footR:point(person.getObjectByName('foot.R'))}}
}
