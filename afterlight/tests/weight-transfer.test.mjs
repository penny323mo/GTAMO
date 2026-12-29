import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'

const degrees=180/Math.PI
const ground=()=>0
const average=values=>values.reduce((a,b)=>a+b,0)/values.length
const rounds=(v)=>Math.round(v*1000)/1000
// Observe the clothed GLB as the actual Walker accelerates and reaches speed.
// Both hips and ankles are read after the final leg solve, not from proxy IK.
function sample(speed,height,hz){
 const {root,rig,controls}=actor(height)
 const walker=new Walker({move:(_,delta)=>delta},0,0),run=speed>3
 walker.yaw=0
 const at=name=>rig.joints[name].getWorldPosition(new Vector3())
 const legs=[{side:'L',j:9},{side:'R',j:21}].map(leg=>({...leg,errors:[],knees:[],roll:[],sole:[]}))
 try{
  for(let tick=0;tick<hz*4;tick++){
   walker.step({forward:speed/(run?5.4:2.2),run},1/hz)
   root.position.set(walker.x,walker.y,walker.z)
   rig.pose({time:tick/hz,action:walker.action,speed:walker.speed,ground})
   if(tick<hz)continue
   assert.ok(Math.abs(walker.speed-speed)<1e-6)
   root.updateMatrixWorld(true)
   const ref=rig.motion.travel.pose
   for(const leg of legs){
    const {j,side}=leg
    const {phase,stance,pitch}=rig.motion[side]
    if(run?phase>.54&&phase<.75:phase>.27&&phase<.42){
     const knee=at('knee.'+side)
     const bend=knee.clone().sub(at('thigh.'+side)).angleTo(at('foot.'+side).sub(knee))
     leg.knees.push(bend*degrees)
     leg.errors.push(Math.abs(bend-ref[j+10])*degrees)
    }
    const u=(phase-stance)/(1-stance)
    if(!run&&u>.105&&u<.21){
     leg.roll.push(Math.abs(pitch-(ref[j+11]-.49))*degrees)
     leg.sole.push(Math.min(...controls[side].outsole().map(p=>p.y))/root.scale.y)
    }
   }
  }
  return legs.map(leg=>({side:leg.side,count:leg.knees.length,mean:rounds(average(leg.knees)),
   error:rounds(average(leg.errors)),peak:rounds(Math.max(...leg.knees)),
   ...(!run?{samples:leg.roll.length,rollError:rounds(average(leg.roll)),soleMm:rounds(average(leg.sole)*1000)}:{})}))
 }finally{rig.dispose()}
}

for(const [height,hz] of [[1.55,30],[baseHeight,60],[1.98,120]])for(const speed of [1.4,2.2,3.25,5.4]){
 test('captured leg recovery and support on long.glb at '+[speed,height,hz].join('/'),t=>{
  const legs=sample(speed,height,hz)
  t.diagnostic(JSON.stringify(legs))
  for(const leg of legs){
   assert.ok(leg.count>hz*.3)
   if(speed>3){
    assert.ok(leg.error<18,'overfold at the pass '+leg.side)
    assert.ok(leg.peak<122,'lift becomes a high knee '+leg.side)
   }else{
    assert.ok(leg.error<6,'crouched support '+leg.side)
    if(speed>2)assert.ok(leg.mean<26,'hip does not rise over support '+leg.side)
    assert.ok(leg.samples>=2&&leg.rollError<15,'trailing heel lags the source '+leg.side)
    assert.ok(leg.soleMm>0&&leg.soleMm<20,'toe clears the floor before the heel drives up '+leg.side)
   }
  }
 })
}
