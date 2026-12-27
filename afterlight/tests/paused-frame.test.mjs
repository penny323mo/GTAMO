import test from 'node:test'
import assert from 'node:assert/strict'
import {pausedFrame} from '../src/render/engine.ts'

test('a paused scene repaints once when the backing size changes, even at the same CSS size',()=>{
  const frame=pausedFrame()
  assert.equal(frame.take(true),false)
  // Pausing itself invalidates the backdrop, even without a resize.
  frame.invalidate()
  assert.equal(frame.take(true),true)
  for(let i=0;i<240;i++)assert.equal(frame.take(true),false)
  for(const [w,h,dpr] of [[382,580,2],[951,585,2],[951,585,1],[382,580,2]]){
    assert.equal(frame.resize(w,h,dpr),true)
    assert.equal(frame.resize(w,h,dpr),false)
    assert.equal(frame.take(true),true)
    assert.equal(frame.resize(w,h,dpr),false)
    assert.equal(frame.take(true),false)
  }
  assert.equal(frame.resize(0,585,1),false)
  assert.equal(frame.resize(382,0,2),false)
  assert.equal(frame.take(true),false)
})

test('hidden, travelling and portrait frames defer repaint until the street owns the canvas',()=>{
  const frame=pausedFrame()
  frame.resize(382,580,2)
  frame.invalidate()
  assert.equal(frame.take(false),false)
  frame.resize(594,368,2)
  frame.resize(669,867,2)
  for(let i=0;i<60;i++)assert.equal(frame.take(false),false)
  assert.equal(frame.take(true),true)
  assert.equal(frame.take(true),false)
  frame.invalidate()
  frame.invalidate()
  assert.equal(frame.take(false),false)
  assert.equal(frame.take(true),true)
  assert.equal(frame.take(true),false)
})
