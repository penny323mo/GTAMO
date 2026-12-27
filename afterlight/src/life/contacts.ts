import { clamp,type Position } from '../world/types.ts'
import type { VehicleKind } from '../actors/index.ts'
import { vehicleFootprint,type ParkedVehicle,type Traffic,type TrafficCar,type VehicleFit } from './traffic.ts'

export type Walker=Position & {y:number;yaw:number;speed:number}
export type Driver=Walker & VehicleFit & {kind:VehicleKind;damage:number;impact:number;distance:number}
type Body=Position & VehicleFit & {y:number;yaw:number;speed?:number;kind?:VehicleKind}
const size={
  car:{side:.935,half:2.25,height:1.46},
  bike:{side:.43,half:1.04,height:1.54},
  bus:{side:1.21,half:4.65,height:3.15}
}
const person={side:.315,half:.315,height:1.74}
type Hit={t:number;nx:number;nz:number;body:Body;car?:TrafficCar}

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
  let overlap=Infinity,outward=0
  function slab(x:number,z:number){
    const rA=a.kind?Math.abs(x*ax+z*az)*A.half+Math.abs(x*az-z*ax)*A.side:person.side
    const rB=b.kind?Math.abs(x*bx+z*bz)*B.half+Math.abs(x*bz-z*bx)*B.side:person.side
    const distance=x*rx+z*rz, velocity=x*dx+z*dz
    const radius=rA+rB+.024, margin=radius-Math.abs(distance)
    if(margin<overlap){overlap=margin;outward=Math.sign(distance)*velocity}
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
    const c=rx*rx+rz*rz-(person.side*2+.024)**2,disc=dot*dot-length2*c
    if(dot>=0||disc<0||length2<=0)return
    enter=c<=0?0:(-dot-Math.sqrt(disc))/length2
  }
  if(enter<0 && outward>=-1e-8)return // A driver or passenger may always leave an overlap.
  if(exit<=0 || enter>1 || !Number.isFinite(enter))return
  return {t:Math.max(0,enter-.008/Math.max(.008,Math.hypot(dx,dz))),nx,nz,body:b,car}
}

export function contacts(sim:Traffic,parked:readonly ParkedVehicle[],walker:Walker,drive:Driver|undefined,from:Position,former:readonly Walker[]=[]){
  const a=drive??walker
  if(Math.abs(a.x-from.x)+Math.abs(a.z-from.z)<.000001)return
  let hit:Hit|undefined
  for(const car of parked) {
    if(car===drive || car.seated)continue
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
    const next=sweep(a,from,p)
    if(next && (!hit || next.t<hit.t))hit=next
  }
  if(!hit)return
  const moved=Math.hypot(a.x-from.x,a.z-from.z)
  a.x=from.x+(a.x-from.x)*hit.t
  a.z=from.z+(a.z-from.z)*hit.t
  let damage=0
  const b=hit.body
  if(drive){
    drive.distance-=Math.sign(drive.speed)*moved*(1-hit.t)
    const impact=(p:Body)=>(Math.sin(p.yaw)*hit!.nx+Math.cos(p.yaw)*hit!.nz)*(p.speed??0)
    const lost=Math.max(0,impact(b)-impact(drive))
    if(b.kind && lost>2.3 && drive.impact<=0){
      damage=clamp((lost-2.3)**2*.004,0,1)
      drive.damage=clamp(drive.damage+damage,0,1)
      drive.impact=.44
    }
    if(hit.car)hit.car.speed=0
  }
  a.speed=0
  return {damage,car:hit.car}
}
