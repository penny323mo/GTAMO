import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
const diff=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]))
const out=process.argv[2]
const report=JSON.parse(await readFile(join(out,'report.json'),'utf8'))
const trace=await readFile(join(out,'trace.json'))
assert.equal(createHash('sha256').update(trace).digest('hex'),report.trace)
assert.equal(report.complete,true)
const {frames}=JSON.parse(trace)
const k=frames.findIndex((d,i)=>i>0&&frames[i-1].drive==='car'&&!d.drive)
assert.ok(k>0)
const start=frames[k-1],first=frames[k],moving=frames.slice(k).filter(d=>d.disembark!==undefined)
const data={engine:report.engine,build:report.build,frame:first.frame,eye:diff(start.camera,first.camera),
  aim:diff(start.target,first.target),steps:moving.length}
console.log(JSON.stringify(data))
assert.ok(data.eye<.25,'exit camera jumped')
assert.ok(data.aim<.18,'exit target jumped')
assert.ok(moving.length>15&&moving[0]===first)
const end=frames.indexOf(moving.at(-1))+1
assert.ok(end<frames.length&&end-k===moving.length)
let peak=0,step=0,early=0,open=0
for(let i=k;i<=end;i++){
  const a=frames[i-1],b=frames[i],dt=b.age-a.age
  assert.ok(dt>0&&!b.drive)
  const eye=diff(a.camera,b.camera)
  peak=Math.max(peak,eye)
  assert.ok(eye<.39*Math.ceil(dt*60-1e-5),JSON.stringify({frame:b.frame,eye,dt}))
  if(i===end)continue
  assert.ok((a.disembark??0)<=b.disembark&&b.disembark<=1)
  assert.ok(b.doorFrame?.hip&&b.doorFrame.right&&b.doorFrame.left)
  if(i>k)step=Math.max(step,diff(a.doorFrame.hip,b.doorFrame.hip))
  if(b.doorFrame.leaf>.99)open++
  if(b.speed>.01||b.streetPlay.pose)early++
}
assert.ok(open>=8&&early===0&&moving.at(-1).doorFrame.leaf<.02&&moving.at(-1).disembark>.94)
assert.ok(Math.hypot(moving[0].doorFrame.hip[0]-first.x,moving[0].doorFrame.hip[2]-first.z)>.8)
assert.ok(Math.hypot(moving.at(-1).doorFrame.hip[0]-first.x,moving.at(-1).doorFrame.hip[2]-first.z)<.11)
assert.ok(step<.125)
console.log(JSON.stringify({...data,peak,step,open,early,end:frames[end].frame}))
