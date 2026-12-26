import type {Object3D} from 'three'
import type {createVehicle} from '../actors/index.ts'
import type {CurbDrive,CurbTarget,Parked} from '../roma/parked.ts'
import type {Physics} from '../sim/physics.ts'
import type {Walker} from '../sim/walk.ts'
import type {Position} from '../world/types.ts'
import {Motor} from '../sim/motor.ts'

export type Ride={motor:Motor;model:ReturnType<typeof createVehicle>}
type Door={kind:'curb';target:CurbTarget;distance:number}|{kind:'car';ride:Ride;distance:number}

/** Exactly one owner of a drivable car, its static footprint and the driver's seat. */
export class StreetFleet{
  private world:Physics
  private walker:Walker
  private lead:Object3D
  private scene:Object3D
  private parked:Parked
  private refresh:()=>void
  private cars:Ride[]
  curb?:{motor:Motor;model:CurbDrive}
  exitFloor?:(motor:Motor,point:Position)=>number|undefined
  onParking?:(seed:number,motor?:Motor)=>void
  beforePark?:(motor:Motor,model:CurbDrive)=>void
  constructor(world:Physics,walker:Walker,lead:Object3D,scene:Object3D,cars:Ride[],parked:Parked,refresh:()=>void){
    this.world=world;this.walker=walker;this.lead=lead;this.scene=scene
    this.cars=cars;this.parked=parked;this.refresh=refresh
  }
  nearest():Door|undefined{
    const p=this.walker
    if(this.curb||p.action==='vault'||p.action==='jump')return
    let target=this.parked.nearest(p,this.world)
    // Reach from the forward hand for a handlebar on a narrow motorcycle.
    // Both lines must be clear, even for a fence between the body and hand.
    if(!target){
      const hand={x:p.x+.25*Math.sin(p.yaw),z:p.z+.25*Math.cos(p.yaw),y:p.y}
      const bike=this.parked.nearest(hand,this.world)
      if(bike?.kind==='scooter'){
        const eye={x:p.x,z:p.z,y:p.y+1.03},door=bike.door
        const d=Math.hypot(door.x-p.x,door.z-p.z)
        if(this.world.sight(eye,door)>=Math.hypot(d,eye.y-door.y)-.004)target={...bike,distance:d}
      }
    }
    let best:Door|undefined=target?{kind:'curb',target,distance:target.distance}:undefined
    for(const ride of this.cars){
      const v=ride.motor
      const distance=Math.max(0,Math.hypot(v.x-p.x,v.z-p.z)-v.width/2)
      if((!best||best.distance>distance)&&v.canEnter(p))best={kind:'car',ride,distance}
    }
    return best
  }
  private sit(seat:Object3D){
    seat.add(this.lead)
    this.lead.position.set(0,0,0)
    this.lead.rotation.set(0,0,0)
  }
  accept(taken:Ride){
    if(this.curb||!taken.motor.seated||this.cars.includes(taken))return
    this.cars.push(taken)
    this.sit(taken.model.seat)
    return taken.motor
  }
  board(door:Door){
    const fresh=this.nearest()
    if(!fresh||door.kind!==fresh.kind)return
    if(door.kind==='car'){
      const {motor,model}=door.ride
      if(fresh.kind!=='car'||fresh.ride!==door.ride||!motor.enter(this.walker))return
      this.sit(model.seat)
      return motor
    }
    if(fresh.kind!=='curb'||fresh.target.seed!==door.target.seed)return
    const t=fresh.target,model=this.parked.take(t.seed)
    if(!model)return
    this.refresh()
    const motor=new Motor(this.world,t.motorKind,t.x,t.z,t.yaw,t)
    motor.y=t.y;motor.damage=t.damage
    if(!motor.enter(this.walker)){
      this.parked.park(motor);this.refresh()
      return
    }
    this.onParking?.(t.seed)
    this.curb={motor,model}
    this.sit(model.seat)
    model.sync(motor)
    return motor
  }
  exit(motor:Motor){
    if(this.curb&&motor!==this.curb.motor)return false
    const floor=this.exitFloor
    if(!motor.exit(this.walker,floor?p=>floor(motor,p):undefined))return false
    this.detach(motor)
    return true
  }
  detach(motor:Motor){
    this.scene.add(this.lead)
    motor.seated=false;motor.speed=0
    if(this.curb?.motor===motor){
      this.beforePark?.(motor,this.curb.model)
      if(!this.parked.park(motor))throw Error('未能保留車輛位置')
      this.onParking?.(this.curb.model.target.seed,motor)
      this.curb=undefined
      this.refresh()
    }
  }
}
