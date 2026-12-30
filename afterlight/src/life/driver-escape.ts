import type {ExchangeOptions} from '../actors/exchange.ts'
import {createNpcEncounterPose} from '../actors/npc-impact.ts'
import type {EncounterPose} from './encounters.ts'
import {driverLocal} from '../actors/driver-exit.ts'
import type {createPerson} from '../actors/person.ts'
import type {Physics,Vec3} from '../sim/physics.ts'
import {walkFloor} from '../world/walks.ts'
import {vehicleFootprint,type ParkedVehicle} from './traffic.ts'

type Person=ReturnType<typeof createPerson>
type Pedestrian=Vec3&{visible?:boolean}
type Ground=(x:number,z:number,y:number)=>number|undefined
const end=driverLocal(1),limit=9.6,radius=.38

/** Last frame of the driver's exit in street coordinates, +Z ahead. */
export function driverExitPoint(car:Vec3&{yaw:number}){
  const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
  return {x:car.x+end.x*c+end.z*s,y:car.y+end.y,z:car.z+end.z*c-end.x*s,yaw:car.yaw+end.yaw}
}
function carBlocks(car:ParkedVehicle,x:number,y:number,z:number){
  const roof=car.kind==='bus'?3.15:car.kind==='bike'?1.54:1.46
  if(y>=car.y+roof||car.y>=y+1.86)return false
  const dx=x-car.x,dz=z-car.z,c=Math.cos(car.yaw),s=Math.sin(car.yaw)
  const {side,half}=vehicleFootprint(car)
  return Math.abs(dx*c-dz*s)<side+radius&&Math.abs(dx*s+dz*c)<half+radius
}
function near(p:Pedestrian,x:number,y:number,z:number){
  return p.visible!==false&&Math.abs(p.y-y)<1.86&&(p.x-x)**2+(p.z-z)**2<.73**2
}

/** Caller owns the original person, reparents it to StreetLife.root and
 * disposes it. Never move the player's Rapier character controller here. */
export class DriverEscape{
  readonly person:Person
  readonly id:number
  readonly variant:number
  readonly activity='walk'
  visible=true
  // Frustum loss hides a target without ending its physical lifetime.
  onCamera=true
  downSeconds=170/60
  private overlay?:ReturnType<typeof createNpcEncounterPose>
  private lastPose=-Infinity
  x:number;y:number;z:number;yaw:number
  speed=0;distance=0
  private readonly heading:number
  private readonly car:ParkedVehicle
  private readonly world:Pick<Physics,'isClear'>
  private readonly floor:Ground
  private readonly exchange?:ExchangeOptions
  constructor(car:ParkedVehicle,person:Person,world:Pick<Physics,'isClear'>,floor?:Ground,exchange?:ExchangeOptions){
    this.exchange=exchange
    const p=driverExitPoint(car)
    const source=person.root.userData.id??person.root.id
    // Ordinary walk-plan IDs are 32-bit hashes. Keep the traffic slot on
    // the mesh, and disambiguate the low service IDs for combat targeting.
    this.id=source>0xffffffff?source:30_000_000_000+source
    this.variant=person.root.userData.variant??(source%8+3)%8
    this.x=p.x;this.y=p.y;this.z=p.z;this.heading=this.yaw=p.yaw
    this.car=car;this.person=person;this.world=world
    this.floor=floor??((x,z,y)=>Math.abs(y)<.2?walkFloor(x,z)??y:y)
    this.follow()
  }
  follow(){
    const {root}=this.person
    root.position.set(this.x,this.y,this.z)
    root.rotation.set(0,this.yaw,0)
  }
  private ground=(x:number,z:number)=>{
    const y=this.floor(x,z,this.y)
    return y!==undefined&&Math.abs(y-this.y)<=.14?y:this.y
  }
  update(dt:number,cars:readonly ParkedVehicle[],people:readonly Pedestrian[],player?:Pedestrian|ParkedVehicle){
    if(!Number.isFinite(dt)||dt<=0||this.distance>=limit)return
    // Turn outwards from the rear quarter. At most 8 cm per capsule check,
    // including on a stalled frame. Look a little ahead to prevent creeping
    // into a blocker on repeated attempts to accelerate from rest.
    for(let left=Math.min(dt,5);left>1e-9;){
      const tick=Math.min(left,1/45),remaining=limit-this.distance
      const speed=Math.min(3.45,this.speed+6.4*tick,Math.sqrt(9*remaining))
      const step=Math.min(remaining,(this.speed+speed)*.5*tick)
      const yaw=this.heading+.29*Math.min(1,this.distance/1.55)
      const sx=Math.sin(yaw),sz=Math.cos(yaw)
      const x=this.x+sx*.08,z=this.z+sz*.08,y=this.floor(x,z,this.y)
      const u=this.x+sx*step,v=this.z+sz*step,h=this.floor(u,v,this.y)
      if(h===undefined||!Number.isFinite(h)||Math.abs(h-this.y)>.14||
        y===undefined||!Number.isFinite(y)||Math.abs(y-this.y)>.14||
        !this.world.isClear(x,y,z,radius)||carBlocks(this.car,x,y,z)||
        cars.some(c=>c!==this.car&&carBlocks(c,x,y,z))||
        people.some(p=>p!==this&&near(p,x,y,z))||
        player&&('kind' in player?carBlocks(player,x,y,z):near(player,x,y,z))){
        this.speed=0
        return
      }
      this.x=u;this.y=h;this.z=v;this.yaw=yaw
      this.distance+=step
      if(step>=remaining){this.speed=0;this.distance=limit;return}
      this.speed=speed;left-=tick
    }
  }
  get settled(){return this.distance>=limit}
  get action(){return this.speed>2.6?'run':this.speed>0?'walk':'idle'}
  draw(time:number,pose?:EncounterPose){
    this.follow()
    if(pose)this.person.root.rotation.y=pose.yaw
    this.person.pose({action:pose?'idle':this.action,speed:pose?0:this.speed,time,ground:this.ground})
    this.person.act(pose&&{pose,foe:true,variant:this.id%7,downSeconds:this.downSeconds})
    if(pose&&!this.overlay)this.overlay=createNpcEncounterPose(this.person,this.exchange)
    this.overlay?.apply(Math.min(.15,Math.max(0,time-this.lastPose)),pose,undefined,this.ground)
    this.lastPose=time
  }
  dispose(){
    if(!this.visible)return
    this.visible=false
    this.overlay?.dispose()
    this.person.dispose()
  }
}
