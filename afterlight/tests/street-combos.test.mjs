import test from 'node:test'
import assert from 'node:assert/strict'
import {createEncounters} from '../src/life/encounters.ts'

const dt=1/60
function arena(){
 const hero={x:0,y:0,z:0,yaw:0},npc={id:91,x:.05,y:0,z:1.14,yaw:Math.PI,visible:true,activity:'walk'}
 const game=createEncounters({physics:{sight:()=>Infinity}})
 function step(ticks,keys={}){
  for(let i=0;i<ticks;i++)game.step(dt,hero,[npc],keys)
 }
 return {game,step,npc}
}
test('a deliberate press on recovery chains the other hand once, without a conversation or repeat from holding',()=>{
 const {game,step}=arena()
 step(1,{punch:true});step(10)
 assert.equal(game.hud.targetHp,46)
 assert.equal(game.hud.impact?.kind,'strike')
 assert.equal(game.hud.impact?.damage,14)
 step(8);step(1,{punch:true})
 step(11,{punch:true})
 assert.equal(game.playerPose?.action,'strike')
 assert.equal(game.playerPose?.offhand,true)
 step(10,{punch:true})
 assert.equal(game.hud.targetHp,32)
 assert.equal(game.hud.impact?.chain,2)
 step(25,{punch:true})
 assert.equal(game.playerPose,undefined)
 assert.equal(game.hud.targetHp,32)
})
test('buffer cancellation, a missed contact and an early tap cannot fabricate follow ups',()=>{
 for(const mode of ['early','cancel','miss']){
  const {game,step,npc}=arena()
  step(1,{punch:true});step(2)
  if(mode==='miss')npc.z=4
  if(mode==='early')step(1,{kick:true})
  step(16)
  if(mode!=='early')step(1,{kick:true})
  if(mode==='cancel')game.cancel()
  step(15)
  assert.equal(game.playerPose,undefined,mode)
  if(mode!=='early')assert.equal(game.hud.impact,undefined)
 }
})
test('knockdown keeps a visible target through the fall, rests, then recovers and rejoins the route',()=>{
 const {game,step,npc}=arena()
 for(let i=0;i<3;i++){step(1,{kick:true});step(i===2?17:42)}
 assert.equal(game.hud.impact?.down,true)
 assert.equal(game.hud.impact?.damage,16)
 assert.equal(game.hud.hostiles,0)
 step(36)
 assert.equal(game.hud.targetHp,0)
 assert.equal(game.hud.targetId,npc.id)
 step(67);assert.equal(game.npcPose(npc.id).stage,'active')
 step(10);assert.equal(game.npcPose(npc.id).stage,'recovery')
 step(57);assert.equal(game.npcPose(npc.id),undefined)
 assert.equal(game.hud.targetId,undefined)
})
test('projectile impact shows the correct target and damage then expires before a new approach',()=>{
 const {game,step,npc}=arena()
 npc.z=6
 game.onHit({id:npc.id,x:npc.x,y:1.22,z:npc.z,item:'crate-1',kind:'crate',speed:7,impulse:80})
 step(1)
 assert.equal(game.hud.impact?.kind,'throw')
 assert.equal(game.hud.impact?.damage,28)
 assert.equal(game.hud.targetHp,32)
 assert.equal(game.hud.hostiles,0)
 step(55)
 assert.equal(game.hud.impact,undefined)
 assert.equal(game.hud.targetId,undefined)
})
