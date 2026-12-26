import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createMotionRig} from '../src/actors/index.ts'
import {Vector3} from 'three'

test('a stationary, breathing actor on a ramp does not bob the resting shoe or sample uninitialised terrain',()=>{
  const rig=createMotionRig()
  const sample=(x,z)=>.097*z-.015*x
  const yaw=-.71
  rig.root.position.set(1.25,sample(1.25,3.4),3.4)
  rig.root.rotation.y=yaw
  const anchors={}
  for(let i=0;i<120;i++){
    rig.pose({action:'idle',speed:0,time:i/30,phase:i/120,ground:sample})
    for(const side of ['L','R']){
      const p=rig.joints['foot.'+side].localToWorld(new Vector3(0,-.092,0))
      anchors[side]??=p.clone()
      assert.ok(Math.abs(p.y-sample(p.x,p.z))<.0001,'rest contact error '+(p.y-sample(p.x,p.z)))
      assert.ok(anchors[side].distanceTo(p)<.0001)
    }
  }
  rig.pose({action:'idle',time:9,speed:0,ground:()=>undefined})
  assert.ok(rig.motion.L.sole.toArray().every(Number.isFinite))
})
