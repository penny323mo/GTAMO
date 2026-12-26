import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/sim/physics.ts'
import {Walker,wrap} from '../src/sim/walk.ts'

await Physics.init()
const dt=1/60
const advance=(p,input,n=1)=>{for(let i=0;i<n;i++)p.step(input,dt)}
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-5,actual+' vs '+expected)
function make(t){
  const world=new Physics()
  t.after(()=>world.dispose())
  return {world,p:new Walker(world,0,0)}
}

test('resting thumb cannot move an idle player or trigger a sideways shuffle',t=>{
  const {p}=make(t)
  for(const run of [false,true])for(const command of [{forward:.04},{right:.048},{forward:.05,right:.05}]){
    advance(p,{...command,run},180)
    assert.deepEqual([p.x,p.z,p.speed,p.action,p.yaw],[0,0,0,'idle',Math.PI/2])
  }
})
test('thumb tremor never switches idle and walk over three seconds',t=>{
  const {p}=make(t)
  const states=new Set()
  for(let i=0;i<180;i++){
    advance(p,{forward:i%6<3?.041:.049})
    states.add(p.action)
  }
  assert.deepEqual([...states],['idle'])
  assert.equal(Math.hypot(p.x,p.z),0)
})
test('a deliberate diagonal starts and turns on the first tick, then uses the live input through the hysteresis band',t=>{
  const {p}=make(t)
  advance(p,{forward:.08},12)
  assert.equal(p.action,'idle')
  advance(p,{forward:.07,right:.07})
  assert.equal(p.action,'walk')
  near(p.speed,2.2*Math.hypot(.07,.07))
  assert.ok(p.yaw<Math.PI/2)
  advance(p,{right:-.07},42)
  near(p.speed,2.2*.07)
  near(wrap(p.yaw-Math.PI/2),0)
  advance(p,{right:-.055})
  assert.equal(p.action,'idle')
  const x=p.x
  advance(p,{right:-.08},60)
  assert.equal(p.x,x)
})
test('place clears the analogue latch and releasing the pad leaves no drift',t=>{
  const {p}=make(t)
  advance(p,{forward:.15},20)
  near(p.speed,.33)
  advance(p,{forward:.07})
  near(p.speed,.154)
  p.place(24,-10.56,.105)
  advance(p,{forward:.07},30)
  assert.deepEqual([p.x,p.y,p.z,p.speed,p.action],[24,.105,-10.56,0,'idle'])
  advance(p,{right:1,run:true},40)
  advance(p,{},13)
  assert.equal(p.action,'idle')
  const pos=[p.x,p.z]
  advance(p,{right:.07,run:true},30)
  assert.deepEqual([p.x,p.z],pos)
})
test('turn, travel and a contextual vault use the same low-speed heading',t=>{
  const {p,world}=make(t)
  world.replace([{x:0,z:1,width:1.5,depth:.18,height:.85,yaw:0,vault:true}])
  advance(p,{forward:.095,jump:true})
  assert.equal(p.action,'vault')
  near(p.yaw,0)
  assert.ok(p.z>0)
})
test('slight speed noise after starting a run cannot toggle gait every tick',t=>{
  const {p}=make(t)
  advance(p,{forward:1,run:true},24)
  const actions=new Set()
  for(let i=0;i<120;i++){
    advance(p,{forward:i%2?.55:.56,run:true})
    actions.add(p.action)
  }
  assert.deepEqual([...actions],['run'])
  advance(p,{forward:.5,run:true},3)
  assert.equal(p.action,'walk')
  advance(p,{forward:1,right:1},20)
  near(p.speed,2.2)
  advance(p,{forward:1,right:1,run:true},20)
  near(p.speed,5.4)
})
test('a blocked runner keeps facing the wall and settles to idle despite held intent',t=>{
  const {p,world}=make(t)
  world.replace([{x:0,z:2,width:8,depth:.4,height:9,yaw:0}])
  advance(p,{forward:1,run:true},80)
  assert.equal(p.action,'idle')
  assert.ok(p.z>1.4&&p.z<1.5)
  near(wrap(p.yaw),0)
})
