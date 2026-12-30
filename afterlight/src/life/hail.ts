import {doorRoute} from './door-route.ts'
import {cidadePickup} from './cidade-flow.ts'
import type {Walker} from './contacts.ts'
import {vehicleFootprint,type ParkedVehicle,type Traffic,type TrafficCar} from './traffic.ts'
import type {Physics} from '../sim/physics.ts'

type Sight=Pick<Physics,'sight'>
export type HailStatus=Readonly<{
  id:number;kind:'car'|'bike';phase:'braking'|'waiting'
  x:number;y:number;z:number;yaw:number;speed:number;remaining:number
}>
const waitingSeconds=12
function grounded(p:Walker){
  return Number.isFinite(p.x+p.y+p.z) && (!('action' in p) || p.action!=='jump' && p.action!=='vault')
}

/** The physics ray covers buildings and static fixtures. Test other moving or
 * transferred vehicles as oriented rectangles, on the same deck, too. */
function obscures(p:Walker,c:TrafficCar,v:ParkedVehicle){
  if(v===c || v.seated || Math.abs(v.y-c.y)>1.42)return false
  const x=p.x-v.x,z=p.z-v.z,a=c.x-v.x,b=c.z-v.z
  const body=vehicleFootprint(v),half=body.half
  // Bus sight clearance exceeds its nominal traffic half-width by 8 mm.
  const side=v.kind==='bus'?Math.max(1.21,body.side):body.side
  if(x*a>0&&Math.min(Math.abs(x),Math.abs(a))>half+side ||
     z*b>0&&Math.min(Math.abs(z),Math.abs(b))>half+side)return false
  const u=Math.sin(v.yaw),w=Math.cos(v.yaw)
  const sx=x*u+z*w,sz=x*w-z*u,ex=a*u+b*w,ez=a*w-b*u
  if(Math.min(sx,ex)>half||Math.max(sx,ex)<-half||Math.min(sz,ez)>side||Math.max(sz,ez)<-side)return false
  // Last separating axis is perpendicular to the finite eye-to-door segment.
  return Math.abs(sx*ez-sz*ex)<=Math.abs(ez-sz)*half+Math.abs(ex-sx)*side
}
function visible(p:Walker,c:TrafficCar,physics:Sight,sim:Traffic,parked:readonly ParkedVehicle[]){
  for(const v of sim.cars)if(obscures(p,c,v))return false
  for(const v of parked)if(obscures(p,c,v))return false
  const range=Math.hypot(p.x-c.x,p.y-c.y,p.z-c.z)
  return physics.sight({x:p.x,y:p.y+1.1,z:p.z},{x:c.x,y:c.y+1.1,z:c.z})>=range-.046
}

function waitingAtBar(c:TrafficCar){
  const box=c.lane.box
  return !!box&&c.speed===0&&c.stoppedFor==='signal'&&
    Math.abs(box.bar-c.offset-vehicleFootprint(c).half)<.06
}

function closeTo(at:number,marker:number,margin:number,loop:number){
  const d=Math.abs(at-marker)
  return d<margin||loop-d<margin
}
/** Odometer distance to a safe stop alongside the caller. Never summon a car
 * already receding, stop across a zebra or use a lane on a different deck. */
function gap(p:Walker,c:TrafficCar,adjust=0){
  const x=p.x-c.x,z=p.z-c.z,u=Math.sin(c.yaw),w=Math.cos(c.yaw)
  const along=x*u+z*w
  if(along<=0||Math.abs(x*w-z*u)>10.5)return 0
  const brake=c.speed*c.speed/6.7,lane=c.lane
  let d=Math.max(.44,brake,along-.36+adjust)
  if(lane.box){
    const half=vehicleFootprint(c).half
    if(c.offset+d-half<lane.box.exit+.45&&c.offset+d+half>lane.box.bar){
      d=lane.box.bar-half-c.offset-.28
      if(d<Math.max(.44,brake))return 0
    }
  }
  if(d>4.3*c.speed||d-along>7.2)return 0
  if(!lane.loop&&c.offset+d>lane.metres-7.5)return 0
  const at=(c.offset+d)%lane.metres
  const sample=lane.samples[lane.index(at)]
  if(Math.abs(sample.bend)>.07||Math.abs(sample.y-p.y)>1.16||
     Math.hypot(sample.x-p.x,sample.z-p.z)>11.5)return 0
  if(lane.cidade&&!cidadePickup(lane.cidade,at,vehicleFootprint(c)))return 0
  const loop=lane.loop?lane.metres:Infinity
  for(const crossing of lane.crosswalks.values())if(closeTo(at,crossing,4.05,loop))return 0
  for(const stop of lane.stops)if(closeTo(at,stop.at,6.5,loop))return 0
  return d
}

/** Read-only HUD path. Reject candidates by squared range before querying Rapier. */
export function approaching(p:Walker,physics:Sight,sim:Traffic,parked:readonly ParkedVehicle[]){
  if(!grounded(p))return
  let best:TrafficCar|undefined,near=25*25
  for(const c of sim.cars){
    if(c.free||c.kind==='bus'||Math.abs(c.y-p.y)>1.16)continue
    const d=(p.x-c.x)**2+(p.z-c.z)**2
    if(d>=near)continue
    if(c.speed<=.4?d>11.5**2||!waitingAtBar(c):!gap(p,c))continue
    if(!visible(p,c,physics,sim,parked))continue
    near=d;best=c
  }
  return best
}

const jackReach=6.5,panic=15
/** The nearest driver a player on foot can stop right now, whatever holds the
 * car up: a light, a queue, a crossing or nothing at all. */
export function jackable(p:Walker,physics:Sight,sim:Traffic,parked:readonly ParkedVehicle[]){
  if(!grounded(p))return
  let best:{car:TrafficCar;gap:number}|undefined
  for(const c of sim.cars){
    if(c.free||c.kind==='bus'||Math.abs(c.y-p.y)>1.16)continue
    const dx=p.x-c.x,dz=p.z-c.z
    if(dx*dx+dz*dz>jackReach**2)continue
    const u=Math.sin(c.yaw),w=Math.cos(c.yaw),{half,side}=vehicleFootprint(c)
    const along=dx*u+dz*w,across=dx*w-dz*u
    if(c.speed>4&&along<-half)continue
    const gap=Math.hypot(Math.max(0,Math.abs(along)-half),Math.max(0,Math.abs(across)-side))
    if(gap>=(best?.gap??Infinity))continue
    if(c.lane.cidade&&!cidadePickup(c.lane.cidade,c.offset+c.speed**2/panic,vehicleFootprint(c)))continue
    if(!visible(p,c,physics,sim,parked))continue
    best={car:c,gap}
  }
  return best
}

export class Hail {
  readonly car:TrafficCar
  private readonly id:number
  private remaining=10
  private waiting=false
  readonly reach:number
  constructor(c:TrafficCar,p:Walker,physics?:Pick<Physics,'isClear'>,jack=false){
    this.id=c.id;this.car=c
    this.reach=jack?11:3.48
    if(jack&&c.speed>0){
      // Someone stepping out makes the driver stamp on the brake.
      c.pickup={at:c.distance+c.speed*c.speed/panic+.05,rate:panic}
      return
    }
    if(jack||waitingAtBar(c)){
      c.pickup={at:c.distance,rate:6.7}
      c.stoppedFor='hail'
      this.waiting=true
      this.remaining=waitingSeconds
      return
    }
    let d=gap(p,c)
    if(physics&&c.kind==='car'){
      // Fit the passenger approach and the full open-door envelope between
      // occupied parking bays. Never move a stopped car or its real lane.
      const clear=(x:number,y:number,z:number)=>physics.isClear(x,y,z,.36)
      const sample:TrafficCar=Object.create(c)
      sample.speed=0
      for(const offset of [0,.45,-.45,.9,-.9,1.35,-1.35,1.8,-1.8,2.25]){
        const distance=gap(p,c,offset)
        if(!distance)continue
        sample.offset=(c.offset+distance)%c.lane.metres
        c.lane.place(sample)
        if(doorRoute(p,sample,clear)){d=distance;break}
      }
    }
    c.pickup={at:c.distance+d,rate:Math.min(6.7,c.speed*c.speed/d)}
  }
  get status():HailStatus{
    const {x,y,z,yaw,speed,kind}=this.car
    return {id:this.id,kind:kind==='bike'?'bike':'car',phase:this.waiting?'waiting':'braking',
      x,y,z,yaw,speed,remaining:this.remaining}
  }
  /** Advance only in fixed simulation steps. A suspended page cannot expire a ride. */
  advance(dt:number,p:Walker,sim:Traffic){
    const c=this.car
    this.remaining-=dt
    if(this.remaining<=0||!c.pickup||this.id!==c.id||!sim.cars.includes(c)||
       !Number.isFinite(p.x+p.y+p.z)||Math.abs(p.y-c.y)>2.1||
       (p.x-c.x)**2+(p.z-c.z)**2>(this.waiting?16*16:30*30))return false
    // Whatever brought the car to rest, the player or a queue, it is held now.
    if(!this.waiting&&this.reach>4&&c.speed===0){
      c.pickup={at:c.distance,rate:6.7}
      c.stoppedFor='hail'
    }
    if(!this.waiting&&c.speed===0&&c.stoppedFor==='hail'){
      this.waiting=true
      this.remaining=waitingSeconds
    }
    return true
  }
  canTake(p:Walker,physics:Sight,sim:Traffic,parked:readonly ParkedVehicle[]){
    const c=this.car
    if(c.lane.cidade&&!cidadePickup(c.lane.cidade,c.offset,vehicleFootprint(c)))return false
    return this.waiting&&grounded(p)&&c.id===this.id&&sim.cars.includes(c)&&c.kind!=='bus'&&
      c.speed===0&&c.stoppedFor==='hail'&&Math.abs(c.y-p.y)<=1.16&&
      (p.x-c.x)**2+(p.z-c.z)**2<=this.reach**2&&visible(p,c,physics,sim,parked)
  }
  cancel(){
    this.car.pickup=undefined
    if(this.car.stoppedFor==='hail')this.car.stoppedFor=null
  }
}
