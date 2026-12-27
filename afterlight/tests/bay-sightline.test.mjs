import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Raycaster,Vector3} from 'three'
import {setup} from './hail-world.mjs'
import {Garage,ownerSeed} from '../src/life/garage.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {walkFloor} from '../src/world/walks.ts'
import {MotorCamera} from '../src/render/motor-camera.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'

test('the passing service cannot cover the driver during a Roma tow and repair',t=>{
 const {scene,player,life,physics,zone,waterfront,close}=setup()
 t.after(close)
 const parked=waterfront.roma.parked
 const fleet=new StreetFleet(physics,player,new Group(),scene,[],parked,()=>physics.replace(zone.obstacles))
 fleet.onParking=(seed,motor)=>life.parkCurb(seed,motor)
 const support=life.support=new VehicleSupport()
 const garage=new Garage(155),dt=1/60
 parked.restoreDamage(ownerSeed,1)
 const cam=new PerspectiveCamera(69,385/609,.055,6200),boom=new MotorCamera(),focus=new Vector3()
 const ray=new Raycaster(),v3=new Vector3()
 // Recorded Duo viewport. Use simulation ticks, not presentation frames.
 // The 155 MOP garage account has enough for exactly one tow and repair.
 const towAt=695,paidAt=963
 let vehicle,prev,start,arm,seen=0,extent=0,largestStep=0
 const blocked=[]
 const clear=(x,y,z,r,m)=>physics.isClear(x,y,z,r)&&life.doorFree(x,y,z,m)
 for(let frame=1;frame<=1190;frame++){
  if(frame===430){
   player.place(33.38,-6.61,walkFloor(33.38,-6.61))
   const door=fleet.nearest()
   assert.equal(door?.target?.seed,ownerSeed)
   vehicle=fleet.board(door)
   assert.equal(vehicle.kind,'car')
  }
  if(frame===towAt){
   assert.equal(garage.tow(vehicle,ownerSeed,clear).paid,35)
   support.reset(vehicle)
  }
  if(frame===paidAt)assert.equal(garage.repair(vehicle,ownerSeed).paid,120)
  const p=vehicle??player
  life.step(dt,player,vehicle,{x:p.x,z:p.z})
  if(frame<towAt)continue
  const car=vehicle
  boom.update(cam,focus,car,{yaw:Math.PI,pitch:.18},zone.obstacles,zone.roma.cameraBounds,dt,life.traffic.cars)
  assert.ok(boom.safe)
  start??=cam.position.clone()
  arm??=cam.position.distanceTo(focus)
  assert.ok(Math.abs(cam.position.distanceTo(focus)-arm)<.0001,'camera shortened the boom')
  if(prev)largestStep=Math.max(largestStep,prev.distanceTo(cam.position))
  prev=cam.position.clone()
  const bus=life.traffic.cars.find(c=>c.kind==='bus')
  if(Math.abs(bus.x-car.x)>10||Math.abs(bus.z-car.z)>8)continue
  life.draw(cam,frame/60,0)
  const model=life.root.children.find(o=>o.userData.role==='traffic-vehicle'&&o.userData.id===bus.id)
  if(Math.abs(bus.x-car.x)<4.45){
   assert.ok(model?.visible,'the bus must still cross in front of the camera')
   seen++
  }
  if(!model)continue
  model.updateMatrixWorld(true)
  const body=model.getObjectByName('body')
  function obstructed(point){
   ray.set(cam.position,v3.subVectors(point,cam.position).normalize())
   ray.near=cam.near;ray.far=cam.position.distanceTo(point)
   return ray.intersectObject(body,false).at(0)
  }
  if(obstructed(focus))blocked.push([frame,'centre'])
  for(const x of [-.69,0,.69])for(const y of [.51,.78]){
   const tail=new Vector3(car.x+x,car.y+y,car.z+car.length*.491)
   if(obstructed(tail))blocked.push([frame,x,y])
  }
  for(const x of [-.5,.5])for(const z of [-.5,.5])for(const y of [0,1.57]){
   v3.set(car.x+x*car.width,car.y+y,car.z+z*car.length).project(cam)
   extent=Math.max(extent,Math.abs(v3.x),Math.abs(v3.y))
  }
 }
 assert.ok(seen>=60,'the scheduled crossing did not occur')
 assert.equal(blocked.length,0,JSON.stringify(blocked.slice(0,4)))
 assert.ok(extent<.98)
 assert.ok(largestStep<.2)
 assert.ok(cam.position.distanceTo(start)<.001)
 assert.equal(garage.cash,0)
 assert.equal(life.stats.contacts,0)
})
