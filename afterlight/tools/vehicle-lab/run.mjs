import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {performance} from 'node:perf_hooks'
import {models,createCar} from './controllers.mjs'
import {cases,columns,trial,rounded} from './course.mjs'
import {dt,car} from './common.mjs'
import {viewer} from './viewer.mjs'

export const digest=data=>createHash('sha256').update(data).digest('hex')
const root=fileURLToPath(new URL('../../',import.meta.url))
async function provenance(){
 const lab=(await readdir(join(root,'tools/vehicle-lab'))).filter(n=>n.endsWith('.mjs')).map(n=>'tools/vehicle-lab/'+n)
 const files=[...lab,'package.json','package-lock.json','src/sim/motor.ts','src/sim/vehicle-support.ts',
  'src/sim/axle-dynamics.ts','src/sim/street-drive.ts','src/sim/physics.ts','src/sim/stick-steering.ts',
  'src/life/contacts.ts','src/ui/pedals.ts','src/actors/chassis.ts','src/actors/mounts.ts','src/render/motor-camera.ts']
 const hashes={}
 for(const file of files.sort())hashes[file]=digest(await readFile(join(root,file)))
 return hashes
}
function timing(){
 // Rotate the model order every repeat. Exclude initialization and rendering.
 const samples=Object.fromEntries(models.map(id=>[id,[]])),ticks=180
 const script=Array.from({length:ticks},(_,n)=>({forward:.19,right:.81*Math.sin(n*dt*Math.PI)}))
 for(let i=0;i<33;i++)for(let k=0;k<models.length;k++){
  const id=models[(i+k)%models.length],m=createCar(id,{kmh:50})
  try{
   const t=performance.now()
   for(const input of script)m.step(input)
   if(i>=4)samples[id].push(1000*(performance.now()-t)/ticks)
  }finally{m.free()}
 }
 return Object.fromEntries(models.map(id=>{
  const a=samples[id].sort((a,b)=>a-b)
  return [id,{batches:a.length,ticks,medianUs:rounded(a[Math.floor(a.length/2)]),p95Us:rounded(a[Math.ceil(a.length*.95)-1])}]
 }))
}
export function asCSV(rows){
 const fields=[...new Set(rows.flatMap(x=>Object.keys(x.stats)))].sort()
 return [['model','event','outcome','notes',...fields].join(','),
  ...rows.map(row=>[row.id,row.key,row.status,row.missed.join(' / '),...fields.map(k=>row.stats[k]??'')].join(','))].join('\n')+'\n'
}
export async function run(folder){
 if(!folder)throw Error('請提供全新輸出目錄')
 const out=resolve(folder)
 await mkdir(out,{recursive:false})
 const rows=[],series={}
 for(const e of cases)for(const id of models){
  const {points,...row}=trial(id,e)
  if(points.some(p=>p.length!==columns.length||!p.every(Number.isFinite)))throw Error('Invalid trace '+e.key)
  rows.push(row)
  series[e.key]??={}
  series[e.key][id]=points
 }
 const traces='globalThis.vehicleLab='+JSON.stringify({columns,cases,rows,series,car,dt})+';\n'
 const csv=asCSV(rows)
 const report={generatedAt:new Date().toISOString(),runtime:{node:process.version,platform:process.platform,arch:process.arch},
  models,cases,columns,dt,car,hashes:await provenance(),samplesSha256:digest(traces),csvSha256:digest(csv),
  timing:timing(),rows}
 for(const [name,data] of Object.entries({'results.json':JSON.stringify(report,null,2)+'\n',
  'results.csv':csv,'samples.js':traces,'index.html':viewer()})){
  await writeFile(join(out,name),data,{flag:'wx'})
 }
 const counts={}
 for(const r of rows)counts[r.status]=(counts[r.status]??0)+1
 console.log(JSON.stringify({cases:cases.length,runs:rows.length,counts,rowsSha256:report.csvSha256,
  tracesSha256:report.samplesSha256,timing:report.timing},null,2))
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1]))await run(process.argv[2])
