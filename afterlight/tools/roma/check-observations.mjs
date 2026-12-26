import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const [label,engine,kind='fixture']=process.argv.slice(2)
const dir='evidence/roma/'+label+'/'+engine+'/'
const report=JSON.parse(await readFile(dir+'report.json'))
const [first,reloaded]=JSON.parse(await readFile(dir+'frames.json'))
assert.equal(report.kind,kind)
assert.ok(first?.length&&reloaded?.length)
for(const shot of report.shots){
  assert.equal(createHash('sha256').update(await readFile(dir+shot.file)).digest('hex'),shot.sha256)
}
const route=report.cases.find(r=>r.name==='forward-100m')
const begin=first.findIndex(r=>r.frame===route.total.from.frame&&r.mode==='street')
const end=first.findIndex(r=>r.frame===route.total.to.frame&&r.mode==='street')
const travel=first.slice(begin,end+1)
assert.ok(travel[0].x===24&&travel[0].z===-10.56)
assert.ok(travel.at(-1).x>=124&&travel.at(-2).x<124)
assert.equal(travel.length,route.total.frames+1)
const maxDrift=Math.max(...travel.map(r=>Math.abs(r.z+10.56)))
const switches=travel.flatMap((row,i)=>i>0&&row.zoneId!==travel[i-1].zoneId?[{at:row.x,from:travel[i-1].zoneId,to:row.zoneId,duration:row.ms-travel[i-1].ms}]:[])
if(kind==='candidate'){
  assert.ok(travel.every(r=>r.roma&&r.zoneId>0))
  for(const d of [...first,...reloaded].filter(d=>d.mode==='street'&&d.eye)){
    assert.ok(Math.hypot(d.camera[0]-d.eye.x,d.camera[1]-d.eye.y,d.camera[2]-d.eye.z)<.003)
  }
}
const uniqueUploads=new Set(travel.map(r=>r.upload)).size
for(let i=1;i<travel.length;i++) {
 const a=travel[i-1], b=travel[i]
 assert.equal(b.frame,a.frame+1)
 assert.ok(b.x>=a.x&&b.x-a.x<.91)
 assert.ok(b.ms>a.ms)
}
const modes=first.filter((r,i)=>r.mode!==first[i-1]?.mode).map(r=>[r.mode,r.frame])
const cuts=first.map((r,i)=>first[i-1]?.mode==='creator'&&r.mode==='street'?i:0).filter(Boolean)
assert.equal(cuts.length,2)
const returnDeltas=cuts.map(i=>{
 const before=first.slice(0,i).findLast(r=>r.mode==='street')
 assert.equal(before.frame+1,first[i].frame)
 const samples=first.slice(i,i+10)
 assert.ok(samples.every(r=>r.eye))
 const q=samples[0].eye
 return Math.max(...samples.map(r=>Math.hypot(r.eye.x-q.x,r.eye.y-q.y,r.eye.z-q.z,r.eye.yaw-q.yaw,r.eye.pitch-q.pitch,r.eye.focal-q.focal)))
})
const side=report.cases.find(r=>r.name==='wall-control')
console.log(JSON.stringify({label,engine,build:report.build,kind,passed:report.checksPassed,errors:report.errors,switches,timing:report.routeTiming,failures:report.cases.filter(c=>!c.ok).map(c=>[c.name,c.error]),modes,returnDeltas,shots:report.shots.length,
  route:{from:travel[0].x,to:travel.at(-1).x,elapsedMs:travel.at(-1).ms-travel[0].ms,frames:end-begin,uniqueUploads,uniquePoses:new Set(travel.map(r=>r.pose)).size,maxDrift,
  segments:route.segments.map(s=>[s.goal,s.frames,s.elapsedMs,s.fps])},side:{offsetDegrees:side.avoidanceRad*180/Math.PI,along:side.along,lateral:side.lateral,headingError:side.headingError}},null,2))
