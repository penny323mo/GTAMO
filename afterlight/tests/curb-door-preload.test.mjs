import assert from 'node:assert/strict'
import test from 'node:test'
import {createParked} from '../src/roma/parked.ts'
import {romaParking} from '../src/roma/parked-layout.ts'
import {romaCurb} from '../src/roma/furnish-layout.ts'

test('the arrival draw prepares an articulated door without sharing mutable state or cutting a second car',t=>{
 const list=romaParking(romaCurb),fleet=createParked(list)
 t.after(()=>fleet.dispose())
 const sample=fleet.driveSample(true)
 assert.equal(fleet.active,undefined)
 const open=sample.getObjectByName('curb-door')
 assert.ok(open?.visible,'the real warmup must include the lining and the moving glass')
 const visible=new Set(),released=new Map()
 sample.traverseVisible(o=>{
  if(!o.isMesh||o.isInstancedMesh)return
  visible.add(o.geometry)
  if(released.has(o.geometry))return
  released.set(o.geometry,0)
  o.geometry.addEventListener('dispose',()=>released.set(o.geometry,released.get(o.geometry)+1))
 })
 assert.equal(visible.size,23) // 12 road meshes, six split surfaces, five inner panels
 assert.equal(sample,fleet.driveSample(true))
 const pass=open.rotation.y
 for(const p of list.filter(v=>v.kind==='car'&&v.style===0).slice(0,3)){
  const real=fleet.take(p.seed)
  assert.ok(real)
  const shell=real.root.children.find(o=>o.name.endsWith('.coat'))
  const whole=shell.geometry
  for(const angle of [0,.3,.85,1,0]){
    real.doorAngle(angle)
    real.sync({...real.target,damage:.7,steer:.15})
    real.root.traverseVisible(o=>{
     if(o.isMesh&&!o.isInstancedMesh)assert.ok(visible.has(o.geometry),o.name+' still uploads at the kerb')
    })
    if(angle>0){
     const leaf=real.root.getObjectByName('curb-door')
     assert.notEqual(leaf,open)
     const paint=leaf.children.find(o=>o.name.endsWith('.coat'))
     assert.equal(paint.material,shell.material)
     assert.equal(paint.morphTargetInfluences,shell.morphTargetInfluences)
     assert.notEqual(paint.morphTargetInfluences,open.children.find(o=>o.name.endsWith('.coat')).morphTargetInfluences)
     assert.equal(paint.morphTargetInfluences[0],.7)
     assert.equal(open.rotation.y,pass)
    }else assert.equal(shell.geometry,whole)
  }
  assert.ok(fleet.park(real.target))
  for(const count of released.values())assert.equal(count,0)
 }
 const other=list.find(v=>v.kind==='car'&&v.style===1),car=fleet.take(other.seed)
 car.doorAngle(.5)
 assert.ok(!visible.has(car.root.getObjectByName('curb-door').children[0].geometry),'different body borrowed a foreign shell')
 fleet.dispose();fleet.dispose()
 for(const count of released.values())assert.equal(count,1)
})
