import assert from 'node:assert/strict'
import {test} from 'node:test'
import {AxleBody,shaft} from '../src/sim/axle-dynamics.ts'
import {Pedals} from '../src/ui/pedals.ts'

// The four tyre samples at the end of Rua de Roma, frame 3125.
const heights=[.04069069941666,.04066163076877,.05540283414850,.05537083913345]
function rig(hz,scale=1){
  const b=new AxleBody(),dt=1/hz
  b.heights.set(heights.map(y=>scale*(y-.048)))
  const step=(cmd={},mu=1)=>b.advance(shaft(b,cmd,dt,0,false,true),mu,dt)
  return {b,dt,step}
}
for(const hz of [30,60,120])test('loaded saloon reaches true neutral on the junction crossfall at '+hz+' Hz',()=>{
  for(const sign of [1,-1]){
    const {b,dt,step}=rig(hz,sign)
    b.u=.053*sign
    for(let i=0;i<hz;i++)step()
    assert.equal(b.u,0)
    for(let i=0;i<2*hz;i++){
      step()
      assert.equal(b.u,0)
      assert.equal(b.wheelCount,4)
    }
    const pad={forward:0,right:0,down:k=>k==='BrakeReverse'},pedals=new Pedals()
    for(let i=0;i<hz;i++)step(pedals.command(pad,b.u,dt,true))
    assert.ok(b.u<-.5)
  }
})
test('static resistance cannot hold a steep or frictionless slope or consume launch or slide',()=>{
  const hill=rig(60,12),ice=rig(60),drive=rig(60),slide=rig(60)
  slide.b.v=1
  for(let i=0;i<6;i++){
    hill.step();ice.step({},0);drive.step({forward:1})
  }
  slide.step()
  assert.ok(hill.b.u>.01&&ice.b.u>.003&&drive.b.u>.1&&slide.b.v>.4)
})
