import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {createVehicle} from '../src/actors/index.ts'
import {Motor} from '../src/sim/motor.ts'
import {Physics} from '../src/sim/physics.ts'
await Physics.init()
test('a parked body neither floats away from collision nor clips across the front bumper',()=>{
 const scene=new Physics()
 const errors=[]
 for(const kind of ['car','bike','bus']){
  const car=createVehicle(kind)
  car.pose({distance:0,steer:0})
  const size=new Box3().setFromObject(car.root,true).getSize(new Vector3())
  const m=new Motor(scene,kind,0,0,0)
  if(Math.abs(m.length-size.z)>.06)errors.push([kind,m.length,size.z])
  car.dispose()
 }
 scene.dispose()
 assert.deepEqual(errors,[])
})
test('a head-on crash does not depend on which fraction of a fixed step touches the wall',async()=>{
 const {Walker}=await import('../src/sim/walk.ts')
 const values=[]
 for(const z of [15.92,16,16.08]){
  const s=new Physics()
  s.replace([{x:0,z,width:20,height:2,depth:1,yaw:0}])
  const v=new Motor(s,'car',0,0,0);v.enter(new Walker(s,1.4,0))
  for(let i=0;i<165;i++)v.step({forward:1},1/60)
  values.push(v.damage)
  s.dispose()
 }
 assert.ok(Math.min(...values)>.3 && Math.max(...values)-Math.min(...values)<.025,JSON.stringify(values))
})
