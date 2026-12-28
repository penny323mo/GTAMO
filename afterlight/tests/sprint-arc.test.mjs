import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'

// Use the dressed rig. Hip or wrist clearance cannot detect a flared elbow.
for(const speed of [3.25,4,4.5,4.8,5.1,5.4])test('running elbows follow the source on recovery at '+speed,t=>{
 const {rig,root}=actor(baseHeight)
 t.after(()=>rig.dispose())
 const at=name=>rig.joints[name].getWorldPosition(new Vector3())
 const data=[[],[]]
 for(let i=0;i<=180;i++){
  root.position.z=speed*i/60
  rig.pose({action:'run',time:i/60,speed})
  if(i<60)continue
  for(const [n,s] of ['L','R'].entries()){
   const arm=at('elbow.'+s).sub(at('shoulder.'+s))
   const x=n?-arm.x:arm.x
   const source=rig.motion.travel.pose[10+n*12]
   const actual=Math.asin(x/arm.length())
   data[n].push({x,excess:actual-source})
  }
 }
 for(const list of data){
  const excess=Math.max(...list.map(o=>o.excess)),width=Math.max(...list.map(o=>o.x))
  t.diagnostic(JSON.stringify({speed,width,excess}))
  assert.ok(excess<.15,'only a small allowance beyond the captured elbow arc')
  assert.ok(width<.146,'upper arm has not swung out to the side')
 }
})
