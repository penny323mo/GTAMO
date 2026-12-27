import {test} from 'node:test'
import assert from 'node:assert/strict'
import {doorRoute,doorPoint} from '../src/life/door-route.ts'

test('the approach walks around the selected car, rejects obstacles and retains the driver side at all headings',()=>{
 for(const yaw of [0,.9,Math.PI/2,-2.1,Math.PI]){
  const car={kind:'car',x:5,y:0,z:7,yaw,speed:0}
  const start=doorPoint(car,2.65,.36)
  const plan=doorRoute(start,car,()=>true)
  assert.ok(plan?.length>=3)
  assert.deepEqual(plan.at(-1),doorPoint(car,-1.48,-.285))
  let a=start
  for(const b of plan){
   for(let i=0;i<=60;i++){
    const x=a.x+(b.x-a.x)*i/60-car.x,z=a.z+(b.z-a.z)*i/60-car.z
    assert.ok(Math.abs(x*Math.cos(yaw)-z*Math.sin(yaw))>1.26||Math.abs(x*Math.sin(yaw)+z*Math.cos(yaw))>2.58)
   }
   a=b
  }
  assert.equal(doorRoute(start,car,()=>false),undefined)
  assert.equal(doorRoute(start,{...car,speed:.1},()=>true),undefined)
  assert.equal(doorRoute(start,{...car,kind:'bike'},()=>true),undefined)
  assert.equal(doorRoute({...start,y:4},car,()=>true),undefined)
 }
})
test('a blocked nose uses the rear, a blocked door or exit stops the action',()=>{
 const car={kind:'car',x:0,y:0,z:0,yaw:0,speed:0},start=doorPoint(car,2.2,.45)
 assert.ok(doorRoute(start,car,(x,y,z)=>z<1.48).some(p=>p.z< -2.6))
 assert.equal(doorRoute(start,car,(x,y,z)=>Math.hypot(x+1.58,z+1.65)>.28),undefined)
 assert.equal(doorRoute(start,car,(x,y,z)=>Math.hypot(x+1.93,z+.52)>.16),undefined)
 assert.equal(doorRoute(start,car,(x,y,z)=>Math.abs(z)<2.6),undefined)
})
