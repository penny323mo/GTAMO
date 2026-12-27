import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setup} from './hail-world.mjs'
import {driverExitPoint} from '../src/life/driver-escape.ts'
const dt=1/60
for(const [who,frame] of [['pedestrian',41],['vehicle',98],['pedestrian',98]])test('door sweep rejects a late '+who+' on tick '+frame,t=>{
 const w=setup(),{life,physics,player:p}=w
 t.after(w.close)
 let i=0
 while(p.x<31.65&&i++<420)w.walk(Math.PI/2,1)
 while(p.z< -4.21&&i++<610)w.walk(0,1)
 while(i++<60*19){w.walk();if(i>=60*13&&life.canHail(p,physics))break}
 const request=life.hail(p,physics),car=life.traffic.cars.find(c=>c.id===request.id)
 while(life.hailing?.phase==='braking'&&i++<60*29)w.walk()
 assert.ok(life.beginPull(p,physics))
 while(life.pulling?.phase==='approach'&&i++<2400){w.walk();life.stepPull(dt,p,physics)}
 assert.equal(life.pulling?.phase,'pull')
 const seat=life.cars.get(car.id).model.seat,actor=life.cars.get(car.id).person.root
 for(let j=0;j<frame;j++){w.walk();life.stepPull(dt,p,physics)}
 assert.equal(life.pulling?.phase,'pull')
 w.walk()
 const intruder=who==='pedestrian'?life.traffic.people[0]:life.traffic.cars.find(v=>v!==car)
 assert.ok(intruder)
 Object.assign(intruder,driverExitPoint(car))
 const transfer=life.stepPull(dt,p,physics)
 if(transfer)t.after(()=>transfer.model.dispose())
 assert.equal(!!transfer,false,'transferred on top of bystander')
 assert.equal(!!life.pulling,false)
 assert.ok(life.traffic.cars.includes(car))
 assert.equal(actor.parent,seat)
 assert.equal(life.formerDrivers.length,0)
 assert.equal(car.door,0)
})
