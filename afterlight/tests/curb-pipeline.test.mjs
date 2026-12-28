import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PerspectiveCamera,Scene,Vector3,Vector4} from 'three'
import {createParked} from '../src/roma/parked.ts'
import {prepareArrivalView} from '../src/render/arrival-view.ts'

for(const fail of [false,true])test('one temporary drive for shaded arrival, with no parking or scene changes '+fail,t=>{
 const fleet=createParked([{kind:'car',seed:220,x:5,z:5,yaw:1}])
 t.after(()=>fleet.dispose())
 const camera=new PerspectiveCamera(61,1.55,.055,6200),scene=new Scene(),focus=new Vector3(-2,1,7)
 camera.position.set(-6,2.1,9)
 camera.lookAt(focus);camera.updateMatrixWorld()
 scene.add(fleet)
 const parked=fleet.children.slice(),before=structuredClone(fleet.colliders)
 const driver=fleet.driveSample()
 assert.ok(driver)
 assert.equal(fleet.driveSample(),driver)
 const unique=new Set()
 driver.traverse(m=>{if(m.isMesh&&!m.isInstancedMesh)unique.add(m.geometry)})
 let released=0,draws=0
 for(const g of unique)g.addEventListener('dispose',()=>released++)
 assert.ok(unique.size>=3)
 const clip=new Vector4(1,2,3,4)
 const renderer={
  getScissor:v=>v.copy(clip),getScissorTest:()=>false,setScissorTest(){},setScissor(){},
  render(){
   assert.equal(fleet.active,undefined)
   assert.deepEqual(fleet.colliders,before)
   assert.deepEqual(fleet.children,parked)
   if(!draws++){
    assert.equal(driver.parent,scene)
    assert.deepEqual(driver.position,focus)
    if(fail)throw Error('draw failed')
   }else assert.equal(driver.parent,null)
  }
 }
 const act=()=>prepareArrivalView({camera,renderer,scene},focus,()=>{},driver)
 if(fail)assert.throws(act,/draw failed/)
 else act()
 assert.equal(draws,fail?1:3)
 assert.equal(driver.parent,null)
 assert.equal(fleet.active,undefined)
 assert.deepEqual(fleet.colliders,before)
 assert.equal(released,0)
 const live=fleet.take(220)
 assert.notEqual(live.root,driver)
 assert.ok(fleet.park(live.target))
 assert.equal(released,0)
 fleet.dispose();fleet.dispose()
 assert.equal(released,unique.size)
 assert.equal(fleet.driveSample(),undefined)
})

test('an empty fleet has no sample or active driver',()=>{
 const fleet=createParked([])
 try{assert.equal(fleet.driveSample(),undefined);assert.equal(fleet.active,undefined)}finally{fleet.dispose()}
})
