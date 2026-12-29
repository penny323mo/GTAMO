// node tools/hero/profile-summary.mjs OUTPUT [OUTPUT ...]
import fs from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const digest=raw=>createHash('sha256').update(raw).digest('hex')
const r=n=>Number(n.toFixed(2))
function stats(values){
 const v=values.toSorted((a,b)=>a-b),n=v.length
 if(!n)return {count:0}
 const p=q=>r(v[Math.min(v.length-1,Math.floor(n*q))])
 return {count:n,p50:p(.5),p95:p(.95),p99:p(.99),max:p(1),gt25:v.filter(t=>t>25).length,gt33:v.filter(t=>t>1000/30).length,
  gt50:v.filter(t=>t>50).length,gt100:v.filter(t=>t>100).length}
}
for(const dir of process.argv.slice(2)){
 const raw=name=>fs.readFileSync(join(dir,name)),json=name=>JSON.parse(raw(name))
 const report=json('report.json'),obs=json('profile.json')
 const files=fs.readdirSync(dir).filter(s=>/^trace(-part-\d+)?.json$/.test(s)).sort()
 const trace=files.map(json),frames=trace.flatMap(t=>t.frames),inputs=trace.flatMap(t=>t.inputs)
 assert.ok(report.complete&&report.errors.length===0)
 assert.equal(report.manifest,obs.manifest);assert.equal(report.script,obs.script)
 assert.ok(frames.length&&inputs.length&&inputs.every(i=>i.trusted))
 assert.ok(frames.every((f,i)=>!i||f.frame===frames[i-1].frame+1))
 const start=frames[0].ms,finish=frames.at(-1).ms
 const extracts=obs.extractions.map(({name,at,end,count})=>({name,start:r(at),end:r(end),duration:r(end-at),count}))
 const overlaps=(a,b)=>obs.extractions.some(x=>a<=x.end&&b>=x.at)
 for(const x of extracts){
   const gaps=obs.post.slice(1).map(([frame,t],i)=>({frame,dt:r(t-obs.post[i][1]),from:r(obs.post[i][1]),to:r(t)}))
   x.overlappingPeak=gaps.filter(g=>g.from<=x.end&&g.to>=x.start).sort((a,b)=>b.dt-a.dt)[0]
 }
 const programs=obs.programs.filter(v=>v[0]>0&&v[1]<=finish)
 const raf=obs.raf.filter(([f,t,at])=>at>=start&&at<=finish)
 const diag=new Map(obs.post)
 const row=(f,i)=>{
   const prev=frames[i-1]
   const tasks=obs.tasks.filter(([t,ms])=>t<=f.ms&&t+ms>=prev.ms)
   const gl=programs.filter(a=>a[0]===prev.frame)
   return {frame:f.frame,age:r(f.age),x:r(f.x),z:r(f.z),zone:f.zone,retained:f.retained,ms:r(f.ms),dt:r(f.ms-prev.ms),
    geometry:f.geo-prev.geo,textures:f.textures-prev.textures,triangles:f.triangles-prev.triangles,
    extraction:overlaps(prev.ms,f.ms),links:gl.filter(a=>a[3]==='linkProgram').length,glWait:r(gl.reduce((s,g)=>s+g[2],0)),tasks}
 }
 const all=frames.slice(1).map((f,k)=>row(f,k+1))
 const triggers=[]
 for(const [name,delta] of [['gallery',([x,y,z])=>Math.hypot(x-156.82,Math.max(0,108-z,z-199),y*.65)-149],
   ['orient',([x,y,z])=>Math.hypot(x+291.8,z+310.7)-417]]){
   const i=frames.findIndex((f,i)=>i&&delta(f.camera)<0&&delta(frames[i-1].camera)>=0)
   if(i>0)triggers.push({name,...all[i-1],localPeak:stats(all.slice(i-3,i+3).map(f=>f.dt)).max})
 }
 const changes=all.filter((f,i)=>f.zone!==frames[i].zone).map(f=>{
   const bridge=all.filter(q=>q.frame>=f.frame-5&&q.frame<=f.frame+2)
   return {...f,intervals:bridge.map(q=>q.dt),localPeak:stats(bridge.map(q=>q.dt)).max}
 })
 const first=obs.marks.find(m=>m[2]==='startJourney')??obs.marks.filter(m=>m[0]==='click').at(-1)
 const result={scope:'macOS browser simulation. Frame gap measures publication of diagnostics, rAF measures callbacks, neither proves panel scanout.',
  build:report.build,manifest:report.manifest,script:report.script,observer:obs.observer,engine:obs.engine,action:report.action,backend:obs.backend,
  driver:{vehicle:obs.vehicle,figure:obs.figure,motion:obs.motion,record:obs.record},hashes:Object.fromEntries(['report.json','profile.json',...files].map(name=>[name,digest(raw(name))])),
  trusted:inputs.length,unsafe:frames.filter(f=>!f.safeCamera).length,gameSeconds:r(frames.at(-1).age-frames[0].age),
  realSeconds:r((finish-start)/1000),postSkew:stats(frames.map(f=>Math.abs(diag.get(f.frame)-f.ms))),
  clickToFirstMs:r(start-first[1]),startLinks:obs.programs.filter(e=>e[0]===0&&e[3]==='linkProgram').length,
  firstTwoSeconds:stats(all.filter(f=>f.ms<=start+2000).map(f=>f.dt)),
  allDiagnostics:stats(all.map(f=>f.dt)),outsideExtraction:stats(all.filter(f=>!f.extraction).map(f=>f.dt)),
  allRaf:stats(raf.slice(1).map((v,i)=>v[2]-raf[i][2])),
  rafStamps:stats(raf.slice(1).map((v,i)=>v[1]-raf[i][1])),extracts,
  glEvents:all.filter(f=>f.links||f.glWait>=2),changes,triggers,
  slow:all.filter(f=>f.dt>32),tasks:obs.tasks,initial:{geo:frames[0].geo,textures:frames[0].textures,draws:frames[0].draws,triangles:frames[0].triangles}}
 console.log(JSON.stringify(result,null,2))
}
