import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Motor} from '../src/sim/motor.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'

await Physics.init()
test('exit checks physical support and a clear path for each side before moving the player',t=>{
 const world=new Physics(),person=new Walker(world,-1.6,0),v=new Motor(world,'car',0,0,0)
 t.after(()=>world.dispose())
 person.place(-1.6,0,7);v.y=7
 assert.ok(v.enter(person))
 assert.equal(v.exit(person,()=>undefined),false)
 assert.deepEqual([person.x,person.z,person.y,v.seated],[-1.6,0,7,true])
 assert.equal(v.exit(person,()=>NaN),false)
 assert.equal(v.exit(person,()=>0),false)
 assert.equal(v.exit(person,p=>p.x<0?undefined:7.17),true)
 assert.equal(person.y,7.17)
 assert.ok(person.x>1.5)
 assert.ok(v.enter(person))
 world.replace([{x:.81,z:0,width:.12,depth:4.5,height:1.6,yaw:0,base:7}])
 assert.equal(v.exit(person,p=>p.x>.1?7.17:undefined),false)
 assert.equal(v.exit(person,p=>p.z< -2?6.94:undefined),true)
 assert.ok(person.z< -2)
 assert.equal(person.ground,6.94)
})
