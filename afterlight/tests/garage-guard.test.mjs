import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Garage,serviceBay,ownerSeed} from '../src/life/garage.ts'
import {Motor} from '../src/sim/motor.ts'

const car=()=>Object.assign(new Motor(null,'car',0,0,0),serviceBay,{damage:.25,seated:true})
const broken=()=>Object.assign(car(),{x:35.3,z:-6.1,y:0,damage:1})

test('tow reserves only its repair amount even if the player changes cars',()=>{
 const g=new Garage(155),v=broken()
 assert.equal(g.tow(v,ownerSeed,()=>true).paid,35)
 assert.equal(g.repair(car(),6602).paid,0)
 assert.equal(g.cash,120)
 assert.equal(g.repair(Object.assign(car(),{damage:1}),ownerSeed).paid,120)
 assert.equal(g.cash,0)
})
test('unwritable vehicle rejects tow and repairs without touching money',()=>{
 const g=new Garage()
 assert.equal(g.tow(Object.freeze(broken()),ownerSeed,()=>true).ok,false)
 assert.equal(g.repair(Object.freeze(car()),ownerSeed).ok,false)
 assert.equal(g.cash,300)
})
test('broadside across a driveway cannot collect a repair',()=>{
 const g=new Garage()
 assert.equal(g.repair(Object.assign(car(),{yaw:Math.PI/2}),ownerSeed).ok,false)
 assert.equal(g.cash,300)
})
