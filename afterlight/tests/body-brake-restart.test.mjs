import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Walker} from '../src/sim/walk.ts'
import {actor,baseHeight} from './height-fixture.mjs'

const run={forward:1,run:true},ground=()=>0
const scene={railAhead:()=>null,isClear:()=>true,move:(_,d)=>d}
function trial(hz,hold,age,yaw){
 const {rig,root,controls}=actor(baseHeight)
 const p=new Walker(scene,0,0),reference=new Walker(scene,0,0)
 p.yaw=reference.yaw=yaw
 rig.setLocomotion('V')
 let tick=0
 function step(input={}){
  const command={groundResponse:'capture',bodyTravel:true,bodyGround:ground,yaw,...input}
  p.step(command,1/hz)
  reference.step(command,1/hz)
  root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw
  rig.pose({time:++tick/hz,speed:p.speed,action:p.action,ground,groundTravel:p.travel})
  root.updateMatrixWorld(true)
 }
 const sample=()=>({
  body:['pelvis','head','knee.L','knee.R'].map(k=>rig.joints[k].getWorldPosition(new Vector3())),
  feet:['L','R'].map(s=>({points:controls[s].outsole(),lock:rig.motion[s].locked}))
 })
 try{
  step()
  for(let i=0;i<Math.round(hz*hold);i++)step(run)
  for(let i=0;i<Math.ceil(age*hz-1e-6);i++)step()
  assert.ok(rig.capture.directBrake&&p.travel.bodyBraking)
  let prev=sample(),body=0,knee=0,sole=0,drift=0,locks=0
  const speed=p.speed
  for(let i=1;i<=Math.ceil(.35*hz);i++){
   step(run)
   assert.equal(p.travel.bodyBraking,false)
   assert.equal(rig.capture.directBrake,undefined)
   if(i===1){
    assert.equal(p.travel.clip,'C5')
    assert.ok(p.speed>=speed)
   }
   assert.deepEqual([p.x,p.z,p.speed,p.yaw,p.travel.clip,p.travel.phase],
    [reference.x,reference.z,reference.speed,reference.yaw,reference.travel.clip,reference.travel.phase])
   const now=sample(),delta=now.body.map((v,k)=>v.distanceTo(prev.body[k])*hz)
   body=Math.max(body,delta[0],delta[1]);knee=Math.max(knee,delta[2],delta[3])
   let low=Infinity
   for(const [j,f] of now.feet.entries()){
    const last=prev.feet[j]
    if(f.lock&&last.lock)locks++
    for(const [k,v] of f.points.entries()){
     const d=v.distanceTo(last.points[k])
     low=Math.min(low,v.y)
     if(f.lock&&last.lock)drift=Math.max(drift,d)
     else sole=Math.max(sole,d*hz)
    }
   }
   const info=()=>JSON.stringify({hz,hold,age,yaw,i,body,knee,sole,drift,low})
   assert.ok(low>-.003&&drift<.001,info())
   if(i===1)assert.ok(sole<6,info())
   if(i<=Math.ceil(.15*hz))assert.ok(low<.003&&body<8&&knee<11,info())
   assert.ok(body<10&&knee<16&&sole<16,info())
   prev=now
  }
  assert.ok(locks>0&&p.speed>5.3)
  return {body,knee,sole,drift}
 }finally{rig.dispose()}
}

for(const hz of [30,60,120])test('V rejoins the sprint on the receiving shoe without restarting its swept C5 at '+hz+' Hz',t=>{
 const rows=[]
 for(const hold of [1.25,1.4,1.6,1.75])for(const age of [.18,.2,1/3,.4,.5])
  rows.push(trial(hz,hold,age,hold===1.4?Math.PI/2:0))
 t.diagnostic(JSON.stringify(Object.fromEntries(Object.keys(rows[0]).map(k=>[k,Math.max(...rows.map(r=>r[k]))]))))
})
