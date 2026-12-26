import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Garage,ownerSeed,serviceBay,towCost} from '../src/life/garage.ts'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'

await Physics.init()
function vehicle(t,kind='car'){
  const physics=new Physics()
  t.after(()=>physics.dispose())
  const {x,y,z,yaw}=serviceBay
  const motor=new Motor(physics,kind,x,z,yaw)
  Object.assign(motor,{y,seated:true,damage:.25})
  return motor
}
const away={x:35.295,y:0,z:-6.099,damage:1}
const sample=v=>[v.x,v.y,v.z,v.yaw,v.speed,v.damage,v.distance,v.steer,v.seated,v.impact]

test('garage quotes use Motor.repairCost, exact funds work, and held controls cannot bill twice',t=>{
  const v=vehicle(t),price=v.repairCost
  const initial=sample(v),garage=new Garage(price)
  assert.equal(price,42)
  for(let i=0;i<60;i++){
    const state=garage.state(v,ownerSeed)
    assert.equal(state.cash,price)
    assert.equal(state.price,price)
    assert.equal(state.status,'ready')
    assert.equal(state.ready,true)
  }
  assert.deepEqual(sample(v),initial)
  const paid=garage.repair(v,ownerSeed)
  assert.equal(paid.ok,true)
  assert.equal(paid.paid,price)
  assert.equal(paid.cash,0)
  assert.equal(paid.price,0)
  assert.equal(paid.status,'clean')
  assert.equal(v.damage,0)
  assert.equal(garage.repair(v,ownerSeed).paid,0)
  assert.equal(garage.cash,0)
  assert.equal(garage.repair().status,'foot')
})

test('garage cannot service a moving, unsupported, unoccupied or off-level vehicle',t=>{
  const garage=new Garage()
  for(const [change,why] of [
    [{speed:.351},'moving'],[{speed:-.351},'moving'],[{seated:false},'foot'],
    [{kind:'bus'},'unsupported'],[{x:serviceBay.x+3},'far'],[{z:-3.86},'far'],
    [{y:serviceBay.y+.45},'far'],[{y:serviceBay.y-.45},'far'],
    [{speed:NaN},'invalid'],[{damage:Infinity},'invalid'],[{damage:-.2},'invalid'],
    [{damage:1.25},'invalid'],[{x:NaN},'invalid'],[{yaw:NaN},'invalid']
  ]){
    const v=Object.assign(vehicle(t),change),before=sample(v)
    const result=garage.repair(v,6712)
    assert.equal(result.status,why,JSON.stringify(change))
    assert.ok(!result.ok&&!result.ready)
    assert.equal(result.paid,0)
    assert.equal(result.cash,300)
    assert.deepEqual(sample(v),before)
  }
  for(const invalid of [-1,.4,NaN,Infinity,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>new Garage(invalid),RangeError)
  const bike=vehicle(t,'bike')
  bike.speed=-.35
  assert.equal(new Garage(41).repair(bike).status,'funds')
  assert.equal(garage.repair(bike).paid,42)
  assert.equal(garage.cash,258)
})

test('B1 ownership follows its stable curb seed, traffic and other parked vehicles stay borrowed',t=>{
  const garage=new Garage(),first=vehicle(t),second=vehicle(t),borrowed=vehicle(t)
  assert.equal(ownerSeed,6601)
  const home=garage.state(first,ownerSeed)
  assert.equal(home.id,'curb:6601')
  assert.equal(home.ownership,'owned')
  assert.equal(garage.state(second,ownerSeed).id,home.id)
  assert.equal(garage.state(borrowed,6602).ownership,'borrowed')
  const ride=vehicle(t)
  const {id}=garage.state(ride)
  assert.match(id,/^ride:\d+$/)
  assert.notEqual(id,garage.state(vehicle(t)).id)
  assert.equal(garage.repair(ride).ownership,'borrowed')
  assert.equal(garage.state(ride).id,id)
  assert.equal(garage.state().ownership,null)
  assert.equal(garage.repair(borrowed,6602).ownership,'borrowed')
  assert.equal(garage.cash,216)
})

test('tow rejects remote, running, non-totalled, unverifiable, obstructed and unaffordable requests',t=>{
  const garage=new Garage()
  for(const change of [{speed:-.4},{speed:.4},{seated:false},{damage:.999},{x:-464,z:-12},
                       {y:7},{x:serviceBay.x,y:serviceBay.y,z:serviceBay.z},{kind:'bus'}]){
    const v=Object.assign(vehicle(t),away,change),before=sample(v)
    assert.ok(!garage.state(v).canTow)
    const result=garage.tow(v,undefined,()=>true)
    assert.equal(result.paid,0)
    assert.equal(result.ok,false)
    assert.deepEqual(sample(v),before)
  }
  const v=Object.assign(vehicle(t),away),before=sample(v)
  assert.equal(new Garage(towCost+v.repairCost-1).tow(v,ownerSeed,()=>true).paid,0)
  assert.equal(garage.tow(v,ownerSeed).blocked,true)
  assert.equal(garage.tow(v,ownerSeed,(x,y,z)=>Math.hypot(x-serviceBay.x,z-serviceBay.z)<2).blocked,true)
  assert.deepEqual(sample(v),before)
  assert.equal(garage.cash,300)
})

test('tow is a single local transfer to a clear bay, not a mobile repair',t=>{
  const v=Object.assign(vehicle(t),away,{distance:19,steer:.5,impact:.4,speed:-.15})
  const garage=new Garage(towCost+v.repairCost)
  assert.equal(garage.state(v,ownerSeed).canTow,true)
  let checks=0
  const tow=garage.tow(v,ownerSeed,(x,y,z,radius,motor)=>{
    assert.ok(motor===v&&radius>0&&radius<=.35)
    assert.ok(Math.abs(x-serviceBay.x)<1.2&&Math.abs(z-serviceBay.z)<2.5)
    assert.ok(y>=0&&y<=.11)
    if(!checks++)assert.equal(garage.tow(v,ownerSeed,()=>true).paid,0)
    return true
  })
  assert.ok(checks>=8)
  assert.ok(tow.ok&&!tow.blocked)
  assert.equal(tow.paid,35)
  assert.equal(tow.cash,120)
  assert.equal(tow.status,'ready')
  assert.deepEqual(sample(v),[serviceBay.x,serviceBay.y,serviceBay.z,serviceBay.yaw,0,1,19,0,true,0])
  assert.equal(garage.tow(v,ownerSeed,()=>true).paid,0)
  assert.equal(garage.repair(v,ownerSeed).paid,120)
  assert.equal(garage.cash,0)
})
