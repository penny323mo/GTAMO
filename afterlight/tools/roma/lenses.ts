import {Vector3} from 'three'
import {display} from '../../src/render/engine.ts'
import {loadSurfaces} from '../../src/render/materials.ts'
import {Sky,nightFactor} from '../../src/render/sky.ts'
import {ContactPools} from '../../src/render/ground-light.ts'
import {Zone} from '../../src/render/zone.ts'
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
const scene=new Zone(district,kernel,materials,true,map.resident)
view.scene.add(scene)
sky.use(scene.street)
const {camera,renderer}=view
const tick=()=>new Promise(requestAnimationFrame)
async function witness(id:string,hour=15.9,wet=0){
 await tick();await tick()
 const shot=applyRomaCamera(camera,id)
 const night=nightFactor(hour),focus=camera.getWorldDirection(new Vector3()).multiplyScalar(8).add(camera.position)
 if(innerWidth!==shot.width||innerHeight!==shot.height)throw Error('Camera aspect mismatch '+id)
 for(let n=0;n<3;n++){
  pools.begin(night,wet)
  pools.street(scene.street,scene.block.shops,scene.block.colliders,focus)
  pools.end()
  scene.update(camera.position,night,wet)
  sky.update(camera.position,focus,hour,wet,1/60)
  renderer.render(view.scene,camera)
  await tick()
 }
 const stat=renderer.info.render
 return {id,hour,wet,backend:view.backend,eye:camera.position.toArray(),fov:camera.fov,
  width:innerWidth,height:innerHeight,draws:'drawCalls' in stat?stat.drawCalls:stat.calls,triangles:stat.triangles,
  textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,releaseCredit:0}
}
Object.assign(window,{witness})
window.addEventListener('pagehide',()=>{
 stream.dispose();pools.dispose();scene.dispose();sky.dispose();materials.dispose();view.dispose()
},{once:true})
