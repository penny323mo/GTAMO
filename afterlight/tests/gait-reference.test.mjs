import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {gaitReference} from '../src/actors/gait-reference.ts'

test('left heel strike carries the opposite hand forward in both gaits',()=>{
  for(const speed of [1.5,4.8]){
    const {L,R}=gaitReference(0,speed)
    assert.ok(L.shoulder.x>R.shoulder.x+.32)
    assert.ok(L.elbow.x<0&&R.elbow.x<0)
  }
})

test('all channels are periodic, mirrored between contacts and safe to reuse for a crowd',()=>{
  const near=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-10,a+' vs '+b)
  const scratch=gaitReference(0,0)
  for(const speed of [.6,1.45,2.2,2.65,3.25,5.4]){
    for(let i=-12;i<48;i++){
      const p=i/48,pose=gaitReference(p,speed),next=gaitReference(p+.5,speed)
      const loop=gaitReference(p+1,speed,undefined,scratch)
      assert.equal(loop,scratch)
      for(const part of ['spine','chest'])for(const axis of ['x','y','z'])
        near(pose[part][axis],loop[part][axis])
      for(const part of ['clavicle','shoulder','elbow','hand'])for(const axis of ['x','y','z']){
        near(pose.L[part][axis],next.R[part][axis]*(axis==='x'?1:-1))
        for(const side of ['L','R'])near(pose[side][part][axis],loop[side][part][axis])
      }
      near(pose.L.grip,-next.R.grip)
      assert.notEqual(pose.L.shoulder,pose.R.shoulder)
    }
  }
  assert.deepEqual(gaitReference(NaN,Infinity,NaN),gaitReference(0,0,0))
})

test('the same speed blends smoothly between walking and running, including the wrist',()=>{
  for(const phase of [0,.125,.25,.41,.5,.8]){
    const start=gaitReference(phase,2.45,0),finish=gaitReference(phase,2.45,1)
    let last=start
    for(let i=1;i<=64;i++){
      const now=gaitReference(phase,2.45,i/64)
      for(const part of ['clavicle','shoulder','elbow','hand'])for(const axis of ['x','y','z']){
        const a=now.L[part][axis],b=last.L[part][axis]
        assert.ok(Number.isFinite(a)&&Math.abs(a-b)<.03)
      }
      last=now
    }
    assert.deepEqual(last,finish)
  }
})

// Measure positions on the shipped skinned lead after retargeting. Local
// elbow angles alone miss the existing bend in the canonical bind pose.
const deg=180/Math.PI
for(const [action,speed] of [['walk',1.45],['walk',2.2],['run',3.25],['run',5.4]]){
  test(action+' at '+speed+' m/s transfers contact, passing and recovery to the dressed lead',t=>{
    const {root,rig}=actor(baseHeight),run=action==='run'
    t.after(()=>rig.dispose())
    const point=name=>root.getObjectByName(name).getWorldPosition(new Vector3())
    const yaw=[],flex=[],pitch=[],span=[],wrists=[],gap=[]
    for(let i=0;i<120;i++){
      rig.pose({action,speed,phase:i/120,time:0})
      root.updateMatrixWorld(true)
      const left=point('LeftArm'),right=point('RightArm')
      yaw.push(Math.atan2(right.z-left.z,left.x-right.x)*deg)
      span.push(point('RightHand').z-point('LeftHand').z)
      for(const side of ['Left','Right']){
        const elbow=point(side+'ForeArm'),wrist=point(side+'Hand')
        const humerus=elbow.clone().sub(point(side+'Arm')),forearm=wrist.clone().sub(elbow)
        pitch.push(Math.atan2(-humerus.z,-humerus.y)*deg)
        flex.push(humerus.angleTo(forearm)*deg)
        wrists.push(forearm.angleTo(point(side+'HandMiddle1').sub(wrist))*deg)
        gap.push((wrist.x-point('Hips').x)*(side==='Left'?1:-1))
      }
    }
    const mean=xs=>xs.reduce((a,b)=>a+b)/xs.length
    const within=(v,lo,hi)=>assert.ok(v>=lo&&v<=hi,v+' outside '+lo+'–'+hi)
    // Broad envelopes around aggregate measurements, allowing faster sprint.
    within(mean(flex),run?93:15,run?105:25)
    within(Math.max(...flex)-Math.min(...flex),run?16:5,run?33:14)
    within(mean(pitch),run?16:4,run?29:12)
    within(Math.max(...pitch)-Math.min(...pitch),run?55:21,run?80:35)
    within(Math.max(...yaw),run?14:7,run?23:14)
    within(Math.max(...wrists),0,run?12:9)
    assert.ok(Math.min(...gap)>(run?.07:.17))
    assert.ok(span[0]>.2&&span[60]<-.2)
    assert.ok(span[15]>0&&span[30]<0&&span[75]<0&&span[90]>0)
    assert.ok(Math.max(...span)>(run?.34:.24))
  })
}
