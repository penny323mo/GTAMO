import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {StreetDrive} from '../src/sim/street-drive.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {separation} from '../src/sim/parking-impact.ts'
import {contacts} from '../src/life/contacts.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {createParked} from '../src/roma/parked.ts'
import {Pedals} from '../src/ui/pedals.ts'

await Physics.init()
const dt=1/60
const deck={district:{roads:[{id:-1,nodes:[1,2],points:[[600,0],[600,1000]],width:150,layer:0}]},
  altitude:new Map([[1,2],[2,2]])}

function clearSide(t,sign,right,blocked=false){
  const world=new Physics(),support=new VehicleSupport(),pedals=new Pedals()
  const drive=new StreetDrive(support,'rack')
  const fleet=createParked([{kind:'car',x:600,y:2,z:230,seed:6601,yaw:0}])
  const model=fleet.take(6601),m=new Motor(world,'car',600,230,0,model.target)
  const life=new StreetLife(new Group(),[])
  t.after(()=>{life.dispose();fleet.dispose();world.dispose()})
  const a=sign*.05
  // 0.5 m before a slightly skewed barrier. Its rebound leaves a tiny
  // heading into the side of a bus held at the lights.
  const wall={x:600,z:230+.5/Math.cos(a)+m.length/2+m.width/2*Math.abs(Math.tan(a))+.5,
    width:34,depth:1,height:4,base:0,yaw:a}
  const bus={kind:'bus',x:600-sign*(m.width/2+1.21+.075),z:230,y:2,yaw:0,speed:0,stoppedFor:'signal'}
  const rear={...bus,x:600,z:220.8}
  const cars=blocked?[bus,rear]:[bus],before=structuredClone(cars)
  life.traffic={cars,people:[]}
  world.replace([wall])
  m.y=2;m.seated=true;m.speed=50/3.6
  support.update(m,deck,dt,model.root)
  let hit=-1,reverse=-1,origin,damage,margin=Infinity,frozen=0,streak=0
  for(let i=0;i<220;i++){
    const brake=hit>=0&&i>=hit+8,key=brake?'BrakeReverse':'ShiftLeft'
    const cmd=pedals.command({right:brake?right:0,forward:0,down:(...keys)=>keys.includes(key)},m.speed,dt)
    const {x,z}=m
    if(reverse<0&&cmd.forward===-1){reverse=i;origin=z}
    m.step(cmd,dt,deck,life.clearTurn,drive)
    contacts(life.traffic,[],{},m,{x,z})
    support.update(m,deck,dt,model.root)
    if(m.damage&&hit<0){hit=i;damage=m.damage}
    const pose={x:m.x,z:m.z,yaw:m.yaw,width:Math.max(m.width,1.87),depth:m.length}
    for(const car of cars)margin=Math.min(margin,separation(pose,{...car,width:2.42,depth:9.3}))
    assert.ok(separation({...pose,width:m.width},wall)>.001,'static sweep must still stop at the barrier')
    if(reverse<0)continue
    if(m.ride.cage.offset===0&&m.speed<-.5&&Math.abs(z-m.z)<.0001)streak++
    else streak=0
    frozen=Math.max(frozen,streak)
    if(i>=reverse+135)break
  }
  const retreat=origin-m.z
  t.diagnostic(JSON.stringify({hit,reverse,retreat,frozen,margin,speed:m.speed,damage}))
  assert.ok(hit>0&&reverse>hit+16&&damage>.4)
  assert.deepEqual(cars,before)
  assert.ok(margin>=.024,'preserve the full traffic skin')
  if(blocked){
    assert.ok(retreat>1.5&&retreat<2.7&&Math.abs(m.speed)<.2,'must not back through the rear bus')
    assert.ok(m.damage>damage,'the second impact must still deal damage')
  }else{
    assert.equal(m.damage,damage)
    assert.ok(retreat>4&&m.speed< -2,'reverse must free the car along the stopped bus')
    assert.ok(frozen<=2,'the driver must not see speed building against a frozen scene')
  }
}
for(const side of [-1,1])for(const right of [0,-1,1])
test('rack backs off an oblique hit alongside a held bus '+side+' steer '+right,t=>clearSide(t,side,right))
test('a side constraint cannot bypass a second bus behind',t=>clearSide(t,1,0,true))

function siding(t){
  const world=new Physics(),life=new StreetLife(new Group(),[])
  t.after(()=>{life.dispose();world.dispose()})
  const m=new Motor(world,'car',600,230,.04)
  const drive=new StreetDrive(new VehicleSupport(),'rack')
  const side=.935*Math.cos(m.yaw)+2.25*Math.sin(m.yaw)
  const bus={kind:'bus',x:600-(side+1.21+.0242),z:230,y:2,yaw:0,speed:0,stoppedFor:'signal'}
  life.traffic={cars:[bus],people:[]}
  m.y=2;m.speed=-2;m.seated=true
  const step=()=>{
    const {x,z}=m
    m.step({forward:-1},dt,deck,life.clearTurn,drive)
    return contacts(life.traffic,[],{},m,{x,z})
  }
  assert.equal(step()?.car,bus)
  for(let i=0;i<4;i++)step()
  assert.ok(m.z<229.9&&Math.abs(m.x-600)<.001)
  return {m,step,life,drive}
}

test('the departing district does not leave a phantom guide along a despawned bus',t=>{
  const {m,life,step}=siding(t)
  life.traffic.cars=[]
  const x=m.x
  step()
  assert.ok(m.x<x-.0005,'resume free lateral motion in the first unblocked tick')
})

for(const rotate of [false,true])
test('the side constraint clears when the near corner leaves its plane, rotate='+rotate,t=>{
  const {m,drive}=siding(t)
  // Geometry probe only. Leave the light red and another corner vetoed,
  // so neither a status change nor the traffic query can release it.
  const yaw=rotate?.015:m.yaw
  const pose={kind:m.kind,width:m.width,length:m.length,x:m.x+(rotate?0:.03),z:m.z,yaw}
  const body={u:-2,v:0}
  drive.exchange.guideReverse(body,pose,Math.sin(yaw),Math.cos(yaw),()=>false)
  assert.deepEqual(body,{u:-2,v:0})
})

test('another vehicle blocking the probe cannot stand in for the bus that left',t=>{
  const {m,life,step}=siding(t)
  const original=life.traffic.cars[0]
  // A different bus on the right blocks a clockwise swing of the nose
  // but is clear of the straight reverse path away from the old bus.
  life.traffic.cars=[{...original,x:2*m.x-original.x}]
  assert.equal(life.clearTurn(m,m.yaw+Math.atan2(.012,m.length/2)),false)
  const x=m.x
  step()
  assert.ok(m.x<x-.0005,'the departed left flank cannot constrain the car')
  for(let i=1;i<90;i++)step()
  assert.ok(m.x<x-.15&&m.z<225,'the opposite bus must not pin the side for the whole manoeuvre')
})
