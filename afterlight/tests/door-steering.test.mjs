import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Physics} from '../src/sim/physics.ts'
import {scene,joints} from './exit-slope-fixture.mjs'
import {actor} from './height-fixture.mjs'
import {createVehicle} from '../src/actors/vehicle.ts'
await Physics.init()

const point=o=>o.getWorldPosition(new Vector3())
const heights=[1.55,1.604,1.69,1.785669,1.815,1.88,1.933,1.98]
for(const height of heights){
 test('both hands stay on the rotating rim, height '+height,t=>{
  const {rig}=actor(height),car=createVehicle('car')
  t.after(()=>{rig.dispose();car.dispose()})
  car.seat.add(rig.root)
  car.root.position.set(23,4,-33);car.root.rotation.set(.04,.58,-.028)
  let max=0,worst,step=0
  const prev=new Map()
  for(let k=0;k<=90;k++){
   const steer=.67*Math.cos(k*Math.PI/45)
   car.pose({door:0,distance:k*.1,steer})
   rig.pose({time:k/60,speed:6,steer,vehicle:'car',action:'drive'})
   car.root.updateMatrixWorld(true)
   for(const side of ['R','L']){
    const grip=point(car.root.getObjectByName('control.'+side))
    const actual=point(rig.root.getObjectByName((side==='R'?'Right':'Left')+'HandMiddle1'))
    const elbow=point(rig.joints['elbow.'+side])
    if(prev.has(side))step=Math.max(step,elbow.distanceTo(prev.get(side)))
    prev.set(side,elbow)
    const d=actual.distanceTo(grip)
    if(d>max){max=d;worst={side,k,steer}}
   }
  }
  t.diagnostic(JSON.stringify({height,max,worst,step}))
  assert.ok(max<.012&&step<.04)
 })
 test('a half step never hides a door elbow reversal at '+height,t=>{
  const x=scene({height,steer:.67})
  t.after(x.close)
  let last=x.before,max=0,at
  for(let k=1;k<=192;k++){
   x.step(1/120)
   const {pos}=x.draw(k/120)
   for(let j=0;j<last.length;j++){
    const d=pos[j].distanceTo(last[j])
    if(d>max){max=d;at=[k,joints[j]]}
   }
   last=pos
  }
  t.diagnostic(JSON.stringify({height,max,at}))
  assert.ok(max<.0625)
 })
}
