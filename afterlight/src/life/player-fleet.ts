import type {Object3D} from 'three'
import type {createVehicle} from '../actors/index.ts'
import type {CurbDrive,CurbTarget,Parked} from '../roma/parked.ts'
import type {Physics} from '../sim/physics.ts'
import type {Walker} from '../sim/walk.ts'
import type {Position} from '../world/types.ts'
import {Motor} from '../sim/motor.ts'
import {ExitSpace} from './exit-space.ts'
import type {DepotDoor,DepotFleet} from './depot-fleet.ts'

export type Ride={motor:Motor;model:ReturnType<typeof createVehicle>}
type Door=DepotDoor|{kind:'curb';target:CurbTarget;distance:number}|{kind:'car';ride:Ride;distance:number}

/** Exactly one owner of a drivable car, its static footprint and the driver's seat. */
export class StreetFleet{
  private world:Physics
  private walker:Walker
  private lead:Object3D
  private scene:Object3D
  private parked:Parked
  private refresh:()=>void
  private cars:Ride[]
  depot?:DepotFleet
  curb?:{motor:Motor;model:CurbDrive}
  animateBays=false
  /** With a neighbour close by, the door opens part of the way and the driver slips in
   * sideways, as in any car park. How far it opens, from 0 to 1; undefined asks for the full swing. */
  narrowDoor?:number
  /** How far the door of the car being boarded may open. */
  doorReach=1
  entryArea?:ExitSpace
  exitArea?:ExitSpace
  private closing?:Motor
  exitFloor?:(motor:Motor,point:Position,sweep?:ExitSpace,reclaim?:number)=>number|undefined
  onParking?:(seed:number,motor?:Motor)=>void
  beforePark?:(motor:Motor,model:CurbDrive)=>void
  constructor(world:Physics,walker:Walker,lead:Object3D,scene:Object3D,cars:Ride[],parked:Parked,refresh:()=>void){
    this.world=world;this.walker=walker;this.lead=lead;this.scene=scene
    this.cars=cars;this.parked=parked;this.refresh=refresh
  }
  /** Live motors still owned by the road fleet. Curb and depot vehicles
   * return to their static colliders when the player gets out. */
  get roadVehicles():readonly Pick<Ride,'motor'>[]{return this.cars}
  nearest():Door|undefined{
    const p=this.walker
    if(this.curb||this.depot?.active||p.action==='vault'||p.action==='jump')return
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
    const bus=this.depot?.nearest(p)
    if(bus&&(!best||bus.distance<best.distance))best=bus
    for(const ride of this.cars){
      const v=ride.motor
      const distance=Math.max(0,Math.hypot(v.x-p.x,v.z-p.z)-v.width/2)
      if((!best||best.distance>distance)&&v.canEnter(p))best={kind:'car',ride,distance}
    }
    return best
  }
  private sit(seat:Object3D){
    seat.add(this.lead)
    this.exitArea=undefined
    this.lead.position.set(0,0,0)
    this.lead.rotation.set(0,0,0)
  }
  parkTransferred(ride:Ride){
    if(this.cars.some(c=>c.motor===ride.motor)||ride.motor.seated)throw Error('車輛已被接管')
    this.cars.push(ride)
  }
  accept(taken:Ride){
    if(this.curb||this.depot?.active||!taken.motor.seated||this.cars.includes(taken))return
    this.cars.push(taken)
    this.sit(taken.model.seat)
    return taken.motor
  }
  board(door:Door){
    const fresh=this.nearest()
    if(!fresh||door.kind!==fresh.kind)return
    if(door.kind==='depot'){
      if(fresh.kind!=='depot'||door.seed!==fresh.seed||door.plot!==fresh.plot)return
      const ride=this.depot?.board(fresh.seed,this.walker)
      if(!ride)return
      this.scene.add(ride.model.root);this.cars.push(ride)
      this.sit(ride.model.seat)
      this.onParking?.(fresh.seed)
      return ride.motor
    }
    if(door.kind==='car'){
      const {motor,model}=door.ride
      if(fresh.kind!=='car'||fresh.ride!==door.ride||!motor.enter(this.walker))return
      this.sit(model.seat)
      delete model.root.userData.unoccupied
      return motor
    }
    if(fresh.kind!=='curb'||fresh.target.seed!==door.target.seed)return
    const t=fresh.target,model=this.parked.take(t.seed)
    if(!model)return
    this.refresh()
    const motor=new Motor(this.world,t.motorKind,t.x,t.z,t.yaw,t)
    motor.y=t.y;motor.damage=t.damage
    const entry=this.animateBays&&(t.kind==='car'||model.seat.userData.hingedSaloon===true)?new ExitSpace(motor,this.walker):undefined
    // Test after taking back the static footprint. A failed reach must
    // restore that exact parking bay without registering a trip.
    const stands=(area?:ExitSpace)=>!this.exitFloor||Number.isFinite(this.exitFloor(motor,this.walker,area,t.seed))
    const level=Math.abs(this.walker.y-motor.y)<.17
    const swing=!entry||level&&entry.clearStatics(this.world)&&!this.cars.some(r=>entry.vehicle(r.motor))&&stands(entry)
    this.doorReach=swing?1:this.narrowDoor??1
    if(!swing&&!(this.narrowDoor&&level&&stands())||!motor.enter(this.walker)){
      this.parked.park(motor);this.refresh()
      return
    }
    this.onParking?.(t.seed)
    this.entryArea=entry
    this.curb={motor,model}
    this.sit(model.seat)
    model.sync(motor)
    return motor
  }
  exit(motor:Motor){
    const owner=this.curb??this.depot?.active
    if(owner&&motor!==owner.motor)return false
    const floor=this.exitFloor,seat=this.lead.parent
    const bay=this.animateBays&&!!this.curb&&(this.curb.model.target.kind==='car'||seat?.userData.hingedSaloon===true)&&this.curb.model.seat===seat
    const hinged=!owner&&motor.kind==='car'&&seat?.userData.hingedSaloon===true&&
      this.cars.some(r=>r.motor===motor&&r.model.seat===seat)
    this.doorReach=1
    const space=bay||hinged?new ExitSpace(motor):undefined
    const at=floor||space?(p:Position)=>{
      const sweep=space?.driver(p)?space:undefined
      const y=floor?floor(motor,p,sweep):motor.y
      if(y===undefined||!Number.isFinite(y))return
      if(sweep&&(!sweep.clearStatics(this.world)||this.cars.some(r=>sweep.vehicle(r.motor))))return
      return y
    }:undefined
    const left=this.depot?.active?this.depot.exit(this.walker,at):motor.exit(this.walker,at)
    if(!left)return false
    this.exitArea=space?.driver(this.walker)?space:undefined
    if(space&&!this.exitArea)motor.door=0
    this.entryArea=undefined
    if(bay&&this.exitArea){
      this.scene.add(this.lead)
      this.closing=motor
    }else this.detach(motor)
    return true
  }
  finishBayExit(){
    if(!this.closing)return
    this.exitArea=undefined
    this.detach(this.closing)
  }
  detach(motor:Motor){
    this.closing=undefined
    this.entryArea=undefined
    const bus=this.depot?.active
    if(bus&&bus.motor!==motor)return
    this.scene.add(this.lead)
    motor.seated=false;motor.speed=0
    if(bus){
      const i=this.cars.indexOf(bus)
      if(i>=0)this.cars.splice(i,1)
      const seed=this.depot!.park(motor)
      if(seed!==undefined)this.onParking?.(seed,motor)
    }
    if(this.curb?.motor===motor){
      this.beforePark?.(motor,this.curb.model)
      const lying=motor.toppled?{pitch:0,roll:motor.toppled*1.3,y:motor.y+.28}:undefined
      if(!this.parked.park(motor,lying))throw Error('未能保留車輛位置')
      this.onParking?.(this.curb.model.target.seed,motor)
      this.curb=undefined
      this.refresh()
    }
  }
}
