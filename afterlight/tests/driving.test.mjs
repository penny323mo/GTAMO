import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {Motor,garage} from '../src/sim/motor.ts'
await Physics.init()
function repeat(a,count,cmd){for(let i=0;i<count;i++)a.step(cmd,1/60)}
test('each vehicle must be close and stopped to board or disembark',()=>{
 for(const kind of ['car','bus','bike']){
  const world=new Physics(),a=new Walker(world,0,0),v=new Motor(world,kind,0,7,0)
  assert.equal(v.enter(a),false)
  a.place(1.6,7);assert.ok(v.enter(a))
  repeat(v,120,{forward:1})
  assert.ok(v.speed>4 && v.z>11)
  assert.equal(v.exit(a),false)
  repeat(v,140,{brake:true})
  assert.ok(v.exit(a))
  assert.ok(Math.abs(a.x-v.x)>v.width/2)
  world.dispose()
 }
})
test('left steering turns left in forward gear and right in reverse',()=>{
 const world=new Physics()
 const v=new Motor(world,'car',0,0,0)
 v.enter(new Walker(world,1.4,0))
 repeat(v,55,{forward:1,right:-1})
 assert.ok(v.x>0 && v.yaw>0)
 repeat(v,90,{brake:true})
 const before=v.yaw
 repeat(v,50,{forward:-1,right:-1})
 assert.ok(v.yaw<before)
 world.dispose()
})
test('a frontal impact damages the body once and repair is local, affordable, and idempotent',()=>{
 const world=new Physics()
 world.replace([{x:0,z:16,width:15,depth:1,height:4,yaw:0}])
 const v=new Motor(world,'car',0,0,0)
 v.enter(new Walker(world,1.4,0))
 repeat(v,190,{forward:1})
 assert.ok(v.z<13.6 && v.damage>.09)
 repeat(v,90,{brake:true})
 const money={cash:300}
 assert.equal(garage(v,money,{x:46,z:2}),false)
 assert.equal(garage(v,{cash:0},v),false)
 assert.ok(garage(v,money,v))
 assert.ok(money.cash<300 && money.cash>=0)
 assert.equal(v.damage,0)
 const remain=money.cash
 assert.equal(garage(v,money,v),false)
 assert.equal(money.cash,remain)
 world.dispose()
})
