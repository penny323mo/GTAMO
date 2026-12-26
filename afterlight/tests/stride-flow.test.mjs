import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sample} from './stride-sample.mjs'

for(const speed of [1.4,2.2,5.4]){
 const r=sample(speed)
 test('both real GLB ankles track below the knee at '+speed+' m/s',()=>{
  for(const foot of [r.L,r.R]){
   assert.ok(foot.count>32&&foot.minX>78&&foot.maxX<=128,'ankle lane in mm '+JSON.stringify(foot))
   assert.ok(foot.medial<=16,'support ankle tucked under knee in mm '+JSON.stringify(foot))
  }
 })
 test('neither knee snaps back at full reach at '+speed+' m/s',()=>{
  for(const foot of [r.L,r.R])assert.ok(foot.secondDiff<=(speed===5.4?18:13),'120 Hz knee second difference in mm '+JSON.stringify(foot))
 })
 test('one smooth weight transfer per footfall at '+speed+' m/s',()=>{
  // Each half-stride should travel down then up, with little excess oscillation.
  assert.ok(r.bounce<1.15&&r.bounce>.80&&r.span>24&&r.span<105,JSON.stringify(r))
 })
}
