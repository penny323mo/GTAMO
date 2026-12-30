import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Walker} from '../src/sim/walk.ts'
import {actor,baseHeight} from './height-fixture.mjs'
import {isLocomotionMode} from '../src/actors/player-capture.ts'

const run={forward:1,run:true}
const ground=()=>0

function replay(hz,hold,intent,blocked=false){
 const fixture=actor(baseHeight)
 const {rig,root,controls}=fixture
 let tick=0,wall=false,sw=0,seen=0
 const scene={move(_,d){sw++;return wall?{...d,z:0}:d},railAhead:()=>null}
 const w=new Walker(scene,0,0),ref=new Walker(scene,0,0)
 const dt=1/hz
 rig.setLocomotion('W')
 function step(i={}){
  const input={groundResponse:'capture',...i}
  w.step({...input,strideBrake:true,bodyGround:ground},dt)
  ref.step(input,dt)
  assert.deepEqual([w.x,w.z,w.speed,w.yaw,w.action],[ref.x,ref.z,ref.speed,ref.yaw,ref.action])
  root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
  rig.pose({time:++tick*dt,speed:w.speed,action:w.action,ground,groundTravel:w.travel,
    phase:w.action==='jump'?w.phase:undefined})
  root.updateMatrixWorld(true)
  if(rig.capture.clip==='CMUBrake143')seen++
 }
 try{
  step()
  for(let i=0;i<Math.round(hz*hold);i++)step(run)
  const start=w.z,entry=w.speed
  let rest=Infinity,lo=Infinity,hi=-Infinity,prior=0,complete=false
  for(let k=1;k<=hz;k++){
   const cut=Math.round(hz*.13)
   if(blocked&&k===cut)wall=true
   step(intent&&k>=cut?intent:{})
   if(k===1){assert.ok(w.speed>.7*entry&&w.action==='run');assert.equal(rig.capture.clip,'CMUBrake143')}
   if(k===cut&&(intent||blocked)){
    assert.equal(w.travel.strideStop,undefined)
    assert.notEqual(rig.capture.clip,'CMUBrake143')
    return
   }
   if(rig.capture.clip==='CMUBrake143'){
    assert.ok(rig.capture.progress>=prior)
    prior=rig.capture.progress
    if(prior>.94)complete=true
   }
   if(w.speed===0)rest=Math.min(k*dt,rest)
   const h=Math.min(...['L','R'].flatMap(s=>controls[s].outsole().map(v=>v.y)))
   lo=Math.min(lo,h)
   if(k*dt>.16)hi=Math.max(hi,h)
  }
  assert.ok(complete)
  assert.ok(w.z-start>=.16&&w.z-start<=.39&&rest<=.22)
  assert.ok(hi<.003&&lo>=-.002,'sole min/max '+lo+'/'+hi)
  assert.equal(sw,tick*2)
  return {hz,hold,seen,entry,rest,distance:w.z-start,lo,hi}
 }finally{rig.dispose()}
}
for(const hz of [30,60,120])test('W ties the recovered sprint to a single unchanged sweep at '+hz+' Hz',t=>{
 assert.ok(isLocomotionMode('W'))
 for(const hold of [1.33,1.4,1.6])t.diagnostic(JSON.stringify(replay(hz,hold)))
 for(const intent of [run,{forward:-1,run:true},{jump:true},{groundResponse:'combat'}])replay(hz,1.4,intent)
 replay(hz,1.4,undefined,true)
})
