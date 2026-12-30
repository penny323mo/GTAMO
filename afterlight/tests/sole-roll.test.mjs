import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'

const degrees=180/Math.PI
const pitch=q=>-Math.asin(new Vector3(0,0,1).applyQuaternion(q).y)*degrees
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
const ground=()=>0

// Derive the input leg from bind vectors and the capture, and observe the
// output on the final dressed skeleton. Keep vertex indices through the step.
function sample(mode,speed,hz,height=baseHeight){
 const {rig,root,controls}=actor(height)
 const point=k=>rig.joints[k].getWorldPosition(new Vector3())
 const rotation=k=>rig.joints[k].getWorldQuaternion(new Quaternion())
 const legs=['L','R'].map(side=>{
  const [thigh,knee,foot,toes]=['thigh','knee','foot','toes'].map(k=>k+'.'+side)
  return {side,thigh,knee,foot,toes,rest:rotation(foot).invert(),front:rotation(toes).invert(),
   femur:point(knee).sub(point(thigh)),tibia:point(foot).sub(point(knee))}
 })
 const clips=new Set(),error=[],bend=[],roll=[],flex=[],heel=[],stance=[]
 let minimum=Infinity,slip=0,loaded=0,held=0,air=0,both=0,ticks=0,release=0,peak=0
 try{
  rig.setLocomotion(mode)
  for(let i=0;i<4*hz;i++){
   root.position.z=speed*i/hz
   rig.pose({time:i/hz,action:speed>2.2?'run':'walk',speed,ground})
   if(i<hz)continue
   ticks++
   root.updateMatrixWorld(true)
   const {target,clip,contact}=rig.capture
   clips.add(clip)
   let touching=0
   for(const leg of legs){
    const {side,thigh,knee,foot,toes,prev}=leg
    const ankle=point(foot),sole=controls[side].outsole()
    let low=0
    for(let k=1;k<sole.length;k++)if(sole[k].y<sole[low].y)low=k
    minimum=Math.min(minimum,sole[low].y)
    if(sole[low].y<.003)touching++
    const load=contact[side]===1
    if(prev){
     const v=ankle.distanceTo(prev.ankle)*hz
     peak=Math.max(peak,v)
     if(prev.load&&!load)release=Math.max(release,v)
     if(prev.load&&load){
      held++
      // The load migrates along the tread. Compare the same material
      // point on both ticks, never the ankle or successive minima.
      const p=sole[low],q=prev.sole[low]
      slip=Math.max(slip,Math.hypot(p.x-q.x,p.z-q.z))
     }
    }
    leg.prev={load,ankle,sole}
    if(!load)continue
    loaded++
    stance.push(sole[low].y)
    const upper=leg.femur.clone().applyQuaternion(target[thigh])
    const lower=leg.tibia.clone().applyQuaternion(target[knee])
    const fk=upper.clone().add(lower).add(point(thigh))
    error.push(ankle.distanceTo(fk)/root.scale.y)
    const angle=point(knee).sub(point(thigh)).angleTo(ankle.clone().sub(point(knee)))
    bend.push(Math.abs(upper.angleTo(lower)-angle)*degrees)
    const footPitch=pitch(rotation(foot).multiply(leg.rest))
    const toePitch=pitch(rotation(toes).multiply(leg.front))
    roll.push(Math.abs(footPitch-pitch(target[foot])))
    const progress=rig.motion[side].phase/rig.motion[side].stance
    if(progress>.65&&progress<.93){
     flex.push(footPitch-toePitch)
     heel.push(ankle.y/root.scale.y)
    }
   }
   if(!touching)air++
   if(touching===2)both++
  }
  return {clips:[...clips].sort(),error:mean(error),bend:mean(bend),pitch:mean(roll),flex:mean(flex),
   heel:mean(heel),minimum,slip,loaded,held,air:air/ticks,both:both/ticks,gap:Math.max(...stance),peak,release}
 }finally{rig.dispose()}
}
for(const speed of [2.2,5.4])for(const hz of [30,60,120]){
 test('Q keeps the captured leg and rolls on long.glb at '+speed+' m/s, '+hz+' Hz',t=>{
  const n=sample('N',speed,hz),q=sample('Q',speed,hz)
  const walk=speed===2.2
  t.diagnostic(JSON.stringify({n,q},(_,x)=>typeof x==='number'?+x.toFixed(5):x))
  assert.deepEqual(q.clips,walk?['CMUBrisk1','CMUBrisk2']:['CMUSprintR1','CMUSprintR2'])
  assert.equal(q.loaded,n.loaded)
  assert.ok(q.held>hz,'no continuous support')
  assert.ok(q.error<n.error*.65,'excess ankle correction')
  assert.ok(q.bend<n.bend*.8,'lost the measured knee bend')
  assert.ok(q.pitch<n.pitch*.5,'heel roll flattened')
  assert.ok(q.flex>6&&q.heel>.112,'heel never lifted over the forefoot')
  assert.ok(q.minimum>-.002&&q.gap<.002,'floating or penetrating outsole')
  assert.ok(q.slip<.001,'loaded tread slipped')
  assert.ok(q.release<8&&q.peak<(walk?8.5:14),'discontinuous release')
  assert.ok(walk?q.air===0&&q.both>.015&&q.both<.12:q.air>.35&&q.air<.64&&q.both===0)
 })
}

for(const height of [1.55,1.98]){
 test('Q retains the rolling double support at 30 Hz, '+height+' m',t=>{
  const n=sample('N',2.2,30,height),q=sample('Q',2.2,30,height)
  t.diagnostic(JSON.stringify({height,n:n.loaded,q:q.loaded,slip:q.slip}))
  assert.equal(q.loaded,n.loaded)
  assert.ok(q.both>.015&&q.air===0&&q.slip<.001)
 })
}

function streetStep(mode,hz,initialRun){
 const {rig,root,controls}=actor(baseHeight)
 const walker=new Walker({move:(_,delta)=>delta},0,0)
 walker.yaw=0
 rig.setLocomotion(mode)
 const prev={},clips=new Set()
 let slip=0,toeRate=0,ankleRate=0,contacts=0
 try{
  for(let i=-hz;i<hz*6;i++){
   const t=i/hz,run=(t<4)===initialRun
   walker.step({yaw:0,forward:t<0||t>5?0:1,run,groundResponse:'capture'},1/hz)
   root.position.set(walker.x,walker.y,walker.z);root.rotation.y=walker.yaw
   rig.pose({time:1+t,action:walker.action,speed:walker.speed,ground,groundTravel:walker.travel})
   root.updateMatrixWorld(true)
   clips.add(rig.capture.clip)
   for(const side of ['L','R']){
    const foot=rig.joints['foot.'+side].getWorldQuaternion(new Quaternion())
    const toe=rig.joints['toes.'+side].getWorldQuaternion(new Quaternion())
    const loaded=rig.capture.contact[side]===1
    const points=loaded?controls[side].outsole():undefined
    const p=prev[side]
    if(p){
     toeRate=Math.max(toeRate,p.toe.angleTo(toe)*hz)
     ankleRate=Math.max(ankleRate,p.foot.angleTo(foot)*hz)
     if(p.points&&points){
      contacts++
      let j=0
      for(let k=1;k<points.length;k++)if(points[k].y<points[j].y)j=k
      slip=Math.max(slip,Math.hypot(points[j].x-p.points[j].x,points[j].z-p.points[j].z))
     }
    }
    prev[side]={foot,toe,points}
   }
  }
  return {toeRate,ankleRate,slip,contacts,clips:[...clips]}
 }finally{rig.dispose()}
}

for(const hz of [30,60,120])for(const sprint of [false,true]){
 test('loaded tread and finite toe release across '+(sprint?'sprint to walk':'walk to sprint')+' and stop at '+hz+' Hz',t=>{
  const s=streetStep('S',hz,sprint)
  t.diagnostic(JSON.stringify(s))
  assert.ok(s.clips.includes(sprint?'C4':'C5')&&s.clips.includes(sprint?'CMUStopWalk':'CMUStopRun'))
  assert.ok(s.contacts>hz*2)
  assert.ok(s.toeRate<=18.001&&s.ankleRate<=18.001)
  assert.ok(s.slip<.001)
 })
}
