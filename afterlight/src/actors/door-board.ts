import {Vector3,type PerspectiveCamera,type Object3D} from 'three'
import {clamp,smooth,type Body} from './encounter-pose-ik.ts'
import {leafBounds} from '../render/tree-lens.ts'
import {bayDuration,bayOpening,curbEntry,runUp} from './curb-entry.ts'
import {seatMotion} from './seat-motion.ts'
import {curbView} from './curb-view.ts'
import {pullLocal} from './door-pull.ts'
import {indexSolids,nearSolids,intersects,type ChaseCamera,type Solid} from '../render/chase.ts'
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

/** A driver takeover starts with an open door. A parked saloon starts at the actual kerb. */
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
  private swipe?: (dt:number)=>boolean
  private view?:ReturnType<typeof curbView>|null
  private side=-1
  private compression=0
  private squeeze?:number
  private readonly bay:boolean
  private approach=0
  constructor(motor:Car,bay=false){this.motor=motor;this.bay=bay}
  get progress(){return this.motion?clamp(this.elapsed/(this.bay?this.approach+bayDuration(this.side):1.16)):0}
  get locked(){return !!this.motion&&this.progress<(this.bay?1:.73)}
  get look(){return {yaw:this.motor.yaw,pitch:.28}}
  get door(){return this.motor.door}
  begin(car:Car,hero:Body,p:Walker,camera:PerspectiveCamera,focus:Vector3){
    const from=relative(car,p)
    if(this.motor!==car||car.kind!=='car'||!car.seated||this.motion)return false
    if(this.bay){
      if(Math.abs(from.x)<.89||Math.abs(from.y)>.17||!hero.root.parent)return false
      this.side=Math.sign(from.x)
      this.approach=runUp(from)
      this.motion=curbEntry(hero,from,car)
      car.door=0
    }else{
      if(!near(from))return false
      this.motion=seatMotion(hero,from,car)
    }
    this.elapsed=0
    this.eye.copy(camera.position);this.aim.copy(focus)
    return true
  }
  // Keep the old collision index (including the parked car) and the
  // outstanding drag for the brief approach. Do not steer with this camera.
  continueSwipe(chase:ChaseCamera,camera:PerspectiveCamera,focus:Vector3,p:Walker&{ground:number},
    look:{yaw:number;pitch:number;dragOrigin?:number;visibleYaw?:number},scale:number,items:readonly Obstacle[]){
    if(!this.bay||!this.motion||!chase.safe)return false
    const lens=camera.clone(),at=focus.clone()
    const anchor={x:p.x,y:p.y,z:p.z,ground:p.ground,yaw:p.yaw}
    const error=()=>Math.abs(chase.pendingTurn(look,Math.atan2(at.x-lens.position.x,at.z-lens.position.z)))
    if(error()<.012)return false
    this.view=null
    this.swipe=(dt:number)=>{
      chase.update(lens,at,anchor,look,scale,items,dt,true)
      if(!chase.safe)return false
      this.eye.copy(lens.position);this.aim.copy(at)
      return this.elapsed<.39&&error()>.012
    }
    return true
  }
  tick(dt:number,p:Walker){
    this.elapsed+=dt
    if(this.swipe&&!this.swipe(dt))this.swipe=undefined
    if(!this.motion){
      if(!near(relative(this.motor,p)))return false
      this.motor.door=1;return true
    }
    if(!this.motor.seated)return false
    this.motor.door=this.bay?bayOpening(this.elapsed,this.approach):1-smooth(.74,.994,this.progress)
    return true
  }
  pose(){this.motion?.(this.progress)}
  private release(){
    this.items=undefined;this.extra=undefined;this.solids=undefined;this.view=null;this.released=true
  }
  // MotorCamera computes the safe end view, including passing vehicles.
  // Recheck the intermediate eye and the sight ray against nearby solids.
  camera(camera:PerspectiveCamera,focus:Vector3,items:readonly Obstacle[],extra:readonly Obstacle[]=none){
    const u=this.progress
    if(!this.motion||this.released)return
    if(u>=(this.view?1:.94)){this.release();return}
    const car=this.motor
    if(!this.solids||items!==this.items||extra!==this.extra){
      this.items=items;this.extra=extra
      this.solids=nearSolids(items,extra,car,14)
    }
    const w=smooth(this.bay?.21:.16,.94,u)
    const eye=this.point,aim=this.target
    const a=Math.atan2(this.aim.x-this.eye.x,this.aim.z-this.eye.z)
    const delta=angle(Math.atan2(focus.x-camera.position.x,focus.z-camera.position.z)-a)
    const arc=this.bay&&Math.abs(delta)>1.3
    // Opposite views joined by a straight chord can pass directly over the
    // driver, whipping the horizon through a half-turn in a few frames.
    const blend=(fraction:number,tighten=0)=>{
      eye.lerpVectors(this.eye,camera.position,fraction)
      aim.lerpVectors(this.aim,focus,fraction)
      if(!arc)return
      const begin=Math.hypot(this.aim.x-this.eye.x,this.aim.z-this.eye.z)
      const end=Math.hypot(focus.x-camera.position.x,focus.z-camera.position.z)
      const reach=(begin+(end-begin)*fraction)*(1-tighten*Math.sin(Math.PI*fraction)),yaw=a+delta*fraction
      eye.x=aim.x-reach*Math.sin(yaw);eye.z=aim.z-reach*Math.cos(yaw)
    }
    if(this.bay&&this.view===undefined)this.view=arc?null:
      curbView(car,this.side,this.eye,this.aim,camera.position,focus,this.solids,this.approach)??null
    // Plan the whole sweep before leaving the walker. Waiting for the eye
    // to enter a branch would require an instantaneous two-metre jump.
    if(arc&&w>0&&this.squeeze===undefined){
      const foliage=indexSolids(leafBounds(items)).filter(b=>
        Math.abs(b.x-car.x)<b.reachX+13&&Math.abs(b.z-car.z)<b.reachZ+13)
      this.squeeze=0
      if(foliage.length)for(let i=1;i<32;i++){
        const t=i/32
        blend(t)
        if(!foliage.some(b=>intersects(b,eye,aim,aim.y-.1,aim.y+.1,.26)))continue
        const x=eye.x,z=eye.z
        const wave=Math.sin(Math.PI*t)
        let lo=0,hi=Math.min(.68,.84*wave)
        for(let j=0;j<8;j++){
          const f=(lo+hi)*.5
          eye.x=x+(aim.x-x)*f;eye.z=z+(aim.z-z)*f
          if(foliage.some(b=>intersects(b,eye,aim,aim.y-.1,aim.y+.1,.26)))lo=f
          else hi=f
        }
        this.squeeze=Math.max(this.squeeze,hi/wave)
      }
    }
    const blocked=()=>this.solids!.some(b=>intersects(b,eye,aim,aim.y-.1,aim.y+.1,.145)||
      intersects(b,eye,eye,eye.y,eye.y,.2))
    if(this.view)this.view(this.elapsed,camera.position,focus,eye,aim)
    else blend(w,this.squeeze)
    // A previously valid walker eye can graze a larger car lens, or the
    // foliage volume during a drag. Keep the focus and the requested azimuth.
    // Shorten the boom only as far as necessary and extend it more slowly.
    if(this.bay){
      let advance=0
      if(!this.swipe&&!this.view)while(blocked()&&advance<.03&&w+advance<1){
        advance+=.005
        blend(Math.min(1,w+advance),this.squeeze)
      }
      const distance=eye.distanceTo(aim)
      let pull=Math.max(0,this.compression-.05)
      if(pull>0)eye.lerp(aim,pull/distance)
      while(blocked()&&pull<Math.min(1.15,distance-2.35)){
        eye.lerp(aim,.025/(distance-pull));pull+=.025
      }
      this.compression=pull
    }
    if(blocked()){this.release();return}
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
