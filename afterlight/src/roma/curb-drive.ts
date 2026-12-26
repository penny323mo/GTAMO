import {Group,InstancedMesh,Matrix4,Mesh,type MeshBasicMaterial,type MeshPhysicalMaterial,
 type MeshStandardMaterial,BufferGeometry} from 'three'
import {optics} from './curb-lamps.ts'
import {articulate,axles} from './curb-axles.ts'
import {clamp,Loft,sectors} from './parked-geometry.ts'
import {fourWheeler} from './parked-cars.ts'
import {scooter} from './parked-scooter.ts'
import {holders,strokes} from './parked-plates.ts'
import type {CurbTarget} from './curb-access.ts'

export type CurbPose={x:number;y:number;z:number;yaw:number;steer?:number;speed?:number;distance?:number;damage?:number;signal?:number}
export type CurbDrive={
 readonly target:CurbTarget;readonly root:Group;readonly seat:Group
 sync(pose:CurbPose,braking?:boolean):void
}
type Finishes={coat:MeshPhysicalMaterial;trim:MeshStandardMaterial;glass:MeshStandardMaterial;ink:MeshBasicMaterial}
export function validPose(p:CurbPose){
 return Number.isFinite(p.x+p.y+p.z+p.yaw+(p.speed??0)+(p.distance??0)+(p.damage??0)+(p.steer??0))
}

/** Shared saloon damage profile. Stay inside the two lids, clear of the
 * lamps, glass, panel seams and registration. Recalculate specular normals
 * once per geometry, then blend by severity without touching the paint. */
export function dentedPanels(g:BufferGeometry){
 const position=g.getAttribute('position').clone()
 for(let i=0;i<position.count;i++){
   const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
   if(y<.75||y>1.05)continue
   const front=z>0
   const u=front?(x+.09)/.39:(x-.12)/.397
   const v=front?(z-1.855+.119*x)/.354:(z+1.974-.097*x)/.246
   const r=1-u*u-v*v
   if(r>0)position.setY(i,y-(front?.102:.072)*r*r)
 }
 const panel=new BufferGeometry().setIndex(g.index).setAttribute('position',position)
 panel.computeVertexNormals()
 g.morphAttributes.position=[position]
 g.morphAttributes.normal=[panel.getAttribute('normal')]
}

/** One active car. Its registration and trim share the parked resources.
 * The host owns the driver and stamps contact pools at the motor's current pose. */
export function driveModel(target:CurbTarget,f:Finishes,plate:BufferGeometry){
 const root=new Group(),seat=new Group()
 const {kind,style,seed}=target
 root.name='curb.'+kind+'.'+seed
 seat.name='driver-seat'
 root.add(seat)
 const coat=f.coat.clone()
 coat.color.setHex(target.color)
 const body=new Loft(2),rig=axles()
 if(kind==='scooter')scooter(body,style,rig)
 else fourWheeler(body,kind==='van',style,rig)
 holders(body,kind)
 const resources:BufferGeometry[]=[]
 const lamps=optics(f.trim,kind==='scooter')
 const materials={coat,trim:f.trim,glass:f.glass}
 let panel:Mesh|undefined
 function fit(g:Loft,parent:Group,x=0,y=0,z=0){
   const parts=g.finish()
   for(const key of sectors){
     const geometry=parts[key]
     if(!geometry)continue
     if(x||y||z)geometry.translate(-x,-y,-z)
     resources.push(geometry)
     const saloon=g===body&&key==='coat'&&kind==='car'
     if(saloon)dentedPanels(geometry)
     const mesh=new Mesh(geometry,g===body&&key==='trim'?lamps.split(geometry):materials[key])
     if(saloon)panel=mesh
     mesh.name=root.name+'.'+key
     mesh.castShadow=key!=='glass';mesh.receiveShadow=true
     parent.add(mesh)
   }
 }
 fit(body,root)
 const steering=articulate(rig,root,fit,kind==='scooter')
 const bars=strokes(kind,seed,new Matrix4())
 const ink=new InstancedMesh(plate,f.ink,bars.length)
 ink.name=root.name+'.marks'
 bars.forEach((m,i)=>ink.setMatrixAt(i,m))
 ink.computeBoundingSphere()
 root.add(ink)
 let closed=false
 function sync(p:CurbPose,braking=false){
   if(closed||!validPose(p))return
   root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw
   if(p.damage!==undefined){
     target.damage=clamp(p.damage)
     if(panel)panel.morphTargetInfluences![0]=target.damage
   }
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
   root,seat,target,sync,
   weather(night:number,wet:number){
     lamps.update(night)
     coat.roughness=.304-.131*clamp(wet)
     coat.clearcoatRoughness=.116-.063*clamp(wet)
   },
   dispose(){
     if(closed)return
     closed=true
     root.removeFromParent()
     for(const g of resources)g.dispose()
     ink.dispose();coat.dispose();lamps.dispose();root.clear()
   },
 }
}
