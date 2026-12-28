// node tools/hero/curb-geometry.mjs PREVIOUS_AFTERLIGHT [CANDIDATE_DIST]
// CPU-only. Each cold sample runs in a new process. The worker runs the
// sealed production chunk. Geometry checks are outside the timed take().
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {Worker} from 'node:worker_threads'
import {Vector3} from 'three'
import {romaParking} from '../../src/roma/parked-layout.ts'
import {romaCurb} from '../../src/roma/furnish-layout.ts'

const [previous,dist='dist',mode,chunk]=process.argv.slice(2)
assert.ok(previous,'Pass the earlier afterlight source directory, with its installed dependencies')
const root=fileURLToPath(new URL('../../',import.meta.url)),script=fileURLToPath(import.meta.url)
const sha=data=>createHash('sha256').update(data).digest('hex')
const ms=n=>Number(n.toFixed(3))
const now=()=>performance.now()
const stats=times=>{
 const a=times.toSorted((x,y)=>x-y)
 return {n:a.length,p50:ms(a[Math.floor(a.length*.5)]),p90:ms(a[Math.floor(a.length*.9)]),max:ms(a.at(-1))}
}

if(!mode){
 const {build,files}=JSON.parse(readFileSync(resolve(dist,'version.json')))
 const chunks=Object.keys(files).filter(n=>/^assets\/curb-worker-[\w-]+\.js$/.test(n))
 assert.equal(chunks.length,1)
 const worker=chunks[0],code=readFileSync(resolve(dist,worker))
 assert.equal(sha(code),files[worker])
 assert.ok(readFileSync(resolve(dist,'sw.js'),'utf8').includes(JSON.stringify(worker)))
 const source=base=>Object.fromEntries(['parked','curb-drive','curb-lamps','curb-axles'].map(name=>
  [name,sha(readFileSync(resolve(base,'src/roma/'+name+'.ts')))]))
 const before=source(previous),after=source(root)
 assert.notEqual(before['curb-drive'],after['curb-drive'],'The baseline must predate prebuilt forms')
 const runs=Number(process.env.SAMPLES??3)
 assert.ok(Number.isInteger(runs)&&runs>=1&&runs<=12)
 const modes=['original','ready','early','unavailable']
 const samples=[]
 for(let i=0;i<runs;i++)for(let j=0;j<modes.length;j++){
  const channel=modes[(i+j)%modes.length]
  const row=JSON.parse(execFileSync(process.execPath,[script,previous,dist,channel,worker],{encoding:'utf8',timeout:30000}))
  if(samples.length)assert.equal(row.geometry,samples[0].geometry,channel+' geometry changed')
  samples.push(row)
 }
 const summary={}
 for(const mode of modes){
  const rows=samples.filter(row=>row.mode===mode)
  summary[mode]={createParked:stats(rows.map(r=>r.createParked)),first:stats(rows.map(r=>r.first)),
   repeats:stats(rows.flatMap(r=>r.repeats)),allCars:stats(rows.flatMap(r=>r.allCars))}
 }
 console.log(JSON.stringify({node:process.version,build,worker,workerBytes:code.length,workerSHA:sha(code),before,after,
  measurement:'Node CPU in ms, separate fresh processes. No renderer, GPU, browser, network or physical device.',
  matchingBoardings:samples.length*85,summary,samples},null,2))
}else{
 const placements=romaParking(romaCurb),focus=placements.find(p=>p.seed===6601)
 assert.ok(focus);assert.equal(placements.length,53)
 const {createParked}=await import(pathToFileURL(resolve(mode==='original'?previous:root,'src/roma/parked.ts')))
 const done=Promise.withResolvers()
 let jobs=0,stops=0,packets=0,bytes=0,firstPacket,prepared
 const threaded=mode==='ready'||mode==='early'
 delete globalThis.Worker
 if(threaded)globalThis.Worker=class {
  constructor(){
   jobs++
   this.thread=new Worker(`
    const {parentPort,workerData}=require('node:worker_threads')
    globalThis.self=globalThis
    globalThis.postMessage=(data,options)=>parentPort.postMessage(data,options)
    import(workerData).then(()=>parentPort.on('message',data=>globalThis.onmessage({data})))
   `,{eval:true,workerData:pathToFileURL(resolve(dist,chunk)).href})
   this.thread.on('error',done.reject)
   this.thread.on('message',data=>{
    firstPacket??=ms(now()-start)
    packets++
    function count(value){
     if(ArrayBuffer.isView(value))bytes+=value.byteLength
     else if(value&&typeof value==='object')for(const child of Object.values(value))count(child)
    }
    count(data)
    this.onmessage({data})
   })
  }
  postMessage(data){this.thread.postMessage(data)}
  terminate(){
   stops++
   prepared=ms(now()-start)
   this.thread.terminate().then(done.resolve,done.reject)
  }
 }
 const start=now(),fleet=createParked(placements)
 const constructed=ms(now()-start)
 const hash=createHash('sha256'),record=value=>hash.update(JSON.stringify(value))
 function take(p){
  assert.ok(fleet.restoreDamage(p.seed,.46))
  fleet.update(new Vector3(p.x,1,2),.62,.18)
  const enter=now(),active=fleet.take(p.seed),elapsed=ms(now()-enter)
  active.sync({...active.target,speed:-1,distance:1.75,steer:.46,signal:1},true)
  active.root.updateMatrixWorld(true)
  record([active.target,fleet.colliders])
  active.root.traverse(o=>{
   record([o.name,o.matrixWorld.elements,o.castShadow,o.receiveShadow,o.morphTargetInfluences])
   if(!o.isMesh)return
   const g=o.geometry
   record([g.groups,g.boundingBox,g.boundingSphere])
   for(const a of [o.instanceMatrix,g.index,...Object.values(g.attributes),...Object.values(g.morphAttributes).flat()]){
    if(!a)continue
    record([a.array.constructor.name,a.itemSize,a.normalized])
    hash.update(a.array)
   }
   for(const m of [o.material].flat())record([m.name,m.color,m.emissive,m.emissiveIntensity,m.roughness,m.metalness,m.opacity])
  })
  assert.ok(fleet.park(active.target))
  record(fleet.colliders)
  return elapsed
 }
 try{
  if(mode==='ready')await done.promise
  if(mode==='early')assert.equal(packets,0)
  const first=take(focus)
  if(mode==='early')await done.promise
  const repeats=Array.from({length:31},()=>take(focus))
  const allCars=placements.map(take)
  if(threaded){
   assert.deepEqual([jobs,stops,packets],[1,1,6])
   assert.ok(bytes>0&&bytes<7*1024*1024)
  }
  console.log(JSON.stringify({mode,createParked:constructed,firstPacket,prepared,jobs,stops,packets,bytes,
   first,repeats,allCars,geometry:hash.digest('hex')}))
 }finally{fleet.dispose()}
}
