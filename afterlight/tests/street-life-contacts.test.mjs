import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { StreetLife } from '../src/life/street-life.ts'

const blank=()=>({roads:[],paths:[],buildings:[],water:[],parks:[],land:[],coast:[],stops:[],lights:[],crossings:[]})
const hero={x:-8,y:0,z:-9,yaw:0,speed:0}
const dt=1/60
function car(x,z,overrides={}) {
  return {x,z,y:0,yaw:0,kind:'car',speed:0,impact:0,distance:0,damage:0,seated:false,...overrides}
}
function spawn(motors=[],district=blank()) {
  const life=new StreetLife(new Scene(),[],motors)
  life.updateDistrict({district,altitude:new Map(),x:0,z:0})
  return life
}

test('a fast drive into an angled parked car stops outside its body and charges damage only once',()=>{
  const target=car(0,0,{yaw:Math.PI/2})
  const drive=car(0,8,{speed:16,distance:18,seated:true})
  const life=spawn([drive,target])
  life.step(dt,hero,drive,{x:0,z:-10})
  assert.ok(drive.z< -3.14 && drive.z> -3.55,'tunnelled into the parked car '+drive.z)
  assert.ok(drive.damage>.5 && drive.damage<1 && drive.impact>.4)
  assert.ok(Math.abs(drive.speed)<.01 && drive.distance<7.2)
  const damage=drive.damage,prev={x:drive.x,z:drive.z}
  drive.speed=14;drive.z+=.31
  life.step(dt,hero,drive,prev)
  assert.equal(drive.damage,damage)
  assert.ok(drive.z< -3.14)
  drive.z-=1;drive.speed=-4
  life.step(dt,hero,drive,prev)
  assert.ok(drive.z<prev.z-.96 && drive.speed===-4)
  assert.equal(life.stats.impacts,1)
  life.dispose()
})
test('a motorcycle reversing into a parked bus is stopped but a separate deck and its own motor are ignored',()=>{
  const drive=car(0,-9,{speed:-5,kind:'bike',seated:true,distance:-16})
  const target=car(0,0,{kind:'bus'})
  const life=spawn([target,drive])
  life.step(dt,hero,drive,{x:0,z:7})
  assert.ok(drive.z>5.5 && drive.z<5.94)
  assert.ok(drive.damage>0)
  target.y=5.2
  drive.speed=-5;drive.z=-9
  life.step(dt,hero,drive,{x:0,z:7})
  assert.equal(drive.z,-9)
  assert.equal(drive.speed,-5)
  life.dispose()
})
test('walking is blocked by a solid vehicle without trapping the player at the exit point',()=>{
  const life=spawn([car(0,0)])
  const p={...hero,x:1.75,z:0,yaw:Math.PI/2,speed:5}
  life.step(dt,p,undefined,{x:-1.91,z:0})
  assert.ok(p.x< -1.2 && p.x> -1.4)
  const start={...p}
  p.x-=.21
  life.step(dt,p,undefined,start)
  assert.ok(p.x<start.x-.2)
  life.dispose()
})
const road={id:82,nodes:[10,20],points:[[-75,0],[75,0]],kind:'residential',width:6.2,oneway:true,
  lanes:1,layer:0,bridge:false,tunnel:false,maxspeed:30,access:'',foot:''}
test('actively crossing the moving traffic lane incurs contact even before that vehicle is rendered',()=>{
  const life=spawn([],{...blank(),roads:[road]})
  const target=life.traffic.cars[0]
  const drive=car(target.x,5,{speed:11,distance:12,seated:true})
  life.step(dt,hero,drive,{x:drive.x,z:-7})
  assert.ok(drive.z<target.z-2.5 && drive.damage>0)
  assert.equal(life.stats.impacts,1)
  life.dispose()
})
test('pedestrian protection prevents a drive-through and does not cause a bodywork penalty',()=>{
  const life=spawn([],{...blank(),paths:[{...road,kind:'footway',width:2}]})
  const p=life.traffic.people[0]
  assert.ok(p)
  const drive=car(p.x,p.z+5,{speed:15,distance:13,seated:true})
  life.step(dt,hero,drive,{x:drive.x,z:p.z-8})
  assert.ok(drive.z<p.z-2.48)
  assert.equal(drive.damage,0)
  assert.equal(drive.speed,0)
  assert.equal(life.stats.contacts,1)
  life.dispose()
})
