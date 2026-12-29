import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {sample} from '../src/life/encounters-pose.ts'

const sides=['L','R'],ground=()=>0
function handoff(hz,hold,yaw,kind,delay=.06,at=.35){
 const {root,rig,controls}=actor(baseHeight),w=new Walker({move:(_,d)=>d},0,0)
 const stop=Math.round((.5+hold)*hz),cut=stop+Math.ceil(at*hz),rows=[],trace=[]
 const overlay=kind==='strike'||kind==='aimed'?createEncounterPose(rig,{strikeSource:'cmu',onStrikeSample:(_,f)=>trace.push(f)}):undefined
 rig.setLocomotion('N');w.yaw=yaw
 try{
  for(let i=0;i<=stop+.8*hz;i++){
   const ready=i>=cut,restart=kind==='restart'&&i>=cut+Math.ceil(delay*hz)
   const input=+(i>=.5*hz&&i<stop||restart)
   w.step({yaw,forward:input,groundResponse:ready&&!restart?'combat':'capture'},1/hz)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   rig.pose({time:i/hz,action:w.action,speed:w.speed,ground,groundTravel:w.travel,ready:ready&&!restart,
     reacting:ready&&kind==='aimed'})
   if(i<cut-1)continue
   if(ready&&overlay){
    overlay.apply(1/hz,sample({name:'strike',age:(i-cut)*60/hz,yaw,landed:false}))
    assert.equal(trace.length,i-cut+1,'strike take missed a sample')
   }
   root.updateMatrixWorld(true)
   assert.deepEqual(root.position.toArray(),[w.x,w.y,w.z])
   const point=k=>rig.joints[k].getWorldPosition(new Vector3())
   const shoes=sides.map(s=>({locked:rig.motion[s].planted,sole:controls[s].outsole(),knee:point('knee.'+s)}))
   rows.push({clip:rig.capture.clip,hip:point('pelvis'),shoes,restart})
  }
 }finally{rig.dispose()}
 return rows
}
for(const hz of [30,60,120])test('ready takes over B2 without skipping the stance at '+hz+' Hz',()=>{
 for(const [hold,yaw] of [[1.6,0],[1.88,1.1]]){
  const [prior,entry,...tail]=handoff(hz,hold,yaw,'ready')
  assert.equal(prior.clip,'CMUStopWalk')
  assert.equal(entry.clip,'TevyIdle')
  assert.ok(Math.abs(entry.hip.y-prior.hip.y)*hz<.3,'hip snapped at ready')
  let last=prior
  for(const row of [entry,...tail]){
   assert.ok(row.shoes.some((s,i)=>s.locked&&last.shoes[i].locked),'no shared stance')
   assert.ok(Math.abs(Math.min(...row.shoes.flatMap(s=>s.sole.map(v=>v.y))))<.003)
   for(const [i,shoe] of row.shoes.entries()){
    const before=last.shoes[i]
    assert.ok(shoe.knee.distanceTo(before.knee)*hz<3.3,'knee jumped on landing or gather')
    if(before.locked&&shoe.locked)assert.ok(shoe.sole.every((p,j)=>p.distanceTo(before.sole[j])<.001))
   }
   last=row
  }
  assert.ok(last.shoes.every(s=>s.locked))
 }
})
test('ready starts a strike immediately and a new step can interrupt its gather',()=>{
 for(const hz of [30,60,120]){
  handoff(hz,1.6,0,'strike')
  for(const delay of [.01,.06]){
   const rows=handoff(hz,1.88,1.1,'restart',delay)
   const start=rows.findIndex(r=>r.restart)
   assert.equal(rows[start].clip,'CMUStartWalk')
   for(const [i,shoe] of rows[start].shoes.entries()){
    const prev=rows[start-1].shoes[i].sole
    const points=shoe.sole.flatMap((p,j)=>p.y<.012&&prev[j].y<.012?[Math.hypot(p.x-prev[j].x,p.z-prev[j].z)]:[])
    if(points.length)assert.ok(Math.min(...points)<.001,'near-ground shoe moved on restart')
   }
  }
 }
})

test('a guard just before the second shoe lands retains the existing stance',()=>{
 for(const at of [.30,.32,.335,.35,.38,.40,.42,.45]){
  const [before,entry,...rest]=handoff(60,1.6,0,'ready',0,at)
  assert.equal(before.clip,'CMUStopWalk')
  assert.equal(entry.clip,'TevyIdle')
  assert.ok(entry.shoes.some((s,i)=>s.locked&&before.shoes[i].locked),'lost stance at '+at)
  assert.ok(entry.shoes.every((s,i)=>s.knee.distanceTo(before.shoes[i].knee)*60<3.3),'knee at '+at)
  assert.ok(rest.at(-1).shoes.every(s=>s.locked))
 }
})

test('a directed punch takes immediate control without dropping the loaded foot',()=>{
 for(const at of [.30,.32,.35])for(const hz of [30,60,120]){
  const [before,entry]=handoff(hz,1.6,0,'aimed',0,at)
  assert.equal(before.clip,'CMUStopWalk')
  assert.ok(entry.shoes.some((s,i)=>s.locked&&before.shoes[i].locked),'lost support on aimed jab')
  assert.ok(Math.abs(entry.hip.y-before.hip.y)*hz<.30,'jab hip at '+at)
  assert.ok(entry.shoes.every((s,i)=>s.knee.distanceTo(before.shoes[i].knee)*hz<3.3),'jab knee at '+at)
 }
})
