import {InstancedMesh,Matrix4,Mesh,MeshBasicMaterial,type BufferGeometry} from 'three'
import {tailLamps} from '../actors/sedan.ts'
import {createVehicle} from '../actors/vehicle.ts'
import type {CurbTarget} from './curb-access.ts'
import type {CurbPose,driveModel} from './curb-drive.ts'
import {validPose} from './curb-drive.ts'
import {clamp} from './parked-geometry.ts'
import {strokes} from './parked-plates.ts'

/** Which modelled body stands at the kerb for each kind. */
export const curbStyle=(kind:string,style:number)=>kind==='van'?'mpv':style?'hatch':'saloon'

/** A modelled car taken from the kerb. It is the traffic's own car, with the
 * registration it stood there with, so nothing changes as the door opens. */
export function sedanDrive(target:CurbTarget,inkOf:MeshBasicMaterial,plate:BufferGeometry):ReturnType<typeof driveModel>{
 const style=curbStyle(target.kind,target.style),car=createVehicle('car',target.color,style,true),{root}=car
 root.name='curb.car.'+target.seed
 const bars=strokes(target.kind,target.seed,new Matrix4()),ink=new InstancedMesh(plate,inkOf,bars.length)
 ink.name=root.name+'.marks';bars.forEach((m,i)=>ink.setMatrixAt(i,m));ink.computeBoundingSphere();root.add(ink)
 const glow=new Mesh(tailLamps(style),new MeshBasicMaterial({vertexColors:true,toneMapped:false}))
 glow.material.color.setScalar(1.5);glow.visible=false;root.add(glow)
 let closed=false,door=0,night=0,last:CurbPose={...target,distance:0}
 let left=(target.door.x-target.x)*Math.cos(target.yaw)-(target.door.z-target.z)*Math.sin(target.yaw)>0
 const pose=()=>car.pose({ride:last.ride,distance:last.distance??0,steer:last.steer??0,damage:target.damage,lights:night>.32,door,left})
 function sync(p:CurbPose,braking=false){
   if(closed||!validPose(p))return
   last=p;root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw
   if(p.damage!==undefined)target.damage=clamp(p.damage)
   glow.visible=braking;pose()
 }
 sync(last)
 return {
   root,seat:car.seat,target,sync,
   doorAngle(angle){
     if(closed||!Number.isFinite(angle))return
     const next=clamp(angle/1.14)
     if(next===door)return
     // Only the first opening can be the passenger's. Later exits use the driver's door.
     if(left&&door&&!next)left=false
     door=next;pose()
   },
   geometryOf:()=>undefined,buffers:undefined,
   primeDoor(){door=.42;pose()},
   weather(n){night=n;pose()},
   dispose(){
     if(closed)return
     closed=true;ink.dispose();glow.geometry.dispose();glow.material.dispose();car.dispose();root.clear()
   },
 }
}
