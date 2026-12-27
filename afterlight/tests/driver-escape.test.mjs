import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {createPerson,createVehicle} from '../src/actors/index.ts'
import {createDriverExit} from '../src/actors/driver-exit.ts'
import {DriverEscape,driverExitPoint} from '../src/life/driver-escape.ts'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'

await Physics.init()
const flat=(_x,_z,y)=>y
function fixture(t,{yaw=0,y=0,floor=flat}={}){
  const road=new Group(),world=new Physics(),person=createPerson({variant:3})
  const car=new Motor(world,'car',24,-4,yaw),model=createVehicle('car')
  car.y=y;road.add(model.root);model.root.position.copy(car);model.root.rotation.y=yaw
  model.seat.add(person.root)
  person.pose({action:'drive',vehicle:'car',steer:.31,speed:0,time:0})
  model.root.add(person.root)
  const exit=createDriverExit(person)
  exit.apply(1);road.updateMatrixWorld(true)
  const before=person.root.getWorldPosition(new Vector3())
  const direction=person.root.getWorldDirection(new Vector3())
  road.add(person.root)
  const escape=new DriverEscape(car,person,world,floor)
  t.after(()=>{person.dispose();model.dispose();world.dispose()})
  return {escape,car,world,model,person,road,before,direction}
}

test('the original driver continues from the exact last vehicle frame and waits visibly after retreat',t=>{
  const {escape,car,person,road,before,direction}=fixture(t,{yaw:1.173,y:5.2})
  assert.equal(escape.person,person)
  assert.ok(before.distanceTo(driverExitPoint(car))<1e-7)
  escape.draw(0)
  assert.ok(person.root.getWorldPosition(new Vector3()).distanceTo(before)<1e-7)
  assert.ok(person.root.getWorldDirection(new Vector3()).distanceTo(direction)<1e-7)
  const bone=person.joints['foot.L'],mesh=person.root.children[0],skin=mesh.skeleton
  let running=false,low=Infinity,high=-Infinity,d=0
  for(let i=1;i<=360;i++){
    escape.update(1/60,[car],[])
    escape.draw(i/60)
    const distance=person.root.position.distanceTo(car)
    assert.ok(distance>=d-1e-6);d=distance
    assert.ok(person.root.position.distanceTo(escape)<1e-7)
    if(person.motion.running){
      running=true
      const y=bone.getWorldPosition(new Vector3()).y-car.y
      low=Math.min(low,y);high=Math.max(high,y)
    }
  }
  assert.ok(running&&high-low>.11)
  assert.equal(escape.speed,0);assert.ok(escape.distance>6&&escape.distance<20)
  const parked=person.root.position.clone()
  escape.update(2,[],[]);escape.draw(8)
  assert.ok(parked.distanceTo(person.root.position)<1e-7)
  assert.equal(person.root.parent,road);assert.equal(mesh.skeleton,skin)
  assert.ok(person.root.visible&&mesh.visible)
})

test('a 12 mm wall stops a long update, then the same driver can escape after it clears',t=>{
  const {escape,world,before,person}=fixture(t)
  const z=before.z-2.35
  world.replace([{x:before.x,z,yaw:0,width:8,depth:.012,height:2.5}])
  escape.update(4,[],[]);escape.draw(4)
  assert.ok(escape.z>=z+.32&&escape.z<before.z-.9)
  assert.equal(escape.speed,0)
  const stop=escape.distance
  escape.update(1,[],[]);escape.draw(5)
  assert.equal(escape.distance,stop);assert.ok(person.root.visible)
  world.replace([])
  escape.update(.7,[],[])
  assert.ok(escape.distance>stop+.55&&escape.speed>0)
})

test('a live oriented car including the player motor blocks this floor only',t=>{
  const {escape,world,before}=fixture(t)
  const bus=new Motor(world,'bus',before.x+2.5,before.z-2.8,Math.PI/2)
  bus.seated=true
  escape.update(1.5,[bus],[])
  assert.ok(escape.z>bus.z+1.5&&escape.distance>.25);assert.equal(escape.speed,0)
  const here=escape.distance
  escape.update(.8,[],[],bus)
  assert.equal(escape.distance,here)
  bus.y=5
  escape.update(.8,[bus],[])
  assert.ok(escape.distance>here+.75)
})

test('the driver waits for people and the walker, ignoring self and boarded passengers',t=>{
  const {escape,before}=fixture(t)
  const resident={x:before.x-.15,y:before.y,z:before.z-1.5,visible:true}
  escape.update(1,[],[escape,resident])
  assert.ok(escape.distance>.2&&escape.distance<1)
  assert.equal(escape.speed,0)
  const wait=escape.distance
  escape.update(.5,[],[],resident)
  assert.equal(escape.distance,wait)
  resident.visible=false
  escape.update(.72,[],[resident,escape])
  assert.ok(escape.distance>wait+.65)
})

test('cross a pavement rise, but stop at a drop, water or a missing streamed surface',t=>{
  for(const next of [5,undefined,NaN,-1.5]){
    const floor=(_x,z)=>z< -7.4?next:z< -6.1?.105:0
    const {escape}=fixture(t,{floor})
    escape.update(2.5,[],[])
    assert.ok(escape.z>=-7.4&&escape.z< -6.2)
    assert.equal(escape.y,.105);assert.equal(escape.speed,0)
  }
})

test('simulation is independent of draw calls and never steps onto a missing patch before its probe',t=>{
  const {escape,before}=fixture(t,{floor:(_x,z)=>z< -5.65&&z> -5.71?undefined:0})
  escape.update(1/60,[],[])
  assert.equal(escape.distance,0)
  assert.equal(escape.z,before.z)
  const a=fixture(t,{yaw:-.67}),b=fixture(t,{yaw:-.67})
  for(let i=0;i<120;i++){
    a.escape.update(1/60,[],[])
    a.escape.draw((i+1)/60)
    b.escape.update(1/60,[],[])
  }
  b.escape.draw(2)
  assert.ok(a.person.root.position.distanceTo(b.person.root.position)<1e-7)
  assert.equal(a.escape.speed,b.escape.speed)
  assert.equal(a.escape.distance,b.escape.distance)
  const saved=b.escape.distance
  for(const dt of [-1,0,NaN,Infinity])b.escape.update(dt,[],[])
  assert.equal(b.escape.distance,saved)
})
