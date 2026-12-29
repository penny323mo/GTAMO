import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'

const ground=()=>0
const keys=['hand.L','hand.R','foot.L','foot.R','pelvis']
function consecutive(t,hz,delay,mode='N',height=baseHeight,run=true){
 const {rig,root,controls}=actor(height)
 t.after(()=>rig.dispose())
 rig.setLocomotion(mode)
 const w=new Walker({railAhead:()=>null,move:(_,d)=>d},0,0)
 w.yaw=0
 let last,contact,lift,landings=0
 const rows=[]
 const sample=()=>keys.map(k=>rig.joints[k].getWorldPosition(new Vector3()).sub(root.position).divideScalar(root.scale.y))
 for(let i=-hz;i<hz*2;i++){
  const jump=i===0||i===contact+delay
  w.step({forward:1,run,jump,groundResponse:'capture',yaw:0},1/hz)
  root.position.set(w.x,w.y,w.z)
  const air=w.action==='jump'
  const state={time:2+i/hz,action:w.action,speed:w.speed,ground,phase:air?w.phase:undefined,groundTravel:w.travel}
  rig.pose(state)
  root.updateMatrixWorld(true)
  const pose=sample()
  const girdle=['ribs','clavicle.L','clavicle.R'].map(k=>rig.joints[k].getWorldQuaternion(new Quaternion()))
  if(last?.air&&!air){
   landings++
   assert.equal(rig.capture.clip,'B18')
   assert.ok(Math.abs(Math.min(...controls.L.outsole().map(p=>p.y)))<.003,'heel missed ground')
   if(!contact)contact=i
  }
  if(jump&&i>0){
   lift=i
   assert.ok(!last.air&&air&&w.y>0,'take off on the requested tick')
  }
  if(lift&&i-lift<.2*hz){
   const v=pose.map((p,j)=>p.distanceTo(last.pose[j])*hz)
   const sole=Math.min(...controls.L.outsole().concat(controls.R.outsole()).map(p=>p.y))
   const turn=Math.max(...girdle.map((q,j)=>q.angleTo(last.girdle[j])))*hz
   rows.push({v,sole,turn})
   rig.pose(state)
   assert.ok(sample().every((p,j)=>p.distanceTo(pose[j])<1e-6),'a repeated draw must not spend the transition')
   assert.deepEqual(root.position.toArray(),[w.x,w.y,w.z])
  }
  last={pose,air,girdle}
 }
 assert.equal(landings,2)
 assert.equal(lift,contact+delay)
 return {turn:rows[0].turn,entry:rows[0].v,peak:keys.map((_,i)=>Math.max(...rows.map(r=>r.v[i]))),sole:Math.min(...rows.map(r=>r.sole))}
}
for(const hz of [30,60,120])for(const ticks of [1,2,3,6]){
 test('sprint re-jump after '+ticks+' grounded ticks at '+hz+' Hz',t=>{
  const {entry,peak,sole,turn}=consecutive(t,hz,ticks)
  t.diagnostic(JSON.stringify({entry,peak,sole,turn},(_,v)=>typeof v==='number'?+v.toFixed(4):v))
  assert.ok(Math.max(...entry.slice(0,2))<7.2,'wrist snapped when interrupting the landing')
  assert.ok(Math.max(...entry.slice(2,4))<8,'ankle snapped when interrupting the landing')
  assert.ok(entry[4]<2.5,'released the loaded pelvis in one tick')
  assert.ok(Math.max(...peak.slice(0,2))<13&&Math.max(...peak.slice(2,4))<14,'pop during ascent')
  assert.ok(turn<5,'shoulder girdle snapped when interrupting the landing')
  assert.ok(sole>-.003,'shoe went underground')
 })
}
