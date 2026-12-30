import test from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {brittle,enduring} from '../src/sim/wear.ts'

await Physics.init()
// The reported crawl by the Kun Iam statue: full throttle on a clear, level
// road, differing only in the damage carried in from earlier collisions.
function pace(wear,damage,limping,kind='car'){
 const physics=new Physics(),v=new Motor(physics,kind,0,0,0)
 physics.replace([])
 Object.assign(v,{seated:true,damage,limping,wear})
 for(let i=0;i<900;i++)v.step({forward:1},1/60)
 physics.dispose()
 return v.speed
}
test('the original rule holds a written-off car at 14 km/h on a clear road',()=>{
 assert.ok(Math.abs(pace(brittle,1,true)*3.6-14.4)<.1)
})
test('a dented vehicle keeps its pace and a write-off still reaches a garage',()=>{
 for(const kind of ['car','bike','bus']){
  const fresh=pace(enduring,0,false,kind)
  assert.equal(pace(enduring,.46,false,kind),fresh)
  assert.ok(pace(enduring,.99,false,kind)>fresh*.6)
  assert.equal(pace(enduring,1,true,kind),8)
  assert.equal(pace(brittle,0,false,kind),fresh)
 }
})
