import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCar,models} from '../tools/vehicle-lab/controllers.mjs'
import {cases,trial} from '../tools/vehicle-lab/course.mjs'

const drive=(id,opts,act)=>{
 const car=createCar(id,opts)
 try{return act(car)}finally{car.free()}
}
test('vehicle lab compares four independent implementations on every requested exercise',()=>{
 assert.deepEqual(models,['A','B','C','D'])
 for(let i=1;i<=17;i++)assert.ok(cases.some(c=>c.item===i),'missing exercise '+i)
 for(const name of ['brake','left','right','slalom','flick','wet-brake','wet-turn']){
  assert.deepEqual(cases.filter(c=>c.name===name).map(c=>c.kmh),[10,30,50])
 }
 assert.equal(new Set(cases.map(c=>c.key)).size,cases.length)
})
test('B is a live Rapier ray cast controller, with four supported wheels and its own dynamic body',()=>{
 drive('B',{},car=>{
  assert.equal(car.controller.numWheels(),4)
  assert.equal(car.controller.indexForwardAxis,2)
  assert.equal(car.controller.indexUpAxis,1)
  assert.ok(car.controller.chassis().isDynamic())
  assert.equal(car.controller.chassis().mass(),1350)
  for(let i=0;i<4;i++)assert.ok(car.controller.wheelIsInContact(i))
  const before=car.controller.wheelRotation(0)
  for(let i=0;i<120;i++)car.step({forward:1})
  assert.ok(car.controller.wheelRotation(0)>before+5)
  assert.ok(car.controller.wheelSuspensionForce(0)>0)
 })
})
for(const id of ['A','B','C','D']){
 test(id+' measures forward and reverse, opposing yaw, tyre rotation, braking and no kick through neutral',()=>{
  for(const sign of [-1,1])drive(id,{},car=>{
   for(let i=0;i<100;i++)car.step({forward:sign,right:-.57})
   assert.ok(car.s.u*sign>1)
   assert.ok(car.s.yaw*sign>0)
   assert.ok(car.s.spin*sign>0)
   assert.ok(car.s.steer>0)
   for(let i=0;i<180;i++)car.step({brake:true})
   assert.ok(Math.abs(car.s.u)<.08)
  })
 })
 test(id+' can reach fifty without using a lower speed ceiling, and brakes before the backstop',()=>{
  const run=name=>trial(id,cases.find(c=>c.name===name&&c.kmh===50))
  const accel=trial(id,cases.find(c=>c.name==='full'))
  assert.ok(accel.stats.to50S>0&&accel.stats.to50S<8)
  const dry=run('brake'),wet=run('wet-brake')
  assert.ok(dry.stats.stopM>4&&dry.stats.stopM<55)
  assert.ok(dry.stats.stillDriftM<.08)
  if(id==='A')assert.equal(wet.stats.stopM,dry.stats.stopM)
  else assert.ok(wet.stats.stopM>dry.stats.stopM)
 })
 test(id+' reports finite samples and explicitly distinguishes measured, unsupported and incomplete outcomes',()=>{
  for(const event of cases){
   const {points,stats,status}=trial(id,event)
   assert.ok(points.length>2&&['measured','unsupported','miss'].includes(status))
   assert.ok(points.every(p=>p.every(Number.isFinite)),event.key)
   for(const [k,v] of Object.entries(stats))if(typeof v==='number')assert.ok(Number.isFinite(v),event.key+' '+k)
   if(event.name==='wall'){
    assert.ok(stats.contact)
    assert.ok(stats.peakZ<event.wall.z,'wall tunnelling')
   }
   if(event.name==='handbrake')assert.equal(status==='unsupported',id==='A')
  }
 })
}
test('measure real contact below damage threshold and real reverse engagement after any rebound',()=>{
 for(const id of models)for(const e of cases.filter(e=>e.name==='wall'||e.name==='graze')){
  const {stats,points}=trial(id,e)
  assert.ok(stats.contact,id+' '+e.key)
  if(e.name==='wall'){
   assert.ok(stats.reverseAtS>.4,id+' '+e.key)
   assert.ok(points.some(row=>row[13]<0&&row[3]<-1))
   assert.ok(stats.awayM>=2)
   assert.ok(Math.abs(stats.finalKmh)<.1)
  }
 }
})
test('D relaxation must not erase a sideways slide in a single tick',()=>{
 const run=trial('D',cases.find(e=>e.name==='handbrake'&&e.kmh===50))
 assert.ok(run.stats.peakLateralMS2<15,JSON.stringify(run.stats))
})
