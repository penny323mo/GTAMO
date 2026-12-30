import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'
import {isLocomotionMode} from '../src/actors/player-capture.ts'
import {streetProfile} from '../src/gameplay-profile.ts'

const flat=()=>0
const run={run:true,forward:1}
function replay(hz,mode,ground=flat){
 const {rig,controls,root}=actor(baseHeight)
 const walker=new Walker({railAhead:()=>null,move:(_,delta)=>delta},0,0)
 walker.yaw=0
 rig.setLocomotion(mode)
 let tick=0
 function step(input={},extra={}){
  walker.step({groundResponse:'capture',...input},1/hz)
  const p=walker
  root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw
  rig.pose({time:++tick/hz,speed:p.speed,action:p.action,ground,groundTravel:p.travel,
   phase:p.action==='jump'?p.phase:undefined,...extra})
  root.updateMatrixWorld(true)
  return [root.position.x,root.position.y,root.position.z,root.rotation.y,p.speed,p.action,p.travel.clip]
 }
 step()
 return {step,rig,controls,walker,point:k=>rig.joints[k].getWorldPosition(new Vector3())}
}

test('U is opt-in only and shares the production N travel and launch',()=>{
 assert.equal(streetProfile(new URLSearchParams(),false,true).motion,'N')
 assert.ok(isLocomotionMode('U'))
 const n=replay(60,'N'),u=replay(60,'U')
 try{
  for(let i=0;i<190;i++){
   const input=i<85?run:{}
   assert.deepEqual(u.step(input),n.step(input))
   if(i<85){
    assert.equal(u.rig.capture.clip,n.rig.capture.clip)
    for(const k of ['pelvis','head','hand.L','foot.R'])assert.ok(u.point(k).distanceTo(n.point(k))<1e-8)
   }
  }
 }finally{u.rig.dispose();n.rig.dispose()}
})

for(const hz of [30,60,120])test('U plays the complete CMU 127_20 brake on long.glb at '+hz+' Hz',t=>{
 for(const hold of [1.4,1.6]){
  const {step,rig,controls,point}=replay(hz,'U')
  try{
   for(let i=0;i<Math.round(hold*hz);i++)step(run)
   const previous={},path=[]
   let locks=0,slide=0,low=Infinity,gap=0,head=point('head'),speed=0,poseError=0
   for(let tick=1;tick<=Math.ceil(1.35*hz);tick++){
    step()
    const age=tick/hz,p=rig.capture
    if(age<=112/120+1e-6){
     assert.equal(p.clip,'CMUStopRun')
     assert.ok(Math.abs(p.progress-age*120/112)<1e-6)
     path.push(p.progress)
     if(age>=.33&&age<=.9){
      assert.equal(p.influence,1)
      for(const k of ['pelvis','chest','head','shoulder.L','elbow.R','thigh.L','knee.R']){
       const actual=rig.joints[k].getWorldQuaternion(new Quaternion())
       const delta=actual.multiply(rest[k].clone().invert())
       poseError=Math.max(poseError,delta.angleTo(p.target[k]))
      }
     }
    }
    let y=Infinity
    for(const side of ['L','R']){
     const shoe=controls[side].outsole()
     const locked=rig.motion[side].locked
     if(locked&&previous[side]){
      locks++
      for(const [j,v] of shoe.entries())slide=Math.max(slide,v.distanceTo(previous[side][j]))
     }
     previous[side]=locked?previous[side]??shoe:undefined
     for(const v of shoe)y=Math.min(y,v.y)
    }
    low=Math.min(low,y)
    if(age>.16)gap=Math.max(gap,y)
    const h=point('head')
    speed=Math.max(speed,head.distanceTo(h)*hz)
    head=h
   }
   const report={hz,hold,locks,slide,low,gap,speed,poseError,samples:path.length}
   t.diagnostic(JSON.stringify(report))
   assert.equal(rig.capture.clip,'TevyIdle')
   assert.ok(locks>.3*hz&&slide<.001&&low>-.003&&gap<.003,JSON.stringify(report))
   assert.ok(poseError<1e-4&&speed<10,JSON.stringify(report))
  }finally{rig.dispose()}
 }
})

const fixture=actor(baseHeight)
const rest=Object.fromEntries(Object.entries(fixture.rig.joints).map(([k,j])=>[k,j.getWorldQuaternion(new Quaternion())]))
fixture.rig.dispose()

test('U gives the next input, jump and combat control immediately and leaves non-flat approaches on N',()=>{
 for(const kind of ['restart','jump','guard','slope']){
  const ground=kind==='slope'?x=>.08*x:flat
  const {step,rig,walker}=replay(60,'U',ground)
  try{
   for(let i=0;i<84;i++)step(run)
   step()
   if(kind==='slope'){
    assert.equal(rig.capture.directBrake,undefined)
    continue
   }
   assert.ok(rig.capture.directBrake)
   step(kind==='restart'?run:kind==='jump'?{jump:true}:{},{ready:kind==='guard'})
   assert.equal(rig.capture.directBrake,undefined)
   if(kind==='jump')assert.equal(walker.action,'jump')
   if(kind==='restart')assert.ok(walker.speed>0)
  }finally{rig.dispose()}
 }
})
