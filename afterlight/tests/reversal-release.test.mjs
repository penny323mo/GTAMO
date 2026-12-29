import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'

const ground=()=>0,scene={move:(_,d)=>d}
function release(hz,run,hold,direction,ticks,restart=false){
 const {root,rig,controls}=actor(baseHeight)
 const w=new Walker(scene,0,0),route=new Walker(scene,0,0)
 w.yaw=route.yaw=0
 rig.setLocomotion('J')
 const cut=Math.round((hold+.5)*hz),again=restart?cut+Math.ceil(.05*hz):Infinity
 let prev,peak=0,hipRate=0,gap=0,low=0,slide=0,locks=0,request,entry,rest=0
 try{
  for(let i=0;i<Math.min(cut+Math.ceil(.65*hz),again+1);i++){
   const pressed=i>=Math.round(.5*hz)&&(i<cut||i>=again)
   const input={forward:+pressed,yaw:i>=cut-ticks?direction*Math.PI:0,run,groundResponse:'capture'}
   w.step(input,1/hz);route.step(input,1/hz)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   rig.pose({time:i/hz,speed:w.speed,action:w.action,ground,groundTravel:w.travel})
   root.updateMatrixWorld(true)
   if(i<cut-1)continue
   assert.deepEqual([root.position.x,root.position.z,root.rotation.y,w.speed],[route.x,route.z,route.yaw,route.speed])
   if(i===cut-1)entry=rig.capture.clip
   if(i===cut)request=w.travel.clip
   if(i===again){
    assert.ok(w.speed>0)
    assert.equal(rig.capture.clip,run?'CMUStartRun':'CMUStartWalk')
    break
   }
   const y=rig.joints.pelvis.getWorldPosition(new Vector3()).y
   const feet=['L','R'].map(s=>({p:rig.joints['foot.'+s].getWorldPosition(new Vector3()),
    sole:controls[s].outsole(),lock:rig.motion[s].locked}))
   if(prev){
    const floor=Math.min(...feet.flatMap(f=>f.sole.map(p=>p.y)))
    low=Math.min(low,floor)
    if(w.speed<.01)gap=Math.max(gap,floor)
    hipRate=Math.max(hipRate,Math.abs(y-prev.y)*hz)
    for(const [k,f] of feet.entries()){
     const q=prev.feet[k]
     peak=Math.max(peak,f.p.distanceTo(q.p)*hz)
     if(f.lock&&q.lock){
      locks++
      for(const [j,p] of f.sole.entries())slide=Math.max(slide,p.distanceTo(q.sole[j]))
     }
    }
   }
   prev={y,feet}
   rest=Math.max(...feet.map(f=>Math.hypot(f.p.x-w.x,f.p.z-w.z)))
  }
  return {hz,run,hold,direction,ticks,entry,request,peak,hipRate,gap,low,slide,locks,rest}
 }finally{rig.dispose()}
}
for(const hz of [30,60,120])test('J carries the loaded reversal into idle without a missing brake clip at '+hz+' Hz',t=>{
 const rows=[]
 for(const run of [false,true])for(const hold of [1.32,1.44,1.6,1.73,1.88,2])for(const direction of [-1,1]){
  rows.push(release(hz,run,hold,direction,Math.round((run?.15:.12)*hz)))
 }
 for(const r of rows){
  const info=JSON.stringify(r)
  assert.equal(r.entry,r.run?'C16':'B15',info)
  assert.ok(r.peak<10&&r.hipRate<3,info)
  assert.ok(r.gap<.003&&r.low>-.003&&r.slide<.001&&r.locks>3&&r.rest<.24,info)
 }
 assert.ok(rows.some(r=>!r.request))
 t.diagnostic(JSON.stringify({cases:rows.length,peak:Math.max(...rows.map(r=>r.peak))}))
})
test('a short walk brake after a pivot keeps a patch when the incoming shoe crosses the hip',()=>{
 for(const args of [[60,false,1.88,-1,10],[60,true,1.88,1,6],[120,true,1.32,1,9],[120,false,1.73,1,21]]){
  const r=release(...args)
  assert.equal(r.request,'B2')
  assert.ok(r.gap<.003&&r.low>-.003&&r.slide<.001&&r.peak<9,JSON.stringify(r))
 }
})
test('new input takes the first sample of an interrupted reversal gather',()=>{
 for(const hz of [30,60,120])for(const direction of [-1,1])release(hz,true,1.44,direction,Math.round(.15*hz),true)
})
