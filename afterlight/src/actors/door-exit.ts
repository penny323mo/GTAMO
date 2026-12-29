import {Quaternion,Vector3,type Object3D,type PerspectiveCamera} from 'three'
import {Arm,clamp,smooth,type Body} from './encounter-pose-ik.ts'
import {relative} from './door-board.ts'
import {exitFooting} from './exit-footing.ts'
import {seatMotion,curbWrist} from './seat-motion.ts'
import {pullLocal} from './door-pull.ts'
import {mounts} from './mounts.ts'
import {ExitCamera} from '../render/exit-camera.ts'
import type {Motor} from '../sim/motor.ts'
import type {Vec3,Obstacle} from '../sim/physics.ts'

type Car=Pick<Motor,'x'|'y'|'z'|'yaw'|'door'|'seated'|'kind'|'steer'>
type Walker=Vec3&{yaw:number}
const home=pullLocal(1),seat=mounts.car.seat
const noSolids:Obstacle[]=[]


// Contact points follow the actual rotating saloon leaf. Blend out before
// the arm reaches full extension, so its last push carries the door forward.
const up=new Vector3(0,1,0)
function driverHand(body:Body,curb=false){
  const j=body.joints,arm=new Arm(body,j.pelvis!.parent!,'R')
  const reach=j['elbow.R']!.position.length()+j['hand.R']!.position.length()
  const origin=new Vector3(),start=new Quaternion(),pole=new Vector3()
  const palm=new Vector3(),bearing=new Quaternion()
  const joints=curb?[j['shoulder.R']!,j['elbow.R']!,j['hand.R']!].map(b=>({b,q:new Quaternion()})):[]
  return (t:number,door:number,x:number,y:number,z:number,yaw:number)=>{
    const opening=smooth(.012,.105,t)*(1-smooth(.181,.31,t))
    const closing=smooth(.469,.746,t)*(1-smooth(.859,.99,t))
    if(!opening&&!closing)return
    const ch=closing>0
    if(curb)for(const {b,q} of joints)q.copy(b.quaternion)
    if(curb&&!ch){
      // Reach the inner lever in the actual kerb hinge frame. Keep the
      // elbow aft while the seat drops, then blend back to the crossing.
      palm.set(.128+.162*smooth(.173,.254,t),.825,-.326).applyAxisAngle(up,door*1.052)
      palm.x-=.863+x;palm.y-=y;palm.z+=1.04-z
      palm.applyAxisAngle(up,-yaw).divideScalar(body.root.scale.y)
      bearing.setFromAxisAngle(up,-.95+door*.36-yaw)
      arm.reach(palm,.52,.68,.42,.14,bearing)
      arm.chain.capture()
      arm.chain.solve(arm.chain.point,arm.chain.rotation,pole.set(.12,-1,-1.43))
      for(const {b,q} of joints)b.quaternion.slerp(q,1-opening)
      return
    }
    arm.chain.capture()
    origin.copy(arm.chain.point);start.copy(arm.chain.rotation)
    if(ch){
      const h=body.root.scale.y-1
      const approach=1-smooth(.66,.777,t)
      palm.set(.093+.26*h,1.18+.71*h,-1.118-.08*h-.124*approach)
    }
    else palm.set(.154,.738,-.414)
    palm.applyAxisAngle(up,door*1.14)
    palm.x-=.875+x;palm.z+=.939-z
    palm.applyAxisAngle(up,-yaw).divideScalar(body.root.scale.y)
    bearing.setFromAxisAngle(up,(ch?.23:-.43)+door*.36-yaw)
    arm.reach(palm,ch?-.11:-.21,ch?.16:.68,ch?.62:.42,ch?.26:.14,bearing)
    arm.chain.capture()
    origin.lerp(arm.chain.point,opening+closing)
    start.slerp(arm.chain.rotation,opening+closing)
    if(!ch){
      pole.set(-.11-.31*opening,-1.32+.32*opening,-.24*opening)
      arm.chain.solve(origin,start,pole)
      return
    }
    // An exactly straight arm has no unique elbow plane. Retain a small
    // bend as the driver first catches the returning edge, then let go.
    const gap=arm.chain.start.distanceTo(origin)
    const soft=.005/Math.max(.85,body.root.scale.y)
    const slack=Math.max(0,reach-gap)
    if(slack<4*soft&&gap>0)origin.lerp(arm.chain.start,soft*(1-slack/(4*soft))**2/gap)
    const w=smooth(.47,.78,t)
    pole.set(-.71,-.25,-.96).applyAxisAngle(up,-yaw)
    pole.x=pole.x*w-.43*(1-w)
    pole.y=pole.y*w-.7*(1-w)-.75*Math.sin(Math.PI*w)
    pole.z=pole.z*w+.65*(1-w)
    arm.chain.solve(origin,start,pole)
    if(curb)for(const {b,q} of joints)b.quaternion.slerp(q,1-smooth(.469,.55,t))
  }
}

// Motor.exit already checked the destination, returned the seat and placed
// the controller. Move only the character's visual rig, in car space.
export class DoorExit{
  private elapsed=0
  private posed=-1
  private readonly rootPoint=new Vector3()
  private readonly rootTurn=new Quaternion()
  private readonly frame=new Quaternion()
  private readonly level=new Quaternion()
  private readonly centre=new Vector3()
  private readonly support=new Vector3()
  private readonly runner=new Vector3()
  private readonly seated?:Vector3
  private readonly motor:Car
  private readonly actor:Body
  private readonly plant
  private readonly hand
  private readonly align?:ReturnType<typeof curbWrist>
  private readonly inside
  private readonly position:ReturnType<typeof relative>
  private motion?:ReturnType<typeof seatMotion>
  private readonly view:ExitCamera
  private constructor(car:Car,landing:ReturnType<typeof relative>,actor:Body,camera:PerspectiveCamera,focus:Vector3,vehicle?:Object3D){
    this.motor=car;this.actor=actor;this.position=landing
    this.level.setFromAxisAngle(up,car.yaw)
    this.centre.set(car.x,car.y,car.z);this.frame.copy(this.level)
    if(vehicle){
      vehicle.getWorldQuaternion(this.frame)
      vehicle.getWorldPosition(this.centre)
      const mount=vehicle.getObjectByName('driver-seat')
      if(mount?.parent===vehicle)this.runner.copy(mount.position).sub(new Vector3(...seat))
    }
    if(vehicle?.getObjectByName('driver-control')){
      this.seated=actor.root.position.clone()
      this.align=curbWrist(actor,true)
    }
    this.view=new ExitCamera(camera,focus,car,!!this.seated)
    const ground=new Vector3(landing.x,landing.y,landing.z).applyQuaternion(this.level)
    ground.x+=car.x;ground.y+=car.y;ground.z+=car.z
    this.plant=exitFooting(actor,this.frame,ground)
    this.hand=driverHand(actor,!!this.seated)
    this.inside=Object.values(actor.joints).map(b=>({
      b,q:b.quaternion.clone(),p:b.position.clone(),lastQ:new Quaternion(),lastP:new Vector3()
    }))
    this.motor.door=0
  }
  static begin(car:Car,p:Walker,actor:Body,camera:PerspectiveCamera,focus:Vector3,vehicle?:Object3D){
    const q=relative(car,p)
    if(car.kind!=='car'||car.seated||Math.abs(q.x+1.53)>.09||Math.abs(q.z)>.045||Math.abs(q.y)>.16)return
    return new DoorExit(car,q,actor,camera,focus,vehicle)
  }
  get progress(){return clamp(this.elapsed/1.56)}
  get door(){return this.motor.door}
  tick(dt:number){
    this.elapsed+=dt
    const t=this.progress
    this.motor.door=smooth(.105,.277,t)*(1-smooth(.792,.986,t))
    return t<1&&!this.motor.seated
  }
  pose(){
    const a=this.actor,root=a.root,m=this.motor,p=this.position,t=this.progress
    // The renderer can repaint between fixed steps. The incoming walker
    // was reset, but the cached bones may still carry the preceding overlay.
    if(this.posed===this.elapsed){
      root.position.copy(this.rootPoint);root.quaternion.copy(this.rootTurn)
      for(const {b,lastP,lastQ} of this.inside){
        b.position.copy(lastP);b.quaternion.copy(lastQ)
      }
      return
    }
    // Initialise at a real standing pose after the walker has reset. Keep
    // the outer foot clear of the door arc until both heels touch ground.
    this.motion??=seatMotion(a,{...home,y:0,runnerY:this.seated&&this.runner.y},m,true)
    const u=clamp((.812-t)/.746)
    const turn=smooth(.84,.999,t)
    this.motion(u)
    const w=1-smooth(.038,.18,t)
    if(this.seated)root.position.lerp(this.seated,w)
    const fitted=1-smooth(.21,.69,t)
    const x=root.position.x+seat[0]+this.runner.x*fitted+(p.x-home.x)*turn-.082*smooth(.71,.835,t)*(1-smooth(.86,.98,t))
    const z=root.position.z+seat[2]+this.runner.z*fitted+(p.z-home.z)*turn
    const yaw=root.rotation.y+(p.yaw-home.yaw)*turn
    // The real seat can bank on a sloping road. Keep the supported car
    // transform until the heels clear the threshold, then stand upright.
    const settle=smooth(.784,1,t)
    this.support.set(x,p.y,z).applyQuaternion(this.level)
    this.support.x+=m.x;this.support.y+=m.y;this.support.z+=m.z
    root.position.set(x,this.runner.y*fitted,z).applyQuaternion(this.frame).add(this.centre).lerp(this.support,settle)
    root.quaternion.setFromAxisAngle(up,yaw).premultiply(this.rootTurn.copy(this.frame).slerp(this.level,settle))
    if(w)for(const {b,q,p} of this.inside){
      b.position.lerp(p,w);b.quaternion.slerp(q,w)
    }
    // Follow the outside edge with the shoulder before straightening up.
    const reach=clamp((1.06-root.scale.y)/.19)*smooth(.593,.762,t)*(1-smooth(.79,.92,t))
    a.joints.spine!.rotation.z+=.214*reach
    a.joints.head!.rotation.z-=.132*reach
    this.hand(t,m.door,x,this.runner.y*fitted,z,yaw)
    this.align?.(smooth(.18,.29,t)*(1-smooth(.66,.79,t)))
    this.plant?.(t)
    this.posed=this.elapsed
    this.rootPoint.copy(root.position);this.rootTurn.copy(root.quaternion)
    for(const {b,lastP,lastQ} of this.inside){
      lastP.copy(b.position);lastQ.copy(b.quaternion)
    }
  }
  camera(camera:PerspectiveCamera,focus:Vector3,items:readonly Obstacle[],extra:readonly Obstacle[]=noSolids){
    this.view.update(this.progress,camera,focus,items,extra)
  }
}
