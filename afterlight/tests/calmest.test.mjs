import test from 'node:test'
import assert from 'node:assert/strict'
import {calmest} from '../src/life/berth.ts'
test('a retry leaves a jammed street for the nearest quiet one and stays put on an empty one',()=>{
  const here={x:0,z:0},corners=[{x:60,z:0},{x:0,z:90},{x:150,z:0}]
  const jam=[0,6,12,-6].map(x=>({x,z:3})),busy=[56,60,64].map(x=>({x,z:0}))
  assert.equal(calmest(here,corners,[]),undefined)
  assert.deepEqual(calmest(here,corners,jam),corners[0])
  assert.deepEqual(calmest(here,corners,[...jam,...busy]),corners[1])
  assert.equal(calmest(here,[],jam),undefined)
})
