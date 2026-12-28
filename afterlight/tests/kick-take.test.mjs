import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {moves,sample} from '../src/life/encounters-pose.ts'

test('the front kick keeps the measured right-foot lift, high contact and distinct return path',async()=>{
 const {kickClip,kickKeys}=await import('../src/actors/kick-keys.ts')
 assert.equal(kickClip.sha256,'2a811aed679dca3df98bf4dc1cdd39ae1353aa49dd64210ab7df32ec02dd8592')
 assert.deepEqual([kickClip.first,kickClip.hit,kickClip.release,kickClip.last],[14,22,23,33])
 // Independent Z-X-Y forward kinematics on the original, zero-based 30 Hz frames.
 for(const [frame,x,y,z,knee] of [[14,-.052,.076,.135,.486],[19,-.110,.523,.440,.900],
  [22,0,1.092,.926,1.073],[23,.004,1.118,.914,1.107],[27,-.015,.571,.483,.994],[33,-.097,.112,.135,.509]]){
  const base=(frame-kickClip.first)*kickClip.width
  for(const [j,value] of [x,y,z,knee].entries())
   assert.ok(Math.abs(kickKeys[base+j]/10000-value)<.001,'source frame '+frame+' component '+j)
 }
})

test('the captured chamber is wider going out than returning, and remains reproducible after a redraw',t=>{
 const {rig,root}=actor(baseHeight)
 t.after(()=>rig.dispose())
 const overlay=createEncounterPose(rig),right=rig.joints['foot.R']
 const [lead,active,recovery]=moves.kick
 const frames=[]
 for(let i=0;i<lead+active+recovery;i++){
  const p=sample({name:'kick',age:i,yaw:0,landed:false})
  rig.pose({time:i/60,speed:0,action:'idle'})
  overlay.apply(1/60,p);root.updateMatrixWorld(true)
  const at=()=>root.worldToLocal(right.getWorldPosition(new Vector3()))
  frames.push(at())
  overlay.apply(0,p);root.updateMatrixWorld(true)
  assert.ok(at().distanceTo(frames[i])<1e-6)
 }
 const chamber=frames[10],returning=frames[31]
 t.diagnostic(JSON.stringify({chamber,returning,contact:frames[lead]}))
 assert.ok(returning.x-chamber.x>.065,'lost the lateral arc of the captured right ankle')
 assert.ok(chamber.y>.45&&returning.y>.45)
 assert.ok(frames[lead].y>.91&&frames[lead].z>.78)
})

test('a step-in carries the recorded toe roll and separate return arc through the skinned Trainers',t=>{
 const {rig,root,controls}=actor(baseHeight)
 t.after(()=>rig.dispose())
 const overlay=createEncounterPose(rig),rows=[]
 const [lead,active]=moves.kick
 for(let age=0;age<=31;age++){
  const p=sample({name:'kick',age,yaw:0,landed:false})
  p.contact={yaw:0,gap:1.75,rise:0,engaged:false}
  rig.pose({time:age/60,speed:0,action:'idle'})
  overlay.apply(1/60,p);root.updateMatrixWorld(true)
  const [heel,,toe]=controls.R.contact()
  rows.push({centre:(heel.x+toe.x)/2,roll:toe.y-heel.y})
 }
 const lateral=rows[31].centre-rows[13].centre
 const roll=rows[lead+active-1].roll-rows[lead].roll
 t.diagnostic(JSON.stringify({lateral,roll}))
 assert.ok(lateral>.075,'the shoe returned through the outbound chamber')
 assert.ok(roll>.05,'the toe stopped rolling during contact')
})
