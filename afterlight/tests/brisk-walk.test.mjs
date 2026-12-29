import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'
import {motionLevel,motionStride,steps} from '../src/actors/cmu-blend.ts'

const ground=()=>0,sides=['L','R']
function sample(mode,hz,speed,height=1.79){
 const w=new Walker({move:(_,delta)=>delta},0,0)
 const {rig,root,controls}=actor(height),clips=new Set()
 const run=speed>2.2,previous={}
 let air=0,both=0,min=Infinity,peak=0,drift=0,held=0,count=0
 let front=-Infinity,back=Infinity
 try{
  w.yaw=0;rig.setLocomotion(mode)
  for(let i=-hz;i<5*hz;i++){
   w.step({yaw:0,forward:i<0?0:speed/(run?5.4:2.2),run,groundResponse:'capture'},1/hz)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   rig.pose({time:i/hz+1,speed:w.speed,action:w.action,groundTravel:w.travel,ground})
   if(i<1.5*hz)continue
   root.updateMatrixWorld(true)
   clips.add(rig.capture.clip);count++
   const pos=k=>rig.joints[k].getWorldPosition(new Vector3())
   const arm=pos('hand.L').z-pos('pelvis').z
   front=Math.max(front,arm);back=Math.min(back,arm)
   let touching=0
   for(const s of sides){
    const ankle=pos('foot.'+s),v=controls[s].outsole(),prev=previous[s],locked=rig.motion[s].locked
    const floor=Math.min(...v.map(p=>p.y))
    min=Math.min(min,floor)
    if(floor<.003)touching++
    if(prev){
     peak=Math.max(peak,ankle.distanceTo(prev.ankle)*hz)
     if(locked&&prev.locked){
      held++
      for(let k=0;k<v.length;k++)drift=Math.max(drift,v[k].distanceTo(prev.v[k]))
     }
    }
    previous[s]={v,ankle,locked}
   }
   if(!touching)air++
   if(touching===2)both++
  }
  return {clips:[...clips].sort(),air,both,count,min,peak,held,drift,arm:front-back,z:w.z}
 }finally{rig.dispose()}
}
for(const hz of [30,60,120]){
 test('J brisk walking transfers weight between actual trainer soles at '+hz+' Hz',t=>{
  for(const speed of [2.168115377,2.2]){
   const r=sample('J',hz,speed)
   const info=JSON.stringify({hz,speed,...r})
   t.diagnostic(info)
   assert.equal(r.air,0,info)
   assert.ok(r.both>=.015*r.count&&r.both<.12*r.count,info)
   assert.deepEqual(r.clips,['CMUBrisk1','CMUBrisk2'])
   assert.ok(r.arm>.44&&r.peak<8.5,info)
   assert.ok(r.min>=-.003&&r.held>.6*r.count&&r.drift<.001,info)
  }
 })
 test('J sprint retains real flight and fixed material points at '+hz+' Hz',t=>{
  const r=sample('J',hz,5.321737825)
  const info=JSON.stringify(r);t.diagnostic(info)
  assert.deepEqual(r.clips,['CMURun1','CMURun2'])
  assert.ok(r.air>.35*r.count&&r.air<.64*r.count&&r.both===0,info)
  assert.ok(r.min>=-.003&&r.held>.10*r.count&&r.drift<.001,info)
 })
}
test('J changes only the walking performance, never the controller path',()=>{
 const rows=['G','H','I','J'].map(mode=>sample(mode,60,2.168115377))
 for(const row of rows.slice(0,3)){
  assert.deepEqual(row.clips,['CMUJog1','CMUJog2'])
  assert.equal(row.z,rows[3].z)
 }
 assert.deepEqual(rows[3].clips,['CMUBrisk1','CMUBrisk2'])
})
test('J walk and jog meet continuously and preserve the authored sprint length',()=>{
 for(const second of [false,true]){
  const length=speed=>motionStride(second,motionLevel(speed,true),1,speed)
  for(const speed of [1.49,2.03,2.2,2.7,4.04])assert.ok(Math.abs(length(speed+.0001)-length(speed-.0001))<.001)
  for(const speed of [2.7,4.04,5.4])assert.equal(length(speed),motionStride(second,motionLevel(speed),1))
  assert.equal(steps(second,motionLevel(2.2,true),2.2).mix,1)
 }
})
