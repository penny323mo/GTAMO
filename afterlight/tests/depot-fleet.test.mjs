import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {Motor} from '../src/sim/motor.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {DepotFleet} from '../src/life/depot-fleet.ts'
import {createParked} from '../src/roma/parked.ts'
import {createPerson,createVehicle} from '../src/actors/index.ts'

await Physics.init()
function plot(seed,x,z,yaw,open=true){
  return {seed,x,z,y:0,yaw,color:0x228465,damage:.16,public:open,active:false,
    solid:{x,z,yaw,width:2.42,depth:9.25,base:0,height:3.07}}
}
function side(bus,u=1.84,v=3.74){
  return [bus.x+Math.cos(bus.yaw)*u+Math.sin(bus.yaw)*v,bus.z-Math.sin(bus.yaw)*u+Math.cos(bus.yaw)*v]
}
function fixture(t,yaw=0){
  const scene=new Group(),hero=createPerson({variant:0}),world=new Physics(),cars=[]
  const bus=plot(76031,-500,458,yaw),other=plot(76032,-512,461,.51,false)
  const player=new Walker(world,...side(bus)),life=new StreetLife(scene,[]),warnings=[]
  const parked=createParked([{x:90,z:17,kind:'car',seed:7123,yaw:0}])
  const play=new StreetPlay(world,player,life,hero,scene,()=>false,s=>warnings.push(s))
  scene.add(hero.root,parked)
  const view={x:bus.x,z:bus.z,district:{roads:[],paths:[],buildings:[],water:[],parks:[],land:[],coast:[],stops:[],lights:[],crossings:[]},altitude:new Map()}
  life.updateDistrict(view)
  const blocks=[],solids=[...parked.colliders,bus.solid,other.solid],calls=[]
  const sync=()=>{
    world.replace([...solids,...blocks])
    calls.push([bus.active,bus.solid.height])
  }
  sync()
  const fleet=play.fleet=new StreetFleet(world,player,hero.root,scene,cars,parked,sync)
  const depot=fleet.depot=new DepotFleet([bus,other],world,sync)
  fleet.onParking=(seed,motor)=>life.parkCurb(seed,motor)
  fleet.exitFloor=(motor,p)=>life.doorFree(p.x,motor.y,p.z,motor)?motor.y:undefined
  t.after(()=>{play.dispose();life.dispose();hero.dispose();parked.dispose();for(const c of cars)c.model.dispose();world.dispose()})
  return {bus,other,scene,world,hero,player,cars,play,life,fleet,depot,sync,blocks,calls,view,warnings}
}

test('only a reachable public front door can be used, at any heading and with a fresh sight line',t=>{
  const f=fixture(t,1.08),{bus,other,fleet,player,blocks}=f
  const door=fleet.nearest()
  assert.equal(door.kind,'depot')
  assert.equal(door.seed,bus.seed)
  assert.ok(door.distance>.55&&door.distance<.65)
  for(const [x,z,y] of [[...side(other),0],[...side(bus,-1.84),0],[...side(bus,1.84,-3.74),0],
    [...side(bus,1.84,0),0],[...side(bus,2.77),0],[...side(bus),2.5],[...side(bus,.1),0]]){
    player.place(x,z,y)
    assert.equal(fleet.nearest(),undefined)
    assert.equal(fleet.board(door),undefined)
  }
  player.place(...side(bus))
  for(const action of ['jump','vault']){
    player.action=action
    assert.equal(fleet.board(door),undefined)
  }
  player.action='idle'
  const [x,z]=side(bus,1.44)
  blocks.push({x,z,yaw:bus.yaw,width:.045,depth:1.4,height:2})
  f.sync()
  assert.equal(fleet.nearest(),undefined)
  assert.equal(fleet.board(door),undefined)
  assert.equal(bus.solid.height,3.07)
  assert.equal(bus.active,false)
  assert.equal(f.cars.length,0)
  assert.equal(f.hero.root.parent,f.scene)
})

test('a failed handover restores the same footprint and leaves no driver or duplicate rig',t=>{
  const f=fixture(t),{bus,world,fleet,blocks}=f
  const original=bus.solid
  // The front door can be seen but a divider blocks the second, centre-seat
  // ray once the parked box has gone. This must roll back the visual and body.
  blocks.push({x:bus.x+.92,z:bus.z+1.87,yaw:0,width:.12,depth:.18,height:2})
  f.sync()
  const door=fleet.nearest()
  assert.equal(door.kind,'depot')
  assert.equal(fleet.board(door),undefined)
  assert.deepEqual(f.calls.slice(-2),[[true,0],[false,3.07]])
  assert.equal(bus.solid,original)
  assert.equal(world.isClear(bus.x,0,bus.z),false)
  assert.equal(f.depot.active,undefined)
  assert.equal(f.cars.length,0)
  assert.equal(f.hero.root.parent,f.scene)
})

test('one bus survives repeated real Rapier driving, moving between districts, parking and reboarding',t=>{
  const f=fixture(t,-.46),{bus,fleet,cars,player,life,world}=f
  const solid=bus.solid,origin={x:bus.x,z:bus.z}
  for(let cycle=0;cycle<5;cycle++){
    const before={x:bus.x,z:bus.z},door=fleet.nearest()
    const motor=fleet.board(door)
    assert.ok(motor?.seated)
    assert.equal(motor.kind,'bus')
    assert.equal(motor.damage,cycle?cycle*.13:.16)
    assert.equal(motor.length,solid.depth);assert.equal(motor.width,solid.width)
    assert.equal(cars.length,1)
    assert.equal(cars[0],f.depot.active)
    assert.equal(cars[0].motor,motor)
    assert.equal(cars[0].model.root.parent,f.scene)
    assert.equal(f.hero.root.parent,cars[0].model.seat)
    assert.equal(fleet.nearest(),undefined);assert.equal(fleet.board(door),undefined)
    assert.equal(life.traffic.parked.length,0)
    assert.equal(bus.solid,solid);assert.ok(bus.active&&solid.height===0)
    assert.ok(world.isClear(before.x,0,before.z))
    let disposed=0
    const model=cars[0].model
    model.root.getObjectByName('lights').material.addEventListener('dispose',()=>disposed++)
    for(let i=0;i<120;i++)motor.step({forward:1},1/60)
    // A damaged drivetrain loses 60% of its acceleration at full damage.
    // Check the displacement at the original two-second sample to 0.1 mm.
    const expected=3.25*(1-.6*motor.damage)*(120*121/2)/3600
    assert.ok(Math.abs(Math.hypot(motor.x-before.x,motor.z-before.z)-expected)<.0001)
    for(let i=0;i<60;i++)motor.step({forward:1},1/60)
    assert.ok(Math.hypot(motor.x-before.x,motor.z-before.z)>10)
    assert.equal(fleet.exit(motor),false)
    for(let i=0;i<50;i++)motor.step({brake:true},1/60)
    motor.damage=(cycle+1)*.13
    assert.ok(fleet.exit(motor))
    assert.equal(cars.length,0);assert.equal(model.root.parent,null)
    assert.equal(disposed,1);assert.equal(f.hero.root.parent,f.scene)
    assert.equal(f.depot.active,undefined);assert.equal(motor.seated,false)
    assert.equal(bus.active,false);assert.equal(bus.solid,solid)
    assert.deepEqual([solid.x,solid.z,solid.base,solid.yaw,solid.height],[motor.x,motor.z,motor.y,motor.yaw,3.07])
    assert.deepEqual([bus.x,bus.z,bus.y,bus.yaw,bus.damage],[motor.x,motor.z,motor.y,motor.yaw,motor.damage])
    assert.ok(!world.isClear(motor.x,motor.y,motor.z)&&world.isClear(origin.x,0,origin.z))
    assert.ok(world.isClear(player.x,player.y,player.z))
    assert.deepEqual([player.x,player.z],side(bus))
    life.updateDistrict({...f.view,x:motor.x,z:motor.z})
    assert.equal(life.traffic.parked.length,1)
    assert.equal(life.traffic.parked[0].kind,'bus')
    assert.equal(life.doorFree(motor.x,motor.y,motor.z,{}),false)
    assert.equal(fleet.nearest()?.seed,bus.seed)
  }
  assert.equal(f.calls.length,11)
})

test('no exit through a wall, a high kerb, water or a bystander, and a clear front door supports immediate re-entry',t=>{
  const f=fixture(t,.63),{fleet,player,life,blocks}=f
  const motor=fleet.board(fleet.nearest())
  const [x,z]=side(motor,1.51)
  blocks.push({x,z,yaw:motor.yaw,width:.085,depth:2.9,height:3})
  f.sync()
  assert.equal(fleet.exit(motor),false)
  blocks.length=0;f.sync()
  const floor=fleet.exitFloor
  for(const y of [undefined,Number.NaN,.81,-2.3]){
    fleet.exitFloor=()=>y
    assert.equal(fleet.exit(motor),false)
  }
  fleet.exitFloor=floor
  for(const v of [3.11,3.74,4.37]){
    const [x,z]=side(motor,1.84,v)
    life.traffic.people.push({x,z,y:0})
  }
  assert.equal(fleet.exit(motor),false)
  assert.ok(motor.seated&&f.bus.active)
  life.traffic.people.length=0
  assert.ok(fleet.exit(motor))
  assert.ok(f.world.isClear(player.x,player.y,player.z))
  assert.equal(fleet.nearest().seed,f.bus.seed)
})

test('street interaction takes and returns the selected bus without duplicating another ride or redirecting a hail',t=>{
  const f=fixture(t),{play,fleet,bus,player}=f
  const use=drive=>{
    const tapped=new Set(['KeyE'])
    return play.input({yaw:1,pitch:0,take:k=>tapped.delete(k),down:()=>false,reset:()=>tapped.clear()},drive)
  }
  const state=play.state()
  assert.equal(state.action,'board');assert.equal(state.prompt,'揸巴士')
  assert.equal(state.near,'depot-'+bus.seed)
  const motor=use()
  assert.equal(motor.kind,'bus')
  assert.equal(play.state(motor).depot,bus.seed)
  assert.equal(play.state(motor).curb,null)
  const applicant={motor:new Motor(f.world,'car',77,33,0),model:createVehicle('car')}
  try{
    applicant.motor.seated=true
    assert.equal(fleet.accept(applicant),undefined)
    assert.equal(f.cars.length,1)
    assert.equal(fleet.exit(applicant.motor),false)
    assert.equal(f.hero.root.parent,f.cars[0].model.seat)
    motor.speed=3
    assert.equal(use(motor),motor);assert.ok(f.warnings.length)
    motor.speed=0
    assert.equal(use(motor),undefined)
    assert.equal(play.state().depot,null)
    assert.equal(f.cars.length,0)
    const again=use()
    again.speed=2
    play.leave(again)
    assert.equal(f.cars.length,0);assert.ok(!bus.active&&!again.seated)
    player.place(88.5,17)
    assert.equal(fleet.nearest().kind,'curb')
  }finally{applicant.model.dispose()}
})


test('an undamaged depot bus clears 6.2 metres in two seconds from standstill',t=>{
  const {fleet,bus}=fixture(t)
  bus.damage=0
  const motor=fleet.board(fleet.nearest())
  for(let i=0;i<120;i++)motor.step({forward:1},1/60)
  assert.ok(Math.hypot(motor.x-bus.x,motor.z-bus.z)>6.2)
  fleet.detach(motor)
})

test('a stale seed can never hand over a private bus, even if assigned to a second record',t=>{
  const f=fixture(t)
  f.other.seed=f.bus.seed
  f.fleet.depot=new DepotFleet([f.other,f.bus],f.world,f.sync)
  const first=f.fleet.nearest()
  f.bus.public=false
  assert.equal(f.fleet.board(first),undefined)
  f.bus.public=true
  const motor=f.fleet.board(first)
  assert.ok(motor?.seated)
  assert.equal(f.other.active,false)
  assert.equal(f.other.solid.height,3.07)
  assert.equal(f.bus.active,true)
  assert.equal(motor.x,f.bus.x)
  f.fleet.detach(motor)
})
