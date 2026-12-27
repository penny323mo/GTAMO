import {Vector3} from 'three'
import {THROW_DURATION,THROW_RELEASE,carryPoint} from '../actors/encounter-pose-carry.ts'
import type {Physics,Vec3} from '../sim/physics.ts'
import type {StreetProp} from './throwable-motion.ts'
import {vehicleFootprint,type ParkedVehicle,type Resident} from './traffic.ts'

type BodySource=ParkedVehicle|{readonly motor:ParkedVehicle}
type Sight=Pick<Physics,'sight'>
type Target=Pick<Resident,'id'|'x'|'y'|'z'|'visible'|'activity'>&Partial<Pick<Resident,'speed'|'yaw'>>&{onCamera?:boolean}
type Item=Pick<StreetProp,'kind'|'mass'|'half'>
type Aim={id:number;yaw:number;pitch:number;distance:number}

// Same upright envelopes as contacts.ts, with tyre clearance from Physics.move.
const roofs={car:1.46,bike:1.54,bus:3.15}
function clipCar(a:Vec3,dx:number,dy:number,dz:number,car:ParkedVehicle){
  const x=a.x-car.x,y=a.y-car.y,z=a.z-car.z,roof=roofs[car.kind]
  if(Math.max(y,y+dy)<.13||Math.min(y,y+dy)>roof)return
  const {half,side}=vehicleFootprint(car)
  if(Math.abs(x)>Math.abs(dx)+half+side||Math.abs(z)>Math.abs(dz)+half+side)return
  const s=Math.sin(car.yaw),c=Math.cos(car.yaw)
  let enter=0,exit=1
  function slab(offset:number,delta:number,min:number,max:number){
    if(Math.abs(delta)<1e-9)return offset>=min&&offset<=max
    const from=(min-offset)/delta,to=(max-offset)/delta
    enter=Math.max(enter,Math.min(from,to))
    exit=Math.min(exit,Math.max(from,to))
    return enter<=exit
  }
  if(slab(x*c-z*s,dx*c-dz*s,-side,side)&&slab(x*s+z*c,dx*s+dz*c,-half,half)&&
    slab(y,dy,.13,roof))return enter
}

/** Scope moving traffic to throws and encounters. Door queries still use the
 * original Physics. Read the current fleet on each cast, including after release. */
export function withTrafficSight<T extends Sight & Partial<Pick<Physics,'visitSolids'>>>(physics:T,cars:()=>readonly BodySource[]|undefined):T{
  function sight(a:Vec3,b:Vec3){
    let room=physics.sight(a,b)
    const fleet=cars()
    if(!fleet?.length||room<=0)return room
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
    for(const body of fleet){
      const car='motor' in body?body.motor:body
      const t=clipCar(a,dx,dy,dz,car)
      if(t!==undefined)room=Math.min(room,t*Math.hypot(dx,dy,dz))
    }
    return room
  }
  const visitSolids:Physics['visitSolids']=(centre,extent,visit)=>{
    // The district owns static bodies. Traffic and transferred motors can
    // change position in-place without changing the array identity.
    physics.visitSolids?.(centre,extent,visit)
    const fleet=cars()
    if(!fleet?.length)return
    for(const body of fleet){
      const car='motor' in body?body.motor:body
      const base=car.y+.13,top=car.y+roofs[car.kind]
      if(base>centre.y+extent.y||top<centre.y-extent.y)continue
      const {side,half}=vehicleFootprint(car)
      const x=Math.abs(car.x-centre.x)-extent.x,z=Math.abs(car.z-centre.z)-extent.z
      if(x>side+half||z>side+half)continue
      const s=Math.abs(Math.sin(car.yaw)),c=Math.abs(Math.cos(car.yaw))
      if(x>c*side+s*half||z>s*side+c*half)continue
      visit({x:car.x,z:car.z,yaw:car.yaw,width:2*side,depth:2*half,base,height:top-base})
    }
  }
  return Object.create(physics,{sight:{value:sight},visitSolids:{value:visitSolids}})
}

// Sample the pose at the release tick, never the last drawn hand or the
// position of a prop still on the ground during a rapid second tap.
const hand={can:new Vector3(),crate:new Vector3(),bin:new Vector3()}
for(const kind of ['can','crate','bin'] as const)
  carryPoint(hand[kind],kind,THROW_RELEASE,{x:1,y:1,z:1})
const windup=THROW_DURATION*THROW_RELEASE,gravity=9.81,drag=.071
const travel=(t:number)=>-Math.expm1(-drag*t)/drag
const fall=(t:number)=>gravity*(t-travel(t))/drag
function visible(world:Sight,a:Vec3,b:Vec3){
  return world.sight(a,b)+.004>=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)
}

/** A one-off low arc for the ordinary ThrowMotion.release. Pitch is positive
 * up, before the throw's built-in +.331 lift. No correction after release. */
export function assistedThrow(player:Vec3,held:Item,people:readonly Target[],physics:Sight,
    yaw:number,pitch:number):Aim|undefined{
  if(!Number.isFinite(player.x+player.y+player.z+yaw+pitch+held.mass)||held.mass<=0||
    pitch<-.36||pitch>.19)return
  const s=Math.sin(yaw),c=Math.cos(yaw),grip=hand[held.kind]
  const speed=15.1/Math.sqrt(1+held.mass*.514)
  const radius=.302+Math.max(held.half.x,held.half.z)
  const eye={x:player.x,y:player.y+1.17,z:player.z}
  let best:Aim|undefined,angle=.18
  for(const n of people){
    const speedNPC=n.speed??0,direction=n.yaw??0
    if(n.visible===false||n.onCamera===false||n.activity==='cross'||n.activity==='board'||!Number.isSafeInteger(n.id)||
      !Number.isFinite(n.x+n.y+n.z+speedNPC+direction)||Math.abs(n.y-player.y)>.76)continue
    const x=n.x-player.x,z=n.z-player.z,forward=x*s+z*c
    if(forward<1.35||forward>12)continue
    const error=Math.atan2(Math.abs(x*c-z*s),forward)
    if(error>angle)continue
    const distance=Math.hypot(x,z)
    if(distance>12||best&&error===angle&&(distance>best.distance||distance===best.distance&&n.id>=best.id))continue
    const pace=n.yaw===undefined?0:Math.min(2.2,Math.max(0,speedNPC))
    const vx=pace*Math.sin(direction),vz=pace*Math.cos(direction)
    // At arm’s length favour a level release within the torso, avoiding an
    // impossible steep downward correction for the overhand can.
    const rise=n.y-player.y+Math.min(1.32,Math.max(1.02,grip.y))-grip.y
    // Solve for first torso contact, including horizontal drag, gravity and
    // movement during the wind-up. Unreachable low arcs fail to converge.
    let time=(distance-grip.z-radius)/speed,dx=0,dz=0,range=0,up=0,delta=Infinity
    for(let i=0;i<8;i++){
      dx=x+vx*(windup+time);dz=z+vz*(windup+time)
      range=Math.sqrt(dx*dx+dz*dz-grip.x*grip.x)-grip.z-radius
      up=rise+fall(time)
      const next=-Math.log1p(-drag*Math.hypot(range,up)/speed)/drag
      delta=Math.abs(next-time);time=next
      if(delta<.0001||time>1.1)break
    }
    if(!(time>0&&time<=1.1&&delta<.004&&range>.08))continue
    const heading=Math.atan2(dx,dz)-Math.asin(grip.x/Math.hypot(dx,dz))
    const elevation=Math.atan2(up,range)
    if(Math.cos(heading-yaw)<Math.cos(.36)||elevation<-.37||elevation>.8)continue
    if(!visible(physics,eye,{x:n.x,y:n.y+1.17,z:n.z}))continue
    const u=Math.sin(heading),v=Math.cos(heading)
    const start={x:player.x+grip.x*v+grip.z*u,y:player.y+grip.y,z:player.z+grip.z*v-grip.x*u}
    if(!visible(physics,eye,start))continue
    const steps=Math.max(2,Math.ceil(time/.115))
    let from=start,blocked=false
    for(let i=1;i<=steps;i++){
      const t=time*i/steps,d=speed*travel(t)
      const to={x:start.x+u*Math.cos(elevation)*d,y:start.y+Math.sin(elevation)*d-fall(t),
        z:start.z+v*Math.cos(elevation)*d}
      if(!visible(physics,from,to)){blocked=true;break}
      from=to
    }
    if(blocked)continue
    angle=error;best={id:n.id,yaw:heading,pitch:elevation-.331,distance}
  }
  return best
}
