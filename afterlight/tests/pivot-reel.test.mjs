import test from 'node:test'
import assert from 'node:assert/strict'
import {pivotRoute,inspectPivots} from '../tools/hero/pivot-route.mjs'
import {Walker} from '../src/sim/walk.ts'

test('turn footage holds one view through each reversal and uses the genuine controller at normal speed',()=>{
 const p=new Walker({move:(_,d)=>d},0,0),rows=[]
 p.yaw=0
 for(let i=-60;i<600;i++){
  const keys=pivotRoute.keys[i+60]
  p.step(keys,1/60)
  if(i<0)continue
  rows.push({i,keys,shot:pivotRoute.cuts.findLastIndex(([j])=>j<=i),speed:p.speed,yaw:p.yaw,action:p.action,
    L:{soleMm:1,planted:true,slipMm:0},R:{soleMm:3,planted:false,slipMm:null}})
 }
 const result=inspectPivots(rows)
 assert.deepEqual(result.map(r=>r.start),[72,222,372,522])
 assert.equal(result[0].support,54)
 assert.ok(Math.abs(rows[71].speed-2.2)<1e-6)
 assert.equal(rows[72].keys.yaw,Math.PI)
 const bad=structuredClone(rows)
 bad[84].shot=1
 assert.throws(()=>inspectPivots(bad))
 const slip=structuredClone(rows)
 slip[84].L.slipMm=84
 assert.equal(inspectPivots(slip)[0].worstSlip,84)
 assert.equal(inspectPivots(slip)[0].support,53)
 for(let i=88;i<103;i++)slip[i].L.soleMm=slip[i].R.soleMm=56
 assert.equal(inspectPivots(slip)[0].flightMs,250)
})
test('sprint, reverse, release and a complete idle hold all remain in the same shot',async()=>{
 const {brakingRoute,inspectStops}=await import('../tools/hero/pivot-route.mjs')
 const p=new Walker({move:(_,d)=>d},0,0),rows=[]
 p.yaw=0
 for(let i=-60;i<600;i++){
  const keys=brakingRoute.keys[i+60]
  p.step(keys,1/60)
  if(i<0)continue
  rows.push({i,keys,shot:brakingRoute.cuts.findLastIndex(([j])=>j<=i),speed:p.speed,yaw:p.yaw,action:p.action,
    L:{soleMm:1,planted:true,slipMm:0},R:{soleMm:3,planted:false,slipMm:null}})
 }
 const result=inspectStops(rows)
 assert.deepEqual(result.map(r=>r.turn),[42,216,378,516])
 assert.equal(rows[42].keys.yaw,-Math.PI)
 assert.equal(rows[47].keys.forward,0)
 assert.ok(Math.abs(rows[41].speed-5.4)<1e-6)
 const bad=structuredClone(rows)
 bad[55].shot=1
 assert.throws(()=>inspectStops(bad))
 const slipped=structuredClone(rows)
 slipped[55].R.slipMm=31
 assert.equal(inspectStops(slipped)[0].worstSlip,31)
 assert.equal(inspectStops(slipped)[1].worstSlip,0)
})
