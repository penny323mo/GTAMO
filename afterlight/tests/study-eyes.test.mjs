import {test} from 'node:test'
import assert from 'node:assert/strict'
import {studyEyes,lens35} from '../tools/roma/study-eyes.mjs'
import {landmarkEyes} from '../tools/roma/landmark-eyes.mjs'
test('fixed 4:3 comparisons use 35 mm equivalents and keep the camera sites separate',()=>{
 const fixtures=studyEyes.concat(landmarkEyes.filter(([id])=>id.startsWith('carvalho-nape')))
 assert.equal(fixtures.length,10)
 assert.equal(new Set(fixtures.map(f=>f[0])).size,10)
 for(const [id,p,q,mm=24] of fixtures){
  assert.ok(p.every(Number.isFinite)&&q.every(Number.isFinite))
  assert.ok(Math.hypot(p[0]-q[0],p[2]-q[2])>6,id)
  assert.ok(Math.abs(360/Math.tan(lens35(mm)*Math.PI/360)-1200*mm/Math.hypot(36,24))<1e-7,id)
 }
 assert.ok(lens35(19)>lens35(27)&&lens35(27)>lens35(35))
})
