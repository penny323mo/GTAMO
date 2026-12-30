import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Walker} from '../src/sim/walk.ts'
import {actor,baseHeight} from './height-fixture.mjs'

const ground=()=>0
function land(hz,hold,mode='W'){
 const {rig,root,controls}=actor(baseHeight)
 const w=new Walker({move:(_,d)=>d,railAhead:()=>null},0,0)
 w.yaw=0
 const dt=1/hz,steps=Math.round(hold*hz)
 let tick=0
 rig.setLocomotion(mode)
 function draw(held){
  w.step({forward:+held,run:held,groundResponse:'capture',strideBrake:true,bodyGround:ground},dt)
  root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
  rig.pose({time:++tick*dt,speed:w.speed,action:w.action,ground,groundTravel:w.travel})
  root.updateMatrixWorld(true)
 }
 try{
  for(let k=0;k<Math.round(.5*hz);k++)draw(false)
  for(let k=0;k<steps;k++)draw(true)
  const pos=s=>rig.joints['foot.'+s].getWorldPosition(new Vector3())
  const s=pos('L').z<pos('R').z?'L':'R'
  const other=s==='L'?'R':'L'
  let past=pos(other),leadPeak=0,prior=pos(s),peak=0,pull=0,front=-Infinity
  for(let k=1;k*dt<=.22;k++){
   draw(false)
   assert.equal(rig.capture.clip,'CMUBrake143')
   const p=pos(s),first=pos(other)
   for(const side of ['L','R']){
    const foot=rig.motion[side]
    assert.ok(Number.isFinite(foot.previousLift+foot.ankle.length()))
   }
   leadPeak=Math.max(leadPeak,past.distanceTo(first)*hz)
   past=first
   peak=Math.max(peak,prior.distanceTo(p)*hz)
   if(Math.min(...controls[s].outsole().map(v=>v.y))<=.03){
    front=Math.max(front,p.z)
    pull=Math.max(pull,front-p.z)
   }
   prior=p
  }
  return {hz,hold,s,leadPeak,peak,pull}
 }finally{rig.dispose()}
}
for(const hz of [30,60,120])test('sprint release at '+hz+' Hz brings the trailing shoe forward once, without snapping back',()=>{
 const rows=[1.33,1.4,1.6,1.23333,1.53333,1.85].map(hold=>land(hz,hold))
 assert.equal(new Set(rows.map(r=>r.s)).size,2)
 for(const row of rows){
  assert.ok(row.leadPeak<12,JSON.stringify(row))
  assert.ok(row.peak<12,JSON.stringify(row))
  assert.ok(row.pull<.05,JSON.stringify(row))
 }
})

test('the production gait and the isolated stop route use the same catch when admitted',()=>{
 for(const hold of [1.23333,1.4,1.6])assert.deepEqual(land(60,hold,'N'),land(60,hold))
})
