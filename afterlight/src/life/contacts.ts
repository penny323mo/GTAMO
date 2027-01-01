import type { AxleBody } from '../sim/axle-dynamics.ts'
import type { Position } from '../world/types.ts'
import { applyImpact,type Bodywork,type ReversePath } from '../sim/motor.ts'
import type { VehicleKind } from '../actors/index.ts'
import { vehicleFootprint,type ParkedVehicle,type Traffic,type TrafficCar,type VehicleFit } from './traffic.ts'

export type Walker=Position & {y:number;yaw:number;speed:number}
export type Driver=Walker & VehicleFit & Bodywork & {kind:VehicleKind;distance:number;ride?:AxleBody}
type Body=Position & VehicleFit & {y:number;yaw:number;speed?:number;kind?:VehicleKind}
const size={
  car:{side:.935,half:2.25,height:1.46},
  bike:{side:.43,half:1.04,height:1.54},
  bus:{side:1.21,half:4.65,height:3.15}
}
const person={side:.315,half:.315,height:1.74},skin=.024
type Hit={t:number;nx:number;nz:number;/** The step that was asked for, and the speed it was taken at. */dx:number;dz:number;speed:number;body:Body;car?:TrafficCar}

/** A translation sweep assumes a fixed heading. Check its initial angle
 * before reversing: a rotation into an adjacent body can otherwise be
 * mistaken for an overlap that the driver is already leaving. */
export function turnClips(a:Driver,yaw:number,b:Body,path?:ReversePath){
  const first=size[a.kind],second=b.kind?size[b.kind]:person
  if(a.y>=b.y+second.height-.035||b.y>=a.y+first.height-.035)return false
  const A=vehicleFootprint(a,first),B=b.kind?vehicleFootprint(b,second):person
  const reach=A.half+A.side+B.half+B.side+skin
  function overlap(angle:number,x:number,z:number){
    const s=Math.sin(angle),c=Math.cos(angle)
    const side=Math.abs(x*c-z*s),along=Math.abs(x*s+z*c)
    if(!b.kind)return Math.min(A.side+B.side-side,A.half+B.side-along)
    const u=Math.sin(b.yaw),v=Math.cos(b.yaw)
    const parallel=Math.abs(c*v+s*u),cross=Math.abs(s*v-c*u)
    return Math.min(
      A.side+B.side*parallel+B.half*cross-side,
      A.half+B.half*parallel+B.side*cross-along,
      B.side+A.side*parallel+A.half*cross-Math.abs(x*v-z*u),
      B.half+A.half*parallel+A.side*cross-Math.abs(x*u+z*v))
  }
  function clips(angle:number,arc:Position,straight:Position){
    const x=arc.x-b.x,z=arc.z-b.z
    if(Math.abs(x)>reach||Math.abs(z)>reach)return false
    const after=overlap(angle,x,z)
    return after> -skin&&after>overlap(a.yaw,straight.x-b.x,straight.z-b.z)+1e-8
  }
  if(!path)return clips(yaw,a,a)
  if(clips(path.near.arc.yaw,path.near.arc,path.near.straight)||
    clips(path.mid.arc.yaw,path.mid.arc,path.mid.straight)||clips(yaw,path.arc,path.straight))return true
  if(!path.exit||!clips(path.exit.arc.yaw,path.exit.arc,path.exit.straight))return false
  // The half-length forecast assumes uninterrupted lock. If the line
  // straight back is blocked sooner, keep the arc that clears it now.
  for(const {arc,straight} of [path.near,path.mid,path]){
    const back=overlap(a.yaw,straight.x-b.x,straight.z-b.z)
    if(back> -skin&&overlap(arc.yaw,arc.x-b.x,arc.z-b.z)<back-1e-8)return false
  }
  return true
}

/** Sweep the mover's centre against the Minkowski sum of two oriented bodies.
 * Motor has already chosen the heading and resolved static architecture this tick. */
function sweep(a:Body,from:Position,b:Body,car?:TrafficCar):Hit|undefined {
  const first=a.kind?size[a.kind]:person,second=b.kind?size[b.kind]:person
  if(a.y>=b.y+second.height-.035 || b.y>=a.y+first.height-.035)return
  const A=a.kind?vehicleFootprint(a,first):person,B=b.kind?vehicleFootprint(b,second):person
  const dx=a.x-from.x,dz=a.z-from.z
  const rx=from.x-b.x,rz=from.z-b.z
  const extent=A.half+B.half+A.side+B.side+.13
  if(Math.abs(rx)>Math.abs(dx)+extent || Math.abs(rz)>Math.abs(dz)+extent)return
  const ax=Math.sin(a.yaw),az=Math.cos(a.yaw),bx=Math.sin(b.yaw),bz=Math.cos(b.yaw)
  let enter=-Infinity,exit=Infinity,nx=0,nz=0
  let overlap=Infinity,outward=0,ox=0,oz=0
  function slab(x:number,z:number){
    const rA=a.kind?Math.abs(x*ax+z*az)*A.half+Math.abs(x*az-z*ax)*A.side:person.side
    const rB=b.kind?Math.abs(x*bx+z*bz)*B.half+Math.abs(x*bz-z*bx)*B.side:person.side
    const distance=x*rx+z*rz, velocity=x*dx+z*dz
    const radius=rA+rB+skin, margin=radius-Math.abs(distance)
    if(margin<overlap){overlap=margin;outward=Math.sign(distance)*velocity;ox=Math.sign(distance)*x;oz=Math.sign(distance)*z}
    if(Math.abs(velocity)<1e-9)return margin>=0
    const sign=velocity>0?-1:1
    const start=(sign*radius-distance)/velocity
    const end=(-sign*radius-distance)/velocity
    if(start>enter){enter=start;nx=sign*x;nz=sign*z}
    exit=Math.min(exit,end)
    return enter<=exit && exit>=0 && enter<=1
  }
  if(a.kind && (!slab(ax,az) || !slab(az,-ax)))return
  if(b.kind && (!slab(bx,bz) || !slab(bz,-bx)))return
  if(!a.kind && !b.kind){
    // A released driver can be standing in a door route. Use two round
    // capsules, not a yaw-dependent square, and allow leaving an overlap.
    const length2=dx*dx+dz*dz,dot=rx*dx+rz*dz
    const c=rx*rx+rz*rz-(person.side*2+skin)**2,disc=dot*dot-length2*c
    if(dot>=0||disc<0||length2<=0)return
    enter=c<=0?0:(-dot-Math.sqrt(disc))/length2
  }
  if(enter<0 && outward>=-1e-8)return // A driver or passenger may always leave an overlap.
  if(exit<=0 || enter>1 || !Number.isFinite(enter))return
  // Already touching: the way out is across the thinnest part of the overlap.
  if(enter<0&&b.kind){nx=ox;nz=oz}
  return {t:Math.max(0,enter-.008/Math.max(.008,Math.hypot(dx,dz))),nx,nz,dx,dz,speed:a.speed??0,body:b,car}
}

export function contacts(sim:Traffic,parked:readonly ParkedVehicle[],walker:Walker,drive:Driver|undefined,from:Position,former:readonly Walker[]=[],swept?:ReadonlySet<ParkedVehicle>,crash?:(drive:Driver,car:TrafficCar,nx:number,nz:number)=>number,
  runOver?:(drive:Driver,person:Walker)=>boolean){
  const a=drive??walker
  if(Math.abs(a.x-from.x)+Math.abs(a.z-from.z)<.000001)return
  let hit:Hit|undefined
  for(const car of parked) {
    if(car===drive || car.seated || swept?.has(car))continue
    const next=sweep(a,from,car)
    if(next && (!hit || next.t<hit.t))hit=next
  }
  for(const car of sim.cars){
    const next=sweep(a,from,car,car)
    if(next && (!hit || next.t<hit.t))hit=next
  }
  if(drive)for(const p of sim.people){
    const next=sweep(a,from,p)
    if(next && (!hit || next.t<hit.t))hit=next
  }
  for(const p of former){
    if(drive&&(p as {thrown?:unknown}).thrown)continue
    const next=sweep(a,from,p)
    if(next && (!hit || next.t<hit.t))hit=next
  }
  if(!hit)return
  // A body is flung aside. It never stops a car.
  if(drive&&!hit.body.kind&&runOver?.(drive,hit.body as Walker))return
  const moved=Math.hypot(a.x-from.x,a.z-from.z)
  a.x=from.x+(a.x-from.x)*hit.t
  a.z=from.z+(a.z-from.z)*hit.t
  let damage=0
  const b=hit.body
  if(drive){
    drive.distance-=Math.sign(drive.speed)*moved*(1-hit.t)
    const impact=(p:Body)=>(Math.sin(p.yaw)*hit!.nx+Math.cos(p.yaw)*hit!.nz)*(p.speed??0)
    const lost=Math.max(0,impact(b)-impact(drive))
    const ride=drive.ride
    if(crash&&hit.car){
      ride?.sprung?.traffic(ride,hit.t,drive.impact>0?0:lost,drive.yaw,hit.nx,hit.nz,hit.car.kind)
      return {damage:crash(drive,hit.car,hit.nx,hit.nz),car:hit.car}
    }
    if(ride?.exchange&&hit.car){
      drive.speed=ride.exchange.traffic(ride,drive,hit.car,hit.t,hit.nx,hit.nz)
      return {damage:applyImpact(drive,lost),car:hit.car}
    }
    if(ride?.sprung)ride.sprung.traffic(ride,hit.t,drive.impact>0?0:lost,drive.yaw,hit.nx,hit.nz,b.kind)
    if(b.kind)damage=applyImpact(drive,lost)
    if(hit.car)hit.car.speed=0
  }
  a.speed=0
  if(!drive&&b.kind&&sim.openAt)slide(a,from,moved,hit,sim.openAt,[...parked.filter(v=>!v.seated&&!swept?.has(v)),...sim.cars])
  return {damage,car:hit.car}
}

/** Somebody on foot who meets a car at an angle goes on along its side. Only a
 * square hit stops them, and nothing carries them into a wall. */
function slide(a:Walker,from:Position,moved:number,hit:Hit,open:(x:number,y:number,z:number)=>boolean,bodies:readonly (ParkedVehicle|TrafficCar)[]){
  const left=moved*(1-hit.t),went=Math.hypot(a.x-from.x,a.z-from.z)
  let ux=(a.x-from.x)||0,uz=(a.z-from.z)||0
  if(went<1e-6){ux=hit.dx;uz=hit.dz}
  const l=Math.hypot(ux,uz)||1,into=(ux*hit.nx+uz*hit.nz)/l
  if(into>=0)return
  const sx=(ux/l-into*hit.nx)*left,sz=(uz/l-into*hit.nz)*left,far=Math.hypot(sx,sz)
  if(far<left*.17)return
  // A hair's breadth off the body, so that the next step is not a fresh hit.
  const start={x:a.x+hit.nx*.004,z:a.z+hit.nz*.004},to={...a,x:start.x+sx,z:start.z+sz}
  let t=1
  for(const b of bodies){const next=sweep(to,start,b);if(next)t=Math.min(t,next.t)}
  const x=start.x+sx*t,z=start.z+sz*t
  if(!open(x,a.y,z))return
  a.x=x;a.z=z;a.speed=(went+far*t)/Math.max(1e-6,moved)*hit.speed
}
