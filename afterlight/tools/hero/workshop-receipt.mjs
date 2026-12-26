// Verify workshop controls and storage using retained, per-run browser evidence.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {dirname} from 'node:path'
import {duo} from './duo-sizes.mjs'

const [build,...reports]=process.argv.slice(2)
assert.match(build,/^[a-f0-9]{20}$/)
const hosts=['https://penny323mo.github.io/GTAMO-play/','https://gtamo.vercel.app/']
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex')
const out={build,physicalDevice:false,checks:[],tool:hash('tools/hero/workshop.mjs'),driver:hash('tools/hero/service-driver.mjs')}
const local=['repair','recover','drive','travel','layouts','conflict','future','corrupt','unavailable']
const live=['repair','recover','drive','layouts','travel']
const expected=new Set()
for(const engine of ['chromium','webkit']){
 for(const task of local)expected.add(['loopback',engine,task].join(' '))
 const origin=hosts[engine==='chromium'?0:1]
 for(const task of live)expected.add([origin,engine,task].join(' '))
}
for(const path of reports){
 assert.match(path,/^evidence\/roma\/[a-z0-9-]+\/workshop-(chromium|webkit)\/report\.json$/)
 const data=JSON.parse(readFileSync(path))
 const {origin,engine,task,events,shots,at,version}=data
 const key=[origin,engine,task].join(' ')
 assert.ok(expected.delete(key),'missing or duplicate '+key)
 assert.equal(data.build,build,path)
 assert.equal(data.physicalDevice,false)
 assert.equal(data.mobileEmulation,task!=='drive')
 assert.ok(version&&Number.isFinite(Date.parse(at)))
 assert.equal(data.ok,true)
 assert.deepEqual(data.errors,[])
 const byLabel=new Map(events.map(e=>[e.label,e]))
 assert.equal(byLabel.size,events.length)
 const renderer=engine==='chromium'?'WebGPU':'WebGL2'
 for(const event of events)assert.equal(event.backend,renderer)
 assert.ok(Object.keys(shots).length>0)
 for(const [label,value] of Object.entries(shots)){
   assert.match(label,/^[a-z0-9-]+$/)
   assert.ok(byLabel.has(label))
   assert.equal(hash(dirname(path)+'/'+label+'.png'),value)
 }
 const cash=(label,n)=>assert.equal(byLabel.get(label)?.service.cash,n,label)
 const check={origin,engine,task,version,renderer,at,source:hash(path),shots}
 const last=events.at(-1).service
 if(task==='layouts'){
   assert.equal(data.layouts.length,52)
   for(const phase of ['tow','repair'])for(const v of duo)for(const what of ['idle','quote']){
     const rec=data.layouts.find(e=>e.label===phase+' '+v.id+' '+what)
     assert.equal(rec.width,v.width);assert.equal(rec.height,v.height)
     if(engine==='chromium')assert.ok(rec.safe.left>0&&rec.safe.right>0&&rec.safe.left!==rec.safe.right)
   }
   for(const rec of data.layouts)assert.deepEqual(rec.bad,[])
   assert.equal(last.cash,0);assert.equal(last.damage,0)
   check.layouts=data.layouts.length
 }else if(task==='drive'){
   const route=data.route
   assert.ok(route.length>70)
   for(const s of route)assert.ok(s.safeCamera&&s.contacts===0&&s.damage===.25)
   assert.equal(byLabel.get('arrive-by-car').service.inBay,true)
   assert.equal(byLabel.get('desktop-quote').service.price,42)
   assert.equal(data.repairCondition,'車況 100%')
   cash('desktop-quote',300);cash('desktop-repaired',258)
   assert.equal(byLabel.get('stepped-out').drive,null)
   assert.equal(last.id,'curb:6601');assert.equal(last.damage,0);assert.equal(last.cash,258)
   const metres=route.slice(1).reduce((total,d,i)=>total+Math.hypot(d.x-route[i].x,d.z-route[i].z),0)
   assert.ok(metres>45&&metres<55)
   assert.equal(data.recovered,true)
   check.drive={samples:route.length,metres,contacts:0,charge:42,reboarded:data.recovered}
 }else if(task==='repair'){
   cash('tow-quote',155);cash('fold',155);cash('towed',120);cash('repair-offer',120);cash('repaired',0)
   assert.equal(last.cash,0);assert.equal(last.damage,0);assert.equal(last.save,'loaded')
   assert.equal(data.recovered,true)
 }else if(task==='recover'){
   cash('paid',120);cash('paid-again',120);cash('redelivered',120);cash('finished',0)
   assert.equal(byLabel.get('paid-again').service.towFee,0)
   assert.equal(last.damage,0);assert.equal(data.recovered,true)
 }else if(task==='travel'){
   assert.equal(byLabel.get('restored').service.stop,'lotus')
   assert.equal(last.stop,'roma');assert.equal(last.save,'loaded')
   assert.equal(data.recovered,true)
 }else{
   assert.equal(last.save,task)
   assert.equal(data.protected,true)
 }
 out.checks.push(check)
}
assert.deepEqual([...expected],[])
assert.equal(out.checks.length,new Set(out.checks.map(c=>c.source)).size)
writeFileSync('evidence/workshop-'+build+'.json',JSON.stringify(out,null,2)+'\n',{flag:'wx'})
console.log('verified',out.checks.length,'workshop reports,',out.checks.reduce((n,c)=>n+Object.keys(c.shots).length,0),'screens and',
 out.checks.reduce((n,c)=>n+(c.layouts??0),0),'Duo layouts')
