import test from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {Resident} from '../src/life/traffic.ts'
import {createEncounters} from '../src/life/encounters.ts'

await Physics.init()
function resident(id,x,z=0){
 const n=new Resident({id,kind:'walk',x:-10,z,ux:1,uz:0,length:20,min:-1.8,max:1.8,score:0})
 return Object.assign(n,{x,y:0,z,yaw:-Math.PI/2})
}
function duel(t,targets=[resident(7,1.12)]){
 const physics=new Physics()
 physics.replace([])
 t.after(()=>physics.dispose())
 const hero=new Walker(physics,0,0),events=[]
 const game=createEncounters({physics,onDamage:v=>events.push(v)})
 const step=(cmd={},count=1)=>{while(count--)game.step(1/60,hero,targets,cmd)}
 return {hero,physics,game,events,step}
}
for(const [action,ticks,damage]of [['punch',10,14],['kick',17,22]]){
 test(action+' sends one wound after the contact tick, no duplicates during follow-through',t=>{
  const {step,events,game}=duel(t)
  step({[action]:true})
  step({},ticks-1)
  assert.equal(events.length,0)
  step()
  assert.equal(events.length,1)
  const hit=events[0]
  assert.equal(hit.amount,damage)
  assert.equal(hit.toHero,false)
  assert.equal(hit.id,7)
  assert.equal(hit.kind,action==='punch'?'strike':'kick')
  assert.ok(hit.dx>.99&&Math.abs(hit.dz)<.001)
  assert.ok(game.hud.impact.frames>0)
  step({},16)
  assert.equal(events.length,1)
 })
}
for(const defence of ['guard','dodge','missed']){
 test(defence+' reply attributes blood to actual health loss only',t=>{
  const {step,events,game}=duel(t)
  step({punch:true});step({},10)
  for(let i=0;i<90&&game.npcPose(7)?.action!=='strike';i++)step()
  step({},13);step({[defence]:true},9)
  if(defence==='missed'){
   assert.equal(game.hud.hp,88)
   assert.equal(events.length,2)
   assert.equal(events[1].toHero,true)
   assert.ok(events[1].dx<-.99)
   assert.equal(events[1].amount,12)
  }else{
   assert.equal(game.hud.hp,100)
   assert.equal(events.length,1)
   assert.ok(game.hud.canCounter)
   step({counter:true});step({},6)
   assert.equal(events.length,2)
   assert.equal(events[1].kind,'counter')
   assert.equal(events[1].amount,30)
  }
 })
}
test('throw contacts are not collapsed into the single retained HUD message',t=>{
 const a=resident(11,1),b=resident(12,1.5,.8)
 const {game,step,events}=duel(t,[a,b])
 const hit=n=>({id:n.id,item:'a',kind:'crate',x:n.x-.19,y:1.2,z:n.z,speed:5,impulse:12})
 game.onHit(hit(a));game.onHit(hit(b));game.onHit({...hit(a),impulse:1})
 step({},2)
 assert.deepEqual(events.map(e=>e.id).sort(),[11,12])
 assert.ok(events.every(e=>e.kind==='throw'&&e.amount===11&&e.point.y===1.2))
})
test('a whiff, a real wall and a rejected object do not produce blood',t=>{
 for(const x of [1,3]){
  const {game,step,events,physics}=duel(t,[resident(9,x)])
  if(x===1)physics.replace([{x:.54,z:0,width:.028,depth:2.6,base:0,height:3.22,yaw:0}])
  step({punch:true});step({},34)
  game.onHit({id:9,item:'c',kind:'can',x,y:1.2,z:0,speed:.5,impulse:.6})
  step({kick:true});step({},50)
  assert.equal(events.length,0)
 }
})
