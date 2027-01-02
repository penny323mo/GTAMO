import {glaze,lacquer,mirror} from '../render/reflections.ts'
import {
 BufferGeometry,Color,DataTexture,DoubleSide,StaticDrawUsage,Group,InstancedMesh,Matrix4,Mesh,MeshBasicMaterial,
 MeshPhysicalMaterial,MeshStandardMaterial,PlaneGeometry,Vector3,LinearFilter,NearestFilter,type Material,
} from 'three'
import {impactBodies} from '../sim/parking-impact.ts'
import {accessible,curbTarget,dimensions,heading,variant,type CurbTarget,type CurbRecord} from './curb-access.ts'
import {hatchReady,parkedSedan,sedanReady,vanReady} from '../actors/sedan.ts'
import {sedanDrive} from './sedan-drive.ts'
import {curbStyle} from './curb-style.ts'
import {dentedPanels} from './curb-forms.ts'
import {driveForms} from './curb-prefabs.ts'
import {driveModel,validPose,type CurbDrive,type CurbPose} from './curb-drive.ts'
import type {Obstacle,Physics,Vec3} from '../sim/physics.ts'
import {type Quality,Loft,hash,sectors,clamp} from './parked-geometry.ts'
import {fourWheeler} from './parked-cars.ts'
import {scooter} from './parked-scooter.ts'
import {holders,strokes} from './parked-plates.ts'

export type {CurbDrive,CurbPose,CurbTarget}
export type VehicleKind='car'|'van'|'scooter'
export type ParkedPlacement={
 kind:VehicleKind;seed:number;x:number;z:number;y?:number;yaw:number;color?:number;style?:0|1;reversed?:boolean
}
type ParkSupport=Readonly<{y:number;pitch:number;roll:number}>
export type Parked=Group & {
 colliders:Obstacle[]
 nearest(person:Vec3,scene:Pick<Physics,'sight'>):CurbTarget|undefined
 restoreDamage(seed:number,damage:number):boolean
 driveSample(door?:boolean):Group|undefined
 take(seed:number):CurbDrive|undefined
 park(pose:CurbPose,support?:ParkSupport):boolean
 /** Stand one of the vehicles somewhere else, or, without a place, put it away. Not the one being driven. */
 rehome(seed:number,to?:{x:number;z:number;y?:number;yaw:number}):boolean
 readonly active?:CurbDrive
 update(camera:Vector3,night:number,wet:number,nearCars?:boolean):void
 dispose():void
}
const colours={
 car:[0xcbd3da,0x191f29,0xefedea,0x19293a,0xebe9e4,0x587383,0x303339,0xa33936,0x83807c,0x3e4955],
 van:[0xf3f0e8,0x191f26,0x121b22,0xd7dbdf,0x232c36,0xe7e6e2,0x394955,0x292830,0x555b60,0xb2b5b5],
 scooter:[0x22282d,0xd1d3c9,0x1f3551,0xa73131,0x28323a,0xf6f1dd,0x8b949b,0x534b52,0xe0a633,0x343435],
} as const
function finishes(){
 // Shared 8x1 linear material data, packed in roughness (G) and metalness (B).
 const rom=new DataTexture(new Uint8Array([
   0,192,4,255, 0,55,214,255, 0,93,146,255, 0,226,0,255, 0,42,60,255,
   0,67,33,255, 0,81,40,255, 0,57,66,255,
 ]),8,1)
 rom.magFilter=rom.minFilter=NearestFilter;rom.needsUpdate=true
 const common={vertexColors:true,side:DoubleSide}
 const coat=new MeshPhysicalMaterial({...common,metalness:.32,roughness:.304,clearcoat:.82,clearcoatRoughness:.116,envMap:mirror.map??null,envMapIntensity:1.2})
 if(lacquer(coat))coat.clearcoat=0
 const trim=new MeshStandardMaterial({...common,roughness:1,metalness:1,roughnessMap:rom,metalnessMap:rom})
 const glass=new MeshStandardMaterial({...common,metalness:.32,roughness:.097,envMap:mirror.map??null,envMapIntensity:1.38,transparent:true,opacity:.65,depthWrite:false})
 glass.forceSinglePass=true;glaze(glass)
 const data=new Uint8Array(32*64*4)
 for(let j=0;j<64;j++)for(let i=0;i<32;i++){
   const v=Math.abs((j+.5)/32-1),u=Math.abs((i+.5)/16-1),d=(u**4+v**4)**.25
   const t=clamp((1-d)*2.9)
   data.set([255,255,255,Math.round(243*t*t*(3-2*t))],4*(j*32+i))
 }
 const shadow=new DataTexture(data,32,64)
 shadow.magFilter=shadow.minFilter=LinearFilter;shadow.needsUpdate=true
 const contact=new MeshBasicMaterial({color:0x0a1019,map:shadow,transparent:true,opacity:.54,depthWrite:false,
   polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1})
 const ink=new MeshBasicMaterial({color:0xf7f7ed,side:DoubleSide})
 return {coat,trim,glass,contact,ink,rom,shadow}
}

type Bucket={mesh:InstancedMesh;paint:boolean}
type Ride=CurbRecord & {solid:Obstacle;matrix:Matrix4;paint:Color;bars:Float32Array;contact:Matrix4;
 levels:Bucket[][];tier:number;ink:number;support?:ParkSupport}

// Store the final instance format once per vehicle pose, rather than
// converting every visible glyph again when one plate enters the view.
function plateRows(kind:VehicleKind,seed:number,matrix:Matrix4,style:number){
 const bars=strokes(kind,seed,matrix,style)
 const rows=new Float32Array(bars.length*16)
 for(let i=0;i<bars.length;i++)bars[i].toArray(rows,i*16)
 return rows
}

/** Where a vehicle is kept that stands in no street now. */
const away=-400
const lift=new Matrix4().makeTranslation(0,.011,0)
function synchronized(p:CurbPose,d:Vec3,yaw:number){
 return Math.hypot(p.x-d.x,p.z-d.z)<.025&&Math.abs(p.y-d.y)<.72&&Math.cos(p.yaw-yaw)>.9998
}
// The first board-side sync writes the physical Y before the next simulation
// step. Carry the parked visual origin until live support takes over.
function resume(active:CurbDrive,s:ParkSupport){
 const {root,target,sync}=active
 root.rotation.set(s.pitch,target.yaw,s.roll,'YXZ')
 root.position.y=s.y
 active.sync=(p,braking)=>{
   sync(p,braking)
   if(!validPose(p))return
   if(synchronized(p,target,target.yaw))root.position.y=s.y
   else{
     root.rotation.set(0,p.yaw,0,'YXZ')
     active.sync=sync
   }
 }
}

export function createParked(placements:readonly ParkedPlacement[]):Parked{
 for(const p of placements){
   if(!Object.hasOwn(dimensions,p.kind) || !Number.isSafeInteger(p.seed) ||
     ![p.x,p.y??0,p.z,p.yaw].every(Number.isFinite) ||
     (p.style!==undefined&&p.style!==0&&p.style!==1)||(p.reversed!==undefined&&typeof p.reversed!=='boolean')||
     (p.color!==undefined&&(!Number.isInteger(p.color)||p.color<0||p.color>0xffffff))){
     throw RangeError('Invalid parked vehicle')
   }
 }
 const root=new Group() as Parked
 root.name='羅馬街 · 街邊泊車'
 root.colliders=[]
 const f={...finishes(),forms:driveForms(placements)},buckets:Bucket[]=[],catalogue=new Map<string,Bucket[]>()
 let weights:Mesh|undefined
 const batch=(label:string,geometry:BufferGeometry,material:Material,size:number,paint=false)=>{
    const mesh=new InstancedMesh(geometry,material,Math.max(size,1))
    mesh.name='roma.parked.'+label
    mesh.instanceMatrix.setUsage(StaticDrawUsage)
    if(geometry.morphAttributes.position){
      // Three sizes the texture from count on first write. Retain full
      // capacity even if the first frame shows just one of these cars.
      weights??=new Mesh(geometry,material)
      mesh.setMorphAt(0,weights)
    }
    mesh.count=0;mesh.visible=false
    if(paint){mesh.setColorAt(0,new Color());mesh.instanceColor!.setUsage(StaticDrawUsage)}
    const b={mesh,paint}
    buckets.push(b);root.add(mesh)
    return b
 }
 const modelled=sedanReady()
 // The people carrier is lower than the box van that stood here before it.
 const tall=(kind:VehicleKind)=>modelled&&kind==='van'?vanReady()?1.93:1.66:dimensions[kind][2]
 /** The small hatchback is shorter and taller than the saloon. */
 const sizeOf=(p:ParkedPlacement)=>{
   const small=modelled&&p.kind==='car'&&!!variant(p)&&hatchReady()
   return {width:dimensions[p.kind][0],depth:small?4.3:dimensions[p.kind][1],height:small?1.6:tall(p.kind)}
 }
 const drive=(target:CurbTarget,...rest:[Parameters<typeof driveModel>[3]?,Parameters<typeof driveModel>[4]?])=>
   modelled&&target.kind!=='scooter'?sedanDrive(target,f.ink,marks.geometry):driveModel(target,f,marks.geometry,...rest)
 const prototype=(kind:VehicleKind,style:number,q:Quality)=>{
   const key=kind+'.'+style+'.'+q
   const existing=catalogue.get(key)
   if(existing)return existing
   const own=modelled&&kind!=='scooter'
   const g=new Loft(q)
   if(!own){
     if(kind==='scooter')scooter(g,style)
     else fourWheeler(g,kind==='van',style)
     holders(g,kind)
   }
   // Both saloons share the two lower tiers. Other batches have a fixed
   // membership regardless of position, boarding or camera distance.
   const size=placements.filter(p=>p.kind===kind&&(kind==='car'&&q<2&&!own||own&&kind==='van'||variant(p)===style)).length
   const parts=own?parkedSedan(q,curbStyle(kind,style)):g.finish(),summary:Bucket[]=[]
   for(const k of sectors){
     const geometry=parts[k]
     if(!geometry)continue
     if((kind==='car'||own)&&k==='coat')dentedPanels(geometry)
     const b=batch(key+'.'+k,geometry,f[k],size,k==='coat')
     // Chrome, lamps and wheels are most of a car's triangles. Only the closest
     // tier draws them again for the sun: elsewhere the body casts the outline.
     // A scooter's own trim is four times its bodywork, for a shadow the size of a doormat.
     b.mesh.castShadow=q===2&&kind!=='scooter'?k!=='glass':q>0&&k==='coat'
     b.mesh.receiveShadow=q>0
     summary.push(b)
   }
   catalogue.set(key,summary)
   return summary
 }
 const rides:Ride[]=placements.map(p=>{
   const {kind,seed,x,z,yaw,y=0}=p
   const {width,depth,height}=sizeOf(p),palette=colours[kind]
   const solid={x,z,base:y,width,depth,height,yaw}
   root.colliders.push(solid)
   const matrix=new Matrix4().makeRotationY(heading(p)).setPosition(x,y,z)
   const color=p.color??palette[hash(seed^0x279967)%palette.length],paint=new Color(color)
   const bars=plateRows(kind,seed,matrix,variant(p))
   const contact=matrix.clone().scale(new Vector3(width*1.47,1,depth*1.18))
   contact.elements[13]=y+.011
   const v=variant(p)
   const levels=([0,1,2] as const).map(q=>prototype(kind,kind==='car'&&q<2&&!modelled||modelled&&kind==='van'?0:v,q))
   return {vehicle:{...p},damage:0,solid,color,matrix,paint,bars,contact,levels,tier:-2,ink:0}
 })
 // Keep a displaced vehicle in its original ownership record. Its door,
 // selectable model, shadow, ink and every detail tier observe one pose.
 for(const r of rides)if(r.vehicle.kind!=='scooter'){
   const p=r.vehicle,b=r.solid
   impactBodies.set(b,{seed:p.seed,mass:p.kind==='van'?1970:1350,sync:damage=>{
     if(disposed||r===selected)return
     p.x=b.x;p.z=b.z;p.yaw=b.yaw
     r.damage=clamp(r.damage+damage)
     r.support=undefined;last=undefined
     r.matrix.makeRotationY(heading(p)).setPosition(b.x,b.base??0,b.z)
     r.contact.copy(r.matrix).multiply(lift).scale(new Vector3(b.width*1.47,1,b.depth*1.18))
     r.bars=plateRows(p.kind,p.seed,r.matrix,variant(p))
     if(r.tier>=0){refresh();refreshInk(true)}
   }})
 }
 const contact=batch('contact',new PlaneGeometry(1,1).rotateX(-Math.PI/2),f.contact,rides.length).mesh
 contact.renderOrder=-2
 const marks=batch('marks',new PlaneGeometry(1,1),f.ink,rides.reduce((n,r)=>n+r.bars.length/16,0)).mesh
 marks.setColorAt(0,new Color())
 marks.instanceColor!.setUsage(StaticDrawUsage)
 let disposed=false
 const cameraAt=new Vector3()
 let sky=0,rain=0,last:CurbTarget|undefined
 let active:ReturnType<typeof driveModel>|undefined,selected:Ride|undefined
 Object.defineProperty(root,'active',{get:()=>active})
 // Keep one material set alive: disposing the last WebGPU pipeline user
 // after parking evicts the programs that the next ride will need again.
 let sample:ReturnType<typeof driveModel>|undefined
 root.driveSample=door=>{
   if(disposed)return
   if(!sample){
     const car=rides.find(r=>r.vehicle.kind==='car')
     if(car)sample=drive(curbTarget(car))
   }
   if(door)sample?.primeDoor()
   return sample?.root
 }
 root.nearest=(person,scene)=>last=disposed||active?undefined:accessible(rides,person,scene)
 root.restoreDamage=(seed,damage)=>{
   if(disposed||active||!Number.isSafeInteger(seed)||!Number.isFinite(damage)||damage<0||damage>1)return false
   const r=rides.find(item=>item.vehicle.seed===seed)
   if(!r)return false
   if(r.damage!==damage){
     r.damage=damage
     if(r.tier>=0)refresh()
   }
   return true
 }
 root.take=seed=>{
   if(disposed||active)return
   const r=rides.find(item=>item.vehicle.seed===seed)
   if(!r)return
   const target=curbTarget(r,last?.seed===seed?last.distance:0,last?.seed===seed?last.door:undefined)
   active=drive(target,sample?.geometryOf,sample?.buffers)
   if(r.support)resume(active,r.support)
   selected=r;last=undefined
   r.tier=-1;r.ink=0
   r.solid.height=0
   refresh();refreshInk(true)
   root.add(active.root)
   active.weather(sky,rain)
   return active
 }
 root.park=(pose,support)=>{
   if(disposed||!selected||!active||!validPose(pose)||Math.abs(pose.speed??0)>1)return false
   const r=selected,{x,y,z,yaw}=pose,p=r.vehicle
   const {width,depth,height}=sizeOf(p)
   const {position,rotation}=active.root
   if(!support&&rotation.order==='YXZ'&&synchronized(pose,position,rotation.y))
     support={pitch:rotation.x,roll:rotation.z,y:position.y}
   if(support&&(!Number.isFinite(support.y+support.pitch+support.roll)||
     Math.abs(support.y-y)>.72||Math.max(Math.abs(support.pitch),Math.abs(support.roll))>=Math.PI/2))return false
   // Copy the three support values. VehicleSupport updates its own snapshot in place.
   r.support=support&&(support.pitch!==0||support.roll!==0||support.y!==y)?
     {pitch:support.pitch,roll:support.roll,y:support.y}:undefined
   Object.assign(p,{x,y,z,yaw,reversed:false})
   r.damage=clamp(pose.damage??active.target.damage)
   Object.assign(r.solid,{x,base:y,z,yaw,height})
   if(r.support){
     const s=r.support
     // Compose through the rig's own quaternion, exactly as in the live draw.
     rotation.set(s.pitch,yaw,s.roll,'YXZ')
     position.set(x,s.y,z)
     active.root.updateMatrix()
     r.matrix.copy(active.root.matrix)
   }else r.matrix.makeRotationY(yaw).setPosition(x,y,z)
   // Separate road-normal lift from world height. All LODs and the plate
   // strokes use the exact same rigid transform as the parked paint.
   r.contact.copy(r.matrix).multiply(lift).scale(new Vector3(width*1.47,1,depth*1.18))
   r.bars=plateRows(p.kind,p.seed,r.matrix,variant(p))
   active.dispose();active=undefined;selected=undefined;last=undefined
   root.update(cameraAt,sky,rain)
   return true
 }
 root.rehome=(seed,to)=>{
   const r=rides.find(item=>item.vehicle.seed===seed)
   if(disposed||!r||r===selected)return false
   const p=r.vehicle,{width,depth,height}=sizeOf(p),y=to?.y??0
   // Put away: out of sight, without a body, and out of anybody's reach.
   Object.assign(p,to?{x:to.x,y,z:to.z,yaw:to.yaw}:{y:away})
   Object.assign(r.solid,{x:p.x,z:p.z,base:to?y:away,yaw:p.yaw,height:to?height:0})
   r.support=undefined;r.damage=0
   r.matrix.makeRotationY(heading(p)).setPosition(p.x,p.y!,p.z)
   r.contact.copy(r.matrix).multiply(lift).scale(new Vector3(width*1.47,1,depth*1.18))
   r.bars=plateRows(p.kind,p.seed,r.matrix,variant(p))
   if(last?.seed===seed)last=undefined
   const shown=r.tier>=0,inked=r.ink>0
   r.tier=-1;r.ink=0
   if(shown)refresh();if(inked)refreshInk(true)
   return true
 }
 let priming=false
 const offAxis:InstancedMesh[]=[]
 function refresh(nearCars=false){
   for(const mesh of offAxis)mesh.frustumCulled=true
   offAxis.length=0
   priming=nearCars
   for(const {mesh} of buckets)if(mesh!==marks)mesh.count=0
   for(const r of rides){
     if(r.tier<0)continue
     // Mirror only saloons already in the 15 m middle tier into their
     // close buckets during the scissored loading passes. Keep the normal
     // tier, plate, occupancy and contact untouched. Restoring the camera
     // drops the extra rows even if no car changes tier.
     const row=r.levels[r.tier]
     const extra=nearCars&&r.tier===1&&r.vehicle.kind==='car'?r.levels[2]:undefined
     // The first light pass sees behind the eye. Submit the matching paint
     // at the same time, then reinstate culling before the next view.
     if(extra)for(const {mesh} of extra)if(mesh.frustumCulled){
       mesh.frustumCulled=false;offAxis.push(mesh)
     }
     for(const {mesh,paint} of extra?[...row,...extra]:row){
       mesh.setMatrixAt(mesh.count,r.matrix)
       if(paint)mesh.setColorAt(mesh.count,r.paint)
       if(mesh.morphTexture){
         weights!.morphTargetInfluences![0]=r.damage
         mesh.setMorphAt(mesh.count,weights!)
       }
       mesh.count++
     }
     contact.setMatrixAt(contact.count++,r.contact)
   }
   for(const {mesh} of buckets){
     if(mesh===marks)continue
     mesh.visible=mesh.count>0
     if(!mesh.visible)continue
     mesh.instanceMatrix.needsUpdate=true
     if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
     if(mesh.morphTexture)mesh.morphTexture.needsUpdate=true
     mesh.computeBoundingSphere()
   }
 }
 // Keep the same glyph transforms over LOD changes. Ink contrast fades
 // separately, so a plate never goes blank when a bumper swaps detail.
 function refreshInk(moved:boolean){
   const matrix=marks.instanceMatrix,color=marks.instanceColor!
   let index=0
   for(const r of rides)if(r.ink>0){
     const end=index+r.bars.length/16
     if(moved)matrix.array.set(r.bars,index*16)
     color.array.fill(r.ink/32,index*3,end*3)
     index=end
   }
   marks.count=index
   marks.visible=index>0
   if(!marks.visible)return
   // An offscreen mesh may still have unsubmitted writes. The complete
   // live prefix supersedes them, including after a resize or camera cut.
   color.clearUpdateRanges()
   color.addUpdateRange(0,index*3)
   color.needsUpdate=true
   if(moved){
     matrix.clearUpdateRanges()
     matrix.addUpdateRange(0,index*16)
     matrix.needsUpdate=true
     marks.computeBoundingSphere()
   }
 }
 root.update=(camera,night,wet,nearCars=false)=>{
   if(disposed)return
   cameraAt.copy(camera);sky=clamp(night);rain=clamp(wet)
   active?.weather(sky,rain)
   let changed=false,inkChanged=false,moved=false
   for(const r of rides){
     if(r===selected)continue
     const p=r.vehicle
     const d=(camera.x-p.x)**2+(camera.z-p.z)**2+(camera.y-(p.y??0)-.7)**2
     const scooter=p.kind==='scooter'
     const next=d<(scooter?3.95:6.3)**2?2:d<(scooter?10:15)**2?1:d<(scooter?61:88)**2?0:-1
     if(next!==r.tier){r.tier=next;changed=true}
     const u=clamp(((scooter?14:24)-Math.sqrt(d))/(scooter?7:12))
     const ink=Math.round(32*u*u*(3-2*u))
     if(ink!==r.ink){
       if(!ink||!r.ink)moved=true
       r.ink=ink;inkChanged=true
     }
   }
   if(changed||priming!==nearCars)refresh(nearCars)
   if(inkChanged)refreshInk(moved)
   const w=clamp(wet),n=clamp(night)
   f.coat.roughness=.304-.131*w
   f.coat.clearcoatRoughness=.116-.063*w
   f.trim.roughness=1-.155*w
   f.coat.envMapIntensity=1.5-1.2*n;f.glass.envMapIntensity=1.6-1.25*n
   f.glass.roughness=.097-.038*w
   f.glass.opacity=.59+.105*n
   f.contact.opacity=.69-.092*n+.043*w
   f.ink.color.setScalar(.92-.6*n)
 }
 root.dispose=()=>{
   if(disposed)return
   disposed=true
   active?.dispose();active=undefined;selected=undefined;last=undefined
   sample?.dispose();sample=undefined
   for(const {mesh} of buckets){mesh.geometry.dispose();mesh.dispose()}
   for(const resource of Object.values(f))resource.dispose()
   root.removeFromParent();root.clear()
   for(const r of rides)impactBodies.delete(r.solid)
   catalogue.clear();buckets.length=0;rides.length=0
 }
 return root
}
