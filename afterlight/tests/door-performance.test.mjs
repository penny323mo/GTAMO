import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createDoorPull,pullLocal} from '../src/actors/door-pull.ts'
import {createPerson} from '../src/actors/person.ts'
import {createDriverExit} from '../src/actors/driver-exit.ts'
import {doorRoute,doorPoint} from '../src/life/door-route.ts'

const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
const at=b=>b.getWorldPosition(new Vector3())

test('the continuous approach rounds both corners of the stopped car without cutting the bay',()=>{
  for(const yaw of [0,Math.PI/2,-2.78,2.67])for(const sign of [-1,1]){
    const car={x:29,y:.038,z:-1.45,yaw,speed:0,kind:'car'}
    const start=doorPoint(car,2.66,1.71*sign)
    const points=[start,...doorRoute(start,car,()=>true)]
    let prior,peak=0
    for(let i=1;i<points.length;i++){
      const p=points[i-1],q=points[i],heading=Math.atan2(q.x-p.x,q.z-p.z)
      if(prior!==undefined)peak=Math.max(peak,Math.abs(delta(heading,prior)))
      prior=heading
      for(let j=0;j<=20;j++){
        const x=p.x+(q.x-p.x)*j/20-car.x,z=p.z+(q.z-p.z)*j/20-car.z
        assert.ok(Math.abs(x*Math.cos(yaw)-z*Math.sin(yaw))>1.26||Math.abs(x*Math.sin(yaw)+z*Math.cos(yaw))>2.58)
      }
    }
    assert.ok(peak<.65,'abrupt corner '+peak)
    assert.deepEqual(points.at(-1),doorPoint(car,-1.48,-.285))
  }
})

test('the 99-tick action changes grips without an elbow snap, with both palms attached during extraction',t=>{
  for(const h of [1.55,baseHeight,1.98]){
    const {rig:a}=actor(h),d=createPerson({variant:2}),exit=createDriverExit(d),overlay=createDoorPull(a)
    t.after(()=>{a.dispose();d.dispose()})
    let prev={},wrist=0,elbow=0,reach=0
    for(let frame=0;frame<=99;frame++){
      const u=frame/99,p=pullLocal(u)
      a.root.position.set(p.x,0,p.z);a.root.rotation.y=p.yaw
      a.pose({action:'idle',time:frame/60,speed:0})
      exit.apply(u);overlay.apply(u,d)
      for(const s of ['L','R']){
        const hand=at(a.root.getObjectByName((s==='R'?'Right':'Left')+'HandMiddle1'))
        const joint=at(a.joints['elbow.'+s])
        if(frame){
          wrist=Math.max(wrist,hand.distanceTo(prev[s].hand))
          elbow=Math.max(elbow,joint.distanceTo(prev[s].joint))
        }
        if(u>=.25&&u<=.57)reach=Math.max(reach,hand.distanceTo(at(d.joints[s==='R'?'shoulder.R':'elbow.R'])))
        prev[s]={hand,joint}
      }
    }
    t.diagnostic(JSON.stringify({h,wrist,elbow,reach}))
    assert.ok(elbow<.135&&wrist<.142&&reach<.09)
  }
})
