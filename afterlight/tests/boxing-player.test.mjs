import {test} from 'node:test'
import assert from 'node:assert/strict'
import {AnimationMixer,Quaternion,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {moves,sample} from '../src/life/encounters-pose.ts'

const boxing=['Punch_jab_left_2','Punch_cross_right_2','Punch_hook_right_2']
function sequence(t){
 const {root,rig}=actor(baseHeight),overlay=createEncounterPose(rig)
 t.after(()=>rig.dispose())
 const trace=[]
 for(let i=0;i<116;i++){
  const j=Math.floor(i/30),age=i%30
  const m=sample({name:j===3?'counter':'strike',age,yaw:0,offhand:j===1,bodyHook:j===2})
  if(j!==3)m.contact={gap:1.08,rise:0,engaged:true,yaw:0,variant:3}
  rig.pose({action:'idle',time:i/60,speed:0})
  overlay.apply(1/60,m)
  root.updateMatrixWorld(true)
  trace.push(['Spine1','Spine2','Neck','Head','LeftArm','LeftForeArm','RightArm','RightForeArm'].map(name=>
   root.getObjectByName(name).getWorldQuaternion(new Quaternion())))
 }
 return trace
}
test('the game combat overlay plays all three licensed skeletal tracks on the dressed character',t=>{
 const seen=new Map(),base=AnimationMixer.prototype.update
 t.mock.method(AnimationMixer.prototype,'update',function(dt){
  for(const a of this._actions)if(a.enabled&&a.isScheduled()&&a.getEffectiveWeight()>0){
   const c=a.getClip()
   if(!boxing.includes(c.name))continue
   const active=seen.get(c.name)??{calls:0,tracks:c.tracks.map(t=>t.name),phases:new Set()}
   active.calls++;active.phases.add(a.time)
   seen.set(c.name,active)
  }
  return base.call(this,dt)
 })
 sequence(t)
 assert.deepEqual([...seen.keys()].sort(),boxing.slice().sort())
 for(const [name,a] of seen){
  for(const joint of ['Hips','Spine2','Neck','LeftArm','LeftForeArm','RightArm','RightForeArm'])
   assert.ok(a.tracks.includes(joint+'.quaternion'),name+' missing '+joint)
  assert.ok(a.phases.size>=15,'source must play through the move')
  if(name===boxing[1])assert.ok(a.calls>=moves.strike[0]+moves.strike[1]+moves.strike[2]+moves.counter[0]+moves.counter[1])
 }
})

test('shifting the real action clock changes resolved joints for each attack, including the impact and counter',t=>{
 const reference=sequence(t)
 const update=AnimationMixer.prototype.update
 t.mock.method(AnimationMixer.prototype,'update',function(dt){
  for(const a of this._actions){
   if(!a.enabled||!a.isScheduled()||!boxing.includes(a.getClip().name))continue
   a.time=a.time<a.getClip().duration/2?a.getClip().duration*.88:0
  }
  return update.call(this,dt)
 })
 const shifted=sequence(t)
 for(const [index,move] of [...boxing,'counter'].entries()){
  const start=index*30
  const [lead,hit,out]=index===3?moves.counter:moves.strike
  function peak(age,ticks){
   let p=0
   for(let i=start+age;i<start+age+ticks;i++){
    const row=reference[i],alt=shifted[i]
    for(let j=4;j<row.length;j++)p=Math.max(p,row[j].angleTo(alt[j]))
   }
   return p
  }
  const gather=peak(1,lead-1),contact=peak(lead,hit),recovery=peak(lead+hit,out)
  t.diagnostic(JSON.stringify({move,gather,contact,recovery}))
  assert.ok(gather>.08&&recovery>.23,move+' must retain its wind-up and return')
  assert.ok(contact>.05,move+' must retain its performance through impact')
 }
})

test('the actor tracks the opponent through the straight, the body hook and the counter',t=>{
 const trace=sequence(t)
 let yaw=0,down=0,step=0
 for(const [i,row] of trace.entries()){
  const look=new Vector3(0,0,1).applyQuaternion(row[3])
  yaw=Math.max(yaw,Math.abs(Math.atan2(look.x,look.z)))
  down=Math.max(down,Math.abs(Math.asin(look.y)))
  if(i)step=Math.max(step,row[3].angleTo(trace[i-1][3]))
 }
 t.diagnostic(JSON.stringify({yaw,down,step}))
 assert.ok(yaw<.38&&down<.49,'keep the opponent in front of the eyes')
 assert.ok(step<.31,'avoid a one-frame head snap when switching attacks')
})

test('even with the wrist contact pinned, moving just the skeletal track alters the elbow at impact',t=>{
 const expected=sequence(t)
 const update=AnimationMixer.prototype.update
 t.mock.method(AnimationMixer.prototype,'update',function(dt){
  const result=update.call(this,dt)
  const root=this.getRoot()
  for(const a of this._actions){
   if(!a.isScheduled()||!boxing.includes(a.getClip().name))continue
   // Preserve every channel used for reach, time, ground contact and aim.
   // Substitute the opening rotations of just the original striking arm.
   const side=a.getClip().name===boxing[1]?'Left':'Right'
   for(const joint of ['Arm','ForeArm']){
    const key=a.getClip().tracks.find(k=>k.name===side+joint+'.quaternion')
    root.getObjectByName(side+joint).quaternion.fromArray(key.values)
   }
  }
  return result
 })
 const changed=sequence(t)
 for(const [index,tick] of [10,40,70,96].entries()){
  const shoulder=index%2===0?6:4
  let change=0
  for(let i=tick;i<tick+5;i++)change=Math.max(change,expected[i][shoulder].angleTo(changed[i][shoulder]))
  t.diagnostic(JSON.stringify({tick,change}))
  assert.ok(change>.02,'the imported elbow plane should drive the active '+tick+' arm')
 }
})

test('a missed body hook finishes the same take without snapping back to a jab',t=>{
 const clips=[]
 const update=AnimationMixer.prototype.update
 t.mock.method(AnimationMixer.prototype,'update',function(dt){
  for(const a of this._actions)if(a.isScheduled()&&boxing.includes(a.getClip().name))clips.push(a.getClip().name)
  return update.call(this,dt)
 })
 let head=0,arm=0
 for(const h of [1.55,baseHeight,1.98])for(const gap of [.68,1.08,1.37])for(const miss of [3,5,7,9]){
  const {root,rig}=actor(h),overlay=createEncounterPose(rig)
  const at=k=>root.getObjectByName(k).getWorldPosition(new Vector3())
  try{
   let before
   for(let age=0;age<30;age++){
    const m=sample({name:'strike',age,yaw:0,bodyHook:true})
    if(age<miss)m.contact={gap,rise:0,engaged:true,yaw:0,variant:3}
    rig.pose({action:'idle',time:age/60,speed:0})
    overlay.apply(1/60,m)
    if(age===miss-1)before=[at('Head'),at('LeftForeArm'),at('RightForeArm')]
    if(age===miss){
     head=Math.max(head,before[0].distanceTo(at('Head')))
     arm=Math.max(arm,before[1].distanceTo(at('LeftForeArm')),before[2].distanceTo(at('RightForeArm')))
    }
   }
  }finally{rig.dispose()}
 }
 t.diagnostic(JSON.stringify({head,arm,clips:[...new Set(clips)]}))
 assert.deepEqual([...new Set(clips)],[boxing[2]])
 assert.ok(head<.06&&arm<.09,'blend out of the original range step on a retreat')
})

test('each of the three strikes and the counter re-samples the same 52-bone pose on a second draw',t=>{
 const {root,rig}=actor(baseHeight),overlay=createEncounterPose(rig)
 t.after(()=>rig.dispose())
 const bones=[]
 root.traverse(o=>{if(o.isBone)bones.push(o)})
 assert.equal(bones.length,52)
 let peak=0,frames=0
 for(let i=0;i<116;i++){
  const j=Math.floor(i/30),age=i%30
  const p=sample({name:j===3?'counter':'strike',age,yaw:0,offhand:j===1,bodyHook:j===2})
  if(j!==3)p.contact={gap:1.08,rise:0,engaged:true,yaw:0,variant:3}
  rig.pose({action:'idle',time:i/60,speed:0})
  overlay.apply(1/60,p);root.updateMatrixWorld(true)
  const before=bones.map(b=>b.matrixWorld.clone())
  overlay.apply(0,p);root.updateMatrixWorld(true)
  for(const [j,b] of bones.entries())for(let n=0;n<16;n++)
   peak=Math.max(peak,Math.abs(before[j].elements[n]-b.matrixWorld.elements[n]))
  frames++
 }
 t.diagnostic(JSON.stringify({frames,peak}))
 assert.ok(peak<1e-8,'repainting a frozen simulation tick advanced the pose')
})
