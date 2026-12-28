import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createEncounters} from '../src/life/encounters.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'

function combo(t,length){
 const {rig,root}=actor(baseHeight),pose=createEncounterPose(rig)
 t.after(()=>rig.dispose())
 const g=createEncounters({physics:{sight:()=>Infinity}})
 const player={x:0,y:0,z:0,yaw:0},n={id:3,x:0,y:0,z:1.08,yaw:Math.PI,visible:true}
 const at=name=>(rig.joints[name]??root.getObjectByName(name)).getWorldPosition(new Vector3())
 const frames=[]
 for(let k=0;k<length;k++){
  g.step(1/60,player,[n],{punch:k===0||k%30===19})
  root.rotation.y=g.turns.hero??0
  rig.pose({speed:0,time:(k+24)/60,action:'idle'})
  pose.apply(1/60,g.playerPose)
  frames.push({right:at('RightHandMiddle1'),left:at('LeftHandMiddle1'),
   elbowR:at('elbow.R'),elbowL:at('elbow.L'),hip:at('pelvis'),head:at('head'),hp:g.hud.targetHp})
 }
 return frames
}

test('right jab lifts the elbow into contact and retracts to a high lead guard',t=>{
 const frames=combo(t,30),hit=frames[10],ready=frames[29]
 const flare=hit.right.x-hit.elbowR.x,drop=hit.right.y-hit.elbowR.y
 t.diagnostic(JSON.stringify({flare,drop,guard:ready.right.y}))
 assert.equal(frames[9].hp,60)
 assert.equal(hit.hp,46)
 assert.ok(flare>.102&&drop<.04,'lead forearm should swing up and out')
 assert.ok(ready.right.y>1.48&&ready.right.y>ready.left.y+.04,'recover to a staggered guard')
})

test('left cross returns under the strike line and keeps the right fist high',t=>{
 const frames=combo(t,60),hit=frames[40],ready=frames[59]
 const returnY=Math.min(...frames.slice(47,53).map(f=>f.left.y))
 const swing=Math.max(...frames.slice(32,39).map(f=>f.left.x))
 t.diagnostic(JSON.stringify({returnY,swing,lead:ready.right.y}))
 assert.equal(frames[39].hp,46)
 assert.equal(hit.hp,32)
 assert.ok(swing>.27&&returnY<hit.left.y-.065,'cross must have its own drive and low return')
 assert.ok(ready.right.y>1.48&&ready.right.y>ready.left.y+.04,'leave the lead fist up')
})

test('the third punch loads the outside foot, sweeps around the guard and comes back up',t=>{
 const frames=combo(t,90),loop=frames.slice(61,70),hit=frames[70],ready=frames[89]
 const arc=Math.min(...loop.map(f=>f.right.x)),elbow=Math.min(...loop.map(f=>f.elbowR.x))
 const shift=Math.min(...loop.map(f=>f.hip.x))
 t.diagnostic(JSON.stringify({arc,elbow,shift,guard:ready.right.y}))
 assert.equal(frames[69].hp,32)
 assert.equal(hit.hp,18)
 assert.ok(arc<-.36&&elbow<-.485&&shift<-.065,'load and sweep the outside lane')
 assert.ok(hit.right.y<1.15&&hit.left.y>1.355,'take the body while protecting the head')
 assert.ok(ready.right.y>1.48,'recover to the same high lead guard')
})

test('the planted cross and low hook drive off the rear toe and settle before the next tap',t=>{
 const {rig,root,controls}=actor(baseHeight),pose=createEncounterPose(rig)
 t.after(()=>rig.dispose())
 const game=createEncounters({physics:{sight:()=>Infinity}})
 const player={x:0,y:0,z:0,yaw:0},n={id:3,x:0,y:0,z:1.08,yaw:Math.PI,visible:true}
 const low=s=>Math.min(...controls[s].outsole().map(p=>p.y))
 const heel=()=>controls.R.contact()[0]
 let rest,highest=0
 for(let k=0;k<=89;k++){
  game.step(1/60,player,[n],{punch:k===0||k%30===19})
  rig.pose({speed:0,time:(k+24)/60,action:'idle'})
  pose.apply(1/60,game.playerPose);root.updateMatrixWorld(true)
  rest??=heel()
  const lift=heel().y-rest.y
  highest=Math.max(highest,lift)
  const rear=low('R')
  assert.ok(Math.abs(rear)<.004&&Math.abs(low('L'))<.004,'lost foot support at '+k)
  if(k===40||k===70)assert.ok(lift>.04&&lift<.086,'heel must roll forward at '+k)
  if(k===29||k===59||k===89)assert.ok(heel().distanceTo(rest)<.005,'stance was not restored at '+k)
 }
 t.diagnostic('peak rear heel lift '+highest)
})
