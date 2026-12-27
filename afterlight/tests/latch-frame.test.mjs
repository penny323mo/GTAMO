import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setup} from './hail-world.mjs'
import {presentSteps} from '../src/sim/presentation.ts'
const dt=1/60
// WebKit advanced from pull tick 4 directly to 8, then 17.
for(const chunks of [[1],[2],[1,1,2,4,9,1],[9,9,7]]){
 test('stationary latch before the door swings, display groups '+chunks,t=>{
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
 let ticks=0,time=0,backlog=0,latch,open
 for(let n=0;ticks<24;n++){
   assert.ok(n<50)
   const span=chunks[n%chunks.length]
   time+=span
   backlog=presentSteps(backlog+span*dt,dt,()=>{
     w.walk()
     life.stepPull(dt,p,physics)
     ticks++
     return life.holdLatch(dt)
   })
   if(car.door===0&&ticks===6)latch=n
   if(car.door>0)open??=n
   assert.ok(Math.abs(ticks*dt+backlog-time*dt)<1e-9)
 }
 assert.ok(latch<open)
 assert.equal(car.door,1)
 })
}
