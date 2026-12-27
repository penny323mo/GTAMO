// Hash the original reports and PNGs. Keep the large captures on the project disk.
import {strict as assert} from 'node:assert'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {duo} from './duo-sizes.mjs'

const digest=path=>createHash('sha256').update(readFileSync(path)).digest('hex')
const build=process.argv[2],reports=process.argv.slice(3)
assert.match(build,/^[a-f0-9]{20}$/)
const hosts=['https://penny323mo.github.io/GTAMO-play/','https://gtamo.vercel.app/']
const out={build,physicalDevice:false,tool:digest('tools/hero/street-play.mjs'),checks:[]}
const required={
 car:'car-door car-seated car-resumed car-drive car-exit car-return car-home',
 bike:'bike-door bike-seated bike-resumed bike-drive bike-exit bike-return bike-home',
 resident:'talk reply punch answer hit dodge guard counter kick return',
 hail:'roadside hail waiting seated driving alight return',
 prop:'carry throw bin pick-bin throw-bin',guide:'',interrupt:'pause-in-throw after-pause after-guide'
}
const angle=n=>Math.atan2(Math.sin(n),Math.cos(n))
// Reconstruct the eye from the original vectors, independently of the recorded deltas.
function camera(d,task){
 assert.equal(d.drive,task)
 assert.equal(d.safeCamera,true)
 assert.ok(Number.isSafeInteger(d.frame)&&d.frame>0&&d.age>=0)
 for(const v of [d.camera,d.target])assert.ok(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))
 assert.ok([d.age,d.x,d.z,d.speed,d.heading,d.yaw,d.bearing,d.tilt].every(Number.isFinite))
 const dx=d.target[0]-d.camera[0],dz=d.target[2]-d.camera[2],range=Math.hypot(dx,dz)
 assert.ok(range>1&&Math.hypot(d.target[0]-d.x,d.target[2]-d.z)<.002)
 const bearing=Math.atan2(dx,dz),tilt=Math.atan2(d.camera[1]-d.target[1],range)
 assert.ok(Math.abs(angle(d.bearing-bearing))<1e-9&&Math.abs(d.tilt-tilt)<1e-9)
 assert.ok(Math.abs(angle(d.yaw-d.heading))<1e-6&&Math.abs(angle(bearing-d.heading))<.08)
 return {bearing,tilt}
}
function checkDrive(r){
 const {task,driver,driveLock,foldDrive:f}=r
 assert.ok(['bike','car'].includes(task))
 const {points,width,height,input,before,held,after}=driveLock
 assert.equal(input,driver==='chromium'?'cdp-touch':'mouse')
 assert.ok([width,height].every(Number.isSafeInteger)&&width>0&&height>0)
 assert.equal(points.length,5)
 for(const [i,p] of points.entries()){
   assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>width/2&&p.x<width&&p.y>0&&p.y<height)
   assert.equal(p.x,points[0].x-58*i/4)
   assert.equal(p.y,points[0].y+24*i/4)
 }
 const start=camera(before,task)
 assert.equal(before.speed,0)
 assert.ok(before.frame>=r.events.find(e=>e.label===task+'-resumed').frame)
 assert.ok(held.frame>before.frame&&held.age>=before.age+.28&&after.frame>=held.frame+4&&after.age>=held.age)
 for(const d of [held,after]){
   const eye=camera(d,task)
   assert.ok(d.speed===0&&Math.hypot(d.x-before.x,d.z-before.z)<.002&&Math.abs(angle(d.heading-before.heading))<.001)
   assert.ok(Math.abs(angle(eye.bearing-start.bearing))<.012&&Math.abs(eye.tilt-start.tilt)<.012)
 }
 if(!f)return
 assert.equal(driver,'chromium')
 const {base,moving,first,after:end}=f.samples
 const a=camera(base,task),b=camera(moving,task)
 camera(first,task);camera(end,task)
 assert.ok(base.frame>=after.frame&&moving.frame>base.frame&&first.frame>=moving.frame&&end.frame>first.frame+10)
 assert.ok(end.frame<=r.events.find(e=>e.label==='drive-folded').frame)
 assert.equal(base.speed,0)
 assert.ok(moving.speed>1&&end.speed>=0&&end.speed<first.speed)
 assert.equal(f.before,base.speed);assert.equal(f.first,first.speed);assert.equal(f.after,end.speed)
 const turn=angle(moving.heading-base.heading),look=angle(b.bearing-a.bearing)
 assert.ok([f.turn,f.look].every(Number.isFinite)&&Math.abs(f.turn-turn)<1e-9&&Math.abs(f.look-look)<1e-9)
 assert.ok(Math.abs(turn)>.001&&Math.abs(look)>.001&&Math.abs(angle(look-turn))<.012)
 assert.ok(Math.abs(angle(end.heading-first.heading))<.085)
}
for(const file of reports){
 assert.match(file,/^evidence\/roma\/[a-z0-9-]+\/(chromium|webkit)-play-(webgl|auto)\/report\.json$/)
 const r=JSON.parse(readFileSync(file))
 assert.equal(r.build,build)
 assert.equal(r.script,out.tool,file+' requires the current street-play producer')
 assert.ok(['webkit','chromium'].includes(r.driver)&&['auto','webgl'].includes(r.backend))
 assert.ok(file.endsWith('/'+r.driver+'-play-'+r.backend+'/report.json'))
 assert.equal(r.start,'#newGame')
 assert.equal(typeof r.offline,'boolean')
 if(r.offline)assert.equal(r.restart,'#continueGame')
 assert.equal(r.ok,true,file)
 assert.deepEqual(r.errors,[])
 assert.equal(r.physicalDevice,false)
 assert.equal(r.mobileEmulation,true)
 assert.equal(r.renderer,r.backend==='auto'?'WebGPU':'WebGL2')
 assert.ok(r.origin==='loopback'||hosts.includes(r.origin))
 assert.ok(Object.hasOwn(required,r.task))
 const labels=r.events.map(e=>e.label)
 assert.equal(labels[0],'spawn')
 assert.equal(labels.length,new Set(labels).size)
 const target=r.foldDrive?[r.task+'-door',r.task+'-seated',r.task+'-resumed','drive-folded'].join(' '):required[r.task]
 let preceding=0
 for(const wanted of target.split(' ').filter(Boolean)){
   const at=labels.indexOf(wanted)
   assert.ok(at>preceding,file+' requires '+wanted)
   preceding=at
 }
 if(r.task==='guide')assert.equal(r.guidePress.writes,0)
 if(r.foldDrive||r.task==='bike'||r.task==='car')checkDrive(r)
 if(r.layouts){
   assert.deepEqual(r.layouts.map(o=>o.id),duo.map(o=>o.id))
   assert.deepEqual(r.layouts.flatMap(o=>o.invalid),[])
   if(r.driveLock)for(const row of r.layouts){
     assert.equal(row.name,'drive')
     const keys=row.boxes.map(b=>b.control)
     assert.equal(keys.filter(k=>k==='BrakeReverse').length,1)
     assert.ok(keys.includes('ShiftLeft')&&!keys.includes('Space')&&!keys.includes('Reverse'))
   }
 }
 const shots={}
 for(const e of r.events){
   assert.match(e.label,/^[a-z0-9-]+$/)
   assert.equal(e.safeCamera,true,file+' camera '+e.label)
   assert.equal(e.streetPlay.items,17)
   assert.equal(e.pngSha256,digest(file.replace('report.json',e.label+'.png')))
   shots[e.label]=e.pngSha256
 }
 const {task,driver,version,renderer,origin,offline,at,guidePress,driveLock,foldDrive}=r
 out.checks.push({task,driver,version,renderer,origin,offline,at,guidePress,driveLock,foldDrive,layouts:r.layouts?.length??0,
   sourceReport:digest(file),shots})
}
for(const origin of hosts){
 for(const task of Object.keys(required)){
   assert.ok(out.checks.some(c=>c.origin===origin&&c.task===task&&!c.foldDrive),origin+' '+task)
 }
}
for(const task of ['prop','hail','resident','bike','car'])assert.ok(out.checks.some(c=>c.offline&&c.task===task),'offline '+task)
assert.ok(out.checks.some(c=>c.foldDrive))
assert.equal(new Set(out.checks.map(c=>c.sourceReport)).size,out.checks.length)
const shots=out.checks.reduce((n,c)=>n+Object.keys(c.shots).length,0)
const layouts=out.checks.reduce((n,c)=>n+c.layouts,0)
writeFileSync('evidence/street-play-'+build+'.json',JSON.stringify(out,null,2)+'\n',{flag:'wx'})
console.log('verified',out.checks.length,'reports,',shots,'screens and',layouts,'layouts for',build)
