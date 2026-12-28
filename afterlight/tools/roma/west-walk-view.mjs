import {Vector3} from 'three'
import {display} from '../../src/render/engine.ts'
import {loadSurfaces} from '../../src/render/materials.ts'
import {Sky,nightFactor} from '../../src/render/sky.ts'
import {ContactPools} from '../../src/render/ground-light.ts'
import {Waterfront,Zone} from '../../src/render/zone.ts'
import {Stream} from '../../src/world/stream.ts'
import {makeKernel} from '../../src/world/street.ts'
import {westPose} from './west-walk-path.mjs'
import {artsPose} from './arts-walk-path.mjs'

const arts=new URL(import.meta.url).searchParams.get('arts')==='1'

const view=await display(document.querySelector('canvas')),stream=new Stream(true)
const [map,materials,kernel]=await Promise.all([stream.open(),loadSurfaces(view),
 fetch('./ribbon.wasm').then(r=>r.arrayBuffer()).then(makeKernel)])
const district=await new Promise((resolve,reject)=>{
 stream.onView=resolve;stream.onError=reject;stream.focus(arts?-663:-978,-274)
})
const sky=new Sky(view.scene),pools=new ContactPools(view.scene)
const waterfront=new Waterfront(map.scenery,kernel,materials)
const scene=new Zone(district,kernel,materials,true,map.resident,waterfront)
view.scene.add(scene)
sky.use(scene.street)
const {camera,renderer}=view
camera.aspect=innerWidth/innerHeight;camera.fov=57;camera.near=.055;camera.far=6200;camera.updateProjectionMatrix()
const frame=()=>new Promise(requestAnimationFrame)
window.westWalk=async(route,speed,hour,wet)=>{
 const samples=[],focus=new Vector3(),night=nightFactor(hour)
 function render(s,dt){
  const p=arts?artsPose(route,s):westPose(route,s)
  camera.position.set(p.x,p.y,p.z)
  camera.lookAt(p.x+Math.sin(p.yaw),p.y+p.pitch,p.z+Math.cos(p.yaw))
  camera.updateMatrixWorld(true)
  camera.getWorldDirection(focus).multiplyScalar(5).add(camera.position)
  pools.begin(night,wet);pools.street(scene.street,scene.block.shops,scene.block.colliders,focus);pools.end()
  scene.update(camera.position,night,wet);sky.update(camera.position,focus,hour,wet,dt)
  renderer.render(view.scene,camera)
  return {...p,triangles:renderer.info.render.triangles}
 }
 for(let i=0;i<3;i++){await frame();render(0,1/60)}
 const start=await frame()
 let elapsed=0,distance=0
 do{
  const at=await frame(),time=at-start,dt=Math.min((time-elapsed)/1000,.1)
  const pose=render(distance,dt)
  samples.push({...pose,time,dt})
  elapsed=time
  if(distance===route.length)break
  distance=Math.min(route.length,distance+dt*speed)
 }while(true)
 await frame()
 return {start,backend:view.backend,zone:district.id,samples}
}
window.addEventListener('pagehide',()=>{
 stream.dispose();pools.dispose();scene.dispose();waterfront.dispose();sky.dispose();materials.dispose();view.dispose()
},{once:true})
