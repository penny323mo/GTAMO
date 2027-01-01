import {test} from 'node:test'
import assert from 'node:assert/strict'
import {standOff} from '../src/render/harbour-light.ts'
test('flat ground never shades itself, whatever the height of the sun',()=>{
 const texel=60/1536,blur=texel*2.1,given=.000133*236
 for(let deg=14;deg<=88;deg+=2){
  const h=Math.sin(deg*Math.PI/180),n=standOff(h,blur,given),lower=blur*Math.sqrt(1-h*h)/h
  assert.ok(n/h+given>=lower-1e-9,deg+' degrees');assert.ok(n<=.085&&n>=.026)
 }
 assert.ok(standOff(.9,blur,given)<standOff(.5,blur,given),'no more than needed when the sun is high')
})
