import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {Walker} from '../src/sim/walk.ts'
import {actor,baseHeight} from './height-fixture.mjs'

const flat=()=>0,run={forward:1,run:true}
const commands={
 restart:[run],reverse:[{forward:-1,run:true}],turn:[{right:1,run:true}],
 jump:[{jump:true}],guard:[{},{ready:true}],react:[{},{reacting:true}]
}
function sprint(hz,hold){
 const {rig,root,controls}=actor(baseHeight)
 const p=new Walker({railAhead:()=>null,move:(_,delta)=>delta},0,0)
 p.yaw=0
 rig.setLocomotion('U')
 let tick=0
 function step(input={},extra={},heading=0){
  p.step({groundResponse:'capture',...input},1/hz)
  root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw+heading
  rig.pose({time:++tick/hz,speed:p.speed,action:p.action,ground:flat,groundTravel:p.travel,
   phase:p.action==='jump'?p.phase:undefined,...extra})
  root.updateMatrixWorld(true)
 }
 step()
 for(let i=0;i<Math.round(hold*hz);i++)step(run)
 function sample(){
  const pose=['pelvis','head'].map(k=>rig.joints[k])
  return {root:root.position.clone(),body:pose.map(j=>j.getWorldPosition(new Vector3())),
   angles:pose.map(j=>j.getWorldQuaternion(new Quaternion())),
   shoes:['L','R'].map(s=>({points:controls[s].outsole(),locked:rig.motion[s].locked}))}
 }
 return {rig,p,step,sample}
}
// Independently track both the free shoe and the real skinned tread. A
// missing lock must never turn a sliding or airborne guard into a pass.
function change(prev,now,hz){
 const motion=now.root.clone().sub(prev.root)
 const body=Math.max(...now.body.map((v,i)=>v.distanceTo(prev.body[i])))*hz
 const relative=Math.max(...now.body.map((v,i)=>v.clone().sub(motion).distanceTo(prev.body[i])))*hz
 const turn=Math.max(...now.angles.map((q,i)=>q.angleTo(prev.angles[i])))*hz
 let sole=0,drift=0,low=Infinity,locked=0
 for(const [j,shoe] of now.shoes.entries()){
  const before=prev.shoes[j],held=shoe.locked&&before.locked
  if(held)locked++
  for(const [i,v] of shoe.points.entries()){
   const d=v.distanceTo(before.points[i])
   low=Math.min(low,v.y)
   if(held)drift=Math.max(drift,d)
   else sole=Math.max(sole,d*hz)
  }
 }
 return {body,relative,turn,sole,drift,locked,low}
}
for(const hz of [30,60,120]){
 test('U registers both shoes without a one-tick snap at '+hz+' Hz',t=>{
  let body=0,sole=0,locks=0
  for(const hold of [1.25,1.4,1.6,1.65]){
   const {rig,step,sample}=sprint(hz,hold)
   try{
    let prev=sample()
    for(let i=1;i<=Math.round(.7*hz);i++){
     step()
     const now=sample(),age=i/hz
     if(age>=.2){
      const d=change(prev,now,hz)
      assert.equal(rig.capture.clip,'CMUStopRun')
      assert.equal(rig.capture.influence,1)
      assert.ok(Math.abs(rig.capture.progress-age*120/112)<1e-6)
      assert.ok(d.drift<.001&&Math.abs(d.low)<.003,JSON.stringify({hold,age,...d}))
      body=Math.max(body,d.body);sole=Math.max(sole,d.sole);locks+=d.locked
     }
     prev=now
    }
   }finally{rig.dispose()}
  }
  t.diagnostic(JSON.stringify({hz,body,sole,locks}))
  assert.ok(body<3.2&&sole<4.2&&locks>hz)
 })
 test('U keeps a support when guard turns through the old stance at '+hz+' Hz',()=>{
  for(const hold of [1.4,1.6])for(const age of [.2,1/3,.45])for(const sign of [-1,1]){
   const {rig,step,sample}=sprint(hz,hold)
   try{
    for(let i=0;i<Math.round(age*hz);i++)step()
    let prev=sample()
    for(let i=1;i<=Math.ceil(hz*.4);i++){
     // DuelTurns allows .181 radians per 60 Hz tick.
     const heading=sign*Math.min(Math.PI/2,.181*60*i/hz)
     step({},sign>0?{ready:true}:{reacting:true},heading)
     const now=sample(),d=change(prev,now,hz)
     assert.equal(rig.capture.directBrake,undefined)
     assert.ok(Math.abs(d.low)<.003&&d.drift<.001&&d.sole<6.5&&d.body<5,
      JSON.stringify({hz,hold,age,sign,i,...d}))
     prev=now
    }
   }finally{rig.dispose()}
  }
 })
 test('U yields to input immediately and carries the displayed pose at '+hz+' Hz',t=>{
  for(const [kind,command] of Object.entries(commands)){
   const jumping=kind==='jump',standing=kind==='guard'||kind==='react'
   let first=0,body=0,sole=0,angle=0,locks=0
   for(const hold of [1.25,1.4,1.6])for(const age of [.2,.45,.6,112/120]){
    const {rig,p,step,sample}=sprint(hz,hold)
    try{
     for(let i=0;i<Math.round(age*hz);i++)step()
     assert.ok(rig.capture.directBrake)
     let prev=sample()
     // Check every interval, including the next stance on the reverse
     // launch. A delayed snap after the first tick is still a failure.
     const span=kind==='reverse'||standing?.35:.15
     for(let i=1;i<=Math.ceil(hz*span);i++){
      step(...command)
      assert.equal(rig.capture.directBrake,undefined)
      if(jumping)assert.equal(p.action,'jump')
      else if(standing)assert.notEqual(rig.capture.clip,'CMUStopRun')
      else{
       assert.equal(rig.capture.clip,'CMUStartRun')
       assert.ok(p.speed>0)
       if(kind!=='restart')assert.ok(Math.abs(p.yaw)>0)
      }
      const now=sample(),d=change(prev,now,hz)
      const where=()=>JSON.stringify({hz,hold,kind,age,i,...d})
      if(i===1){
       first=Math.max(first,d.relative)
       assert.ok(d.relative<3&&d.sole<7&&d.turn<12,where())
      }
      assert.ok(d.low>-.003&&(!standing||d.low<.003),where())
      if(!jumping)assert.ok(d.drift<.001,where())
      assert.ok(d.body<(standing?4.5:9)&&d.sole<(standing?6:16)&&d.turn<22,where())
      body=Math.max(body,d.body);sole=Math.max(sole,d.sole);angle=Math.max(angle,d.turn);locks+=d.locked
      prev=now
     }
    }finally{rig.dispose()}
   }
   if(standing)assert.ok(locks>hz)
   t.diagnostic(JSON.stringify({hz,kind,first,body,sole,angle,locks}))
  }
 })
}
