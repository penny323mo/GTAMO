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
for(const file of reports){
 assert.match(file,/^evidence\/roma\/[a-z0-9-]+\/(chromium|webkit)-play-(webgl|auto)\/report\.json$/)
 const r=JSON.parse(readFileSync(file))
 assert.equal(r.build,build)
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
 const target=r.foldDrive?'bike-door bike-seated drive-folded':required[r.task]
 let preceding=0
 for(const wanted of target.split(' ').filter(Boolean)){
   const at=labels.indexOf(wanted)
   assert.ok(at>preceding,file+' requires '+wanted)
   preceding=at
 }
 if(r.task==='guide')assert.equal(r.guidePress.writes,0)
 if(r.foldDrive){
   assert.ok(r.foldDrive.after<r.foldDrive.first)
   assert.ok(Math.abs(r.foldDrive.turn)>.001&&Math.abs(r.foldDrive.look)>.085)
 }
 if(r.layouts){
   assert.deepEqual(r.layouts.map(o=>o.id),duo.map(o=>o.id))
   assert.deepEqual(r.layouts.flatMap(o=>o.invalid),[])
 }
 const shots={}
 for(const e of r.events){
   assert.match(e.label,/^[a-z0-9-]+$/)
   assert.equal(e.safeCamera,true,file+' camera '+e.label)
   assert.equal(e.streetPlay.items,17)
   assert.equal(e.pngSha256,digest(file.replace('report.json',e.label+'.png')))
   shots[e.label]=e.pngSha256
 }
 const {task,driver,version,renderer,origin,offline,at,guidePress,foldDrive}=r
 out.checks.push({task,driver,version,renderer,origin,offline,at,guidePress,foldDrive,layouts:r.layouts?.length??0,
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
