import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'

const ground=()=>0,hz=60,step=1/hz,deg=180/Math.PI
const scene={move:(_,delta)=>delta}
const angle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))*deg
function sample(run,cut=Infinity,direction=1){
 const {root,rig,controls}=actor(1.79),w=new Walker(scene,0,0),path=new Walker(scene,0,0)
 w.yaw=path.yaw=0
 rig.setLocomotion('J')
 const pos=k=>rig.joints[k].getWorldPosition(new Vector3())
 const line=k=>{
  const v=pos(k+'.L').sub(pos(k+'.R'))
  return Math.atan2(-v.z,v.x)
 }
 const phases=[],stride=run?5.321737825/5.4:2.168115377/2.2
 let prev,enter=0,ankle=0,drift=0,held=0,air=0,flight=0,low=Infinity,lead=0,n=0,aim=180,approach=Infinity
 try{
  for(let i=-hz;i<(Number.isFinite(cut)?cut+48:3*hz);i++){
   const input={yaw:i<cut?0:direction*Math.PI,forward:i<0?0:stride,run,groundResponse:'capture'}
   w.step(input,step);path.step(input,step)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   rig.pose({time:(i+hz)/hz,speed:w.speed,action:w.action,ground,groundTravel:w.travel})
   root.updateMatrixWorld(true)
   if(!Number.isFinite(cut)){
    if(i>hz*1.33)phases.push({cut:i+1,phase:rig.motion.phase})
    continue
   }
   if(i<cut-1)continue
   assert.deepEqual([root.position.x,root.position.z,root.rotation.y,w.speed],[path.x,path.z,path.yaw,path.speed])
   const t=(i-cut+1)/hz,pelvis=line('thigh')
   const feet=['L','R'].map(s=>({ankle:pos('foot.'+s),sole:controls[s].outsole(),lock:rig.motion[s].locked}))
   if(prev){
    if(i===cut)enter=direction*angle(pelvis,prev.pelvis)
    if(t>=.065&&t<=.24){lead+=direction*angle(line('shoulder'),pelvis);n++}
    if(Math.abs(angle(pelvis,Math.PI))<30)approach=Math.min(approach,t)
    if(t===.45)aim=Math.abs(angle(pelvis,Math.PI))
    let near=Infinity
    for(const [k,f] of feet.entries()){
     const q=prev.feet[k]
     ankle=Math.max(ankle,f.ankle.distanceTo(q.ankle)*hz)
     near=Math.min(near,...f.sole.map(v=>v.y))
     if(f.lock&&q.lock){
      held++
      for(const [j,v] of f.sole.entries())drift=Math.max(drift,v.distanceTo(q.sole[j]))
     }
    }
    low=Math.min(low,near)
    if(near>.012)flight++
    if(near>.003&&(!run||t>=.08&&t<=.205))air++
   }
   prev={feet,pelvis}
  }
  if(!Number.isFinite(cut))return phases
  return {run,cut,direction,enter,approach,aim,lead:lead/n,held,air,flight,drift,low,ankle}
 }finally{rig.dispose()}
}
for(const run of [false,true])test('J bears weight through an immediate 180 reversal across twelve entry phases per direction '+(run?'sprint':'walk'),t=>{
 const candidates=sample(run)
 const rows=[]
 for(let k=0;k<12;k++){
  const p=(k+.13)/12
  const error=q=>Math.abs(angle(q.phase*2*Math.PI,p*2*Math.PI))
  const {cut}=candidates.reduce((a,b)=>error(a)<error(b)?a:b)
  for(const hand of [-1,1])rows.push(sample(run,cut,hand))
 }
 assert.equal(new Set(rows.map(r=>r.cut)).size,12)
 for(const r of rows){
  const info=JSON.stringify(r)
  assert.ok(r.enter>2&&r.approach<.32&&r.aim<11,info)
  assert.ok(r.lead>7&&r.lead<24,info)
  assert.ok(r.held>10&&r.air===0&&r.low>-.003&&r.drift<.001,info)
  if(run)assert.ok(r.flight>4,info)
  assert.ok(r.ankle<(run?15:10),info)
 }
 t.diagnostic(JSON.stringify({cases:rows.length,lead:Math.min(...rows.map(r=>r.lead)),ankle:Math.max(...rows.map(r=>r.ankle))}))
})
