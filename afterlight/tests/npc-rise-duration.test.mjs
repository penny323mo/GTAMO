import test from 'node:test'
import assert from 'node:assert/strict'
import {measure,replay} from './rise-skin-fixture.mjs'

test('the optional long recovery spends time on a load-bearing stride, not an idle hold',t=>{
 for(const config of [{},{lod:'low',variant:0},{wall:.8,variant:7}]){
  const result=replay('extended',{...config,riseTicks:90})
  const baseline=replay('prior',config)
  const active=measure(result)
  t.diagnostic(JSON.stringify({config,active,at170:result.rows[80].points.pelvis.y,at200:result.rows.at(-1).points.pelvis.y}))
  assert.deepEqual(baseline.rows[12].points,result.rows[12].points)
  assert.ok(active.extension>=24,'load transfer shorter than 400 ms')
  assert.ok(active.hip<.025&&active.head<.031,'sudden pop')
  assert.ok(active.loaded>=4&&active.unbraced===0)
  assert.ok(active.wall>.012&&active.gap<.002&&active.min>=-.000001&&active.drag<.008)
  assert.ok(result.rows[80].points.pelvis.y<result.rows.at(-1).points.pelvis.y-.04)
 }
})

test('stationary-only recovery leaves a 60-tick mobile resident on the unchanged take',()=>{
 const normal=replay('prior'),skipped=replay('extended',{skip:2})
 for(const sample of skipped.rows)assert.deepEqual(sample.points,normal.rows[sample.i-90].points)
})
