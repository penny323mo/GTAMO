import test from 'node:test'
import assert from 'node:assert/strict'
import {Iris} from '../src/render/iris.ts'
const at={x:0,y:2,z:0},sun={x:.6,y:.5,z:.62}
// A wall at this distance ahead, in the sun or in the shade of the houses behind.
const street=(far,sunny)=>(a,b)=>{const l=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);return l>120?sunny?l:5:Math.min(far,l)}
const settle=(iris,see,night=0)=>{for(let i=0;i<300;i++)iris.step(1/60,at,0,see,sun,night);return iris.value}
test('a shaded street keeps its print, an open square is toned down',()=>{assert.ok(settle(new Iris(),street(14,false))>.99);const v=settle(new Iris(),street(1e9,true));assert.ok(v<.72&&v>=Iris.least)})
test('so is a near wall that stands in the sun',()=>assert.ok(settle(new Iris(),street(8,true))<.72))
test('it never changes the night',()=>assert.ok(settle(new Iris(),street(1e9,true),1)>.999))
test('walking out of an alley it adapts over a second or so, without a jump',()=>{
  const iris=new Iris();settle(iris,street(10,false));let last=iris.value,most=0
  for(let i=0;i<60;i++){const v=iris.step(1/60,at,0,street(1e9,true),sun,0);most=Math.max(most,Math.abs(v-last));last=v}
  assert.ok(most<.012);assert.ok(last<.9)
})
test('some twenty rays twice a second are all it costs',()=>{let n=0;const iris=new Iris();for(let i=0;i<60;i++)iris.step(1/60,at,0,(a,b)=>{n++;return street(20,true)(a,b)},sun,0);assert.ok(n<=63,String(n))})
