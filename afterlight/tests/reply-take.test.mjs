import {test} from 'node:test'
import assert from 'node:assert/strict'
import {AnimationMixer,Quaternion,Vector3} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'

const clip='Punch_cross_right_2'
function response(variant,twice=false){
 const n={x:0,y:.105,z:1.15,yaw:Math.PI,id:20,variant,visible:true},p={x:0,y:.105,z:0,yaw:0}
 const a=createPerson({variant}),overlay=createNpcEncounterPose(a)
 const game=createEncounters({physics:{sight:()=>100}})
 const result=[]
 try{
  for(let i=0;i<88;i++){
   game.step(1/60,p,[n],{punch:i===0})
   const pose=game.npcPose(n.id)
   a.root.position.set(n.x,n.y,n.z);a.root.rotation.y=game.turns.other(n)??pose?.yaw??n.yaw
   a.pose({time:i/60,action:'idle',speed:0})
   overlay.apply(1/60,pose)
   if(twice&&pose?.action==='strike')overlay.apply(0,pose)
   a.root.updateMatrixWorld(true)
   if(pose?.action!=='strike')continue
   const loc=name=>a.joints[name].getWorldPosition(new Vector3())
   result.push({i,hp:game.hud.hp,stage:pose.stage,phase:pose.stagePhase,right:loc('grip.R'),
    left:loc('grip.L'),arm:loc('elbow.R'),toe:loc('foot.L'),back:loc('foot.R'),
    chest:a.joints.chest.getWorldQuaternion(new Quaternion())})
  }
 }finally{a.dispose()}
 assert.equal(result.length,50)
 assert.equal(result.find(r=>r.hp===88).i,49)
 return result
}
test('retaliation plays the licensed right cross and seeks through windup and recovery',t=>{
 const times=new Set(),update=AnimationMixer.prototype.update
 t.mock.method(AnimationMixer.prototype,'update',function(dt){
  for(const a of this._actions)if(a.isScheduled()&&a.getClip().name===clip)times.add(a.time)
  return update.call(this,dt)
 })
 const a=response(0),b=response(0,true)
 assert.ok(times.size>=30,'missing cross steps: '+times.size)
 for(const [i,r] of a.entries())for(const k of ['right','left','toe','back'])
  assert.ok(r[k].distanceTo(b[i][k])<1e-6,'repeat changed '+k+' at '+i)
})

test('changing only the imported take affects both arms and torso while the support and contact solve stay fixed',t=>{
 const update=AnimationMixer.prototype.update
 const base=response(3)
 t.mock.method(AnimationMixer.prototype,'update',function(dt){
  for(const a of this._actions)if(a.isScheduled()&&a.getClip().name===clip)a.time=0
  return update.call(this,dt)
 })
 const fixed=response(3)
 const diff=(k,i)=>k==='chest'?base[i][k].angleTo(fixed[i][k]):base[i][k].distanceTo(fixed[i][k])
 for(const stage of ['windup','recovery']){
   const peak=k=>Math.max(...base.map((r,i)=>r.stage===stage?diff(k,i):0))
   t.diagnostic(JSON.stringify({stage,right:peak('right'),arm:peak('arm'),left:peak('left'),chest:peak('chest')}))
   assert.ok(peak('right')>.08&&peak('arm')>.04&&peak('left')>.04&&peak('chest')>.1)
 }
 for(const [i,r] of base.entries()){
  assert.ok(diff('toe',i)<1e-6&&diff('back',i)<1e-6)
  if(r.stage==='active')assert.ok(diff('right',i)<1e-6)
 }
})

test('two street fighters at different phases cannot inherit the last seek',async()=>{
 const {replyTake}=await import('../src/actors/reply-take.ts')
 const {pose,moves}=await import('../src/life/encounters-pose.ts')
 const {Bone}=await import('three')
 function read(age){
  const [inTicks,active,out]=moves.reply
  const cue=pose('strike',0,age,inTicks,active,out)
  const sample=replyTake(cue)
  const chest=new Bone(),head=new Bone()
  sample.trunk(chest,head,.19)
  const fist=new Vector3(-.17,1.4,.75),guard=new Vector3(.12,1.3,.21)
  const elbow=sample.fist(fist,.12,1.35,.19,.94)
  sample.guard(guard,.19)
  return [...chest.quaternion,...head.quaternion,...fist,...guard,...(elbow??[])]
 }
 const reference=Array.from({length:50},(_,i)=>read(i))
 for(let i=0;i<50;i++){
  assert.deepEqual(read(49-i),reference[49-i])
  assert.deepEqual(read(i),reference[i])
 }
})
