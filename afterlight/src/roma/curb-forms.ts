import {Box3,BufferAttribute,BufferGeometry,Group,Sphere,type TypedArray} from 'three'
import {articulate,axles} from './curb-axles.ts'
import {splitLenses} from './curb-lamps.ts'
import {Loft,type Point} from './parked-geometry.ts'
import {fourWheeler} from './parked-cars.ts'
import {scooter} from './parked-scooter.ts'
import {holders} from './parked-plates.ts'
import type {CurbTarget} from './curb-access.ts'

export type Form=Pick<CurbTarget,'kind'|'style'>
type Shell={
 index:TypedArray;position:TypedArray;normal:TypedArray;color:TypedArray;uv?:TypedArray
 box:Box3;sphere:Sphere;groups:BufferGeometry['groups'];dent?:TypedArray;dentNormal?:TypedArray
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

// Only typed arrays and local-space bounds cross the worker boundary. No
// scene, material, registration or damage state is retained by a form.
export function buildForm({kind,style}:Form,transfer:ArrayBuffer[]=[]){
 const frame=new Loft(2),rig=axles()
 if(kind==='scooter')scooter(frame,style,rig)
 else fourWheeler(frame,kind==='van',style,rig)
 holders(frame,kind)
 // Use the actual steering pivots to centre the moving parts once, including
 // the wheel contact correction. No second set of wheel offsets to maintain.
 const centres=new Map<Loft,Point>()
 articulate(rig,new Group(),(part,_,x,y,z)=>centres.set(part,[x,y,z]),kind==='scooter')
 function pack(g:BufferGeometry|null):Shell|undefined{
   if(!g)return
   const {position,color,normal,uv}=g.attributes
   const shell={index:g.index!.array,position:position.array,color:color.array,normal:normal.array,uv:uv?.array,
     box:g.boundingBox!,sphere:g.boundingSphere!,groups:g.groups,dent:g.morphAttributes.position?.[0].array,
     dentNormal:g.morphAttributes.normal?.[0].array}
   for(const a of Object.values(shell))if(ArrayBuffer.isView(a))transfer.push(a.buffer as ArrayBuffer)
   return shell
 }
 function finish(part:Loft){
   const {coat,trim,glass}=part.finish()
   const origin=centres.get(part)
   if(origin){
     const [x,y,z]=origin
     for(const g of [coat,trim,glass])g?.translate(-x,-y,-z)
   }
   if(part===frame&&kind==='car'&&coat)dentedPanels(coat)
   if(part===frame&&trim)splitLenses(trim,kind==='scooter')
   return {coat:pack(coat),trim:pack(trim),glass:pack(glass)}
 }
 const body=finish(frame)
 const wheels=rig.wheels.map(({x,r,z,tyre,jaw})=>({x,r,z,tyre:finish(tyre),jaw:finish(jaw)}))
 return {body,rig:{pivot:rig.pivot,control:finish(rig.control),fork:finish(rig.fork),wheels}}
}
export type Panels=ReturnType<typeof buildForm>['body']

// A drive owns its disposable buffers. No engine-side write or recycling
// can modify the template used by a later driver.
export function unpack(s:Shell){
 const g=new BufferGeometry().setIndex(new BufferAttribute(s.index.slice(),1))
 g.setAttribute('position',new BufferAttribute(s.position.slice(),3))
 g.setAttribute('color',new BufferAttribute(s.color.slice(),3))
 if(s.uv)g.setAttribute('uv',new BufferAttribute(s.uv.slice(),2,true))
 g.setAttribute('normal',new BufferAttribute(s.normal.slice(),3))
 if(s.dent&&s.dentNormal){
   g.morphAttributes.position=[new BufferAttribute(s.dent.slice(),3)]
   g.morphAttributes.normal=[new BufferAttribute(s.dentNormal.slice(),3)]
 }
 for(const group of s.groups)g.addGroup(group.start,group.count,group.materialIndex)
 g.boundingBox=new Box3().copy(s.box)
 g.boundingSphere=new Sphere().copy(s.sphere)
 return g
}
