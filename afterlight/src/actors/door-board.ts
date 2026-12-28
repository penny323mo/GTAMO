import {Vector3,type PerspectiveCamera,type Object3D} from 'three'
import {clamp,smooth,type Body} from './encounter-pose-ik.ts'
import {seatMotion} from './seat-motion.ts'
import {pullLocal} from './door-pull.ts'
import {indexSolids,intersects,type Solid} from '../render/chase.ts'
import type {Motor} from '../sim/motor.ts'
import type {Vec3,Obstacle} from '../sim/physics.ts'

type Car=Pick<Motor,'x'|'y'|'z'|'yaw'|'door'|'seated'|'kind'|'steer'>
type Walker=Vec3&{yaw:number}
const none:Obstacle[]=[]
const home=pullLocal(1)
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

export function relative(car:Car,p:Walker){
  const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
  return {x:(p.x-car.x)*c-(p.z-car.z)*s,z:(p.x-car.x)*s+(p.z-car.z)*c,
    y:p.y-car.y,yaw:angle(p.yaw-car.yaw)}
}
function near(p:ReturnType<typeof relative>){
  return Math.hypot(p.x-home.x,p.z-home.z)<.2&&Math.abs(p.y)<.14&&Math.abs(angle(p.yaw-home.yaw))<.48
}

/** The only eligible ride is the one transferred by a completed pull. */
export class DoorBoard{
  private readonly motor:Car
  private elapsed=0
  private motion?:ReturnType<typeof seatMotion>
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
    this.motion=seatMotion(hero,from,car);this.elapsed=0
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
export function doorFrame(lead:Body,life:Object3D|undefined,grab?:{car:{id:number;door:number}},board?:Pick<DoorBoard,'door'|'progress'>){
  if(!grab&&(!board||board.progress>=1))return
  const car=grab&&life?.children.find(c=>c.userData.role==='traffic-vehicle'&&c.userData.id===grab.car.id)
  const person=car?.children.find(c=>c.userData.role==='driver')
  const point=(b?:Object3D)=>b&&new Vector3().setFromMatrixPosition(b.matrixWorld).toArray()
  return {leaf:grab?.car.door??board?.door,root:point(lead.root),hip:point(lead.joints.pelvis),
    right:point(lead.root.getObjectByName('RightHandMiddle1')),left:point(lead.root.getObjectByName('LeftHandMiddle1')),
    driver:person&&{hip:point(person.getObjectByName('pelvis')),shoulder:point(person.getObjectByName('shoulder.R')),
      elbow:point(person.getObjectByName('elbow.R')),footL:point(person.getObjectByName('foot.L')),footR:point(person.getObjectByName('foot.R'))}}
}
