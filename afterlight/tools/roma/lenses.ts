import {Vector3} from 'three'
import {display} from '../../src/render/engine.ts'
import {loadSurfaces} from '../../src/render/materials.ts'
import {Sky,nightFactor} from '../../src/render/sky.ts'
import {ContactPools} from '../../src/render/ground-light.ts'
import {Waterfront,Zone} from '../../src/render/zone.ts'
import {Stream,type View} from '../../src/world/stream.ts'
import {makeKernel} from '../../src/world/street.ts'
import {applyRomaCamera} from '../roma-cameras.ts'

const view=await display(document.querySelector('canvas')!)
const stream=new Stream(true)
const [map,materials,kernel]=await Promise.all([stream.open(),loadSurfaces(view),
 fetch('./ribbon.wasm').then(r=>r.arrayBuffer()).then(makeKernel)])
const district=await new Promise<View>((resolve,reject)=>{
 stream.onView=resolve;stream.onError=reject;stream.focus(24,-10.56)
})
const sky=new Sky(view.scene),pools=new ContactPools(view.scene)
const waterfront=new Waterfront(map.scenery!,kernel,materials)
let scene=new Zone(district,kernel,materials,true,map.resident,waterfront)
view.scene.add(scene)
sky.use(scene.street)
const {camera,renderer}=view
const tick=()=>new Promise(requestAnimationFrame)
async function witness(id:string,hour=15.9,wet=0){
 await tick();await tick()
 const shot=applyRomaCamera(camera,id)
 camera.far=6200;camera.updateProjectionMatrix()
 const night=nightFactor(hour),focus=camera.getWorldDirection(new Vector3()).multiplyScalar(8).add(camera.position)
 if(innerWidth!==shot.width||innerHeight!==shot.height)throw Error('Camera aspect mismatch '+id)
 let stat={...renderer.info.render}
 for(let n=0;n<3;n++){
  pools.begin(night,wet)
  pools.street(scene.street,scene.block.shops,scene.block.colliders,focus)
  pools.end()
  scene.update(camera.position,night,wet)
  sky.update(camera.position,focus,hour,wet,1/60)
  renderer.render(view.scene,camera)
  stat={...renderer.info.render}
  await tick()
 }
 return {id,hour,wet,backend:view.backend,eye:camera.position.toArray(),fov:camera.fov,
  width:innerWidth,height:innerHeight,draws:'drawCalls' in stat?stat.drawCalls:stat.calls,triangles:stat.triangles,
  textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,releaseCredit:0}
}
type Triple=[number,number,number]
async function districtWitness(id:string,eye:Triple,to:Triple,hour:number,wet:number,samples:number,fov=57){
 const start=performance.now()
 const live=await new Promise<View>((resolve,reject)=>{
  stream.onView=resolve;stream.onError=reject;stream.focus(eye[0],eye[2],true)
 })
 const t=performance.now(),retained=scene.retain(live)
 if(!retained){
  const next=new Zone(live,kernel,materials,true,map.resident,waterfront)
  scene.dispose();scene=next;view.scene.add(scene);sky.use(scene.street)
 }
 const ms=performance.now()-t
 camera.position.set(...eye);camera.aspect=innerWidth/innerHeight;camera.fov=fov;camera.near=.055;camera.far=6200
 camera.lookAt(...to);camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
 const focus=camera.getWorldDirection(new Vector3()).multiplyScalar(5).add(camera.position),night=nightFactor(hour)
 const counts:Record<string,number[]>={}
 function measure(){
  const {roma}=waterfront
  const entries=[['district',scene.block],['avenue',scene.street],['garden',waterfront.plaza],
   ['promenade',waterfront.promenade],['xian',waterfront.xian],['arts',waterfront.gardens!],['coast',waterfront.coast],['east',waterfront.east],['west',waterfront.west],['horizon',waterfront.horizon],['straits',waterfront.straits],['bank',waterfront.bank],['school',roma.school],
   ['hang-kei',roma.hangKei],['parked',roma.parked],['sightline',roma.sightline],['fixtures',roma.furnish],['paint',roma.paint],['road',roma.ground]] as const
  for (const [name,layer] of entries)layer.traverse(obj=>{
   const m=obj as import('three').InstancedMesh
   if(!m.isMesh)return
   const key=name+' / '+(m.name||m.parent?.name||(Array.isArray(m.material)?'multi':m.material.type))
   const count=()=>Math.min(m.geometry.drawRange.count,m.geometry.index?.count??m.geometry.attributes.position.count)*(m.isInstancedMesh?m.count:1)/3
   const record=(i:number)=>{
    const r=counts[key]??=[0,0,0,0]
    r[i]+=count();r[2+i]++
   }
   m.onBeforeRender=()=>record(0)
   m.onBeforeShadow=()=>record(1)
  })
 }
 const times:number[]=[]
 let stat={...renderer.info.render}
 for(let i=0;i<samples+3;i++){
  await tick()
  const when=performance.now()
  pools.begin(night,wet);pools.street(scene.street,scene.block.shops,scene.block.colliders,focus);pools.end()
  scene.update(camera.position,night,wet);sky.update(camera.position,focus,hour,wet,1/60)
  if(i===samples+2&&view.backend==='WebGL2')measure()
  renderer.render(view.scene,camera);stat={...renderer.info.render}
  if(i>=3)times.push(when)
 }
 await tick()
 times.push(performance.now())
 const frames=times.slice(1).map((time,i)=>time-times[i]).sort((a,b)=>a-b)
 return {id,eye,to,hour,wet,fov:camera.fov,aspect:camera.aspect,backend:view.backend,workerMs:t-start,ms,retained,frames,median:frames[Math.floor(frames.length/2)],
   draws:'drawCalls' in stat?stat.drawCalls:stat.calls,triangles:stat.triangles,counts,geo:renderer.info.memory.geometries,
   textures:renderer.info.memory.textures,zoneId:live.id}
}
Object.assign(window,{witness,districtWitness})
window.addEventListener('pagehide',()=>{
 stream.dispose();pools.dispose();scene.dispose();waterfront.dispose();sky.dispose();materials.dispose();view.dispose()
},{once:true})
