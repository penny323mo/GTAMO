// Offline capture audit. Frame intervals describe the renderer diagnostics,
// not scanout frequency. A new cut starts only at a control mode change.
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'

export async function measure(path){
 const read=name=>readFile(join(path,name))
 const r=JSON.parse(await read('report.json')),parts=r.endurance?.segments??[]
 let prior,active,prev,first,count=0,unsafe=0,untrusted=0,inputs=0,cuts=0
 const steps=[],stalls=[],taps=[],switches=[],loads=[],zones=[],pending=[],events=[],seen=new Set()
 const turn=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))*180/Math.PI
 const gap=(a,b)=>Math.hypot(...a.map((x,k)=>x-b[k]))
 const round=x=>Math.round(1000*x)/1000
 for(const chunk of [...parts,{name:'trace.json'}]){
  assert.match(chunk.name,/^trace(?:-part-\d{3})?\.json$/)
  const b=await read(chunk.name)
  if(chunk.hash)assert.equal(createHash('sha256').update(b).digest('hex'),chunk.hash)
  const data=JSON.parse(b)
  pending.push(...data.inputs)
  let local=0
  for(const f of data.frames){
   first??=f
   assert.ok(!prev||f.frame>prev.frame&&f.ms>=prev.ms,'frame order')
   while(pending[0]?.ms<=f.ms){
     const e=pending.shift()
     inputs++
     if(!e.trusted)untrusted++
     if(e.type==='pointerdown'&&/^Key[FG]$/.test(e.control))taps.push([e.control,round(e.ms-first.ms)])
   }
   if(!f.safeCamera)unsafe++
   const mode=!!f.drive
   count++
   if(prev){
    const dt=round(f.ms-prev.ms)
    steps.push(dt)
    if(dt>=50)stalls.push({ms:dt,at:round(f.age),zone:f.zone,from:prev.zone,x:round(f.x),z:round(f.z),
       deltaGeometry:f.geo-prev.geo,deltaTex:f.textures-prev.textures,chunk:chunk.name,index:local})
    if(prev.zone!==f.zone)zones.push({from:prev.zone,to:f.zone,at:round(f.age),ms:dt})
    if(mode!==!!prev.drive){
      active={seated:mode,at:round(f.age),firstStep:round(gap(f.camera,prev.camera)),maxEye:0,maxHeading:0,maxHip:0,open:0,roll:0}
      switches.push(active);cuts++
    }
    if(active&&(f.doorMotion||prev.doorMotion||mode!==!!prev.drive)){
      active.maxEye=Math.max(active.maxEye,round(gap(f.camera,prev.camera)))
      active.maxHeading=Math.max(active.maxHeading,round(turn(f.bearing,prev.bearing)))
      if(f.doorFrame?.hip&&prev.doorFrame?.hip)active.maxHip=Math.max(active.maxHip,round(gap(f.doorFrame.hip,prev.doorFrame.hip)))
      if(f.doorFrame?.leaf>.95)active.open++
      active.roll=Math.max(active.roll,Math.abs(f.speed))
    }
   }
   const impact=f.impact,now=impact&&[impact.id,impact.kind,impact.chain].join(':')
   if(impact&&(!prior||now!==prior||impact.frames>prev.impact.frames)){
     events.push({at:round(f.age),id:impact.id,kind:impact.kind,chain:impact.chain,hp:f.targetHp,player:f.hp,
       visualGapMm:f.gap!=null?round(f.gap*1e3):null})
   }
   if(f.locomotion?.clip)seen.add(f.locomotion.clip)
   prior=now
   prev=f;local++
  }
  if(r.endurance&&local)loads.push([round(prev.age),prev.geo,prev.textures,chunk.heap?.usedSize??null])
 }
 const elapsed=prev.ms-first.ms
 steps.sort((a,b)=>a-b)
 const quantile=p=>steps[Math.floor((steps.length-1)*p)]
 return {build:r.build,engine:r.engine,action:r.action,physicalDevice:r.physicalDevice,scenarioPassed:r.complete,
    manifest:r.manifest,evidenceSha:r.recordings?.[r.action]?.sha256,duration:round(elapsed/1000),count,
    submittedHz:round((count-1)*1000/elapsed),p50:quantile(.5),p95:quantile(.95),p99:quantile(.99),
    worst:steps.at(-1),over50ms:stalls.length,over100ms:stalls.filter(e=>e.ms>100).length,
    stalls,zones,loads,unsafe,inputs,untrusted,afterLastFrame:pending.length,clips:[...seen],
    cuts,switches,taps,events}
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
 const records={}
 for(const dir of process.argv.slice(2))records[dir.split('/').at(-1)]=await measure(dir)
 console.log(JSON.stringify(records,null,2))
}
