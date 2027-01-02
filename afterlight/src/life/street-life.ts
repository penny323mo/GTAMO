import {rearScreen,type RearScreen} from '../render/rear-screen.ts'
import type {Display} from '../render/engine.ts'
import type {NpcImpactOptions} from '../actors/npc-impact.ts'
import type {ExitSpace} from './exit-space.ts'
import type {DuelTurns} from './duel-turns.ts'
import {surface} from '../world/street.ts'
import {walkFloor} from '../world/walks.ts'
import {wrap} from '../sim/walk.ts'
import {doorSwing} from '../actors/door-pull.ts'
import {createDriverExit} from '../actors/driver-exit.ts'
import {DriverEscape} from './driver-escape.ts'
import {FormerDrivers} from './former-drivers.ts'
import {collide,hurt,rocking,type Crash} from './crash.ts'
import {Wreckage} from './wreckage.ts'
import {SkidMarks} from './skid-marks.ts'
import {Patrol} from './patrol.ts'
import {swallows} from './swallows.ts'
import {witness} from './onlookers.ts'
import type {Offence} from './police.ts'
import type {CarStyle} from '../actors/car-styles.ts'
import {createPatrolCar,type PatrolCar} from '../actors/patrol-car.ts'
import {doorRoute,gripPoint,gap,pullSpace} from './door-route.ts'
import {pedestrianFloor} from './pedestrian-floor.ts'
import type {ContactPools} from '../render/ground-light.ts'
import {createNpcEncounterPose as createEncounterPose} from '../actors/npc-impact.ts'
import type {Reach} from '../actors/surrender.ts'
import {turnResident,holdResidentTurn,finishResidentTurn,faceResident} from '../actors/npc-pivot.ts'
import type {EncounterPose} from './encounters.ts'
import { contacts,turnClips,type Walker,type Driver } from './contacts.ts'
import { approaching,Hail,jackable } from './hail.ts'
import { Motor,type TurnCheck } from '../sim/motor.ts'
import type { Walker as Player } from '../sim/walk.ts'
import type {VehicleSupport} from '../sim/vehicle-support.ts'
import type { Physics,Obstacle } from '../sim/physics.ts'
import {separation} from '../sim/parking-impact.ts'
import { Wayfinding } from './wayfinding.ts'
import { cityPaint, lineNumber } from '../actors/transit.ts'
import { operatorOf } from '../world/bus-stops.ts'
import { Frustum, Group, Matrix4, Mesh, MeshBasicMaterial, Sphere, type BufferGeometry, type Camera, type Material, type Object3D } from 'three'
import { createPerson,createVehicle } from '../actors/index.ts'
import {keepIdleVehicles} from '../actors/vehicle.ts'
import type { District,Edge,Position } from '../world/types.ts'
import type { Elevations } from '../world/street.ts'
import { Traffic,vehicleFootprint,type Encounters,type ParkedVehicle,type StreetObstacle,type TrafficCar,type Resident,type Crowd } from './traffic.ts'

type View=Position & {district:District;altitude:Elevations}
type Person=ReturnType<typeof createPerson>
type Vehicle=ReturnType<typeof createVehicle>
type Reactions=Encounters&{downTicks?:number;paceOf?:(id:number)=>number|undefined;turns?:DuelTurns;npcDrawPose?:(who:Resident)=>EncounterPose|undefined;npcPose?:(id:number)=>EncounterPose|undefined;hud?:{targetId?:number;locked?:boolean}}
type WalkerModel={
  person:Person;variant:number;high:boolean;last:number;action:string
  stumble?:number;facing?:number;speed?:number;crossing?:boolean;held?:boolean
  response?:EncounterPose;overlay?:ReturnType<typeof createEncounterPose>
}
type CarModel={model:Vehicle;person:Person;near:boolean;last:number;steer:number;empty?:boolean;sight?:ReturnType<RearScreen['attach']>}
const paint={
  car:[0x304b69,0xc0c8c4,0x973e31,0x255957,0xe4b352],
  bike:[0xf3ca72,0x245c7f,0xbe493b,0x95b3a4],
  bus:[0x287e78]
}
/** Each line goes out in the colours of the company that runs it. */
// Car numbers come in steps, so the share of older green buses goes by a prime.
export const cityBus=(line:string,id:number)=>operatorOf(line)==='transmac'?cityPaint.transmac:id%97%6?cityPaint.tcm:cityPaint.tcmOld
/** Lit numbers by line, shared by all buses and kept: there are only so many lines. */
const lines=new Map<string,BufferGeometry>(),lit=new MeshBasicMaterial({vertexColors:true,toneMapped:false})
const shortHair=[4,2]
/** Which of the cast is at the wheel. A bun or long hair would come through a helmet. */
export const driverLook=(c:{id:number;kind:string})=>c.kind==='bike'?shortHair[Math.abs(c.id)%3%2]!:(c.id%8+3)%8
/** What drives past on a Macau street: many white, silver and black cars, tall hatchbacks, people carriers and black taxis. */
const localCars:readonly (readonly [number,CarStyle])[]=[
  [0xe9ebea,'hatch'],[0x15181c,'taxi'],[0x1b1f25,'mpv'],[0xc0c8c4,'saloon'],[0x973e31,'hatch'],[0xe6e4de,'mpv'],[0x15181c,'taxi'],[0x304b69,'electric'],[0x6d7479,'hatch'],
]
function shadows(person:Person,enabled:boolean) {
  person.root.children[0].castShadow=enabled
  const helmet=person.root.getObjectByName('helmet')
  if(helmet)helmet.castShadow=enabled
}

const range2=(p:Position,camera:Camera)=>(p.x-camera.matrixWorld.elements[12])**2+(p.z-camera.matrixWorld.elements[14])**2

/** Traffic owns movement. This attachment owns its models but never the player's parked fleet. */
/** Whether a bystander stands right in front of the lens, over the hero. Only
 * close to the lens: further out a passing figure hides little and belongs there. */
export function hides(lens:{x:number;z:number},hero:{x:number;z:number}|undefined,p:{x:number;z:number},ease=0){
  if(!hero)return false
  const dx=hero.x-lens.x,dz=hero.z-lens.z,far=Math.hypot(dx,dz)
  if(far<1||far>9)return false
  const along=((p.x-lens.x)*dx+(p.z-lens.z)*dz)/far,side=Math.abs((p.x-lens.x)*dz-(p.z-lens.z)*dx)/far
  // The nearer to the lens, the more of the picture a shoulder takes up.
  return along>-.3&&along<Math.min(2.3,far-.55)+ease&&side<.42+.3*Math.max(0,along)/2.3+ease
}

export class StreetLife {
  readonly root=new Group()
  readonly stats={people:0,vehicles:0,drivers:0,nearPeople:0,signals:0,stops:0,contacts:0,impacts:0}
  traffic?:Traffic
  support?:VehicleSupport
  private view?:View
  private floor?:ReturnType<typeof pedestrianFloor>
  private readonly circuit:Edge[]
  private readonly parked:ParkedVehicle[]
  private readonly shifted=new Set<ParkedVehicle>()
  private readonly relocated=new Map<number,ParkedVehicle>()
  private readonly scene:Object3D
  private request?:Hail
  private grab?:{car:TrafficCar;route:NonNullable<ReturnType<typeof doorRoute>>;phase:'approach'|'pull'
    progress:number;elapsed:number;exit?:ReturnType<typeof createDriverExit>}
  aimedAt?:number
  readonly displaced=new FormerDrivers(this.root,id=>this.aimedAt===id||
    this.heldBy?.hud?.targetId===id||!!this.heldBy?.holds(id))
  get formerDrivers(){return this.displaced.people}
  private heldBy?:Reactions
  private driving=false
  private readonly walkers=new Map<number,WalkerModel>()
  private readonly cars=new Map<number,CarModel>()
  private rearPrograms?:Set<Material>
  private readonly frustum=new Frustum()
  private readonly clip=new Matrix4()
  private readonly sphere=new Sphere()
  private readonly bodyDamage=new Map<number,number>()
  private readonly furniture:Wayfinding
  private disposed=false

  readonly exchange?:NpcImpactOptions
  constructor(scene:Object3D,circuit:Edge[],parked:readonly ParkedVehicle[]=[],exchange?:NpcImpactOptions) {
    this.exchange=exchange
    this.circuit=circuit
    this.parked=parked.slice()
    this.scene=scene
    this.furniture=new Wayfinding(this.root,circuit)
    this.root.name='street-life'
    scene.add(this.root)
  }
  get encounters(){return this.heldBy}
  set encounters(value:Reactions|undefined){
    this.heldBy=value
    if(this.traffic)this.traffic.encounters=value
  }
  residentModel(id:number){return this.walkers.get(id)?.person??this.formerDrivers.find(e=>e.id===id)?.person}
  /** Physics already owns the parked solid. Traffic needs a lightweight
   * footprint for yielding, never another mesh or a retained driving rig. */
  parkCurb(seed:number,motor?:Motor){
    const old=this.relocated.get(seed)
    if(old){
      const i=this.parked.indexOf(old)
      if(i!==-1)this.parked.splice(i,1)
      this.relocated.delete(seed);this.shifted.delete(old)
    }
    if(motor){
      const {x,y,z,yaw,kind,width,length}=motor,pose={x,y,z,yaw,kind,width,length}
      this.relocated.set(seed,pose)
      this.parked.push(pose)
    }
  }
  /** Whether a parked vehicle stands beside a spot. */
  besideParked?:(x:number,z:number)=>boolean
  /** Nobody and nothing stands or drives where a vehicle is to be parked. */
  bayFree(b:{x:number;z:number}){
    const off=(p:{x:number;z:number},r:number)=>Math.hypot(p.x-b.x,p.z-b.z)>r
    return this.parked.every(c=>off(c,5))&&(!this.traffic||this.traffic.cars.every(c=>off(c,5.5))&&this.traffic.people.every(p=>off(p,2)))
  }
  // One proxy keeps AI and door queries current. Physics already casts
  // this exact vehicle. A second SAT response would erase the impulse.
  shiftCurb(seed:number,box:Obstacle){
    let car=this.relocated.get(seed)
    if(!car){
      car={kind:'car',x:box.x,y:box.base??0,z:box.z,yaw:box.yaw,width:box.width,length:box.depth}
      this.relocated.set(seed,car);this.parked.push(car)
    }
    car.x=box.x;car.z=box.z;car.yaw=box.yaw
    this.shifted.add(car)
  }
  readonly parkingClear=(seed:number,box:Obstacle)=>{
    const y=box.base??0,s=Math.sin(box.yaw),c=Math.cos(box.yaw)
    const same=this.relocated.get(seed)
    for(const u of [-box.width/2,box.width/2])for(const v of [-box.depth/2,box.depth/2]){
      const x=box.x+u*c+v*s,z=box.z-u*s+v*c
      const floor=walkFloor(x,z)
      if(floor!==undefined&&Math.abs(floor-y)>.075)return false
    }
    if(this.view){
      const deck=surface(this.view.district,this.view.altitude,box.x,box.z,y)
      if(deck.kind==='sea'||Math.abs(deck.y-y)>.25)return false
    }
    const clear=(car:ParkedVehicle)=>{
      if(car===same||car.seated||Math.abs(car.y-y)>2.2||
        Math.abs(car.x-box.x)>9||Math.abs(car.z-box.z)>9)return true
      const {side,half}=vehicleFootprint(car)
      return separation(box,{x:car.x,z:car.z,yaw:car.yaw,width:side*2,depth:half*2})>.024
    }
    const person=(p:{x:number;y:number;z:number})=>{
      if(Math.abs(p.y-y)>1.8)return true
      const x=p.x-box.x,z=p.z-box.z
      return Math.abs(x*c-z*s)>box.width/2+.35||Math.abs(x*s+z*c)>box.depth/2+.35
    }
    return this.parked.every(clear)&&this.formerDrivers.every(person)&&
      (!this.traffic||this.traffic.cars.every(clear)&&this.traffic.people.every(person))
  }
  // The active traffic lists are already local to the loaded district.
  readonly clearTurn:TurnCheck=(v,yaw,path,contact)=>{
    // A retained side reaction needs the very same live vehicle. A
    // veto from a different corner cannot extend an expired contact.
    if(contact)return !this.traffic?.cars.includes(contact)||!turnClips(v,yaw,contact,path)
    for(const c of this.parked)if(c!==v&&!c.seated&&!this.shifted.has(c)&&turnClips(v,yaw,c,path))return false
    const sim=this.traffic
    if(sim){
      for(const c of sim.cars)if(turnClips(v,yaw,c,path))return false
      for(const p of sim.people)if(turnClips(v,yaw,p,path))return false
    }
    for(const p of this.formerDrivers)if(turnClips(v,yaw,p,path))return false
    return true
  }
  doorFree(x:number,y:number,z:number,own?:Motor,sweep?:ExitSpace,reclaim?:number){
    // The newly built Motor is a different object from the stored traffic proxy.
    // Ignore precisely the car being picked up, not other overlapping proxies.
    const returning=reclaim===undefined?undefined:this.relocated.get(reclaim)
    const clear=(car:ParkedVehicle)=>{
      if(car===own||car===returning)return true
      if(sweep?.vehicle(car))return false
      if(Math.abs(car.y-y)>1.6)return true
      const dx=x-car.x,dz=z-car.z,s=Math.sin(car.yaw),c=Math.cos(car.yaw)
      const body=vehicleFootprint(car)
      const half=car.kind==='bus'?Math.max(4.66,body.half):body.half
      const side=car.kind==='bus'?Math.max(1.22,body.side):body.side
      return Math.abs(dx*c-dz*s)>side+.35||Math.abs(dx*s+dz*c)>half+.35
    }
    if(this.displaced.blocks(x,y,z)||sweep&&this.formerDrivers.some(p=>sweep.person(p)))return false
    if(this.traffic?.people.some(p=>(Math.abs(y-p.y)<1.6&&Math.hypot(x-p.x,z-p.z)<.69)||sweep?.person(p)))return false
    // Traffic brakes at 4.2 m/s². Prefer another landing if a moving
    // vehicle cannot stop before the swept area at its current speed.
    return this.parked.every(clear)&&(!this.traffic||this.traffic.cars.every(c=>
      clear(c)&&(!sweep||!c.speed||sweep.approach(c)>=c.speed*c.speed/8.4)))
  }
  get hailing(){return this.request?.status}
  /** The traffic car now standing for the player. */
  get hailed(){return this.request?.car}
  private candidate(player:Walker,physics:Physics){
    if(!this.traffic||this.driving||this.request||this.disposed)return
    return approaching(player,physics,this.traffic,this.parked)
  }
  canHail(player:Walker,physics:Physics){return !!this.candidate(player,physics)}
  hail(player:Walker,physics:Physics){
    const c=this.candidate(player,physics)
    if(!c)return
    this.request=new Hail(c,player,physics)
    return this.hailing
  }
  jackable(player:Walker,physics:Physics){
    if(!this.traffic||this.driving||this.request||this.disposed)return
    return jackable(player,physics,this.traffic,this.parked)
  }
  /** Step in front of a driver. Unlike a hail, any nearby car will do. */
  jack(car:TrafficCar,player:Walker,physics:Physics){
    if(this.request||this.driving||!this.traffic?.cars.includes(car)||car.kind==='bus')return false
    this.request=new Hail(car,player,physics,true)
    return true
  }
  private clearDoor(physics:Physics,x:number,y:number,z:number,radius?:number){
    if(!physics.isClear(x,y,z,radius)||!this.doorFree(x,y,z))return false
    const floor=this.driverFloor(x,z,y)
    return floor!==undefined&&Math.abs(floor-y)<=.14
  }
  private readonly driverFloor=(x:number,z:number,y:number)=>{
    if(!this.view)return y
    const q=surface(this.view.district,this.view.altitude,x,z,y)
    return walkFloor(x,z)??(q.kind==='sea'?undefined:q.y)
  }
  get pulling(){return this.grab}
  // Last fixed step with the hand on the still-closed door. A slow
  // display must draw this pose before consuming the rest of its backlog.
  holdLatch(dt:number){
    const g=this.grab
    return g?.phase==='pull'&&g.car.door===0&&doorSwing(this.nextPull(g.progress,dt))>0
  }
  private nextPull(progress:number,dt:number){return Math.min(1,progress+dt/1.65)}
  pullRoute(p:Player,physics:Physics){
    const c=this.request?.car
    if(!c||this.grab||!this.canTake(p,physics)||!this.displaced.canReserve(p))return
    // Hurrying round the car, the player may brush a post on the way. The
    // space beside the door itself keeps its full width in stepPull.
    const jack=this.request!.reach>4
    return doorRoute(p,c,(x,y,z)=>this.clearDoor(physics,x,y,z,jack?.27:undefined),this.request!.reach)
  }
  beginPull(p:Player,physics:Physics){
    const route=this.pullRoute(p,physics),car=this.request?.car
    if(!route||!car||!this.displaced.reserve(p))return false
    p.stopOnSurfaceChange()
    this.grab={car,route,elapsed:0,phase:'approach',progress:0}
    return true
  }
  /** Someone drawn with both hands on a point, here a prisoner's wrists. */
  reach?:Reach&{id:number}
  posePull(){
    const g=this.grab
    if(!g||!g.exit)return
    const e=this.cars.get(g.car.id)!
    g.exit.apply(g.progress)
    return e.person
  }
  private abandonPull(){
    const g=this.grab
    this.grab=undefined
    if(!g?.exit)return
    const e=this.cars.get(g.car.id)
    g.exit.reset()
    if(e){
      e.model.seat.add(e.person.root)
      e.last=-Infinity
      g.car.door=0
    }
  }
  stepPull(dt:number,p:Player,physics:Physics){
    const g=this.grab,c=g?.car
    if(!c||!g||!(dt>0))return
    const sim=this.traffic
    if(!sim||this.request?.car!==c||c.kind!=='car'||c.speed!==0||c.stoppedFor!=='hail'||!c.pickup||
      !sim.cars.includes(c)||Math.abs(c.y-p.y)>.16||(g.elapsed+=dt)>7){
      this.cancelHail();return
    }
    if(g.phase==='approach'){
      const target=g.route[0],d=gap(p,target),step=Math.min(d,dt*(this.request.reach>4?4.3:3.18))
      const scale=d>0?step/d:0
      let dx=(target.x-p.x)*scale,dz=(target.z-p.z)*scale
      const moved=physics.move(p,{x:dx,y:0,z:dz})
      // Brush past a neighbouring bumper as long as there is still headway.
      const slide=moved.x*dx+moved.z*dz>.3*step*step&&this.request.reach>4
      if(slide){dx=moved.x;dz=moved.z}
      if(!slide&&Math.hypot(moved.x-dx,moved.z-dz)>.001||this.displaced.blocks(p.x+dx,c.y,p.z+dz,p)||
        !this.clearDoor(physics,p.x+dx,c.y,p.z+dz,this.request.reach>4?.27:undefined)){
        this.cancelHail();return
      }
      const goal=gripPoint(c,0),last=g.route.length===1
      const heading=last&&d<.35?goal.yaw:Math.atan2(dx,dz)
      p.yaw+=wrap(heading-p.yaw)*Math.min(1,17*dt)
      p.x+=dx;p.z+=dz;p.speed=step/dt;p.action=p.speed>2.9?'run':p.speed>.1?'walk':'idle'
      if(gap(p,target)>.012)return
      if(!last){g.route.shift();return}
      if(Math.abs(wrap(goal.yaw-p.yaw))>.045)return
      const clear=(x:number,y:number,z:number)=>this.clearDoor(physics,x,y,z)
      if(!pullSpace(c,clear)||!this.canTake(p,physics)){this.cancelHail();return}
      const e=this.driverModel(c,true)
      if(!e.model.root.parent)this.root.add(e.model.root)
      e.model.root.position.set(c.x,c.y,c.z);e.model.root.rotation.y=c.yaw
      e.person.setLod('high');e.near=true
      e.person.pose({action:'drive',vehicle:'car',time:g.elapsed,speed:0,steer:c.steer})
      g.exit=createDriverExit(e.person)
      e.model.root.add(e.person.root)
      g.phase='pull'
      p.yaw=goal.yaw;p.speed=0;p.action='idle'
      this.posePull()
      return
    }
    g.progress=this.nextPull(g.progress,dt)
    if(g.progress>1-1e-7)g.progress=1
    const q=gripPoint(c,g.progress)
    // Traffic advances before the interaction. A pedestrian or arriving car
    // can enter the landing zone even on the final tick before handoff.
    if(gap(q,p)>.13||!this.clearDoor(physics,q.x,c.y,q.z)||this.displaced.blocks(q.x,c.y,q.z,p)||
      !pullSpace(c,(x,y,z)=>this.doorFree(x,y,z))){
      this.cancelHail();return
    }
    p.x=q.x;p.z=q.z;p.yaw=q.yaw
    c.door=doorSwing(g.progress)
    if(g.progress<1)return
    const e=this.cars.get(c.id)!
    this.posePull()
    if(!sim.release(c)){this.cancelHail();return}
    this.grab=undefined
    const motor=this.claim(c,e.model,physics)
    motor.door=1
    e.model.root.userData.unoccupied=true
    const driver=new DriverEscape(motor,e.person,physics,this.driverFloor,this.exchange)
    driver.flees=this.driversFlee
    this.displaced.add(driver)
    return {motor,model:e.model}
  }
  driversFlee=false
  private readonly lens={x:0,y:0,z:0}
  private hero?:{x:number;z:number}
  /** From the lens, over nothing but solid buildings in between. */
  private readonly inSight=(x:number,z:number)=>{
    // On arrival the picture is still taken from the last place: look from
    // where the player now stands instead.
    const me=this.traffic?.centre,late=!!me&&Math.hypot(this.lens.x-me.x,this.lens.z-me.z)>14
    const from=late?{x:me.x,y:1.6,z:me.z}:this.lens,far=Math.hypot(x-from.x,z-from.z)
    return !this.bodies?.sight||this.bodies.sight(from,{x,y:1.5,z})>=far-1.2
  }
  /** Vehicles exchange momentum, crumple and throw whoever is unprotected. */
  set momentum(world:Pick<Physics,'isClear'>&Partial<Pick<Physics,'sight'>>|undefined){
    this.bodies=world
    if(world&&!this.wreckage){this.wreckage=new Wreckage();this.marks=new SkidMarks();this.root.add(this.wreckage.root,this.marks.mesh)}
    if(this.traffic){this.traffic.openAt=this.open;this.traffic.inSight=this.inSight}
  }
  readonly crashes:Crash[]=[]
  wreckage?:Wreckage
  marks?:SkidMarks
  private drawn=0
  private bodies?:Pick<Physics,'isClear'>&Partial<Pick<Physics,'sight'>>
  private readonly open=(x:number,y:number,z:number)=>this.bodies!.isClear(x,y,z,.22)
  private readonly crash=(drive:Driver,car:TrafficCar,nx:number,nz:number)=>{
    const fell=!!car.knock?.fallen
    const c=collide(drive,car,nx,nz);c.carId=car.id
    const damage=hurt(drive,c)
    if('shock'in drive)drive.shock=Math.max(drive.shock as number,c.closing)
    if(c.closing>1.4)this.crashes.push(c)
    // A wreck stays where it was thrown while people can still look at it.
    if(car.knock?.hard)car.knock.hold=Math.max(car.knock.hold,60)
    const entry=this.cars.get(car.id)
    // Hard enough to ring about, and the player's own doing.
    if(c.closing>7&&drive.speed>7&&!(car instanceof Patrol))this.onOffence?.('crash')
    if(c.closing>2.3){
      this.bruise(entry?.model,car,c,-1)
      this.wreckage?.burst(c,car.y)
      this.bodyDamage.set(car.id,Math.min(1,(this.bodyDamage.get(car.id)??0)+(c.closing-2.3)**2*.0035))
    }
    if(!fell&&car.knock?.fallen&&entry&&!entry.empty){
      const person=entry.person
      entry.person=createPerson({variant:0,lod:'low'});entry.person.root.visible=false;entry.empty=true
      entry.model.seat.add(entry.person.root)
      if(!this.fling(person,car,c.vx*1.15,c.vz*1.15,1.5+c.closing*.17))person.dispose()
    }
    return damage
  }
  /** Dent a model where a blow reached it. The normal points at the player. */
  bruise(model:Partial<Pick<Vehicle,'crush'>>|undefined,at:Position&{y:number;yaw:number},c:Pick<Crash,'x'|'z'|'nx'|'nz'|'closing'>,way:1|-1){
    if(!model?.crush)return
    const s=Math.sin(at.yaw),k=Math.cos(at.yaw),dx=c.x-at.x,dz=c.z-at.z
    model.crush(dx*k-dz*s,.62,dx*s+dz*k,way*(c.nx*k-c.nz*s),way*(c.nx*s+c.nz*k),Math.min(.42,.035+(c.closing-2)*.028))
  }
  /** Turn a rider or a pedestrian into a body that flies, lies and gets up. */
  private fling(person:Person,at:Position&{y:number;kind?:TrafficCar['kind'];lift?:number},vx:number,vz:number,rise:number){
    if(!this.bodies||!this.displaced.reserve(at,true))return false
    const yaw=Math.atan2(-vx,-vz)
    const e=new DriverEscape({kind:'bike',x:at.x,y:at.y,z:at.z,yaw,speed:0} as ParkedVehicle,person,this.bodies,this.driverFloor,this.exchange)
    e.x=at.x;e.y=at.y;e.z=at.z;e.yaw=yaw;e.flees=true
    e.thrown={vx,vz,lift:at.lift??(at.kind?.75:.12),rise,age:0,span:4.6+Math.min(3,Math.hypot(vx,vz)*.22),rest:60}
    e.follow()
    this.displaced.add(e)
    return true
  }
  /** Every vehicle on the street, whoever's it is. */
  *vehicles(){yield* this.parked;yield* this.traffic?.cars??[]}
  private leaning={who:undefined as unknown,ticks:0,at:0}
  /** Somebody against the bumper of a slow car steps out of the way. Whoever
   * cannot must not pin it to the spot for ever: let it ease past. */
  private creep(who:unknown,aside:()=>boolean){
    const l=this.leaning,now=this.stats.contacts
    if(l.who!==who||now-l.at>30){l.who=who;l.ticks=0}
    l.at=now
    return !aside()&&++l.ticks>60||l.ticks++>150
  }
  private readonly runOver=(drive:Driver,person:Walker)=>{
    const s=Math.sin(drive.yaw),k=Math.cos(drive.yaw),v=drive.speed
    const old=this.formerDrivers.find(e=>e===person)
    if(old){
      if(Math.abs(v)<3||this.heldBy?.holds(old.id))return this.creep(old,()=>false)
      const w=Math.sign((old.x-drive.x)*k-(old.z-drive.z)*s)||1,vx=s*v*.95+k*w*1.7,vz=k*v*.95-s*w*1.7
      old.yaw=Math.atan2(-vx,-vz);old.flees=true;old.distance=0
      old.thrown={vx,vz,lift:.12,rise:1.2+Math.min(2.1,Math.abs(v)*.11),age:0,span:4.8,rest:60}
      this.crashes.push({x:old.x,y:old.y+.8,z:old.z,nx:-s,nz:-k,closing:Math.abs(v),kind:'bike',carId:-1,vx:0,vz:0})
      return true
    }
    const sim=this.traffic,n=sim?.people.find(p=>p===person)
    if(!sim||!n)return false
    const held=this.heldBy?.holds(n.id)
    if(Math.abs(v)<3||held)return this.creep(n,()=>!held&&n.makeRoom(drive,.035,this.open))
    const entry=this.walkers.get(n.id),side=Math.sign((n.x-drive.x)*k-(n.z-drive.z)*s)||1
    const body=entry?.person??createPerson({variant:n.variant,figure:n.figure,seed:n.id,lod:'high',dyed:!n.figure})
    if(!this.fling(body,n,s*v*.95+k*side*1.7,k*v*.95-s*side*1.7,1.2+Math.min(2.1,Math.abs(v)*.11))){
      if(!entry)body.dispose()
      // No body to spare: brushed aside. Nobody stands like a post before a moving car.
      n.makeRoom(drive,.5,this.open);n.alarm(drive,7)
      drive.speed*=.9;if(drive.ride)drive.ride.u*=.9
      return true
    }
    if(entry){entry.overlay?.dispose?.();this.walkers.delete(n.id)}
    sim.take(n)
    if(this.crowd)witness(sim.people,{x:n.x,y:n.y,z:n.z},true)
    else for(const o of sim.people)if(Math.hypot(o.x-n.x,o.z-n.z)<14)o.alarm(drive,7)
    this.onOffence?.('knockdown')
    drive.speed*=.86
    if(drive.ride)drive.ride.u*=.86
    this.crashes.push({x:n.x,y:n.y+.8,z:n.z,nx:-s,nz:-k,closing:Math.abs(v),kind:'bike',carId:-1,vx:0,vz:0})
    return true
  }
  /** Set before the first district arrives. */
  crowd?:Crowd
  cancelHail(){
    this.abandonPull()
    this.request?.cancel()
    this.request=undefined
  }
  canTake(player:Walker,physics:Physics){
    return !!(this.request&&this.traffic&&this.request.canTake(player,physics,this.traffic,this.parked))
  }
  private motor(c:TrafficCar,physics:Physics){
    const motor=new Motor(physics,c.kind,c.x,c.z,c.yaw)
    motor.y=c.y;motor.distance=c.distance;motor.steer=c.steer;motor.damage=this.bodyDamage.get(c.id)??0
    return motor
  }
  /** Cars taken over that carry a taxi's sign. */
  readonly taxis=new WeakSet<Motor>()
  forHire(c:TrafficCar){return c.kind==='car'&&this.localCars&&!(c instanceof Patrol)&&localCars[c.id%localCars.length][1]==='taxi'}
  private claim(c:TrafficCar,model:Vehicle,physics:Physics,motor=this.motor(c,physics)){
    this.cancelHail()
    this.cars.get(c.id)?.sight?.release()
    this.cars.delete(c.id);this.bodyDamage.delete(c.id)
    if(this.forHire(c))this.taxis.add(motor)
    this.parked.push(motor)
    this.driving=motor.seated
    this.scene.add(model.root)
    model.root.userData.role='player-vehicle'
    model.root.position.set(c.x,c.y,c.z);model.root.rotation.y=c.yaw
    model.root.children[0].castShadow=true
    model.pose({distance:motor.distance,steer:motor.steer,damage:motor.damage,door:motor.door,lights:this.night>.32})
    return motor
  }
  /** Pass model ownership to Game.cars only after the real Motor accepts the
   * player. Failed entry leaves the driver, simulation and resources intact. */
  takeHail(player:Player,physics:Physics){
    const c=this.request?.car
    if(!c||this.grab||!this.traffic||!this.canTake(player,physics))return
    const id=c.id,motor=this.motor(c,physics)
    if(!motor.enter(player))return
    const entry=this.cars.get(id)
    const model=entry?.model??this.makeCar(c)
    if(!this.traffic.release(c)){
      if(!entry)model.dispose()
      return
    }
    // A rider is hauled off the far side and gets up again on the road.
    const s=Math.sin(c.yaw),k=Math.cos(c.yaw),far=(player.x-c.x)*k-(player.z-c.z)*s>0?-1:1
    if(entry&&!(c.kind==='bike'&&!entry.empty&&this.fling(entry.person,{x:c.x+k*far*.35,z:c.z-s*far*.35,y:c.y,lift:.3},k*far*2.3,-s*far*2.3,1)))entry.person.dispose()
    this.claim(c,model,physics,motor)
    return {id,motor,model}
  }
  /** A parked car for the player to take, outside the traffic. */
  provide(kind:'car'|'bike',at:Position&{y?:number;yaw:number},physics:Physics,like?:TrafficCar){
    const motor=new Motor(physics,kind,at.x,at.z,at.yaw),model=like?this.makeCar(like):createVehicle(kind,0x8c2f36)
    if(like&&this.forHire(like))this.taxis.add(motor)
    motor.y=at.y??0
    this.parked.push(motor);this.scene.add(model.root)
    Object.assign(model.root.userData,{role:'player-vehicle',id:'lent'})
    model.root.position.set(at.x,motor.y,at.z);model.root.rotation.y=at.yaw
    return {motor,model}
  }
  damageTo(id:number){return this.bodyDamage.get(id)??0}
  /** A vehicle drove into the player, who may have been standing still. */
  strike(drive:Driver,car:TrafficCar,nx:number,nz:number){return this.crash(drive,car,nx,nz)}
  onOffence?:(kind:Offence)=>void
  /** Mixed local bodies, taxis and paint. The laboratory pages keep the plain saloon. */
  localCars=false
  private moulded=NaN
  private night=0
  private makeCar(c:TrafficCar){
    if(c instanceof Patrol&&c.livery==='police'){
      const model=createPatrolCar()
      Object.assign(model.root.userData,{role:'traffic-vehicle',id:c.id})
      return model
    }
    const palette=paint[c.kind],[colour,style]=c.kind==='car'&&this.localCars?localCars[c.id%localCars.length]:[palette[c.id%palette.length],'saloon' as const]
    const line=c.kind==='bus'?c.lineNo:undefined
    const model=createVehicle(c.kind,line?cityBus(line,c.id):colour,style,!!line)
    if(line){
      let shape=lines.get(line)
      if(!shape)lines.set(line,shape=lineNumber(line))
      const number=new Mesh(shape,lit);number.name='Line number';model.root.add(number)
    }
    Object.assign(model.root.userData,{role:'traffic-vehicle',id:c.id})
    return model
  }
  updateDistrict(v:View,obstacles:readonly StreetObstacle[]=[]) {
    if(this.disposed)return
    this.view=v
    this.floor=pedestrianFloor(v)
    this.cancelHail()
    if(!this.traffic){
      this.traffic=new Traffic(v.district,this.circuit,v.altitude,obstacles,v,this.crowd)
      this.traffic.spread=typeof document!=='undefined'
      this.traffic.besideParked=(x,z)=>!!this.besideParked?.(x,z)
      if(this.bodies){this.traffic.openAt=this.open;this.traffic.inSight=this.inSight}
      this.traffic.encounters=this.heldBy
      this.traffic.setParked(this.parked)
    }else this.traffic.updateDistrict(v.district,v.altitude,obstacles,v)
    this.prune(this.traffic)
    this.furniture.update(this.traffic)
  }
  private urged=new Map<number,number>()
  /** A horn: whoever stands in front of the bonnet steps aside, and the others look round. */
  honk(drive:Driver){
    const s=Math.sin(drive.yaw),k=Math.cos(drive.yaw),far=7+Math.abs(drive.speed)*1.5
    for(const n of this.traffic?.people??[]){
      const dx=n.x-drive.x,dz=n.z-drive.z,on=dx*s+dz*k,side=Math.abs(dx*k-dz*s)
      if(Math.abs(n.y-drive.y)>2||Math.hypot(dx,dz)>far+4||this.heldBy?.holds(n.id))continue
      if(on>0&&on<far&&side<1.7)this.urged.set(n.id,.9)
      else if(Math.hypot(dx,dz)<13&&n.id%3)n.watch(drive,1.6)
    }
  }
  private urge(dt:number,drive?:Driver){
    if(!this.urged.size)return
    for(const n of this.traffic?.people??[]){
      const left=this.urged.get(n.id)
      if(left===undefined)continue
      const k=drive&&Math.abs((n.x-drive.x)*Math.cos(drive.yaw)-(n.z-drive.z)*Math.sin(drive.yaw))
      if(!drive||left<=0||k!>2||!n.makeRoom(drive,2.1*dt,this.open))this.urged.delete(n.id)
      else this.urged.set(n.id,left-dt)
    }
  }
  step(dt:number,player:Walker,drive?:Driver,previous?:Position,exitArea?:ExitSpace) {
    this.urge(dt,drive)
    const sim=this.traffic
    if(this.disposed || !sim || dt<=0 || !Number.isFinite(dt))return
    this.driving=!!drive
    this.hero=drive?undefined:player
    if(drive)this.cancelHail()
    const a=drive??player
    // Set down somewhere else since the last picture: look from the hero until the lens follows.
    if(Math.hypot(this.lens.x-a.x,this.lens.z-a.z)>25){this.lens.x=a.x;this.lens.y=a.y+1.7;this.lens.z=a.z}
    const revision=sim.revision
    sim.step(dt,{x:a.x,y:a.y,z:a.z,yaw:a.yaw,speed:a.speed,driving:!!drive,
      kind:drive?.kind,width:drive?.width,length:drive?.length,exitArea})
    // Traffic brings its own approaches into view between map updates.
    if(sim.revision!==revision)this.furniture.update(sim)
    if(this.request&&!this.grab&&!this.request.advance(dt,player,sim))this.cancelHail()
    if(this.formerDrivers.length)this.displaced.step(dt,a)
    if(this.formerDrivers.some(e=>!e.settled)){
      const cars=[...sim.cars,...this.parked],people:Walker[]=[...sim.people,...this.formerDrivers]
      // Reserve the arm sweep and the driver's landing, not just the spot
      // occupied by the player this tick. A bystander waits, never warps.
      if(this.grab?.phase==='pull')pullSpace(this.grab.car,(x,y,z)=>{
        people.push({x,y,z,speed:0,yaw:0})
        return true
      })
      for(const e of this.formerDrivers){
        const h=this.heldBy?.hud
        if(this.heldBy?.holds(e.id)||h?.targetId===e.id&&h.locked||exitArea?.person(e,3.45*dt))e.speed=0
        else e.update(dt,cars,people,a)
      }
    }
    if(!previous)return
    const hit=contacts(sim,this.parked,player,drive,previous,this.formerDrivers,this.shifted,
      this.bodies&&this.crash,this.bodies&&this.runOver)
    if(!hit)return
    this.stats.contacts++
    if(hit.damage>0){
      this.stats.impacts++
      if(hit.car&&!this.bodies){
        const id=hit.car.id
        this.bodyDamage.set(id,Math.min(1,(this.bodyDamage.get(id)??0)+hit.damage*.78))
      }
    }
  }
  private prune(sim:Traffic) {
    for(const id of this.bodyDamage.keys())if(!sim.cars.some(c=>c.id===id))this.bodyDamage.delete(id)
    for(const [id,entry] of this.walkers) {
      if(sim.people.some(p=>p.id===id && p.variant===entry.variant))continue
      entry.person.dispose()
      this.walkers.delete(id)
    }
    for(const [id,entry] of this.cars) {
      if(sim.cars.some(c=>c.id===id))continue
      entry.sight?.release()
      entry.person.dispose()
      entry.model.dispose()
      this.cars.delete(id)
    }
  }
  // Queue all four rear-screen programs against the actual street lights.
  // Keep just the materials alive across riders. No sample enters the scene.
  prepareRear({renderer,camera,scene}:Pick<Display,'renderer'|'camera'|'scene'>){
    if(this.disposed||this.rearPrograms||'isWebGPURenderer' in renderer)return
    const bike=createVehicle('bike'),rider=createPerson({lod:'low'})
    try{
      bike.seat.add(rider.root)
      rider.pose({time:0,speed:0,action:'drive',vehicle:'bike'})
      const sight=rearScreen(camera).attach(bike.root)
      try{
        this.rearPrograms=renderer.compile(bike.root,camera,scene)
        sight.setFade(0)
      }catch(error){sight.release();throw error}
    }finally{rider.dispose();bike.dispose()}
  }
  private driverModel(c:TrafficCar,near:boolean){
    let entry=this.cars.get(c.id)
    if(!entry){
      const model=this.makeCar(c)
      const person=createPerson({variant:driverLook(c),lod:near?'high':'low',figure:c instanceof Patrol&&c.livery==='police'?'police-male-05':undefined,seed:c.id,dyed:c.kind==='bike'&&!(c instanceof Patrol)})
      Object.assign(person.root.userData,{role:'driver',id:c.id,variant:driverLook(c)})
      model.seat.add(person.root)
      entry={model,person,near,last:-Infinity,steer:0}
      this.cars.set(c.id,entry)
    }
    return entry
  }
  private inView(p:Walker,height:number,radius:number) {
    this.sphere.center.set(p.x,p.y+height,p.z)
    this.sphere.radius=radius
    return this.frustum.intersectsSphere(this.sphere)
  }
  private person(p:Resident,d2:number,time:number,pools?:ContactPools) {
    let entry=this.walkers.get(p.id)
    const held=this.heldBy?.holds(p.id)
    const visible=(held||d2<=74*74)&&this.inView(p,.9,1.45)
    if(!held&&!visible) {
      entry?.person.root.removeFromParent()
      return
    }
    const high=held||d2<(entry?.high?17*17:13*13)
    if(!entry) {
      const person=createPerson({variant:p.variant,lod:high?'high':'low',figure:p.figure,seed:p.id,dyed:!p.figure})
      Object.assign(person.root.userData,{role:'resident',id:p.id,variant:p.variant})
      entry={person,variant:p.variant,high,last:-Infinity,action:''}
      this.walkers.set(p.id,entry)
    }
    const {person}=entry,root=person.root
    if(entry.high!==high) {
      person.setLod(high?'high':'low')
      entry.high=high
      entry.last=-Infinity
    }
    if(!root.parent){this.root.add(root);entry.last=-Infinity}
    const ground=this.floor?.(p),height=ground?.(p.x,p.z)??p.y
    // Re-solve the feet at a material seam even on a throttled distant rig.
    const changed=height!==root.position.y
    const game=this.heldBy,response=game?.npcDrawPose?game.npcDrawPose(p):game?.npcPose?.(p.id)
    const hit=response?.action==='hit',poseTime=time+p.id%223*.042
    const facing=game?.turns?.other(p)??response?.yaw??p.yaw
    // A 120 Hz display can present a single 60 Hz tick twice. Solving
    // again would replace the measured stride displacement with zero.
    const crossing=p.crossingId!==undefined
    const repaint=time===entry.last&&!changed&&entry.action===p.action&&entry.response===response&&
      entry.facing===facing&&entry.speed===p.speed&&entry.crossing===crossing&&entry.held===held&&
      root.position.x===p.x&&root.position.z===p.z&&root.userData.activity===p.activity
    if(!repaint)entry.stumble=faceResident(person,facing,poseTime,hit,entry.stumble)
    root.position.set(p.x,height,p.z)
    root.userData.activity=p.activity
    root.userData.stance=held||response?undefined:p.stance
    root.userData.reach=this.reach?.id===p.id?this.reach:undefined
    // Someone against the lens would fill the whole picture with cloth.
    root.visible=!this.bodies||!!held||d2>(root.visible?.95:1.25)**2&&!(d2<9&&!response&&hides(this.lens,this.hero,p,root.visible?0:.12))
    root.children[0].castShadow=d2<19*19
    const interval=high?0:d2<35*35?1/24:1/12
    const browsing=p.activity==='browse'&&p.action==='idle'&&!held&&!response
    if(!repaint&&(changed || time-entry.last>=interval-.0001 || entry.action!==p.action || time<entry.last)){
      // The impact is drawn one simulation tick before traffic stops walking.
      person.pose({time:poseTime,speed:p.speed,action:hit&&p.action==='walk'?'idle':p.action,ground,
        crossing,reacting:!!response,impact:hit})
      person.act(response&&{pose:response,foe:true,variant:p.id%7,pace:game?.paceOf?.(p.id),downSeconds:(game?.downTicks??170)/60})
      const rising=browsing&&entry.response?.action==='down'&&entry.response.stage==='recovery'
      turnResident(person,browsing,ground,rising?entry.facing:undefined,p.browseRemaining)
      person.settle()
      if(response&&!entry.overlay)entry.overlay=createEncounterPose(person,this.exchange)
      entry.overlay?.apply(Math.min(.15,Math.max(0,time-entry.last)),response,undefined,ground)
      if(response)finishResidentTurn(person)
      entry.last=time
      entry.action=p.action
      entry.response=response
      entry.facing=facing
      entry.speed=p.speed
      entry.crossing=crossing
      entry.held=held
    }else if(browsing&&!repaint)holdResidentTurn(person)
    if(visible)pools?.resident(p.x,height,p.z,root.rotation.y,response?undefined:person.motion,response?undefined:root.userData.soles)
    this.stats.people++
    if(high)this.stats.nearPeople++
  }
  private vehicle(c:TrafficCar,d2:number,time:number,night:number,camera:Camera,pools?:ContactPools) {
    let entry=this.cars.get(c.id)
    const bus=c.kind==='bus',bike=c.kind==='bike'
    const range=bus?142:bike?82:110
    if(d2>range*range || !this.inView(c,bus?1.55:.95,bus?5.47:bike?1.68:2.77)) {
      entry?.model.root.removeFromParent()
      return
    }
    const near=d2<(entry?.near?24*24:19*19)
    // Three cars round a corner together: one a picture, unless it is already here.
    if(!entry&&this.localCars){if(this.moulded===time&&d2>22*22)return;this.moulded=time}
    entry=this.driverModel(c,near)
    const {model,person}=entry
    if(c instanceof Patrol){person.root.visible=!c.parkedUp;if(c.livery==='police')(model as PatrolCar).beacon(time,c.siren&&!c.wrecked,night)}
    const lens=bike&&near?rearScreen(camera):undefined
    if(entry.sight&&entry.sight.screen!==lens){entry.sight.release();entry.sight=undefined}
    if(entry.near!==near){
      person.setLod(near?'high':'low')
      entry.near=near
      entry.last=-Infinity
    }
    if(!model.root.parent){this.root.add(model.root);entry.last=-Infinity}
    if(this.view&&this.support)this.support.update(c,this.view,time-entry.last,model.root)
    model.root.position.set(c.x,c.y,c.z)
    model.root.rotation.y=c.yaw
    model.root.children[0].castShadow=d2<32*32
    model.pose({distance:c.distance,steer:c.steer,door:c.door,damage:this.bodyDamage.get(c.id)??0,lights:night>.32})
    this.support?.apply(c,model.root)
    const rock=c.knock&&rocking(c.knock)
    if(rock){model.root.rotation.x+=rock.pitch;model.root.rotation.z+=rock.roll;model.root.position.y+=rock.lift}
    const fallen=c.knock?.fallen
    if(fallen){
      const lean=1.36*fallen*fallen*(3-2*fallen)
      model.root.rotation.z+=c.knock!.side*lean;model.root.position.y+=.3*Math.sin(lean)
    }
    if(this.grab?.car===c&&this.grab.exit){
      this.posePull();shadows(person,true)
    }else if(near || time-entry.last>1/12 || time<entry.last || Math.abs(entry.steer-c.steer)>.04){
      person.pose({time:time+c.id%13,speed:c.speed,action:'drive',vehicle:c.kind,steer:c.steer})
      shadows(person,near)
      entry.last=time
      entry.steer=c.steer
    }
    // Someone standing in the road would otherwise look at the inside of a door.
    model.root.visible=!this.bodies||!swallows(c,camera.position,model.root.visible?.2:.45)
    if(lens){
      const fade=lens.coverage(c)
      if(fade&&!entry.sight)entry.sight=lens.attach(model.root)
      entry.sight?.setFade(fade)
    }
    // Only the flat street is a valid receiver for horizontal tyre marks.
    const body=model.root
    if(pools&&c.y===0&&Math.abs(body.position.y)<.025&&
        Math.abs(body.rotation.x)+Math.abs(body.rotation.z)<.004)pools.atBody(c,night>.32)
    this.stats.vehicles++
    this.stats.drivers++
  }
  draw(camera:Camera,time:number,night:number,pools?:ContactPools) {
    const sim=this.traffic
    if(this.disposed || !sim)return
    this.prune(sim)
    this.night=night
    if(this.wreckage){
      const dt=Math.max(0,Math.min(.1,time-this.drawn));this.drawn=time
      for(const c of sim.cars)if(c.knock?.hard&&c.kind!=='bike'&&range2(c,camera)<70*70)
        this.wreckage.smoke(dt,c.x+Math.sin(c.yaw)*1.7,c.y+.9,c.z+Math.cos(c.yaw)*1.7,.55)
      this.wreckage.draw(dt,camera)
    }
    const stats=this.stats
    stats.people=stats.vehicles=stats.drivers=stats.nearPeople=stats.signals=stats.stops=0
    this.frustum.setFromProjectionMatrix(this.clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
      camera.coordinateSystem,camera.reversedDepth)
    const m=camera.matrixWorld.elements
    this.lens.x=m[12];this.lens.y=m[13];this.lens.z=m[14]
    const range=(p:Walker)=>(p.x-m[12])**2+(p.y-m[13])**2+(p.z-m[14])**2
    this.furniture.draw(this.frustum,m,night,stats)
    for(const p of sim.people)this.person(p,range(p),time,pools)
    for(const c of sim.cars)this.vehicle(c,range(c),time,night,camera,pools)
    for(const e of this.formerDrivers){
      const response=this.heldBy?.npcPose?.(e.id),d2=range(e)
      e.downSeconds=(this.heldBy?.downTicks??170)/60
      const lod=this.displaced.draw(e,this.inView(e,.83,1.92),d2,time,response)
      if(!lod)continue
      const facing=this.heldBy?.turns?.other(e)
      if(facing!==undefined)e.person.root.rotation.y=facing
      this.stats.people++
      if(lod==='near')this.stats.nearPeople++
      pools?.resident(e.x,e.y,e.z,response?.yaw??e.yaw,response?undefined:e.person.motion)
    }
  }
  dispose() {
    if(this.disposed)return
    this.cancelHail()
    this.disposed=true
    this.root.removeFromParent()
    this.furniture.dispose()
    this.displaced.dispose()
    this.rearPrograms?.forEach(m=>m.dispose())
    this.rearPrograms=undefined
    this.aimedAt=undefined
    for(const e of this.walkers.values())e.person.dispose()
    for(const e of this.cars.values()){e.sight?.release();e.person.dispose();e.model.dispose()}
    if(this.localCars)keepIdleVehicles(0)
    this.walkers.clear();this.cars.clear();this.bodyDamage.clear();this.relocated.clear();this.shifted.clear();this.parked.length=0
    this.wreckage?.dispose();this.marks?.dispose()
    this.root.clear()
    this.encounters=undefined
    this.traffic=undefined;this.view=undefined;this.floor=undefined;this.support=undefined
  }
}
