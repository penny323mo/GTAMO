import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {Physics} from '../src/sim/physics.ts'

await Physics.init()
const wall={x:0,z:.41,width:2.2,depth:.04,height:3,base:0,yaw:0}
for(const move of ['guard','dodge'])test(move+' sees a real front wall appear and disappear during the clip',()=>{
 const physics=new Physics()
 try{
  for(const height of [1.55,baseHeight,1.98]){
   const {rig,root}=actor(height),overlay=createEncounterPose(rig),g=createEncounters({physics})
   const p={x:0,y:0,z:0,yaw:0},hands=['LeftHandMiddle1','RightHandMiddle1'].map(k=>root.getObjectByName(k))
   try{
    physics.replace([])
    for(let i=0;i<28;i++){
     if(i===3)physics.replace([wall])
     if(i===17)physics.replace([])
     g.step(1/60,p,[],{[move]:true})
     const pose=g.playerPose,blocked=i>=3&&i<17
     assert.equal(pose?.action,move)
     if(blocked)assert.ok(Math.abs(pose.obstacle-.39)<.002,'missing wall at '+i)
     else assert.equal(pose.obstacle,undefined,'stale wall at '+i)
     rig.pose({time:i/60,speed:0,action:'idle'})
     overlay.apply(1/60,pose)
     if(blocked)for(const hand of hands)
      assert.ok(hand.getWorldPosition(new Vector3()).z<.35,move+' '+height+' '+i)
     assert.equal(g.hud.impact,undefined)
    }
   }finally{rig.dispose()}
  }
 }finally{physics.dispose()}
})
test('only one three-ray sweep for the final displayed defence, none for duplicate draws or idle',()=>{
 for(const name of ['guard','dodge']){
  const casts=[],g=createEncounters({physics:{sight:(a,b)=>{casts.push([a,b]);return .39}}})
  const p={x:1,y:.24,z:2,yaw:0},input={[name]:true,yaw:Math.PI/2}
  g.step(1/60,p,[])
  g.step(1/120,p,[],input)
  assert.equal(casts.length,0)
  g.step(1/120,p,[],input)
  assert.equal(casts.length,3)
  assert.equal(g.playerPose.obstacle,.39)
  assert.ok(g.turns.hero>0&&g.turns.hero<Math.PI/2)
  const [a,b]=casts[1]
  assert.ok(Math.abs(Math.atan2(b.x-a.x,b.z-a.z)-g.turns.hero)<1e-6,'sweep must follow the drawn body through a turn')
  g.step(1/120,p,[],input)
  assert.equal(casts.length,3)
  g.step(1/30,p,[],input)
  assert.equal(casts.length,6)
  g.cancel()
  g.step(1/30,p,[])
  assert.equal(casts.length,6)
 }
})
for(const move of ['guard','dodge'])test(move+' by a wall can release, resume fighting and counter once',()=>{
 const physics=new Physics()
 try{
  const p={x:0,y:0,z:0,yaw:0},n={id:7,x:0,y:0,z:1.12,yaw:Math.PI,visible:true}
  const g=createEncounters({physics})
  physics.replace([wall])
  for(let i=0;i<12;i++)g.step(1/60,p,[n],{[move]:true})
  assert.ok(g.playerPose.obstacle<.4)
  assert.equal(g.hud.hostiles,0)
  physics.replace([])
  for(let i=0;i<24;i++)g.step(1/60,p,[n])
  assert.equal(g.playerPose,undefined)
  g.step(1/60,p,[n],{punch:true})
  assert.equal(g.playerPose.obstacle,undefined)
  for(let i=0;i<90&&g.npcPose(n.id)?.action!=='strike';i++)g.step(1/60,p,[n])
  assert.equal(g.npcPose(n.id)?.phase,0)
  for(let i=0;i<22;i++)g.step(1/60,p,[n],{[move]:i>=13})
  assert.equal(g.playerPose.action,move)
  assert.equal(g.hud.canCounter,true)
  assert.equal(g.hud.hp,100)
  for(let i=0;i<28;i++)g.step(1/60,p,[n],{counter:true})
  assert.equal(g.hud.targetHp,16)
  assert.equal(g.hud.canCounter,false)
 }finally{physics.dispose()}
})
test('a punch that interrupts guard uses only the original strike sweep',()=>{
 let casts=0
 const g=createEncounters({physics:{sight:()=>{casts++;return 100}}}),p={x:0,y:0,z:0,yaw:0}
 g.step(1/60,p,[],{guard:true})
 assert.equal(casts,3)
 g.step(1/60,p,[],{guard:true,punch:true})
 assert.equal(g.playerPose.action,'strike')
 assert.equal(casts,6)
})
