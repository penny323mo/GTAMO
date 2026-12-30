import test from 'node:test'
import assert from 'node:assert/strict'
import {markerPlace} from '../src/ui/marker-place.ts'
test('a rival in view carries no marker over the damage, one out of view or far off does',()=>{
 for(const y of [0,.4,.7,.9])assert.equal(markerPlace(.1,y,false,4,true),undefined)
 assert.ok(markerPlace(.1,.2,true,4,true));assert.ok(markerPlace(1.4,.2,false,4,true));assert.ok(markerPlace(.1,.2,false,30,true));assert.ok(markerPlace(.1,.2,false,4))
})
test('the marker stays on the screen and off the corner panels',()=>{
 for(let x=-3;x<=3;x+=.25)for(let y=-3;y<=3;y+=.25)for(const behind of [false,true]){
  const p=markerPlace(x,y,behind,40);assert.ok(Math.abs(p.x)<=.861&&Math.abs(p.y)<=.621)
  assert.ok(Math.abs(p.x)<=.45||p.y<=.3)
 }
})
