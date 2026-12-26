import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {groundHeight} from '../src/roma/road-profile.ts'

await Physics.init()
test('each simulation step traverses the pavement and ramps at the rendered level, without airborne steps',()=>{
 const world=new Physics()
 try{
  for(const x of [9.17,32,60.51,78,123.41])for(const direction of [1,-1]){
   const start=direction===1?-10.56:6.18
   const p=new Walker(world,x,start)
   p.place(x,start,groundHeight(x,start))
   for(let i=0;i<184;i++){
    p.step({yaw:direction>0?0:Math.PI,forward:1,run:true},1/60)
    const expected=groundHeight(p.x,p.z)
    assert.ok(Number.isFinite(expected),'unmodelled crossing')
    p.followGround(expected)
    assert.ok(Math.abs(p.y-expected)<.0002,'sole detached from ramp at '+[p.x,p.z])
    assert.notEqual(p.action,'jump')
   }
  }
 }finally{world.dispose()}
})
test('stepping down onto the carriageway never cancels a real jump or snaps a falling runner onto the kerb',()=>{
 const world=new Physics()
 try{
  const p=new Walker(world,53,-8)
  p.place(53,-8,.105)
  let peak=0
  for(let i=0;i<78;i++){
    p.step({yaw:0,forward:1,run:true,jump:i===0},1/60)
    const old=p.y
    p.followGround(groundHeight(p.x,p.z))
    if(p.action==='jump'&&old>p.ground+.002)assert.equal(p.y,old)
    peak=Math.max(peak,p.y)
  }
  assert.ok(peak>1.01)
  assert.equal(p.action,'run')
  assert.equal(p.y,p.ground)
 }finally{world.dispose()}
})
