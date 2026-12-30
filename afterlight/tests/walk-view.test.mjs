import test from 'node:test'
import assert from 'node:assert/strict'
import {Controls} from '../src/ui/input.ts'

// Only the fields the view follow reads; no page is needed.
const pad=o=>Object.assign(Object.create(Controls.prototype),{inCar:false,lookId:-1,yaw:0,axis:{x:0,y:0},held:new Set(),...o})

test('the view turns after a sideways run, and the held direction turns with it',()=>{
  const c=pad({axis:{x:1,y:0},stickView:0})
  for(let i=0;i<60;i++)c.follow(1/60,4.5,5000)
  assert.ok(Math.abs(c.yaw+.85)<.01);assert.equal(c.stickView,c.yaw);assert.equal(c.motionYaw,c.yaw)
})
test('running straight on, at the lens, standing or looking round leaves the view alone',()=>{
  for(const [o,speed,since] of [[{axis:{x:0,y:1}},4.5,5000],[{axis:{x:0,y:-1}},4.5,5000],[{axis:{x:1,y:0}},0,5000],[{axis:{x:1,y:0}},4.5,300],[{axis:{x:1,y:0},lookId:3},4.5,5000],[{axis:{x:1,y:0},inCar:true},4.5,5000]]){
    const c=pad(o);c.follow(1/60,speed,since);assert.equal(c.yaw,0)
  }
})
