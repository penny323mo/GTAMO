import test from 'node:test'
import assert from 'node:assert/strict'
import {createVehicle,keepIdleVehicles} from '../src/actors/vehicle.ts'

const gone=g=>{let n=0;g.addEventListener('dispose',()=>n++);return()=>n}
const shape=v=>v.root.children[0].geometry
test('a car that leaves the street is not moulded again when its kind comes back',()=>{
  keepIdleVehicles(2)
  const a=createVehicle('car',0x123456),body=shape(a),dropped=gone(body)
  a.dispose();assert.equal(dropped(),0)
  const b=createVehicle('car',0x123456);assert.equal(shape(b),body)
  b.dispose()
  // The one that has waited longest goes first.
  for(const c of [0x111111,0x222222])createVehicle('car',c).dispose()
  assert.equal(dropped(),1)
  const c=createVehicle('car',0x123456);assert.notEqual(shape(c),body)
  // One in use is never thrown out, and closing the game lets go of the rest.
  const used=gone(shape(c)),last=createVehicle('bike',0x333333),rest=gone(shape(last));last.dispose()
  keepIdleVehicles(0);assert.equal(used(),0);assert.equal(rest(),1)
  c.dispose();assert.equal(used(),1)
})
