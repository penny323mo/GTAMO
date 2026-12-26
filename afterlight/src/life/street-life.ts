import { contacts,type Walker,type Driver } from './contacts.ts'
import { Wayfinding } from './wayfinding.ts'
import { Frustum, Group, Matrix4, Sphere, type Camera, type Object3D } from 'three'
import { createPerson,createVehicle } from '../actors/index.ts'
import type { District,Edge,Position } from '../world/types.ts'
import type { Elevations } from '../world/street.ts'
import { Traffic,type ParkedVehicle,type StreetObstacle,type TrafficCar,type Resident } from './traffic.ts'

type View=Position & {district:District;altitude:Elevations}
type Person=ReturnType<typeof createPerson>
type Vehicle=ReturnType<typeof createVehicle>
type WalkerModel={person:Person;variant:number;high:boolean;last:number;action:string}
type CarModel={model:Vehicle;person:Person;near:boolean;last:number;steer:number}
const paint={
  car:[0x304b69,0xc0c8c4,0x973e31,0x255957,0xe4b352],
  bike:[0xf3ca72,0x245c7f,0xbe493b,0x95b3a4],
  bus:[0x287e78]
}
function shadows(person:Person,enabled:boolean) {
  person.root.children[0].castShadow=enabled
  const helmet=person.root.getObjectByName('helmet')
  if(helmet)helmet.castShadow=enabled
}

/** Traffic owns movement. This attachment owns its models but never the player's parked fleet. */
export class StreetLife {
  readonly root=new Group()
  readonly stats={people:0,vehicles:0,drivers:0,nearPeople:0,signals:0,stops:0,contacts:0,impacts:0}
  traffic?:Traffic
  private readonly circuit:Edge[]
  private readonly parked:readonly ParkedVehicle[]
  private readonly walkers=new Map<number,WalkerModel>()
  private readonly cars=new Map<number,CarModel>()
  private readonly frustum=new Frustum()
  private readonly clip=new Matrix4()
  private readonly sphere=new Sphere()
  private readonly bodyDamage=new Map<number,number>()
  private readonly furniture:Wayfinding
  private disposed=false

  constructor(scene:Object3D,circuit:Edge[],parked:readonly ParkedVehicle[]=[]) {
    this.circuit=circuit
    this.parked=parked
    this.furniture=new Wayfinding(this.root,circuit)
    this.root.name='street-life'
    scene.add(this.root)
  }
  updateDistrict(v:View,obstacles:readonly StreetObstacle[]=[]) {
    if(this.disposed)return
    if(!this.traffic){
      this.traffic=new Traffic(v.district,this.circuit,v.altitude,obstacles,v)
      this.traffic.setParked(this.parked)
    }else this.traffic.updateDistrict(v.district,v.altitude,obstacles,v)
    this.prune(this.traffic)
    this.furniture.update(this.traffic)
  }
  step(dt:number,player:Walker,drive?:Driver,previous?:Position) {
    const sim=this.traffic
    if(this.disposed || !sim || dt<=0 || !Number.isFinite(dt))return
    const a=drive??player
    sim.step(dt,{x:a.x,y:a.y,z:a.z,yaw:a.yaw,speed:a.speed,driving:!!drive,kind:drive?.kind})
    if(!previous)return
    const hit=contacts(sim,this.parked,player,drive,previous)
    if(!hit)return
    this.stats.contacts++
    if(hit.damage>0){
      this.stats.impacts++
      if(hit.car){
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
      entry.person.dispose()
      entry.model.dispose()
      this.cars.delete(id)
    }
  }
  private inView(p:Walker,height:number,radius:number) {
    this.sphere.center.set(p.x,p.y+height,p.z)
    this.sphere.radius=radius
    return this.frustum.intersectsSphere(this.sphere)
  }
  private person(p:Resident,d2:number,time:number) {
    let entry=this.walkers.get(p.id)
    if(d2>74*74 || !this.inView(p,.9,1.45)) {
      entry?.person.root.removeFromParent()
      return
    }
    const high=d2<(entry?.high?17*17:13*13)
    if(!entry) {
      const person=createPerson({variant:p.variant,lod:high?'high':'low'})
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
    root.position.set(p.x,p.y,p.z)
    root.rotation.y=p.yaw
    root.userData.activity=p.activity
    root.children[0].castShadow=d2<19*19
    const interval=high?0:d2<35*35?1/24:1/12
    if(time-entry.last>=interval-.0001 || entry.action!==p.action || time<entry.last){
      person.pose({time:time+p.id%223*.042,speed:p.speed,action:p.action})
      entry.last=time
      entry.action=p.action
    }
    this.stats.people++
    if(high)this.stats.nearPeople++
  }
  private vehicle(c:TrafficCar,d2:number,time:number,night:number) {
    let entry=this.cars.get(c.id)
    const bus=c.kind==='bus',bike=c.kind==='bike'
    const range=bus?142:bike?82:110
    if(d2>range*range || !this.inView(c,bus?1.55:.95,bus?5.47:bike?1.68:2.77)) {
      entry?.model.root.removeFromParent()
      return
    }
    const near=d2<(entry?.near?24*24:19*19)
    if(!entry) {
      const palette=paint[c.kind]
      const model=createVehicle(c.kind,palette[c.id%palette.length])
      const person=createPerson({variant:(c.id%8+3)%8,lod:near?'high':'low'})
      Object.assign(model.root.userData,{role:'traffic-vehicle',id:c.id})
      Object.assign(person.root.userData,{role:'driver',id:c.id})
      model.seat.add(person.root)
      entry={model,person,near,last:-Infinity,steer:0}
      this.cars.set(c.id,entry)
    }
    const {model,person}=entry
    if(entry.near!==near){
      person.setLod(near?'high':'low')
      entry.near=near
      entry.last=-Infinity
    }
    if(!model.root.parent){this.root.add(model.root);entry.last=-Infinity}
    model.root.position.set(c.x,c.y,c.z)
    model.root.rotation.y=c.yaw
    model.root.children[0].castShadow=d2<32*32
    model.pose({distance:c.distance,steer:c.steer,door:c.door,damage:this.bodyDamage.get(c.id)??0,lights:night>.32})
    if(near || time-entry.last>1/12 || time<entry.last || Math.abs(entry.steer-c.steer)>.04){
      person.pose({time:time+c.id%13,speed:c.speed,action:'drive',vehicle:c.kind,steer:c.steer})
      shadows(person,near)
      entry.last=time
      entry.steer=c.steer
    }
    this.stats.vehicles++
    this.stats.drivers++
  }
  draw(camera:Camera,time:number,night:number) {
    const sim=this.traffic
    if(this.disposed || !sim)return
    this.prune(sim)
    const stats=this.stats
    stats.people=stats.vehicles=stats.drivers=stats.nearPeople=stats.signals=stats.stops=0
    this.frustum.setFromProjectionMatrix(this.clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
      camera.coordinateSystem,camera.reversedDepth)
    const m=camera.matrixWorld.elements
    const range=(p:Walker)=>(p.x-m[12])**2+(p.y-m[13])**2+(p.z-m[14])**2
    this.furniture.draw(this.frustum,m,night,stats)
    for(const p of sim.people)this.person(p,range(p),time)
    for(const c of sim.cars)this.vehicle(c,range(c),time,night)
  }
  dispose() {
    if(this.disposed)return
    this.disposed=true
    this.root.removeFromParent()
    this.furniture.dispose()
    for(const e of this.walkers.values())e.person.dispose()
    for(const e of this.cars.values()){e.person.dispose();e.model.dispose()}
    this.walkers.clear();this.cars.clear();this.bodyDamage.clear()
    this.root.clear()
    this.traffic=undefined
  }
}
