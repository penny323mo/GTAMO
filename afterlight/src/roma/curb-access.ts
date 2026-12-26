import type {Physics,Vec3} from '../sim/physics.ts'
import type {ParkedPlacement,VehicleKind} from './parked.ts'
import {identifier} from './parked-plates.ts'
import {hash} from './parked-geometry.ts'

export type CurbTarget=Vec3 & {
 seed:number;kind:VehicleKind;motorKind:'car'|'bike';yaw:number;width:number;length:number;wheelbase:number
 plate:string;color:number;style:0|1;damage:number;distance:number;door:Vec3
}
export const dimensions={
 car:[1.794,4.72,1.47,2.693],
 van:[1.768,4.81,1.91,2.844],
 scooter:[.645,1.974,1.27,1.36],
} as const
export const variant=(p:ParkedPlacement):0|1=>p.style??(hash(p.seed+11)&1) as 0|1
export const heading=(p:ParkedPlacement)=>p.yaw+(p.reversed?Math.PI:0)

export type CurbRecord={vehicle:ParkedPlacement;damage:number;color:number}
export function curbTarget(ride:CurbRecord,distance=0,door?:Vec3):CurbTarget{
 const p=ride.vehicle,{x,y=0,z,kind,seed}=p
 const [width,length,,wheelbase]=dimensions[kind]
 const yaw=heading(p)
 return {seed,kind,motorKind:kind==='scooter'?'bike':'car',x,y,z,yaw,width,length,wheelbase,
   plate:identifier(seed),color:ride.color,style:variant(p),damage:ride.damage,distance,
   door:door??grip(p,yaw,-1)}
}

// Local +Z points forwards. A Macau driver's right-hand door is on local −X.
// Longitudinal handle offsets shared with the door cuts in parked-cars.
export const handles={car:[-.842,.149],van:[.041,.46]} as const
function grip(p:ParkedPlacement,yaw:number,side:number,end=0,handle?:number){
 const u=side*(dimensions[p.kind][0]/2+.012)
 const v=end?end*(dimensions[p.kind][1]/2+.012):handle??(p.kind==='scooter'?-.19:handles[p.kind][1])
 const y=(p.y??0)+(p.kind==='van'?.918:p.kind==='car'?.845:.795)
 return {x:p.x+Math.cos(yaw)*u+Math.sin(yaw)*v,y,z:p.z-Math.sin(yaw)*u+Math.cos(yaw)*v}
}

export function accessible(rides:readonly CurbRecord[],person:Vec3,scene:Pick<Physics,'sight'>){
 if(!Number.isFinite(person.x+person.y+person.z))return
 let best:CurbTarget|undefined
 for(const ride of rides){
   const p=ride.vehicle,dx=person.x-p.x,dz=person.z-p.z
   if(dx*dx+dz*dz>8.41||Math.abs(person.y-(p.y??0))>.7)continue
   const yaw=heading(p),bike=p.kind==='scooter'
   const u=dx*Math.cos(yaw)-dz*Math.sin(yaw),v=dx*Math.sin(yaw)+dz*Math.cos(yaw)
   const end=bike&&Math.abs(v)>1&&Math.abs(u)<.59?Math.sign(v):0
   if(!end&&Math.abs(u)<dimensions[p.kind][0]/2)continue
   for(const offset of p.kind==='scooter'?[undefined]:handles[p.kind]){
     const door=grip(p,yaw,end?0:Math.sign(u),end,offset)
     const distance=Math.hypot(person.x-door.x,person.z-door.z)
     if(distance>(bike?.99:1.26)||distance>=(best?.distance??Infinity))continue
     const eye={x:person.x,y:person.y+1.03,z:person.z}
     if(scene.sight(eye,door)<Math.hypot(distance,eye.y-door.y)-.004)continue
     best=curbTarget(ride,distance,door)
   }
 }
 return best
}
