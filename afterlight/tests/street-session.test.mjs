import {test} from 'node:test'
import assert from 'node:assert/strict'
import {StreetSession} from '../src/life/street-session.ts'
import {ownerSeed,serviceBay} from '../src/life/garage.ts'
import {Motor} from '../src/sim/motor.ts'

function setup(){
 const writes=[]
 const io={status:'loaded',enabled:true,save(p){writes.push({...p});return Promise.resolve({status:'saved'})}}
 const session=new StreetSession(io,{cash:300,damage:.25,stop:'lotus'})
 const v=Object.assign(new Motor(null,'car',0,0,0),serviceBay,{seated:true})
 session.board(v,ownerSeed)
 return {v,session,writes}
}
test('restore the owned car, quote twice, only commit payment once',()=>{
 const {session:s,writes,v}=setup()
 assert.equal(v.damage,.25)
 assert.equal(s.stop,'lotus')
 assert.equal(s.state(v,ownerSeed).price,42)
 assert.equal(s.press(v,ownerSeed).step,'quote')
 assert.equal(s.press(v,ownerSeed).step,'wait')
 assert.equal(writes.length,0)
 s.tick(.4,v,ownerSeed)
 assert.equal(s.press(v,ownerSeed).step,'paid')
 assert.equal(s.state(v,ownerSeed).cash,258)
 assert.equal(v.damage,0)
 assert.deepEqual(writes,[{cash:258,damage:0,stop:'lotus'}])
 assert.equal(s.press(v,ownerSeed).step,'decline')
 s.tick(.4,v,ownerSeed)
 assert.equal(writes.length,1)
 s.arrive('roma')
 assert.deepEqual(writes[1],{cash:258,damage:0,stop:'roma'})
 const borrowed=Object.assign(new Motor(null,'car',0,0,0),serviceBay,{seated:true,damage:.65})
 s.board(borrowed)
 s.tick(.25,borrowed)
 assert.equal(borrowed.damage,.65)
 assert.equal(writes.length,2)
})
test('motion, pause, distance and changed damage expire quoted consent',()=>{
 for(const change of ['drive','pause','far','expired','damage','stale']){
   const {session:s,v}=setup()
   s.press(v,ownerSeed)
   s.tick(.47,v,ownerSeed)
   if(change==='drive'){v.speed=-2;s.tick(.02,v,ownerSeed);v.speed=0}
   if(change==='pause')s.cancel()
   if(change==='far'){v.x+=.6;s.tick(.02,v,ownerSeed);v.x-=.6}
   if(change==='expired')s.tick(8,v,ownerSeed)
   if(change==='damage')v.damage=.42
   if(change==='stale')s.tick(.02,undefined,undefined)
   assert.equal(s.press(v,ownerSeed).step,'quote',change)
   assert.equal(s.state(v,ownerSeed).cash,300)
 }
})
test('blocked tow is free and tow confirmation cannot double as a repair',()=>{
 const {session:s,v}=setup()
 Object.assign(v,{x:35.30,z:-6.1,y:0,damage:1})
 s.tick(.02,v,ownerSeed)
 assert.equal(s.press(v,ownerSeed).step,'quote')
 s.tick(.42,v,ownerSeed)
 assert.equal(s.press(v,ownerSeed,()=>false).step,'blocked')
 assert.equal(s.state(v,ownerSeed).cash,300)
 s.press(v,ownerSeed)
 s.tick(.42,v,ownerSeed)
 assert.equal(s.press(v,ownerSeed,()=>true).step,'towed')
 assert.equal(s.state(v,ownerSeed).cash,265)
 assert.equal(v.damage,1)
 assert.equal(s.press(v,ownerSeed).step,'quote')
 assert.equal(v.damage,1)
})

test('a paid tow is restorable at B1 without charging twice and expires after servicing',()=>{
 const {session:s,writes,v}=setup()
 Object.assign(v,{x:35.3,z:-6.1,y:0,damage:1})
 s.tick(.3,v,ownerSeed)
 s.press(v,ownerSeed)
 s.tick(.4,v,ownerSeed)
 assert.equal(s.press(v,ownerSeed,()=>true).paid,35)
 assert.equal(writes.at(-1).towPaid,true)
 const ledger=[]
 const save={status:'loaded',enabled:true,save(p){ledger.push({...p});return Promise.resolve({status:'saved'})}}
 const restored=new StreetSession(save,{...writes.at(-1),cash:120})
 const car=Object.assign(new Motor(null,'car',35.3,-6.10,0),{seated:true,y:0})
 restored.board(car,ownerSeed)
 assert.equal(car.damage,1)
 assert.equal(restored.state(car,ownerSeed).canTow,true)
 assert.equal(restored.state(car,ownerSeed).towFee,0)
 assert.equal(restored.press(car,ownerSeed).step,'quote')
 restored.tick(.42,car,ownerSeed)
 assert.deepEqual(restored.press(car,ownerSeed,()=>true),{step:'towed',paid:0})
 assert.equal(restored.state(car,ownerSeed).cash,120)
 assert.equal(ledger.length,0)
 assert.equal(restored.press(car,ownerSeed).step,'quote')
 restored.tick(.42,car,ownerSeed)
 assert.deepEqual(restored.press(car,ownerSeed),{step:'paid',paid:120})
 assert.deepEqual(ledger,[{cash:0,damage:0,stop:'lotus'}])
})

test('the stored B1 bodywork is restored before boarding, including after a repair',()=>{
 const {session,v}=setup()
 const damage=[]
 const parked={restoreDamage(id,amount){damage.push([id,amount]);return true}}
 assert.equal(session.restoreOwner(parked),true)
 assert.deepEqual(damage,[[ownerSeed,.25]])
 session.press(v,ownerSeed)
 session.tick(.4,v,ownerSeed)
 assert.equal(session.press(v,ownerSeed).step,'paid')
 assert.equal(session.restoreOwner(parked),true)
 assert.deepEqual(damage,[[ownerSeed,.25],[ownerSeed,0]])
})
