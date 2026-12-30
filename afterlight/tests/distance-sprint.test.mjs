import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'

function trial(mode,hz,height,speed){
 const {rig,root,controls}=actor(height),w=new Walker({move:(_,v)=>v},0,0)
 const run=speed>2.2,ground=()=>0,seen=new Set(),before={},chest=new Vector3(),hip=new Vector3()
 let ticks=0,flight=0,dual=0,drift=0,min=Infinity,load=0,peak=0,release=0,bias=0,lo=Infinity,hi=-Infinity,cadence=0
 try{
  rig.setLocomotion(mode)
  for(let i=-hz;i<hz*5;i++){
   w.step({yaw:0,forward:i<0?0:speed/(run?5.4:2.2),run,groundResponse:'capture'},1/hz)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   rig.pose({time:i/hz+1,speed:w.speed,action:w.action,groundTravel:w.travel,ground})
   if(i<1.1*hz)continue
   root.updateMatrixWorld(true)
   seen.add(rig.capture.clip)
   const m=rig.motion
   ticks++;cadence+=m.cadence
   rig.joints.chest.getWorldPosition(chest);rig.joints.pelvis.getWorldPosition(hip)
   bias+=chest.z-hip.z
   lo=Math.min(lo,hip.y);hi=Math.max(hi,hip.y)
   let count=0
   for(const s of ['L','R']){
    const sole=controls[s].outsole(),ankle=rig.joints['foot.'+s].getWorldPosition(new Vector3())
    const y=Math.min(...sole.map(p=>p.y)),locked=m[s].locked,last=before[s]
    min=Math.min(min,y)
    if(y<.003)count++
    if(last){
     const v=ankle.distanceTo(last.ankle)*hz
     peak=Math.max(peak,v)
     if(last.loaded&&m[s].phase>=m[s].stance)release=Math.max(release,v)
     if(last.locked&&locked){
      load++
      for(let i=0;i<sole.length;i++)drift=Math.max(drift,sole[i].distanceTo(last.sole[i]))
     }
    }
    before[s]={sole,locked,ankle,loaded:m[s].phase<m[s].stance}
   }
   if(!count)flight++
   if(count===2)dual++
  }
  return {path:[w.x,w.y,w.z],clips:[...seen].sort(),meanChest:bias/ticks,steps:cadence*2/ticks,
    min,drift,peak,release,load:load/ticks,flight:flight/ticks,dual:dual/ticks,pelvis:hi-lo}
 }finally{rig.dispose()}
}
for(const hz of [30,60,120])for(const h of [1.55,1.7856690735,1.98]){
 test('sprint uses both quicker source takes without speeding up the root '+hz+' Hz '+h,t=>{
  const old=trial('J',hz,h,5.321737825),now=trial('K',hz,h,5.321737825)
  t.diagnostic(JSON.stringify({hz,h,old,now}))
  assert.deepEqual(now.path,old.path)
  assert.deepEqual(now.clips,['CMUSprintR1','CMUSprintR2'])
  assert.ok(now.steps<old.steps*.93)
  assert.ok(now.flight>.35&&now.flight<.64&&now.dual===0)
  assert.ok(now.min>=-.003&&now.load>.1&&now.drift<.001)
  assert.ok(now.release<8,'ankle was snapped from the planted patch into swing')
  assert.ok(now.peak<14&&now.pelvis>.025&&now.pelvis<.175)
  assert.ok(Math.abs(old.meanChest-now.meanChest)>.003)
 })
}
test('the paired sprint route leaves the brisk walk alone',()=>{
 assert.deepEqual(trial('J',60,1.79,2.17),trial('K',60,1.79,2.17))
})
