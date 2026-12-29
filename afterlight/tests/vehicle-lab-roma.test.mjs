import {test} from 'node:test'
import assert from 'node:assert/strict'
import {replay,runs} from '../tools/vehicle-lab/roma-route.mjs'

for(const scenario of runs)test(scenario.name+' enters from Rua de Roma, keeps real parked and following vehicles, and restarts after a write-off',async t=>{
 const {summary:s,rows}=await replay(scenario)
 t.diagnostic(JSON.stringify(s))
 assert.equal(rows.length,601)
 assert.equal(s.impact,scenario.impactTick)
 const before=rows[299],hit=rows[300]
 const [x,z,speed]=scenario.corner?[101.58751,-2.22917,23.67022]:[87.75633,-2.46877,21.11420]
 assert.ok(Math.hypot(before.x-x,before.z-z)<.01&&Math.abs(before.speed-speed)<.01)
 assert.equal(hit.damage,1)
 assert.ok(hit.impulse>15000)
 assert.ok(Math.abs(hit.v)<1.5&&Math.abs(hit.r)<.9&&hit.speed>=-.35)
 assert.ok(s.stop-s.impact<40&&s.maxYawToStop<.16)
 assert.ok(s.reverse<-.015&&s.retreat>.7)
 assert.equal(s.recovered,0)
 assert.ok(s.restart>0&&s.relaunch>.3)
 assert.ok(s.minStaticGap>=0&&s.minTrafficGap>=0)
 assert.ok(rows.some(row=>row.traffic.some(c=>c.id===5)))
 assert.ok(rows.every(row=>row.samples===4&&row.wheels>=2))
 assert.equal(rows.at(-1).damage,1)
})
