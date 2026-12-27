import {approach,wrap,type Walker} from './walk.ts'
import {clamp,type Position} from '../world/types.ts'
import type {Physics} from './physics.ts'
import {designs} from '../actors/chassis.ts'
import {surface} from '../world/street.ts'
import type {View} from '../world/stream.ts'

export type VehicleKind='car'|'bike'|'bus'
export type DriverInput={forward?:number;right?:number;brake?:boolean}
interface Chassis {width:number;length:number;roof?:number;wheelbase:number;power:number;vmax:number;steer:number}
const chassis:Record<VehicleKind,Chassis>={
  car:{width:1.82,length:4.48,wheelbase:2.654,power:6.2,vmax:26,steer:.59},
  bike:{width:.74,length:2.01,wheelbase:1.402,power:7.9,vmax:23,steer:.55},
  bus:{width:2.42,length:9.25,roof:3.09,wheelbase:5.132,power:3.25,vmax:17,steer:.67}
}
export class Motor {
  x:number;y=0;z:number;yaw:number;kind:VehicleKind
  speed=0;steer=0;distance=0;damage=0;seated=false;door=0;impact=0
  private scene:Physics
  private spec:Chassis
  constructor(world:Physics,kind:VehicleKind,x:number,z:number,yaw:number,fit?:Pick<Chassis,'width'|'length'|'wheelbase'>){
    this.scene=world;this.kind=kind;this.x=x;this.z=z;this.yaw=yaw;this.spec=fit?
      {...chassis[kind],width:fit.width,length:fit.length,wheelbase:fit.wheelbase}:chassis[kind]
  }
  get width(){return this.spec.width}
  get length(){return this.spec.length}
  get stoppedForExit(){return this.seated&&Math.abs(this.speed)<=1}
  get repairCost(){return this.damage>0?15+Math.ceil(this.damage*105):0}
  canEnter(person:Walker){
    const d=Math.hypot(person.x-this.x,person.z-this.z)
    if(this.seated || Math.abs(this.speed)>1 || d>Math.max(3.5,this.length*.54) || Math.abs(person.y-this.y)>1.2)return false
    return this.scene.sight({x:person.x,z:person.z,y:person.y+1.1},{x:this.x,z:this.z,y:this.y+1.1})>=d-.05
  }
  enter(person:Walker){
    if(!this.canEnter(person))return false
    this.seated=true;this.door=1
    return true
  }
  exit(person:Walker,ground?:(point:Position)=>number|undefined){
    if(!this.stoppedForExit)return false
    const side=this.width/2+.62
    for(const [u,v] of [[-side,0],[side,0],[0,-this.length/2-.7],[0,this.length/2+.7]]){
      const x=this.x+Math.cos(this.yaw)*u+Math.sin(this.yaw)*v
      const z=this.z-Math.sin(this.yaw)*u+Math.cos(this.yaw)*v
      const y=ground?ground({x,z}):this.y
      if(y===undefined||!Number.isFinite(y)||Math.abs(y-this.y)>.65)continue
      if(!this.scene.isClear(x,y,z) ||
        this.scene.sight({x:this.x,z:this.z,y:this.y+1},{x,z,y:y+1})<Math.hypot(u,v,y-this.y)-.01)continue
      person.place(x,z,y);person.yaw=this.yaw
      this.speed=0;this.seated=false;this.door=1
      return true
    }
    return false
  }
  // Read the physical deck at both axles. A level, centre-height box would
  // enter a low beam before a rising road raises its nose into the beam.
  private support(view:Pick<View,'district'|'altitude'>,yaw:number){
    const u=Math.sin(yaw),v=Math.cos(yaw)
    const axle=(d:number)=>surface(view.district,view.altitude,this.x+d*u,this.z+d*v,this.y)
    const d=designs.bus,front=axle(d.front),rear=axle(d.rear)
    if(front.kind==='sea'||rear.kind==='sea'||Math.abs(front.y-this.y)>.56||Math.abs(rear.y-this.y)>.56)return
    const grade=(front.y-rear.y)/(d.front-d.rear)
    // On a change of grade the axle chord can sit above the road midpoint.
    // Use the same chord to locate the hull as to tilt it.
    return {x:this.x,y:rear.y-grade*d.rear,z:this.z,grade}
  }
  step(cmd:DriverInput,dt:number,view?:Pick<View,'district'|'altitude'>){
    this.door=approach(this.door,0,dt*2.6)
    this.impact=Math.max(0,this.impact-dt)
    if(!this.seated)return
    const {wheelbase,power,vmax,steer}=this.spec
    const throttle=clamp(cmd.forward??0,-1,1)
    const maxSteer=steer/(1+Math.abs(this.speed)*.071)
    this.steer=approach(this.steer,-clamp(cmd.right??0,-1,1)*maxSteer,dt*2.3)
    const braking=cmd.brake || this.damage>=1 || (throttle*this.speed<-.25)
    if(braking)this.speed=approach(this.speed,0,dt*12)
    else if(!throttle)this.speed=approach(this.speed,0,dt*(1.65+.007*this.speed**2))
    else {
      this.speed+=power*throttle*dt*(1-.6*this.damage)*(this.speed<0?.62:1)
      this.speed=clamp(this.speed,-5.4,vmax*(1-.72*this.damage))
    }
    const step=this.speed*dt
    const turn=step*Math.tan(this.steer)/wheelbase
    const heading=this.yaw+turn*.5
    const support=this.kind==='bus'&&view&&step?this.support(view,heading):undefined
    const grade=support?.grade??0
    const delta={x:step*Math.sin(heading),z:step*Math.cos(heading),y:step*grade}
    const actual=this.scene.move(support??this,delta,undefined,
      {width:this.width,length:this.length,roof:this.spec.roof,yaw:this.yaw+turn,grade})
    const moved=Math.hypot(actual.x,actual.z)
    // Contact speed uses the incoming normal velocity, independent of the time of impact within this tick.
    const lost=Math.max(actual.normalLoss,Math.abs(step)-moved)/dt
    this.x+=actual.x;this.z+=actual.z
    this.yaw=wrap(this.yaw+turn*Math.min(1,moved/(Math.abs(step)||1)))
    this.distance+=moved*Math.sign(step)
    if(lost>.05){
      if(lost>2.3 && this.impact===0){
        this.damage=clamp(this.damage+(lost-2.3)**2*.004,0,1)
        this.impact=.44
      }
      this.speed=approach(this.speed,0,lost)
    }
  }
}
export function garage(v:Motor,money:{cash:number},bay:Position){
  const price=v.repairCost
  if(!price || price>money.cash || Math.abs(v.speed)>.35 || Math.hypot(v.x-bay.x,v.z-bay.z)>5.5)return false
  money.cash-=price
  v.damage=0
  return true
}
