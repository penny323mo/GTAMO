import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'

const scene={move:(_,v)=>v},ground=()=>0
// Release during the reversal and ask to move again 50 ms later.
// Cases cover the last double stance, a late toe roll and the exit.
const cases=[
 [120,baseHeight,1.88,1,9],[120,baseHeight,1.32,1,14],[60,baseHeight,1.32,-1,5],
 [30,baseHeight,1.44,1,3],[60,1.55,1.73,1,5],[30,1.55,2,1,4],
 [120,1.98,1.32,-1,10],[30,1.98,1.88,-1,5]
]
for(const [hz,height,hold,direction,ticks] of cases)test('J turns out of a walk gather on the loaded shoe '+[hz,height,hold,direction,ticks].join(' '),()=>{
 const {root,rig,controls}=actor(height),w=new Walker(scene,0,0)
 w.yaw=0;rig.setLocomotion('J')
 const cut=Math.round((hold+.5)*hz),again=cut+Math.ceil(.05*hz)
 let prev,locks=0,peak=0,slip=0,lowHip=Infinity
 try{
  for(let i=0;i<cut+Math.round(.7*hz);i++){
   const down=i>=Math.round(.5*hz)&&(i<cut||i>=again)
   w.step({yaw:i>=cut-ticks?direction*Math.PI:0,forward:+down,groundResponse:'capture'},1/hz)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   rig.pose({time:i/hz,speed:w.speed,action:w.action,ground,groundTravel:w.travel})
   root.updateMatrixWorld(true)
   if(i<cut-1)continue
   if(i===again)assert.ok(w.speed>0)
   const feet=['L','R'].map(s=>({p:rig.joints['foot.'+s].getWorldPosition(new Vector3()),
    sole:controls[s].outsole(),locked:rig.motion[s].locked}))
   if(prev){
    const floor=Math.min(...feet.flatMap(f=>f.sole.map(p=>p.y)))
    assert.ok(floor>=-.003&&floor<=.003,'lost support at '+(i-cut)/hz+'s, floor '+floor)
    lowHip=Math.min(lowHip,rig.joints.pelvis.getWorldPosition(new Vector3()).y)
    for(const [k,f] of feet.entries()){
     const q=prev[k]
     peak=Math.max(peak,f.p.distanceTo(q.p)*hz)
     if(f.locked&&q.locked){
      locks++
      for(const [j,p] of f.sole.entries())slip=Math.max(slip,p.distanceTo(q.sole[j]))
     }
    }
   }
   prev=feet
  }
  assert.ok(peak<10,'ankle speed '+peak)
  assert.ok(lowHip>height*.45,'pelvis height '+lowHip)
  assert.ok(locks>0&&slip<.001,'locked outsole drift '+slip)
 }finally{rig.dispose()}
})
