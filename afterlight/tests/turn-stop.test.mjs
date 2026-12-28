import {test} from 'node:test'
import assert from 'node:assert/strict'
import {baseHeight} from './height-fixture.mjs'
import {brake,verifyStop} from './turn-stop-sample.mjs'
const stops=[[baseHeight,5.4,42,-180],[1.98,5.4,66,180],[1.55,5.4,78,180],[1.98,3.6,66,135]]
for(const row of stops)test('braking during a pivot preserves the support footprint '+row.join('/'),t=>{
 const r=brake(...row)
 t.diagnostic(JSON.stringify(r))
 assert.ok(r.held>=30&&r.settled>=12&&r.flight<=4)
 assert.ok(r.anchor<.001&&r.shoe<.001)
 assert.ok(r.slip<.012)
})

const releases=[
 [baseHeight,3.6,21,-135,3,30],[1.55,3.6,39,-135,2,30],[1.98,3.6,39,135,2,30],
 [1.55,3.6,42,-180,8,60],[1.55,5.4,63,90,2,60],
 [1.55,5.4,78,-90,16,60],[baseHeight,2.2,48,-135,3,60],
 [1.98,5.4,84,-135,40,120],[baseHeight,3.6,132,-90,32,120],[1.98,5.4,132,90,32,120]
]
for(const r of releases)test('no inward ankle or tread jump during weight transfer '+r.join('/'),()=>{
 verifyStop(brake(...r))
})
