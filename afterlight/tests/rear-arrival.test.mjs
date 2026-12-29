import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,PerspectiveCamera,Vector3} from 'three'
import {StreetLife} from '../src/life/street-life.ts'
import {MotorCamera} from '../src/render/motor-camera.ts'

function variant(m){
 const a=m.material
 return [a.customProgramCacheKey(),m.isSkinnedMesh===true,a.type,a.vertexColors,a.transparent,a.side,a.forceSinglePass,a.toneMapped].join('/')
}

for(const fail of [false,true])test('queue only the rear rider programs, release detached samples and preserve the live street, failure='+fail,t=>{
 const scene=new Scene(),camera=new PerspectiveCamera(59,951/585,.055,6200)
 const life=new StreetLife(scene,[]),before=scene.children.slice(),keys=new Set(),samples=new Set()
 t.after(()=>life.dispose())
 let calls=0,freed=0,geometry=0
 const renderer={isWebGLRenderer:true,compile(root,eye,stage){
   calls++
   assert.equal(root.parent,null)
   assert.equal(eye,camera);assert.equal(stage,scene)
   assert.deepEqual(scene.children,before)
   root.traverse(m=>{
     if(!m.isMesh)return
     assert.equal(m.material.customProgramCacheKey(),'rear-scooter-2')
     keys.add(variant(m));samples.add(m.material)
     m.material.addEventListener('dispose',()=>freed++)
     m.geometry.addEventListener('dispose',()=>geometry++)
   })
   if(fail)throw Error('compile interrupted')
   return samples
 }}
 const prepare=()=>life.prepareRear({renderer,scene,camera})
 life.prepareRear({renderer:{isWebGPURenderer:true,compile(){assert.fail('WebGPU must keep its own path')}},scene,camera})
 if(fail)assert.throws(prepare,/compile interrupted/)
 else {prepare();prepare()}
 assert.equal(calls,1)
 assert.equal(samples.size,5)
 assert.equal(keys.size,4)
 assert.equal(geometry,5)
 assert.equal(freed,fail?5:0)
 assert.deepEqual(scene.children,before)
 assert.equal(life.root.getObjectByName('bike'),undefined)
 if(!fail){
   const car={kind:'car',x:0,y:0,z:0,yaw:0,width:1.794,length:4.72,speed:3}
   const bike={kind:'bike',x:.5,y:0,z:-3.7,yaw:0,id:12,speed:3,steer:.1,distance:0}
   life.traffic={people:[],cars:[bike]}
   new MotorCamera().follow(camera,new Vector3(),car,[],[],1/60,[bike])
   life.draw(camera,1,.5)
   const live=new Set()
   life.root.getObjectByName('bike').traverse(m=>{
     if(!m.isMesh)return
     assert.ok(!samples.has(m.material))
     live.add(variant(m))
   })
   assert.deepEqual(live,keys)
   life.traffic.cars=[];life.draw(camera,2,.5)
   assert.equal(freed,0,'keep programs across rider handovers')
 }
 life.dispose();life.dispose()
 assert.equal(freed,5)
})
