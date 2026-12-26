import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Group} from 'three'
import {createFurnishings,furnishingPlan} from '../src/roma/furnish.ts'
import {createParked} from '../src/roma/parked.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {createThrowables} from '../src/life/throwable-street.ts'

await Physics.init()
test('Roma moving bins take ownership of exactly three static sites',t=>{
  const {buildings}=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
  const world=new Physics(),props=createThrowables({physics:world,city:true})
  const claimed=new Set(props.items.map(p=>p.id)),original=createFurnishings(buildings)
  const trimmed=createFurnishings(buildings,{claimed})
  t.after(()=>{original.dispose();trimmed.dispose();props.dispose();world.dispose()})
  const moved=furnishingPlan(buildings).filter(o=>claimed.has(o.id))
  assert.equal(moved.length,3)
  const keep=original.colliders.filter(c=>!moved.some(o=>Math.hypot(o.x-c.x,o.z-c.z)<.001))
  assert.equal(keep.length,original.colliders.length-3)
  assert.deepEqual(trimmed.colliders,keep)
  assert.equal(trimmed.lamps.length,original.lamps.length)
  world.replace(trimmed.colliders)
  for(const o of moved){
    const player={x:o.x,y:0,z:o.z+.69,yaw:Math.PI,speed:0}
    assert.equal(props.nearest(player)?.id,o.id)
  }
})

test('a stale scooter handle cannot take a bike through a barrier or behind a turned player',t=>{
  const world=new Physics(),scene=new Group(),lead=new Group()
  const parked=createParked([{kind:'scooter',seed:859,x:0,z:0,yaw:0}])
  t.after(()=>{parked.dispose();world.dispose()})
  const player=new Walker(world,-1.39,.21)
  const sync=()=>world.replace(parked.colliders)
  scene.add(lead,parked);sync()
  const fleet=new StreetFleet(world,player,lead,scene,[],parked,sync)
  const door=fleet.nearest()
  assert.equal(door.target.kind,'scooter')
  player.yaw=-Math.PI/2
  assert.equal(fleet.nearest(),undefined)
  assert.equal(fleet.board(door),undefined)
  player.yaw=Math.PI/2
  world.replace([...parked.colliders,{x:-.9,z:0,width:.02,depth:1.8,height:1.4,yaw:0}])
  assert.equal(fleet.nearest(),undefined)
  assert.equal(fleet.board(door),undefined)
  assert.equal(lead.parent,scene)
  assert.equal(parked.active,undefined)
  sync()
  assert.equal(fleet.board(door)?.kind,'bike')
})

test('both actual side handles work on Roma B1 without a reach through the boot or walls',t=>{
  const scene=new Physics(),lead=new Group(),world=new Group()
  const fleet=createParked([{kind:'car',x:35.30,z:-6.10,yaw:.33,seed:6601}])
  t.after(()=>{fleet.dispose();scene.dispose()})
  const player=new Walker(scene,33.35,-6.62)
  const sync=()=>scene.replace(fleet.colliders)
  world.add(fleet,lead);sync()
  const host=new StreetFleet(scene,player,lead,world,[],fleet,sync)
  const rear=host.nearest()
  assert.equal(rear?.target.seed,6601)
  assert.ok(rear.distance<.94)
  scene.replace([...fleet.colliders,{x:33.65,z:-6.62,height:1.45,width:.06,depth:2.7,yaw:0}])
  assert.equal(host.nearest(),undefined)
  sync()
  player.place(35.30-2.71*Math.sin(.33),-6.10-2.71*Math.cos(.33))
  assert.equal(host.nearest(),undefined)
  assert.equal(host.board(rear),undefined)
})
