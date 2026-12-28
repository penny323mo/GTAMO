import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Apply to an untouched curb-soak.mjs report. Full task times stay in the
// report even on slow machines. Count graphics work separately from timing.
const report=JSON.parse(readFileSync(process.argv[2],'utf8'))
assert.equal(report.complete,true)
assert.equal(report.cycles,12)
assert.equal(report.samples.length,36)
assert.ok(['WebGL2','WebGPU'].includes(report.arrival.backend))
const gl=report.arrival.backend==='WebGL2'
const keys=gl?['glProgram','glShader']:['createRenderPipeline','createRenderPipelineAsync','createShaderModule']
const deltas=[]
let prev=report.initial
for(const r of report.samples){
 if(r.kind==='board'){
  assert.equal(r.press.vehicle,'curb:6601')
  assert.equal(r.press.trusted,true)
  const diff=keys.map(key=>{
   const name=key+'Created'
   assert.ok(report.initial.counts[name]>0||(!gl&&key==='createRenderPipelineAsync'))
   return r.counts[name]-prev.counts[name]
  })
  deltas.push(diff)
 }
 prev=r
}
assert.equal(deltas.length,report.cycles)
console.log(JSON.stringify({build:report.source.build,backend:report.arrival.backend,keys,deltas,
 firstMs:report.samples[0].press.touchToFrameMs,peakMs:report.timing.board.maxGap}))
assert.deepEqual(deltas,deltas.map(()=>keys.map(()=>0)),'unprepared car pipeline during boarding')
