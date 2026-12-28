import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Walker} from '../src/sim/walk.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {moves} from '../src/life/encounters-pose.ts'
import {actor} from './height-fixture.mjs'
import {createPerson} from '../src/actors/person.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {strikeProbe} from '../src/actors/strike-probe.ts'

const dt=1/60,id=1181122989
const resident=(x,z=-9.69)=>({id,variant:5,x,y:.105,z,yaw:-Math.PI/2,activity:'walk',visible:true})
function provoke(game,n){
 game.onHit({id:n.id,x:n.x,y:1.21,z:n.z,item:'can',kind:'can',speed:7,impulse:4.7})
}

// WebKit street run at the fixed simulation ticks, including the actual
// release and the opponent's live reply. Neither actor is moved by combat.
function replay(height,drawEvery=1){
 const scene={move:(_,v)=>v,sight:()=>Infinity}
 const g=createEncounters({physics:scene}),p=new Walker(scene,24,-10.56)
 p.place(24,-10.56,.105)
 const n=resident(27.9115),h=actor(height).rig,b=createPerson({variant:n.variant,lod:'high'})
 const swing=createEncounterPose(h),react=createNpcEncounterPose(b)
 const gap=()=>Math.hypot(p.x-n.x,p.z-n.z)
 let last=100,ready,contact
 try{
  for(let k=101;k<=158;k++){
   if(k===101)provoke(g,n)
   const yaw=Math.atan2(n.x-p.x,n.z-p.z)
   p.step({yaw:Math.PI/2,forward:k>=112&&k<148?1:0,run:true},dt)
   const pos=[p.x,p.z,n.x,n.z]
   g.step(dt,p,[n],{yaw,punch:k===148})
   assert.deepEqual([p.x,p.z,n.x,n.z],pos)
   if(k===147){
    assert.equal(g.hud.targetId,id)
    assert.equal(g.npcPose(id)?.action,'strike')
    assert.ok(Math.abs(gap()-1.47263024)<1e-6)
   }
   if(k===148){
    assert.ok(Math.abs(gap()-1.40669272)<1e-6)
    assert.equal(g.playerPose.action,'strike')
    assert.equal(g.playerPose.phase,0)
    assert.equal(g.playerPose.contact,undefined)
   }
   if(k>=148&&k<158)assert.equal(g.hud.targetHp,52)
   if(g.playerPose?.contact){ready??=k;assert.ok(gap()<=1.38)}
   if(k%drawEvery!==0&&k!==158)continue
   h.root.position.set(p.x,p.y,p.z);h.root.rotation.y=p.yaw
   h.pose({speed:p.speed,action:p.action,time:k*dt})
   h.root.rotation.y=g.turns.hero??p.yaw
   swing.apply((k-last)*dt,g.playerPose)
   b.root.position.set(n.x,n.y,n.z)
   b.root.rotation.y=g.turns.other(n)??n.yaw
   b.pose({time:k*dt+id%223*.042,speed:0,action:'idle'})
   react.apply((k-last)*dt,g.npcPose(id))
   last=k
  }
  h.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true)
  contact=strikeProbe(h,b,g.playerPose,g.npcPose(id))
  assert.ok(Math.abs(gap()-1.10104492)<1e-6)
  assert.equal(g.hud.targetHp,38,'first active tick at '+gap()+' m, surface gap '+contact.surface.gap)
  assert.equal(ready,149)
  assert.equal(g.hud.hp,100)
  assert.equal(g.hud.impact.id,id)
  assert.equal(g.hud.impact.damage,14)
  assert.equal(g.hud.impact.kind,'strike')
  assert.equal(g.playerPose.stagePhase,0)
  assert.equal(g.npcPose(id).action,'hit')
  return contact.surface.gap
 }finally{b.dispose();h.dispose()}
}
test('the WebKit running approach reaches the same opponent on the original active tick',t=>{
 assert.deepEqual(moves.strike,[10,5,15,1.38,14])
 const gap=replay(1.79)
 t.diagnostic('surface gap in metres '+gap)
 assert.ok(gap<.004)
})
test('the same braking contact is drawn across character sizes and skipped draws',t=>{
 const distances=[1.55,1.79,1.98].flatMap(h=>[1,2,3].map(skip=>replay(h,skip)))
 t.diagnostic(JSON.stringify(distances))
 assert.ok(Math.max(...distances)<.012)
})

function approach(mode,rate=60){
 let barrier=Infinity
 const g=createEncounters({physics:{sight:()=>barrier}})
 const n=resident(1.47,0),people=[n]
 const p={x:0,y:.105,z:0,speed:5.4,yaw:Math.PI/2}
 if(mode!=='neutral')provoke(g,n)
 for(let i=0;i<8;i++)g.step(dt,p,people)
 if(mode==='initial-wall')barrier=.36
 if(mode==='standing')p.speed=0
 const bystander={...resident(1.65,0),id:id+1}
 if(mode==='closer'){bystander.x=.91;people.push(bystander)}
 if(mode==='slot-reused')people[0]={...n,variant:2}
 if(mode==='slot-reused'||mode==='same-hit')provoke(g,people[0])
 const hits=[]
 for(let i=0;i<31;i++){
  const yaw=i===0&&mode==='behind'?-Math.PI/2:Math.PI/2
  if(i===1){
   barrier=mode==='transient'?.35:Infinity
   if(mode==='cancel')g.cancel()
   if(mode==='depart')people.length=0
   if(mode==='replace')people[0]={...n}
   if(mode==='bystander'){bystander.x=1;people.push(bystander)}
   if(mode==='closing-npc'||mode==='standing')n.x=1.15
   if(mode==='hidden')n.visible=false
   if(mode==='crossing')n.activity='cross'
  }
  if(i===2){
   barrier=Infinity
   if(mode==='depart')people.push(n)
   n.visible=true;n.activity='walk'
  }
  if(i===9){
   if(mode==='late-wall')barrier=.4
   if(mode==='evade')n.x=1.65
   if(mode==='upstairs')n.y+=1.4
   if(mode==='flank')n.x=-1.1
  }
  const start=mode==='late'?2:mode==='stationary'||mode==='closing-npc'?99:0
  p.x=Math.max(0,Math.min(i-start,4))*.064
  for(let j=0;j<rate/60;j++)g.step(1/rate,p,people,{punch:true,yaw})
  if(g.impactFrame&&g.hud.impact?.kind==='strike')hits.push([i,g.hud.impact.id,g.hud.impact.damage])
 }
 return hits
}
test('the second step of a real approach can connect once without moving the first active tick',()=>{
 for(const hz of [60,120]){
  assert.deepEqual(approach('enter',hz),[[10,id,14]])
  assert.deepEqual(approach('closer',hz),[[10,id+1,14]])
  assert.deepEqual(approach('bystander',hz),[[10,id,14]])
 }
})
test('a projectile on the input tick cannot transfer a buffered approach to a recycled street slot',()=>{
 for(const hz of [60,120]){
  assert.deepEqual(approach('same-hit',hz),[[10,id,14]])
  assert.deepEqual(approach('slot-reused',hz),[])
 }
})
test('the early input cannot retarget, cross cover, give extra reach or wait until the active phase',()=>{
 for(const mode of ['late','stationary','initial-wall','closing-npc','standing','behind','neutral','cancel',
  'transient','depart','replace','hidden','crossing','late-wall','evade','upstairs','flank'])
  for(const hz of [60,120])assert.deepEqual(approach(mode,hz),[],mode+' '+hz)
})
