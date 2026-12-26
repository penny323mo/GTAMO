import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {createParked} from '../src/roma/parked.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'

await Physics.init()
for(const kind of ['van','car','scooter'])test(kind+' door, original scale, blocked exit, parking and unique return',()=>{
 const world=new Physics(),scene=new Group(),lead=new Group()
 const parked=createParked([{kind,seed:731,x:0,z:0,yaw:0}])
 const people=new Walker(world,-1.39,.21),cars=[]
 scene.add(lead,parked)
 let refresh=0
 const sync=()=>{world.replace(parked.colliders);refresh++}
 sync()
 const fleet=new StreetFleet(world,people,lead,scene,cars,parked,sync)
 try{
   const door=fleet.nearest()
   assert.equal(door.kind,'curb')
   assert.equal(door.target.kind,kind)
   const motor=fleet.board(door)
   assert.ok(motor.seated&&fleet.curb)
   assert.equal(motor.width,door.target.width)
   assert.equal(motor.length,door.target.length)
   assert.equal(lead.parent,parked.active.seat)
   assert.equal(parked.colliders[0].height,0)
   assert.equal(refresh,2)
   assert.equal(fleet.nearest(),undefined)
   for(let i=0;i<60;i++)motor.step({forward:1},1/60)
   assert.equal(fleet.exit(motor),false)
   assert.equal(lead.parent,parked.active.seat)
   for(let i=0;i<48;i++)motor.step({brake:true},1/60)
   motor.damage=.44
   assert.ok(fleet.exit(motor))
   assert.equal(lead.parent,scene)
   assert.equal(fleet.curb,undefined)
   assert.equal(parked.active,undefined)
   assert.ok(parked.colliders[0].height>0)
   assert.equal(parked.colliders[0].z,motor.z)
   assert.ok(motor.z>3)
   assert.equal(refresh,3)
   const same=fleet.nearest()
   assert.equal(same.target.seed,731)
   assert.equal(same.target.plate,door.target.plate)
   assert.equal(fleet.board(same).damage,.44)
   assert.equal(cars.length,0)
 }finally{parked.dispose();world.dispose()}
})
