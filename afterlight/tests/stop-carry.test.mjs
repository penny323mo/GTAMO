import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'

function brake(hz,hold,yaw,restart=Infinity,cancel){
 const {rig,root,controls}=actor(baseHeight),w=new Walker({move:(_,d)=>d},0,0)
 const stop=Math.round((.5+hold)*hz),ground=()=>0
 const forward=new Vector3(Math.sin(yaw),0,Math.cos(yaw)),rows=[]
 w.yaw=yaw
 rig.setLocomotion('N')
 try{
  for(let i=0;i<=stop+.8*hz;i++){
   const t=(i-stop)/hz,held=i>=Math.round(.5*hz)&&(t<0||t>=restart)
   w.step({yaw,forward:+held,groundResponse:'capture'},1/hz)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   const cut=t>=.35?cancel:undefined
   rig.pose({time:i/hz,speed:w.speed,action:w.action,ground,groundTravel:cut==='lost'?undefined:w.travel,
    ready:cut==='ready',reacting:cut==='reacting'})
   if(t<0)continue
   root.updateMatrixWorld(true)
   assert.deepEqual(root.position.toArray(),[w.x,w.y,w.z])
   const along=key=>rig.joints[key].getWorldPosition(new Vector3()).sub(root.position).dot(forward)
   const feet=['L','R'].map(s=>({locked:rig.motion[s].planted,sole:controls[s].outsole()}))
   rows.push({t,x:w.x,z:w.z,v:w.speed,clip:rig.capture.clip,hip:along('pelvis'),head:along('head'),feet})
  }
 }finally{rig.dispose()}
 return rows
}

for(const hz of [30,60,120])test('the walking brake carries the hips over either planted shoe after Walker stops at '+hz+' Hz',()=>{
 for(const [hold,yaw,lead] of [[1.60,0,0],[1.88,1.1,1]]){
  const rows=brake(hz,hold,yaw).filter(r=>r.v===0)
  const first=rows[0],end=rows.at(-1)
  const transfer=rows.filter(r=>r.t>=.2&&r.t<=.32)
  assert.ok(transfer.length&&transfer.every(r=>r.clip==='CMUStopWalk'&&r.feet[lead].locked))
  for(const [i,r] of rows.entries()){
   assert.deepEqual([r.x,r.z],[first.x,first.z])
   const floor=Math.min(...r.feet.flatMap(f=>f.sole.map(v=>v.y)))
   assert.ok(Math.abs(floor)<.003,'stance must meet the road')
   for(const [s,f] of r.feet.entries()){
    const last=rows[i-1]?.feet[s]
    if(f.locked&&last?.locked)assert.ok(f.sole.every((p,j)=>p.distanceTo(last.sole[j])<.001))
   }
  }
  const peak=rows.reduce((a,b)=>a.hip>b.hip?a:b)
  assert.ok(peak.hip-first.hip>.03&&peak.hip<.055,'pelvis loses its forward weight transfer')
  assert.ok(Math.max(...rows.map(r=>r.head))-first.head>.025,'upper body stops with the thumb')
  assert.ok(peak.t>.25&&peak.t<.45)
  assert.ok(end.feet.every(f=>f.locked)&&end.clip==='TevyIdle'&&Math.abs(end.hip)<.002)
 }
})

test('a fresh step interrupts the walking brake on the first input sample',()=>{
 const r=brake(60,1.60,0,.25).find(r=>r.t>=.25)
 assert.ok(r.v>0)
 assert.equal(r.clip,'CMUStartWalk')
})

test('combat ownership can cancel a stop without snapping the pelvis backwards',()=>{
 for(const cut of ['ready','reacting','lost'])for(const hz of [30,60,120]){
  const rows=brake(hz,1.6,1.1,Infinity,cut)
  const start=rows.findIndex(r=>r.t>=.35)
  assert.equal(rows[start].clip,'TevyIdle')
  assert.ok(rows[start-1].hip>.025)
  for(let i=start;i<rows.length;i++){
   assert.ok(Math.abs(rows[i].hip-rows[i-1].hip)*hz<.55,'hip jumped after '+cut+' at '+hz+' Hz')
  }
  assert.ok(Math.abs(rows.at(-1).hip)<.002)
 }
})
