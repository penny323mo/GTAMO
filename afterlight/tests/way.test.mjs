import test from 'node:test'
import assert from 'node:assert/strict'
import {ahead,Guide} from '../src/ui/way.ts'

const route=[[0,0],[100,0],[100,80]]
test('the line begins at the car and leaves out what is behind it',()=>{
  const {line,off}=ahead(route,{x:60,z:3})
  assert.deepEqual(line,[[60,3],[60,0],[100,0],[100,80]]);assert.equal(off,3)
  assert.deepEqual(ahead([],{x:0,z:0}).line,[])
})
test('a new way is asked for on setting off, on leaving it and for a new destination only',()=>{
  const g=new Guide(),car={x:0,z:0,yaw:Math.PI/2}
  assert.equal(g.step(.1,undefined,[100,80]),undefined)
  const [from,to]=g.step(.1,car,[100,80]);assert.ok(Math.abs(from[0]-14)<1e-9);assert.deepEqual(to,[100,80])
  g.route=route
  for(let x=0;x<100;x+=5){car.x=x;assert.equal(g.step(.5,car,[100,80]),undefined)}
  car.x=140;assert.ok(g.step(.5,car,[100,80]),'missed the turning')
  g.route=route;assert.equal(g.step(.5,car,[100,80]),undefined,'not on every frame')
  assert.ok(g.step(.1,car,[0,300]));assert.deepEqual(g.route,[])
  g.step(.1,undefined,[0,300]);assert.deepEqual(g.route,[])
})
