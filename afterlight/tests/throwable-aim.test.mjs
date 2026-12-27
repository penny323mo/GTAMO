import test from 'node:test'
import assert from 'node:assert/strict'
import {actor,baseHeight} from './height-fixture.mjs'
import {Physics} from '../src/sim/physics.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createThrowableAction} from '../src/life/throwable-action.ts'
import {createThrowables} from '../src/life/throwable-street.ts'
import {assistedThrow,withTrafficSight} from '../src/life/throwable-aim.ts'

await Physics.init()
const clear={sight:()=>Infinity},p={x:0,y:0,z:0,yaw:0}
const can={kind:'can',mass:.34,half:{x:.038,y:.089,z:.038}}
const npc=(id,x,z)=>({id,x,y:0,z,visible:true,activity:'walk',speed:0,yaw:0})
const aim=(people,world=clear,yaw=0,pitch=-.15)=>assistedThrow(p,can,people,world,yaw,pitch)

test('narrow aim prefers the reticle, then range, independent of iteration and yaw wrap',()=>{
  const close=npc(1,.38,3),far=npc(2,0,8),near=npc(3,0,4)
  for(const people of [[close,far],[far,close]])assert.equal(aim(people)?.id,2)
  for(const people of [[near,far],[far,near]]){
    const hit=aim(people)
    assert.equal(hit?.id,3);assert.equal(hit.distance,4)
  }
  assert.equal(aim([npc(4,-.04,-5)],clear,Math.PI-.01)?.id,4)
  assert.equal(aim([npc(5,5,0)],clear,Math.PI/2)?.id,5)
})

test('a close standing resident stays within the launch limits even without a movement sample',()=>{
  const n=npc(12,0,1.65)
  assert.equal(aim([n])?.id,12)
  const {speed,yaw,...stationary}=n
  assert.deepEqual(aim([stationary]),aim([n]))
})

test('free aim survives invalid, non-participating, off-axis, steep and unreachable targets',()=>{
  const n=npc(23,0,4)
  for(const patch of [{activity:'cross'},{activity:'board'},{visible:false},{id:NaN},{x:NaN},
    {z:-3},{x:1.3},{z:.55},{z:40},{y:3.4},{speed:NaN}])assert.equal(aim([{...n,...patch}]),undefined)
  for(const pitch of [-.88,-.55,.25,NaN])assert.equal(aim([n],clear,0,pitch),undefined)
  assert.equal(aim([n],clear,NaN),undefined)
  assert.equal(aim([]),undefined)
  assert.equal(assistedThrow(p,{kind:'bin',mass:8.9,half:{x:.299,y:.505,z:.354}},
    [npc(4,0,8)],clear,0,-.15),undefined)
  assert.equal(aim([n],{sight:()=>NaN}),undefined)
})

test('district solids reject chest-level cover and overhead obstructions along the throw',t=>{
  const world=new Physics()
  t.after(()=>world.dispose())
  const target=npc(1,0,11)
  assert.ok(aim([target],world))
  const wall={x:0,z:5,width:3,depth:.04,height:1.4,yaw:0}
  world.replace([wall])
  assert.equal(aim([target],world),undefined)
  world.replace([{...wall,base:1.6,height:1.9}])
  assert.equal(aim([target],world),undefined)
  world.replace([{...wall,base:4,height:1}])
  assert.ok(aim([target],world))
})

test('live traffic clips yawed and sloped rays in metres without changing door or district sight',()=>{
  const eye={x:0,y:1,z:0},end={x:0,y:1,z:10}
  const car={x:1.8,y:0,z:5,yaw:0,kind:'car'}
  const raw=Object.freeze({limit:9,sight(){return this.limit},isClear:()=>true})
  let cars
  const world=withTrafficSight(raw,()=>cars)
  assert.equal(world.sight(eye,end),9)
  cars=[car]
  assert.equal(world.sight(eye,end),9)
  car.yaw=Math.PI/2
  assert.ok(Math.abs(world.sight(eye,end)-(5-.935))<1e-7)
  assert.equal(raw.sight(eye,end),9);assert.equal(world.isClear(),true)
  assert.equal(aim([npc(1,0,8)],world),undefined)
  car.y=4
  assert.equal(world.sight(eye,end),9)
  assert.equal(aim([npc(1,0,8)],world)?.id,1)
  car.y=0;car.x=0;car.yaw=Math.PI/4
  assert.ok(Math.abs(world.sight(eye,end)-(5-.935*Math.SQRT2))<1e-7)
  assert.equal(world.sight({...eye,y:2},{...end,y:2}),9)
  car.kind='bus'
  assert.ok(world.sight({...eye,y:2},{...end,y:2})<5)
  const above={x:0,y:5,z:5},below={x:0,y:1,z:5}
  assert.ok(Math.abs(world.sight(above,below)-1.85)<1e-6)
  assert.equal(world.sight(below,above),0)
  const nearer=withTrafficSight({sight:()=>.17},()=>cars)
  assert.equal(nearer.sight(eye,end),.17)
  cars=[]
  assert.equal(world.sight(eye,end),9)
})

// The item must leave the animated hand, travel under Rapier gravity and
// trigger the ordinary contact callback. No target teleport or synthetic hit.
function street(t,kind,height,cars=[]){
  const world=new Physics(),hits=[],physics=withTrafficSight(world,()=>cars)
  const props=createThrowables({physics,ground:()=>.105,onHit:h=>hits.push(h)})
  const {rig}=actor(height),action=createThrowableAction(props,createEncounterPose(rig))
  t.after(()=>{action.cancel();props.dispose();rig.dispose();world.dispose()})
  const item=props.items.find(o=>o.kind===kind&&o.position.z<0)
  const player={x:item.position.x,y:.105,z:item.position.z-.88,yaw:Math.PI,speed:0}
  assert.ok(action.pickup(player));assert.equal(props.held,item)
  return {physics,player,props,item,action,hits}
}
for(const [kind,distance] of [['can',9.5],['crate',7],['bin',3.7]]){
  for(const speed of [0,1.3])test(kind+' hits a real contact at '+distance+' m, lateral speed '+speed,t=>{
    const {physics,player,props,item,action,hits}=street(t,kind,speed?1.55:1.98)
    action.advance(speed?1/60:1,player,[])
    const n={...npc(42,player.x,player.z-distance),y:player.y,yaw:Math.PI/2,speed}
    const solution=assistedThrow(player,props.held,[n],physics,player.yaw,-.085)
    assert.equal(solution?.id,n.id)
    assert.ok(Math.abs(solution.distance-distance)<1e-6)
    assert.ok(action.throw(player,solution.yaw,solution.pitch))
    let released=0
    for(let i=1;i<=120;i++){
      n.x+=speed/60
      if(action.advance(1/60,player,[n])){assert.equal(i,24);released++}
    }
    assert.equal(released,1);assert.equal(hits.length,1)
    assert.equal(hits[0].id,n.id);assert.equal(hits[0].item,item.id)
    assert.ok(hits[0].speed>2&&hits[0].impulse>0)
  })
}

test('traffic entering after aim still stops a free throw before the resident',t=>{
  const cars=[],{physics,player,props,action,hits}=street(t,'can',baseHeight,cars)
  const n={...npc(77,player.x,player.z-8),y:player.y}
  const solution=assistedThrow(player,props.held,[n],physics,player.yaw,-.15)
  assert.ok(solution);assert.ok(action.throw(player,solution.yaw,solution.pitch))
  action.advance(.4,player,[n])
  cars.push({kind:'bus',x:player.x,y:player.y,z:player.z-4,yaw:Math.PI/2})
  action.advance(1,player,[n])
  assert.deepEqual(hits,[])
})
