// ENGINE=webkit|chromium [GL=1] [RATE=4] [PROFILE=1] [LAPS=2] node tools/hero/curb-latency.mjs STAGE NEW_OUT
// Fresh browser per trial. The stage is read only. PROFILE builds a separate,
// sealed copy with wall-clock marks. No clock, simulation, camera or shader edits.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,writeFile,mkdir,copyFile,realpath} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {webkit,chromium} from 'playwright'
import {host} from '../static.mjs'
import {enterGame} from './enter-game.mjs'

const [stage,dir]=process.argv.slice(2)
const {ENGINE='webkit',GL='0',RATE='1',PROFILE='0',LAPS='1'}=process.env
assert.ok(stage&&dir&&process.argv.length===4&&['webkit','chromium'].includes(ENGINE))
assert.ok(['1','4'].includes(RATE)&&(ENGINE==='chromium'||RATE==='1'))
assert.ok(['0','1'].includes(PROFILE)&&/^[1-5]$/.test(LAPS))
assert.ok(['0','1'].includes(GL),'GL must be 0 or 1')
const forceGL=GL==='1',expectedBackend=forceGL?'WebGL2':'WebGPU'
const profile=PROFILE==='1',out=resolve(dir),viewport={width:951,height:669}
const sha=b=>createHash('sha256').update(b).digest('hex')
const json=async(path,data)=>writeFile(join(out,path),JSON.stringify(data,null,2)+'\n',{flag:'wx'})
const inspect=async dist=>{
 const raw=await readFile(join(dist,'version.json')),{files,game,build}=JSON.parse(raw)
 assert.equal(game,'GTAmo');assert.match(build,/^[a-f0-9]{20}$/)
 for(const [name,h] of Object.entries(files)){
  assert.match(name,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.equal(sha(await readFile(join(dist,name))),h,name)
 }
 return {build,manifest:sha(raw),worker:sha(await readFile(join(dist,'sw.js'))),index:files['index.html'],files:Object.keys(files).length}
}
const source=await inspect(stage)
await mkdir(out)
const report={started:new Date().toISOString(),source,script:sha(await readFile(new URL(import.meta.url))),
 engine:ENGINE,forceGL,expectedBackend,rate:+RATE,profile,viewport,dpr:3,physicalDevice:false,complete:false,trials:[]}

// In-memory build hook. Fail closed if the measured source lines changed.
// The native stage and the uninstrumented rebuild must match byte for byte.
async function instrument(){
 const {build}=await import('vite')
 const {rapierAsset}=await import('../rapier-asset.mjs')
 const mark=(id,extra='')=>'globalThis.__curbMark("'+id+'"'+(extra?','+extra:'')+');'
 const rules={
  'src/main.ts':[
   ['  loop=(now:number)=>{','','loop'],
   ['this.drive=this.play.input(ctrl,prior,!!this.exiting)','input','inputDone'],
   ['this.physics.refreshParking()','physics','physicsDone'],
   ['  draw(){','','draw'],
   ['this.life?.step(dt,this.player,this.drive,{x,z},this.exiting&&this.play?.fleet?.exitArea)','life','lifeDone'],
   ['this.play?.advance(dt,this.drive)','play','playDone'],
   ['this.zone!.update(camera.position,night,this.wet)','zone','zoneDone'],
   ['this.hero.pose({time:this.age,speed:driving.speed,vehicle:driving.kind,action:\'drive\',steer:driving.steer})','driver','driverDone'],
   ['this.carCamera.follow(camera,this.focus,driving,this.zone!.obstacles,this.zone!.roma?.cameraBounds,elapsed,this.life?.traffic?.cars)','camera','cameraDone'],
   ['this.life?.draw(camera,this.age,night,this.pools)','actors','actorsDone'],
   ['    renderer.render(scene,camera)\n    this.frames++','render','submitted','renderer.backend?.device?.queue'],
   [`this.mini.draw(this.zone!.data.district,a,a.yaw,bearing,!!driving,performance.now(),
        driving?.kind==='car'&&this.session?repairPoint:undefined)`,'radar','radarDone'],
   ['this.request=requestAnimationFrame(this.loop)','loopDone','']
  ],
  'src/roma/parked.ts':[
   ['active=driveModel(target,f,marks.geometry,sample?.geometryOf)','buildCar','carBuilt'],
   ['refresh();refreshInk(true)','batches','batchesDone']
  ],
  'src/sim/physics.ts':[
   ['this.solids.delete(body.handle)','remove',''],
   ['slot.body=this.insert(box)','create','inserted','slot.body?1:0'],
   ['    if(changed)this.world.step()','broadPhase','stepDone']
  ]
 }
 const touched=[],plugin={name:'curb-timings',enforce:'pre',transform(code,id){
  const file=Object.keys(rules).find(k=>id.endsWith('/'+k))
  if(!file)return
  touched.push(file)
  for(const [match,before,after,value] of rules[file]){
   assert.equal(code.split(match).length,2,'ambiguous or missing '+match)
   code=code.replace(match,()=>'\n'+(before?mark(before):'')+match+(after?';'+mark(after,value):'')+'\n')
  }
  return {code,map:null}
 }}
 const {version}=JSON.parse(await readFile('package.json'))
 async function bundle(name,plugins){
  const root=join(out,name),dist=join(root,'dist')
  await mkdir(join(root,'tools'),{recursive:true})
  await copyFile('package.json',join(root,'package.json'))
  await copyFile('tools/service-worker.js',join(root,'tools/service-worker.js'))
  await build({configFile:false,base:'./',define:{'import.meta.env.VITE_GAME_VERSION':JSON.stringify(version)},
    worker:{format:'es'},build:{target:'es2022',sourcemap:false,outDir:dist,emptyOutDir:false},logLevel:'error',plugins:[rapierAsset(),...plugins]})
  execFileSync(process.execPath,[resolve('tools/seal.mjs')],{cwd:root})
  return dist
 }
 report.rebuilt=await inspect(await bundle('original',[]))
 assert.deepEqual(report.rebuilt,source,'staged release and source differ')
 const dist=await bundle('timed',[plugin])
 assert.deepEqual(touched.sort(),Object.keys(rules).sort())
 report.instrumentedFiles=touched
 return dist
}

function observe(profile){
 const log=window.__curbLog={events:[],frames:[],raf:[],marks:[],longtasks:[],offline:[],pipeline:[],acks:[]}
 const now=()=>performance.now(),supports=PerformanceObserver.supportedEntryTypes??[]
 log.longTaskAvailable=supports.includes('longtask')
 if(log.longTaskAvailable)new PerformanceObserver(list=>{
  for(const e of list.getEntries())log.longtasks.push({start:e.startTime,duration:e.duration})
 }).observe({type:'longtask',buffered:true})
 let active=0
 function rAF(){log.raf.push(now());requestAnimationFrame(rAF)}
 requestAnimationFrame(rAF)
 addEventListener('pointerdown',e=>{
  if(!e.target.closest?.('#touch .use'))return
  const f=log.frames.at(-1),id=log.events.length+1
  log.events.push({id,ms:now(),ts:e.timeStamp,trusted:e.isTrusted,type:e.pointerType,frame:f.frame,drive:f.drive,near:f.near})
  active=id
 },{capture:true,passive:true})
 addEventListener('DOMContentLoaded',()=>{
  const el=document.querySelector('#diagnostics'),canvas=document.querySelector('#world')
  const offline=()=>log.offline.push({ms:now(),mode:document.body.dataset.offline})
  offline()
  new MutationObserver(offline).observe(document.body,{attributes:true,attributeFilter:['data-offline']})
  new MutationObserver(()=>{
   if(!el.textContent)return
   const d=JSON.parse(el.textContent)
   if(!d.streetPlay||log.frames.at(-1)?.frame===d.frame)return
   const {frame,age,x,z,speed,drive,backend,safeCamera,draws,triangles,geo,textures,zoneId}=d
   const row={ms:now(),frame,age,x,z,speed,drive,backend,safeCamera,draws,triangles,geo,textures,zoneId,
     near:d.streetPlay.near,seed:d.streetPlay.curb,id:d.service?.id,buffer:[canvas.width,canvas.height]}
   log.frames.push(row)
   if(active){
    const event=log.events.at(-1)
    if(!event.result&&drive!==event.drive)event.result=frame
    if(event.result&&frame>=event.result+12)active=0
   }
  }).observe(el,{childList:true})
 })
 if(!profile)return
 window.__curbMark=(tag,metadata)=>{
  if(!active)return
  const id=active,ms=now(),frame=log.frames.at(-1).frame+1
  log.marks.push({id,frame,tag,ms,n:typeof metadata==='number'?metadata:undefined})
  if(tag!=='submitted'||!metadata?.onSubmittedWorkDone)return
  // Async queue retirement receipt only. This neither waits for the GPU on
  // the CPU nor measures hardware execution time or display scanout.
  const ack={id,frame,ms};log.acks.push(ack)
  metadata.onSubmittedWorkDone().then(()=>{ack.done=now()},()=>{ack.failed=true})
 }
 log.pipelineMethods=[]
 for(const key of ['createRenderPipeline','createRenderPipelineAsync','createShaderModule','createBuffer','createTexture','createBindGroup']){
  const proto=window.GPUDevice?.prototype,original=proto?.[key]
  if(!original)continue
  try{
   proto[key]=function(...args){
    if(!active)return original.apply(this,args)
    const id=active,ms=now(),result=original.apply(this,args),end=now()
    log.pipeline.push({id,key,ms,end,frame:log.frames.at(-1).frame+1,bytes:key==='createBuffer'?result.size:undefined})
    return result
   }
   if(proto[key]!==original)log.pipelineMethods.push(key)
  }catch{}
 }
}

const round=x=>Math.round(x*100)/100
function summary(log){
 const {frames,events,marks,acks,pipeline,raf,longtasks}=log
 assert.ok(frames.every(f=>f.backend===expectedBackend),'expected '+expectedBackend+' throughout trial')
 assert.equal(events.length,3)
 const rows=events.map((e,i)=>{
  assert.ok(e.trusted&&e.type==='touch'&&e.result>e.frame,'real touch and transition')
  const j=frames.findIndex(r=>r.frame===e.result),f=frames[j],prev=frames[j-1]
  assert.ok(f&&prev&&prev.drive===e.drive&&f.drive!==e.drive&&prev.frame+1===f.frame&&f.safeCamera)
  if(i!==1){assert.equal(e.near,'bay-6601');assert.equal(f.id,'curb:6601');assert.equal(f.drive,'car')}
  else {assert.equal(e.drive,'car');assert.equal(f.drive,null)}
  const local=marks.filter(m=>m.id===e.id&&m.frame===f.frame),times={}
  const ranges={input:['input','inputDone'],car:['buildCar','carBuilt'],batches:['batches','batchesDone'],
    physics:['physics','physicsDone'],remove:['remove','create'],create:['create','broadPhase'],worldStep:['broadPhase','stepDone'],
    driver:['driver','driverDone'],camera:['camera','cameraDone'],actors:['actors','actorsDone'],render:['render','submitted'],
    radar:['radar','radarDone'],loop:['loop','loopDone']}
  for(const [key,[a,b]] of Object.entries(ranges)){
   const spans=local.flatMap((p,k)=>{
    if(p.tag!==a)return []
    const stop=local.slice(k+1).find(m=>m.tag===b)
    return stop?[stop.ms-p.ms]:[]
   })
   if(spans.length)times[key]=round(Math.max(...spans))
  }
  const ack=acks.findLast(m=>m.id===e.id&&m.frame===f.frame)
  const calls=pipeline.filter(p=>p.id===e.id&&p.frame===f.frame)
  const next=raf.find(x=>x>f.ms)
  const gaps=raf.slice(1).flatMap((x,k)=>x>=e.ms&&raf[k]<=f.ms+160?[x-raf[k]]:[])
  const tasks=longtasks.filter(t=>t.start<frames[j+12].ms&&t.start+t.duration>e.ms)
  const nextFrames=frames.slice(j+1,j+13).map((x,n)=>{
   const m=marks.filter(p=>p.id===e.id&&p.frame===x.frame)
   const val=(a,b)=>round((m.findLast(p=>p.tag===b)?.ms??NaN)-(m.find(p=>p.tag===a)?.ms??NaN))
   const q=acks.findLast(p=>p.id===e.id&&p.frame===x.frame)
   return {frame:x.frame,gap:round(x.ms-frames[j+n].ms),...(profile?{loop:val('loop','loopDone'),sim:val('loop','draw'),render:val('render','submitted'),queue:q?.done?round(q.done-q.ms):null}:{})}
  })
  const slowestAfter=nextFrames.sort((a,b)=>b.gap-a.gap)[0]
  if(profile){
   assert.equal(local.filter(m=>m.tag==='remove').length,i===1?0:1)
   assert.equal(local.filter(m=>m.tag==='inserted'&&m.n===1).length,i===1?1:0)
   for(const k of ['physics','loop','input','render','radar',...(i===1?[]:['car','camera','driver'])])assert.ok(k in times,k)
  }
  return {event:['first','exit','repeat'][i],frame:f.frame,fromReadyMs:round(e.ms-frames[0].ms),touchToFrameMs:round(f.ms-e.ms),
   eventDeliveryMs:round(e.ms-e.ts),frameGapMs:round(f.ms-prev.ms),touchToFollowingRafMs:round(next-e.ms),maxRafGapMs:round(Math.max(...gaps)),
   longTasks:log.longTaskAvailable?tasks:null,slowestAfter,geo:[prev.geo,f.geo],textures:[prev.textures,f.textures],draws:[prev.draws,f.draws],
   buffer:f.buffer,offline:log.offline.filter(s=>s.ms<=e.ms).at(-1)?.mode,
   ...(profile?{cpuMs:times,removed:local.filter(m=>m.tag==='remove').length,created:local.filter(m=>m.tag==='inserted'&&m.n===1).length,
    calls:log.pipelineMethods.map(k=>[k,calls.filter(c=>c.key===k).length,round(calls.filter(c=>c.key===k).reduce((n,c)=>n+c.end-c.ms,0))]),
    bufferBytes:log.pipelineMethods.includes('createBuffer')?calls.reduce((sum,c)=>sum+(c.bytes??0),0):null,
    queueAckMs:ack?.done?round(ack.done-ack.ms):null}:{})}
 })
 assert.equal(frames.filter((f,k)=>k&&f.drive!==frames[k-1].drive).length,3)
 assert.ok(frames.every((f,k)=>k===0||f.frame===frames[k-1].frame+1))
 assert.equal(new Set(frames.map(f=>f.zoneId)).size,1)
 return rows
}

async function trial(dist,number){
 const local=await host(dist,'/GTAMO-play/play/')
 const record={number,errors:[],complete:false}
 report.trials.push(record)
 let browser,page
 try{
  browser=ENGINE==='webkit'?await webkit.launch():await chromium.launch({channel:'chromium'})
  record.browser=browser.version()
  page=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:3})
  if(+RATE!==1){
   const session=await page.context().newCDPSession(page)
   await session.send('Emulation.setCPUThrottlingRate',{rate:+RATE})
  }
  page.on('pageerror',e=>record.errors.push(e.message.slice(0,190)))
  page.on('response',r=>{if(r.status()>=400)record.errors.push([r.status(),new URL(r.url()).pathname])})
  await page.addInitScript(observe,profile)
  const url=local.url+'?diagnostics=1'+(forceGL?'&renderer=webgl':'')
  const response=await page.goto(url,{waitUntil:'domcontentloaded'})
  assert.equal(response.status(),200);assert.equal(sha(await response.body()),report.served.index)
  assert.equal(await enterGame(page),'#newGame')
  await page.locator('body[data-ready=yes]').waitFor({timeout:90000})
  const wait=(fn,arg=null)=>page.waitForFunction(fn,arg,{timeout:22000})
  await wait(()=>window.__curbLog.frames.length>0)
  const sample=()=>page.evaluate(()=>window.__curbLog.frames.at(-1))
  const start=await sample()
  record.backend=start.backend;record.initial=start
  assert.equal(start.backend,expectedBackend,'expected '+expectedBackend+' at arrival, got '+start.backend)
  if(forceGL){
   record.webgl2Context=await page.evaluate(()=>{
    const gl=document.querySelector('#world').getContext('webgl2')
    return !!gl&&!gl.isContextLost()
   })
   assert.equal(record.webgl2Context,true,'GL=1 requires a live WebGL2 context on #world')
  }
  const move=async(key,axis,at)=>{
   await page.keyboard.down(key)
   try{await wait(([k,to])=>window.__curbLog.frames.at(-1)[k]>to,[axis,at])}
   finally{await page.keyboard.up(key)}
   await wait(()=>Math.abs(window.__curbLog.frames.at(-1).speed)<.01)
  }
  await move('w','x',33.55);await move('d','z',-6.7)
  for(const drive of ['car',null,'car']){
   const use=page.locator('#touch .use')
   if(drive)await wait(()=>window.__curbLog.frames.at(-1).near==='bay-6601')
   await use.tap()
   await wait(mode=>window.__curbLog.frames.at(-1).drive===mode,drive)
   const f=await sample()
   assert.equal(f.speed,0)
   await wait(frame=>window.__curbLog.frames.at(-1).frame>=frame+30,f.frame)
  }
  await page.locator('body[data-offline=ready]').waitFor({timeout:65000})
  assert.equal(await page.evaluate(async()=>(await (await fetch('./version.json')).json()).build),report.served.build)
  const log=await page.evaluate(()=>window.__curbLog)
  await json('trace-'+number+'.json',log)
  record.trace=sha(await readFile(join(out,'trace-'+number+'.json')))
  record.results=summary(log)
  assert.deepEqual(record.errors,[])
  record.complete=true
  console.log(JSON.stringify({number,backend:record.backend,results:record.results}))
 }catch(e){
  record.error=String(e).slice(0,450)
  if(page)try{
   const raw=await page.evaluate(()=>window.__curbLog)
   await json('incomplete-'+number+'.json',raw)
   console.error(JSON.stringify({last:raw.frames.at(-1),events:raw.events,errors:record.errors}))
  }catch{}
  throw e
 }finally{
  try{await browser?.close()}finally{await local.close()}
 }
}
try{
 const dist=profile?await instrument():await realpath(stage)
 report.served=await inspect(dist)
 for(let i=1;i<=+LAPS;i++)await trial(dist,i)
 report.complete=true
}finally{
 report.finished=new Date().toISOString()
 await json('report.json',report)
}
