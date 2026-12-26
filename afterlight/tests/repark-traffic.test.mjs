import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {createParked} from '../src/roma/parked.ts'

await Physics.init()
test('the traffic simulation sees each moved roadside car once and frees its lane on re-entry',t=>{
 const world=new Physics(),lead=new Group(),scene=new Group()
 const player=new Walker(world,-1.45,.12),life=new StreetLife(scene,[])
 const parked=createParked([{kind:'van',x:0,z:0,seed:812,yaw:0}])
 scene.add(lead,parked)
 t.after(()=>{life.dispose();parked.dispose();world.dispose()})
 const sync=()=>world.replace(parked.colliders)
 const fleet=new StreetFleet(world,player,lead,scene,[],parked,sync)
 const view={x:0,z:0,district:{roads:[],paths:[],buildings:[],water:[],parks:[],land:[],coast:[],stops:[],lights:[],crossings:[]},altitude:new Map()}
 life.updateDistrict(view);sync()
 fleet.onParking=(seed,car)=>life.parkCurb(seed,car)
 for(let i=0;i<5;i++){
   const motor=fleet.board(fleet.nearest())
   assert.ok(motor?.seated)
   assert.equal(life.traffic.parked.length,0)
   const original=motor.z
   for(let j=0;j<62;j++)motor.step({forward:1},1/60)
   for(let j=0;j<45;j++)motor.step({brake:true},1/60)
   assert.ok(fleet.exit(motor))
   assert.ok(motor.z-original>4)
   life.updateDistrict({...view,z:motor.z})
   assert.equal(life.traffic.parked.length,1)
   assert.equal(life.traffic.parked[0].z,motor.z)
   assert.equal(life.doorFree(0,0,motor.z,{}),false)
   assert.equal(life.doorFree(0,0,original,{}),true)
   assert.equal(life.doorFree(0,8,motor.z,{}),true)
 }
 life.traffic.people.push({x:8,y:0,z:3})
 assert.equal(life.doorFree(8.32,.13,3,{}),false)
 assert.equal(life.doorFree(8.32,6,3,{}),true)
})
