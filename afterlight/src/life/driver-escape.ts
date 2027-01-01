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
const end=driverLocal(1),limit=9.6,fleeing=70,radius=.38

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
  /** Run for safety around whatever is in the way, rather than back off in
   * one line and wait there. */
  flees=false
  /** Flung by a vehicle: airborne first, then on the ground, then up again. */
  thrown?:{vx:number;vz:number;lift:number;rise:number;age:number;span:number
    /** Seconds in the air on the first flight, and how often the body turns over. */
    air?:number;turns?:number;bounced?:boolean;/** Seconds still to lie where the fall ended. */rest?:number}
  private overlay?:ReturnType<typeof createNpcEncounterPose>
  private lastPose=-Infinity
  x:number;y:number;z:number;yaw:number
  speed=0;distance=0
  /** Way chosen at the last look round, and the time until the next. */
  private bearing?:number
  private glance=0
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
    if(!Number.isFinite(dt)||dt<=0||this.settled)return
    if(this.thrown){this.tumble(Math.min(dt,.1));return}
    if(this.flees){this.flee(Math.min(dt,.1),cars,people,player);return}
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
  private tumble(dt:number){
    const t=this.thrown!
    if(t.air===undefined){
      t.air=(t.rise+Math.sqrt(t.rise*t.rise+19.6*t.lift))/9.8
      t.turns=Math.hypot(t.vx,t.vz)>8.5?1:0
    }
    // Flat out on the road: nobody springs up from that.
    if(t.rest&&t.age>=1.6&&!t.lift&&Math.hypot(t.vx,t.vz)<.05)t.rest=Math.max(0,t.rest-dt)
    else t.age+=dt
    if(t.lift>0||t.rise>0){t.lift=Math.max(0,t.lift+t.rise*dt);t.rise-=9.8*dt}
    // One dull bounce where the body comes down hard.
    if(!t.lift&&!t.bounced&&t.rise< -3.2){t.bounced=true;t.rise*=-.24}
    const speed=Math.hypot(t.vx,t.vz),keep=Math.max(0,1-(t.lift>0?.4:11/Math.max(.1,speed))*dt)
    t.vx*=keep;t.vz*=keep
    const x=this.x+t.vx*dt,z=this.z+t.vz*dt,y=this.floor(x,z,this.y)
    if(y!==undefined&&Number.isFinite(y)&&Math.abs(y-this.y)<.35&&this.world.isClear(x,y,z,.28)){this.x=x;this.y=y;this.z=z}
    else{t.vx*=-.18;t.vz*=-.18}
    this.speed=0
    if(t.age>=t.span)this.thrown=undefined
  }
  private flee(dt:number,cars:readonly ParkedVehicle[],people:readonly Pedestrian[],player?:Pedestrian|ParkedVehicle){
    const from=player??this.car,away=Math.atan2(this.x-from.x,this.z-from.z)
    const near2=(x:number,z:number,r:number,q:Pedestrian)=>q.visible!==false&&Math.abs(q.y-this.y)<1.86&&(q.x-x)**2+(q.z-z)**2<r*r
    const others=cars.filter(c=>c!==this.car&&Math.hypot(c.x-this.x,c.z-this.z)<14)
    const crowd=people.filter(q=>q!==this&&Math.hypot(q.x-this.x,q.z-this.z)<4)
    const free=(x:number,z:number)=>{
      const y=this.floor(x,z,this.y)
      if(y===undefined||!Number.isFinite(y)||Math.abs(y-this.y)>.14)return
      if(!this.world.isClear(x,y,z,.3)||carBlocks(this.car,x,y,z)||others.some(c=>carBlocks(c,x,y,z))||
        crowd.some(q=>near2(x,z,.62,q))||player&&('kind'in player?carBlocks(player,x,y,z):near2(x,z,.62,player)))return
      return y
    }
    // Look round ten times a second, and at once when the way is barred.
    let best=this.bearing,score=-Infinity
    this.glance-=dt
    if(this.glance<=0||best===undefined){
    best=undefined;this.glance=.1
    for(let i=0;i<24;i++){
      const yaw=i*Math.PI/12,sx=Math.sin(yaw),sz=Math.cos(yaw)
      let reach=0,y=0
      for(const d of [.12,.5,1,1.7,2.6,3.8]){
        const h=free(this.x+sx*d,this.z+sz*d)
        if(h===undefined)break
        reach=d;y=h
      }
      if(!reach)continue
      // Room ahead first, then away from the threat, then a steady line and
      // the pavement in preference to the carriageway.
      const value=Math.min(reach,2.6)*1.1+reach*.2+Math.cos(yaw-away)*1.5+Math.cos(yaw-this.yaw)*1.3+(y>.05?.8:0)
      if(value>score){score=value;best=yaw}
    }
    this.bearing=best
    }
    if(best===undefined){this.speed=0;return}
    const turn=Math.atan2(Math.sin(best-this.yaw),Math.cos(best-this.yaw))
    this.yaw+=Math.max(-7.5*dt,Math.min(7.5*dt,turn))
    const pace=(this.distance>fleeing-8?1.5:4.3)*(Math.abs(turn)>.9?.35:1)
    this.speed+=Math.max(-9*dt,Math.min(6.4*dt,pace-this.speed))
    const step=this.speed*dt
    // Turn on the spot while the present heading leads into something.
    const x=this.x+Math.sin(this.yaw)*step,z=this.z+Math.cos(this.yaw)*step,y=free(x,z)
    if(y===undefined){this.speed=Math.min(this.speed,.6);this.glance=Math.min(this.glance,.03);return}
    this.x=x;this.y=y;this.z=z;this.distance+=step
    if(this.settled)this.speed=0
  }
  get settled(){return this.distance>=(this.flees?fleeing:limit)}
  get action(){return this.speed>2.6?'run':this.speed>0?'walk':'idle'}
  draw(time:number,pose?:EncounterPose){
    this.follow()
    const t=this.thrown
    if(t){
      const phase=Math.min(1,t.age/t.span)
      pose={action:'down',stage:phase<.6?'active':'recovery',phase,stagePhase:phase<.6?phase/.6:(phase-.6)/.4,windupEnd:0,activeEnd:.6,yaw:this.yaw}
      const root=this.person.root,part=t.turns&&t.air?Math.min(1,t.age/t.air):0
      // Knocked off the feet, over the bonnet and right round before landing.
      const turn=part<1?Math.PI*2*(t.turns??0)*part*part*(3-2*part):0,hip=.88
      root.rotation.order='YXZ';root.rotation.x=turn
      const back=-hip*Math.sin(turn)
      root.position.set(this.x+Math.sin(this.yaw)*back,this.y+t.lift+hip*(1-Math.cos(turn)),this.z+Math.cos(this.yaw)*back)
      this.downSeconds=t.span
    }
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
