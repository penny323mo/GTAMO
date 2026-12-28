import assert from 'node:assert/strict'
import {test} from 'node:test'
import {EventDispatcher,Mesh,MeshDepthMaterial,PerspectiveCamera,Scene} from 'three'
import RenderObjects from 'three/src/renderers/common/RenderObjects.js'
import {createParked} from '../src/roma/parked.ts'

// Exercise Three's real render-object cache and its dispose event listeners.
// Count requests to release bindings at the backend boundary, without a GPU.
function cache(){
 const live=new Set(),lights=new EventDispatcher(),camera=new PerspectiveCamera(),scene=new Scene()
 const main={},shadow={},depth=new MeshDepthMaterial()
 const renderer={_currentSourceMaterial:null,contextNode:{id:0,version:0},backend:{isWebGPUBackend:true}}
 const nodes={getCacheKey:()=>0,getCustomProgramCacheKey:()=>'',delete(){}}
 const geometry={deleteNodeAttributes(){},deleteVertexState(){}}
 const bindings={deleteForRender(o){assert.ok(live.delete(o),'render object retired twice')}}
 const objects=new RenderObjects(renderer,nodes,geometry,{delete(){}},bindings)
 return {
  live,
  draw(root){
   root.traverse(m=>{
    if(!m.isMesh)return
    const materials=Array.isArray(m.material)?m.geometry.groups.map(g=>m.material[g.materialIndex]):[m.material]
    for(const mat of materials){
     live.add(objects.get(m,mat,scene,camera,lights,main,null))
     if(!m.castShadow)continue
     renderer._currentSourceMaterial=mat
     live.add(objects.get(m,depth,scene,camera,lights,shadow,null,'shadow'))
     renderer._currentSourceMaterial=null
    }
   })
  },
  dispose(){objects.dispose();depth.dispose()},
 }
}

test('parking releases object bindings on both passes while the sampled car and driver survive',t=>{
 const cars=['car','van','scooter','car'].map((kind,i)=>({kind,seed:6601+i,x:5*i,z:1,yaw:0,style:0}))
 const fleet=createParked(cars),passes=cache(),driver=new Mesh()
 t.after(()=>{fleet.dispose();passes.dispose();driver.dispose();driver.geometry.dispose();driver.material.dispose()})
 passes.draw(fleet.driveSample())
 passes.draw(driver)
 const baseline=new Set(passes.live)
 assert.ok(baseline.size>20)
 for(let i=0;i<16;i++){
  const ride=fleet.take(cars[i<12?0:i-12].seed)
  passes.draw(ride.root)
  assert.ok(passes.live.size>baseline.size+8)
  ride.seat.add(driver)
  assert.ok(fleet.park(ride.target))
  assert.equal(passes.live.size-baseline.size,0,'render objects still bound after parking')
  for(const o of baseline)assert.ok(passes.live.has(o),'sample or driver binding released')
  driver.removeFromParent()
 }
 const active=fleet.take(6601)
 passes.draw(active.root)
 fleet.dispose();fleet.dispose()
 assert.equal(passes.live.size,1)
 assert.equal([...passes.live][0].object,driver)
})
