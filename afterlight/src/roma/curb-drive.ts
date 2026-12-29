import {Group,InstancedMesh,Matrix4,Mesh,type MeshBasicMaterial,type MeshPhysicalMaterial,
 type MeshStandardMaterial,BufferGeometry} from 'three'
import {ImpactPanels} from '../actors/impact-panels.ts'
import type {AxleBody} from '../sim/axle-dynamics.ts'
import {saloonDoor,type DoorBuffers} from './curb-hinge.ts'
import {optics} from './curb-lamps.ts'
import {articulate} from './curb-axles.ts'
import {clamp,sectors} from './parked-geometry.ts'
import {strokes} from './parked-plates.ts'
import {unpack,type Panels} from './curb-forms.ts'
import type {driveForms} from './curb-prefabs.ts'
import type {CurbTarget} from './curb-access.ts'

export type CurbPose={ride?:AxleBody;x:number;y:number;z:number;yaw:number;steer?:number;speed?:number;distance?:number;damage?:number;signal?:number}
export type CurbDrive={
 readonly target:CurbTarget;readonly root:Group;readonly seat:Group
 doorAngle?(angle:number):void
 sync(pose:CurbPose,braking?:boolean):void
}
type Shell=NonNullable<Panels[keyof Panels]>
type Finishes={forms:ReturnType<typeof driveForms>;coat:MeshPhysicalMaterial;trim:MeshStandardMaterial;glass:MeshStandardMaterial;ink:MeshBasicMaterial}
export function validPose(p:CurbPose){
 return Number.isFinite(p.x+p.y+p.z+p.yaw+(p.speed??0)+(p.distance??0)+(p.damage??0)+(p.steer??0))
}

/** One active car. Its registration and trim share the parked resources.
 * The host owns the driver and stamps contact pools at the motor's current pose. */
export function driveModel(target:CurbTarget,f:Finishes,plate:BufferGeometry,prepared?:(shell:Shell)=>BufferGeometry|undefined,preparedDoor?:DoorBuffers){
 const root=new Group(),seat=new Group()
 const {kind,seed}=target
 root.name='curb.'+kind+'.'+seed
 seat.name='driver-seat'
 root.add(seat)
 const coat=f.coat.clone()
 coat.color.setHex(target.color)
 const {body,rig}=f.forms.get(target)
 const panels:Mesh[]=[]
 // Only the exact worker shell can borrow an arrival buffer. Paint, morph
 // weights, lamp state, steering and registration stay on the new mesh.
 const owned=new Map<Shell,BufferGeometry>()
 const lamps=optics(f.trim,kind==='scooter')
 // The moving leaf and the window surround share one live tint. Keep the
 // parked instances and the preloaded door on their own material lifetimes.
 const glass=kind==='car'?f.glass.clone():f.glass
 const materials={coat,trim:f.trim,glass}
 let panel:Mesh|undefined
 function fit(g:Panels,parent:Group){
   for(const key of sectors){
     const shell=g[key]
     if(!shell)continue
     let geometry=prepared?.(shell)
     if(!geometry){geometry=unpack(shell);owned.set(shell,geometry)}
     const saloon=g===body&&key==='coat'&&kind==='car'
     const mesh=new Mesh(geometry,g===body&&key==='trim'?lamps.materials:materials[key])
     panels.push(mesh)
     if(saloon)panel=mesh
     mesh.name=root.name+'.'+key
     mesh.castShadow=key!=='glass';mesh.receiveShadow=true
     parent.add(mesh)
   }
 }
 fit(body,root)
 const bodyPanels=panels.slice()
 const carBody=kind==='car'?bodyPanels:undefined
 let impact:ImpactPanels|undefined,open=false
 let hinge:ReturnType<typeof saloonDoor>|undefined
 // The nearest handle is fixed when the parking footprint is reclaimed.
 // Only this first opening can be the passenger door. Later exits use the
 // driver door, including the prepared geometry for the matching shell.
 let passenger=(target.door.x-target.x)*Math.cos(target.yaw)-(target.door.z-target.z)*Math.sin(target.yaw)>0
 function doorAngle(angle:number){
   if(!carBody||!Number.isFinite(angle))return
   const next=angle>1e-5,change=open!==next
   if(change)impact?.detach()
   if(!hinge&&next)hinge=saloonDoor(root,carBody,preparedDoor,passenger?-1:1)
   hinge?.set(angle)
   if(passenger&&open&&!next){
     hinge?.dispose();hinge=undefined;passenger=false
   }
   if(change){open=next;impact?.update()}
 }
 const steering=articulate(rig,root,fit,kind==='scooter')
 const bars=strokes(kind,seed,new Matrix4())
 const ink=new InstancedMesh(plate,f.ink,bars.length)
 ink.name=root.name+'.marks'
 bars.forEach((m,i)=>ink.setMatrixAt(i,m))
 ink.computeBoundingSphere()
 root.add(ink)
 let closed=false,rail=0
 const shifted=new Matrix4()
 function sync(p:CurbPose,braking=false){
   if(closed||!validPose(p))return
   root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw
   if(p.damage!==undefined){
     const prior=target.damage,pulse=p.ride?.sprung?.pulse
     target.damage=clamp(p.damage)
     if(target.damage<prior||!target.damage){
       impact?.detach();impact=undefined
     }else if(target.damage>prior&&pulse&&Math.abs(pulse.along)>.22&&kind!=='scooter'){
       impact??=new ImpactPanels(bodyPanels,prior)
       impact.strike(pulse,target.damage-prior)
     }
     if(panel)panel.morphTargetInfluences![0]=impact?.prior??target.damage
   }
   const stroke=carBody&&target.damage?p.ride?.cage?.stroke??0:0
   if(stroke!==rail){
     rail=stroke
     if(stroke)impact??=new ImpactPanels(bodyPanels,target.damage)
     for(let i=0;i<bars.length;i++)if(bars[i].elements[14]>0){
       shifted.copy(bars[i]);shifted.elements[14]-=stroke
       ink.setMatrixAt(i,shifted)
     }
     ink.instanceMatrix.needsUpdate=true;ink.computeBoundingSphere()
   }
   impact?.update(stroke)
   // Keep the actor's true scale. Adjust the seat runners and telescopic column
   // to the driver's reach while leaving sufficient clearance under the liner.
   const scale=seat.children[0]?.scale.y??1
   if(kind==='scooter'){
     const turn=Math.max(-.67,Math.min(.67,p.steer??0))
     seat.position.set(-.054*Math.sin(turn),.781-.783*scale,.305-.53*scale)
     steering.control.position.y=.039+.26*(scale-1)
   }else{
     const van=kind==='van'
     const y=van?.561-.458*scale:Math.min(.449-.458*scale,1.332-1.349*scale)
     const z=(van?.627:.488)+.21*(1-scale)
     seat.position.set(-.394,y,z)
     steering.control.position.set(-.394,y+.923*scale,z+.363*scale)
   }
   steering.turn(p.steer??0,p.distance??0)
   lamps.sync(braking,p.speed??0,p.signal??0)
 }
 sync({...target,distance:0})
 return {
   root,seat,target,sync,doorAngle,
   geometryOf:(shell:Shell)=>owned.get(shell),
   primeDoor(){
     if(closed||hinge||!carBody)return
     hinge=saloonDoor(root,carBody)
     hinge.set(.48);hinge.prime()
   },
   get buffers(){return hinge?.buffers},
   weather(night:number,wet:number){
     lamps.update(night)
     if(glass!==f.glass){
       glass.roughness=.097-.038*clamp(wet)
       glass.opacity=.29+.062*clamp(night)
     }
     coat.roughness=.304-.131*clamp(wet)
     coat.clearcoatRoughness=.116-.063*clamp(wet)
   },
   dispose(){
     if(closed)return
     closed=true
     impact?.detach()
     hinge?.dispose()
     root.removeFromParent()
     // Retire this drive's object bindings even when the arrival model
     // still owns the vertex buffers. Never release the driver in the seat.
     for(const mesh of panels)mesh.dispose()
     for(const geometry of owned.values())geometry.dispose()
     owned.clear()
     if(glass!==f.glass)glass.dispose()
     ink.dispose();coat.dispose();lamps.dispose();root.clear()
   },
 }
}
