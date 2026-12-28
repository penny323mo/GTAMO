import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {createVehicle} from '../src/actors/vehicle.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {Resident,Traffic,TrafficCar} from '../src/life/traffic.ts'
import {ExitSpace} from '../src/life/exit-space.ts'
import {DriverEscape} from '../src/life/driver-escape.ts'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {Walker} from '../src/sim/walk.ts'
await Physics.init()
const dt=1/60,empty={paths:[],buildings:[],roads:[],land:[],parks:[],coast:[],water:[],lights:[],stops:[],crossings:[]}
function fixture(t){
  const world=new Physics(),scene=new Group(),hero=new Group()
  const motor=new Motor(world,'car',0,0,0),model=createVehicle('car')
  motor.seated=true
  const life=new StreetLife(scene,[],[motor])
  const player=new Walker(world,0,0),fleet=new StreetFleet(world,player,hero,scene,[],{},()=>{})
  life.updateDistrict({district:empty,altitude:new Map(),x:0,z:0})
  fleet.exitFloor=(v,p,sweep)=>life.doorFree(p.x,0,p.z,v,sweep)?0:undefined
  assert.equal(fleet.accept({motor,model}),motor)
  const step=(active=true)=>{
    motor.step({forward:1,right:1},dt)
    life.step(dt,player,undefined,{x:player.x,z:player.z},active?fleet.exitArea:undefined)
  }
  t.after(()=>{life.dispose();model.dispose();world.dispose()})
  return {motor,life,player,fleet,world,step,area:new ExitSpace(motor)}
}
const roadUser=exitArea=>({x:-1.53,y:0,z:0,yaw:0,speed:0,driving:false,exitArea})
const route=(kind,x,z,extra={})=>new Resident({id:9,kind,x,z,ux:0,uz:-Math.sign(z),length:12,min:0,max:0,score:0,...extra})

test('the accepted side owns its sweep and a passenger-side fallback owns none',t=>{
  const f=fixture(t)
  assert.ok(f.fleet.exit(f.motor))
  assert.ok(f.fleet.exitArea instanceof ExitSpace)
  assert.ok(f.fleet.exitArea.driver(f.player))
  const g=fixture(t)
  g.world.replace([{x:-1.58,z:.62,width:.18,depth:.18,height:2.3,yaw:0}])
  assert.ok(g.fleet.exit(g.motor))
  assert.equal(g.motor.door,0)
  assert.equal(g.fleet.exitArea,undefined)
})

test('a stop on any lock drops the last speed before the on-foot ticks',t=>{
  const {motor,player}=fixture(t)
  for(const yaw of [0,.92,-.18,Math.PI/2,-2.78])for(const steer of [-.59,0,.59])for(const speed of [-1,0,1]){
    Object.assign(motor,{yaw,steer,speed,seated:true})
    assert.ok(motor.exit(player))
    for(let k=0;k<94;k++){
      motor.step({forward:1,right:1},dt)
      assert.ok(motor.x===0&&motor.z===0&&motor.yaw===yaw&&motor.steer===steer&&motor.speed===0)
    }
  }
})

for(const [kind,x,z] of [['walk',-1.53,1.64],['walk',-1.64,-1.64],['cross',-1.64,1.64],['cross',-1.86,1.64]]){
  test(kind+' at '+x+','+z+' waits for the open door, then resumes without a jump',t=>{
    const {motor,life,fleet,area,step}=fixture(t)
    const p=route(kind,x,z)
    // Start a walking commuter at the measured approach, rather than the
    // random mid-block offset assigned when a walk plan is instantiated.
    if(kind==='walk')Object.assign(p,{progress:0,direction:1,z})
    life.traffic.residents.push(p);life.traffic.people.push(p)
    assert.ok(!area.person(p)&&fleet.exit(motor))
    assert.equal(motor.door,1)
    for(let i=0;i<93;i++){
      const before=p.z
      step()
      assert.ok(Math.abs(p.z-before)<.031)
      assert.ok(!area.person(p),'entered sweep at tick '+(i+1))
    }
    assert.equal(p.speed,0)
    const before=p.z
    step(false)
    assert.ok(Math.abs(p.z-before)>.005&&Math.abs(p.z-before)<.031)
  })
}

test('a passenger cannot queue inside a door or board through it',t=>{
  const {motor,area}=fixture(t),p=route('platform',-1.53,1.78,{stopId:72})
  const bus={x:-2.93,y:0,z:-3.74,yaw:0,stopId:72,kind:'bus',door:1,boardings:0}
  const run=guard=>p.advance(dt,0,roadUser(guard),[bus],[p],[motor])
  for(let i=0;i<93;i++){
    run(area)
    assert.ok(!area.person(p))
    assert.ok(p.visible&&bus.boardings===0)
  }
  for(let i=0;i<100;i++)run(undefined)
  assert.equal(bus.boardings,1)
  p.plan.z=.8
  for(let i=0;i<1500;i++)run(area)
  assert.ok(!p.visible)
  run(undefined)
  assert.equal(p.visible,true)
})

test('a former driver waits at the moving window with their original body',t=>{
  const {motor,life,fleet,world,area,step}=fixture(t)
  const body={root:new Group(),dispose(){}}
  const a=new DriverEscape({x:-.39,y:0,z:3.64,yaw:0,kind:'car'},body,world,()=>0)
  life.displaced.add(a)
  assert.ok(!area.person(a)&&fleet.exit(motor))
  for(let k=0;k<93;k++){
    step()
    assert.ok(!area.person(a))
  }
  const z=a.z
  for(let k=0;k<20;k++)step(false)
  assert.ok(a.z<z-.08)
})

function carAt(yaw,x,d,speed,kind='car',y=0){
  const a=Math.cos(yaw),b=Math.sin(yaw)
  const road={id:234,nodes:[47,81],points:[-94,94].map(n=>[n*b,n*a]),kind:'residential',
    oneway:true,width:9,lanes:1,layer:0,bridge:false,tunnel:false,maxspeed:45,access:'',foot:'no'}
  const traffic=new Traffic({...empty,roads:[road]},[],new Map([[47,y],[81,y]]))
  const lane=traffic.cars[0].lane
  const v=new TrafficCar(1,kind,lane,lane.metres/2-d)
  const dx=x-d*b-v.x,dz=-d*a-v.z
  for(const p of lane.samples){p.x+=dx;p.z+=dz}
  lane.place(v);v.speed=speed
  return v
}
for(const a of [.4,Math.PI+.4])test('traffic at heading '+a+' brakes on its lane, then moves on',t=>{
  const {area,motor}=fixture(t)
  motor.seated=false
  const v=carAt(a,-3.24,6.5,5),start=v.offset
  assert.ok(!area.vehicle(v))
  const advance=guard=>v.advance(dt,roadUser(guard),[],[v],[motor])
  for(let k=0;k<93;k++){
    const speed=v.speed,offset=v.offset
    advance(area)
    assert.ok(v.offset>=offset&&v.offset-offset<.16)
    assert.ok(!area.vehicle(v),'entered sweep at tick '+(k+1))
    assert.ok(speed-v.speed<.22,'abrupt emergency stop with room to brake')
  }
  assert.ok(v.offset>start+.1&&v.speed<1)
  const last=v.offset
  for(let k=0;k<93;k++)advance(undefined)
  assert.ok(v.offset>last+1)
})
test('the door does not freeze through traffic or another storey',t=>{
  const {area,motor}=fixture(t)
  motor.seated=false
  for(const [x,y] of [[-3.24,5.7],[-7,0]]){
    const a=carAt(.4,x,6.5,5,'car',y),b=carAt(.4,x,6.5,5,'car',y)
    for(let k=0;k<93;k++){
      a.advance(dt,roadUser(area),[],[a],[motor])
      b.advance(dt,roadUser(undefined),[],[b],[motor])
      assert.ok(a.speed===b.speed&&a.offset===b.offset&&a.x===b.x&&a.z===b.z)
    }
  }
  const p=route('cross',-1.64,1.64)
  p.y=4.8
  for(let k=0;k<93;k++)p.advance(dt,k*dt,roadUser(area),[],[p],[motor])
  assert.ok(p.z<0)
})

for(const [kind,turn,x,d] of [['car',3,-3.44,5],['bus',4,-3.44,8],['bike',7,-3.24,4]]){
  test(kind+' cannot shift into the door while edging around an opposing parked car',t=>{
    const {area,motor}=fixture(t)
    motor.seated=false
    const v=carAt(Math.PI+turn*Math.PI/44,x,d,8,kind),obstacles=[motor,{kind:'car',x:-5.5,y:0,z:0,yaw:0}]
    const start=v.offset
    assert.ok(!area.vehicle(v))
    for(let k=0;k<93;k++){
      const {x,z,offset}=v
      v.advance(dt,roadUser(area),[],[v],obstacles)
      assert.ok(!area.vehicle(v),'side shift entered the sweep at tick '+(k+1))
      assert.ok(v.offset>=offset&&Math.hypot(v.x-x,v.z-z)<.225)
      assert.ok(Math.abs(v.distance-(v.offset-start))<.0001)
    }
  })
}

test('a close fast approach can decline the right side before committing a door',t=>{
  for(const speed of [8,2]){
    const {life,fleet,motor,player,area}=fixture(t)
    const car=carAt(.4,-3.24,5,speed)
    assert.ok(!area.vehicle(car))
    life.traffic.cars.push(car)
    assert.ok(fleet.exit(motor))
    if(speed>5){
      assert.equal(motor.door,0)
      assert.equal(fleet.exitArea,undefined)
      assert.ok(player.x>1.52)
    }else{
      assert.ok(fleet.exitArea&&player.x< -1.52)
    }
  }
})
