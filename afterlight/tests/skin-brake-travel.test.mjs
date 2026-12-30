import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Walker} from '../src/sim/walk.ts'
import {actor,baseHeight} from './height-fixture.mjs'
import {isLocomotionMode} from '../src/actors/player-capture.ts'

function trial(hz,hold,clear){
 const {rig,root,controls}=actor(baseHeight)
 const w=new Walker({move:(_,d)=>d,railAhead:()=>null,isClear:()=>clear},0,0)
 w.yaw=Math.PI/2
 rig.setLocomotion('V')
 const ground=()=>0
 let time=0
 function step(run=false){
   w.step({run,yaw:Math.PI/2,forward:run?1:0,groundResponse:'capture',bodyTravel:true,bodyGround:ground},1/hz)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   rig.pose({time:++time/hz,speed:w.speed,action:w.action,ground,groundTravel:w.travel})
   root.updateMatrixWorld(true)
   return rig.joints.head.getWorldPosition(new Vector3())
 }
 try{
   step()
   let head,peak=0,lowest=Infinity,highest=-Infinity,playing=0
   for(let k=0;k<Math.round(hz*hold);k++)head=step(true)
   const x=w.x
   for(let k=1;k<=Math.ceil(1.35*hz);k++){
     const next=step()
     peak=Math.max(peak,head.distanceTo(next)*hz)
     head=next
     const y=Math.min(...['L','R'].flatMap(s=>controls[s].outsole().map(a=>a.y)))
     lowest=Math.min(lowest,y)
     if(k/hz>.16)highest=Math.max(highest,y)
     if(clear&&k<=hz*112/120){
       assert.equal(w.travel.bodyBraking,true)
       assert.ok(rig.capture.directBrake,'full-body take must own a swept physical stop')
       assert.equal(rig.capture.clip,'CMUStopRun')
       assert.ok(Math.abs(rig.capture.progress-w.travel.phase)<1e-6)
       playing++
     }
     if(!clear)assert.equal(rig.capture.directBrake,undefined)
   }
   return {hz,hold,peak,lowest,highest,playing,distance:w.x-x}
 }finally{rig.dispose()}
}

test('V binds the same clip phase to the final skin and swept player root only on admitted stops',t=>{
 assert.ok(isLocomotionMode('V'))
 for(const hz of [30,60,120])for(const hold of [1.4,1.6]){
   const actual=trial(hz,hold,true)
   t.diagnostic(JSON.stringify(actual))
   assert.ok(Math.abs(actual.distance-.785)<1e-6)
   assert.ok(actual.lowest>=-.002&&actual.highest<.003)
   assert.ok(actual.peak<6,'no release snap '+JSON.stringify(actual))
   assert.ok(trial(hz,hold,false).distance<.4)
 }
})

test('V retires the pose when a newly streamed wall consumes a stop mid-sweep',()=>{
 const {rig,root}=actor(baseHeight)
 const ground=()=>0
 let tick=0,blocked=false
 const w=new Walker({move:(_,d)=>blocked?{...d,z:0}:d,railAhead:()=>null},0,0)
 rig.setLocomotion('V')
 function step(press){
   w.step({run:press,forward:press?1:0,groundResponse:'capture',bodyTravel:true,bodyGround:ground},1/60)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   rig.pose({time:++tick/60,speed:w.speed,action:w.action,ground,groundTravel:w.travel})
   root.updateMatrixWorld(true)
 }
 try{
   step(false)
   for(let i=0;i<96;i++)step(true)
   for(let i=0;i<18;i++)step(false)
   assert.ok(rig.capture.directBrake)
   const z=w.z
   blocked=true
   step(false)
   assert.equal(w.z,z)
   assert.equal(w.travel.bodyBraking,false)
   assert.equal(rig.capture.directBrake,undefined)
   blocked=false
   for(let i=0;i<60;i++)step(false)
   assert.equal(w.z,z)
 }finally{rig.dispose()}
})
