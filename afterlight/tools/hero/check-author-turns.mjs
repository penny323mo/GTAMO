// Wider optional QA. Same verification functions and timing as the existing
// turn suites, with the live direct Walker and E production rig selected.
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from '../../tests/height-fixture.mjs'
import {verify} from '../../tests/pivot-sample.mjs'
import {verifyStop} from '../../tests/turn-stop-sample.mjs'
import {Walker} from '../../src/sim/walk.ts'

const ground=()=>0
const level={move:(_,v)=>v}
function testRoute({height,hz,speed,degrees,cut,hold}){
 const {root,rig,controls}=actor(height)
 const w=new Walker(level,0,0),prior={}
 const heading=degrees*Math.PI/180,sideAxis=new Vector3()
 const report={height,hz,speed,degrees,cut,hold,knee:1,ankle:1,span:1,low:1,peak:0,
  lock:0,anchor:0,shoe:0,slip:0,air:0,support:0,held:0,settled:0,flight:0}
 let air=0,lastAir=0
 w.yaw=0;rig.setLocomotion('E')
 try{
  for(let i=-15;i<cut+(hold??0)+Math.ceil(hz*.9);i++){
   const forward=i<0||hold!==undefined&&i>=cut+hold?0:speed/(speed>2.2?5.4:2.2)
   w.step({forward,run:speed>2.2,yaw:i<cut?0:heading,groundResponse:'direct'},1/hz)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   rig.pose({time:(i+15)/hz,speed:w.speed,action:w.action,ground})
   if(i<cut-1)continue
   root.updateMatrixWorld(true)
   const yaw=root.rotation.y+rig.motion.yawOffset
   assert.ok(Math.cos(yaw-rig.motion.yaw)>.999999)
   sideAxis.set(Math.cos(yaw),0,-Math.sin(yaw))
   const hip=rig.joints.pelvis.getWorldPosition(new Vector3())
   let floor=Infinity,plants=0,support=false
   for(const s of ['L','R']){
    const foot=rig.motion[s],old=prior[s],points=controls[s].outsole()
    const lateral=k=>rig.joints[k+'.'+s].getWorldPosition(new Vector3()).sub(hip).dot(sideAxis)*(s==='L'?1:-1)
    report.knee=Math.min(report.knee,lateral('knee'))
    report.ankle=Math.min(report.ankle,lateral('foot'))
    const locked=foot.planted&&foot.locked
    if(locked)plants++
    const held=locked&&old?.locked
    if(held){
     report.held++
     report.anchor=Math.max(report.anchor,foot.anchor.distanceTo(old.anchor))
    }
    let slip=Infinity
    for(let j=0;j<points.length;j++){
     const p=points[j],q=old?.points[j]
     floor=Math.min(floor,p.y)
     if(!q)continue
     if(held)report.shoe=Math.max(report.shoe,p.distanceTo(q))
     if(foot.planted&&old.down)report.lock=Math.max(report.lock,p.distanceTo(q))
     if(p.y<.012&&q.y<.012)slip=Math.min(slip,Math.hypot(p.x-q.x,p.z-q.z))
    }
    if(Number.isFinite(slip))report.slip=Math.max(report.slip,slip)
    if(foot.planted&&old?.down&&slip<.001)support=true
    prior[s]={locked,points,down:foot.planted,anchor:foot.anchor.clone()}
   }
   report.span=Math.min(report.span,rig.motion.L.previous.clone().sub(rig.motion.R.previous).dot(sideAxis))
   if(w.action==='idle'){
    report.settled=plants===2&&floor<.004?report.settled+1:0
    lastAir=floor>.012?lastAir+1:0
    report.flight=Math.max(report.flight,lastAir)
   }
   if(i<cut)continue
   report.low=Math.min(report.low,floor);report.peak=Math.max(report.peak,floor)
   air=floor>.012?air+1:0
   report.air=Math.max(report.air,air/hz)
   if(support)report.support++
  }
  if(hold===undefined){
   assert.ok(Math.abs(w.speed-speed)<1e-5)
   assert.ok(Math.cos(w.yaw-heading)>.999)
  }
  try{
   if(hold===undefined)verify(report)
   else verifyStop(report)
   report.pass=true
  }catch(error){
   if(!(error instanceof assert.AssertionError))throw error
   report.pass=false
  }
  return report
 }finally{rig.dispose()}
}

const rows=[]
for(const hz of (process.argv.length>2?process.argv.slice(2).map(Number):[30,60,120])){
 assert.ok([30,60,120].includes(hz))
 for(const height of [1.55,baseHeight,1.98]){
  for(const speed of [1.4,2.2,3.6,5.4])for(const duration of [1,1.1,1.2,1.3,1.4,1.5])
   for(const degrees of [-180,-135,-90,-45,45,90,135,180])
    rows.push(testRoute({height,hz,speed,degrees,cut:Math.round(hz*duration)}))
  for(const speed of [3.6,5.4])for(const degrees of [-180,-135,-90,90,135,180])
   for(const cut of [42,63,78])for(const hold of [2,4,5,8])
    rows.push(testRoute({height,hz,speed,degrees,cut:Math.round(cut*hz/60),hold:Math.round(hold*hz/60)}))
 }
}
const failed=rows.filter(r=>!r.pass)
console.log(JSON.stringify({routes:rows.length,failed:failed.length,rows}))
if(failed.length)process.exitCode=1
