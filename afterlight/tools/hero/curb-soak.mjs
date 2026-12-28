// ENGINE=chromium|webkit [GL=1] node tools/hero/curb-soak.mjs SEALED_STAGE NEW_OUTPUT
// One local page, natural time, normal new-game flow. No recording or forced GC.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,realpath,writeFile} from 'node:fs/promises'
import {basename,dirname,join,resolve,sep} from 'node:path'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {enterGame} from './enter-game.mjs'

const [stage,destination]=process.argv.slice(2),{ENGINE='chromium',GL='0'}=process.env
assert.ok(stage&&destination&&process.argv.length===4,'Supply a local sealed stage and a new output directory')
assert.ok(!process.env.SITE&&['webkit','chromium'].includes(ENGINE)&&['0','1'].includes(GL),'Local runs only')
const dist=await realpath(stage),out=join(await realpath(dirname(resolve(destination))),basename(resolve(destination)))
assert.ok(out!==dist&&!out.startsWith(dist+sep),'Keep evidence outside the served game')
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const viewport={width:951,height:669},dpr=3,cycles=12,settleFrames=24
async function inspect(){
 const raw=await readFile(join(dist,'version.json')),{game,build,files}=JSON.parse(raw)
 assert.equal(game,'GTAmo');assert.match(build,/^[a-f0-9]{20}$/)
 for(const [file,digest] of Object.entries(files)){
  assert.match(file,/^(?:assets\/)?[\w-][\w.-]*$/)
  assert.equal(sha(await readFile(join(dist,file))),digest,file)
 }
 return {build,manifest:sha(raw),worker:sha(await readFile(join(dist,'sw.js'))),index:files['index.html']}
}
const source=await inspect()
const report={started:new Date().toISOString(),source,script:sha(await readFile(new URL(import.meta.url))),
 engine:ENGINE,forceGL:GL==='1',physicalDevice:false,site:'loopback',viewport,dpr,cycles,settleFrames,
 complete:false,errors:[],samples:[]}
await mkdir(out)

// Never store JS handles, consoles, diagnostics history or GPU objects. The
// only page-side samples are the latest scalars and one fixed timing buffer.
function observe(){
 const api=window.__curbSoak={current:null,presses:0,transitions:0,missing:0,lost:0,hidden:0,changes:0,
  otherCar:0,otherZone:0,methods:[],gpu:{},longTasks:PerformanceObserver.supportedEntryTypes?.includes('longtask')??false}
 const gaps=new Float64Array(4096)
 let phase,zone
 const now=()=>performance.now()
 const hook=(proto,name,count)=>{
  const fn=proto?.[name]
  if(typeof fn!=='function')return false
  const wrapped=function(...args){
   const result=Reflect.apply(fn,this,args)
   count(result,args[0],this)
   return result
  }
  try{proto[name]=wrapped}catch{return false}
  if(proto[name]!==wrapped)return false
  api.methods.push(name)
  return true
 }
 function pair(id,creator,create,owner,release){
  const refs=new WeakSet(),stats={created:0,released:0}
  if(!hook(creator,create,obj=>{
   if(obj){refs.add(obj);stats.created++}
  }))return
  // Explicit API release only. Counts do not imply residency or GPU bytes.
  const paired=hook(owner,release,(_,arg,self)=>{
   if(refs.delete(creator===owner?arg:self))stats.released++
  })
  api.gpu[id]={stats,paired}
 }
 const gl=window.WebGL2RenderingContext?.prototype,gpu=window.GPUDevice?.prototype
 for(const name of ['Buffer','Texture','Program','Shader','Framebuffer','Renderbuffer',
  'VertexArray','Sampler','Query','TransformFeedback'])pair('gl'+name,gl,'create'+name,gl,'delete'+name)
 pair('gpuBuffer',gpu,'createBuffer',window.GPUBuffer?.prototype,'destroy')
 pair('gpuTexture',gpu,'createTexture',window.GPUTexture?.prototype,'destroy')
 for(const name of ['createBindGroup','createShaderModule','createRenderPipeline','createRenderPipelineAsync',
  'createComputePipeline','createComputePipelineAsync']){
  const stats={created:0}
  if(hook(gpu,name,()=>stats.created++))api.gpu[name]={stats,paired:false}
 }
 if(api.longTasks)new PerformanceObserver(list=>{
  for(const e of list.getEntries())if(phase&&e.startTime>=phase.startMs){
   phase.tasks++;phase.longestTask=Math.max(phase.longestTask,e.duration)
  }
 }).observe({type:'longtask'})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)api.hidden++})
 document.addEventListener('webglcontextlost',()=>api.lost++,true)
 addEventListener('pointerdown',e=>{
  if(!e.target.closest?.('#touch .use'))return
  api.presses++
  const f=api.current,ms=now()
  if(!phase||!f)return
  phase.taps++
  phase.press={trusted:e.isTrusted,type:e.pointerType,ms,deliveryMs:ms-e.timeStamp,frame:f.frame,from:f.drive,near:f.near}
 },{capture:true,passive:true})
 addEventListener('pointermove',e=>{
  if(phase?.kind==='turn'&&e.isTrusted&&e.buttons===1&&e.target.id==='world')phase.drags++
 },{capture:true,passive:true})
 addEventListener('DOMContentLoaded',()=>{
  const node=document.querySelector('#diagnostics'),canvas=document.querySelector('#world')
  new MutationObserver(()=>{
   if(!node.textContent)return
   const ms=now(),d=JSON.parse(node.textContent),s=d.streetPlay,prev=api.current
   if(!s||!d.frame||d.frame===prev?.frame)return
   const {frame,age,x,z,speed,yaw,drive,camera,safeCamera,backend,zoneId,geo,textures,draws,triangles}=d
   const current=api.current={ms,frame,age,x,z,speed,yaw,drive,camera,safeCamera,backend,zoneId,geo,textures,draws,triangles,
    near:s.near,action:s.action,curb:s.curb,id:d.service?.id,
    busy:!!s.doorMotion||d.boarding!==undefined||d.disembark!==undefined,
    width:canvas.width,height:canvas.height,offline:document.body.dataset.offline}
   if(!prev)return
   if(frame!==prev.frame+1)api.missing++
   if(current.width!==prev.width||current.height!==prev.height){
    api.changes++
    if(phase)phase.resizes++
   }
   if(drive!==null&&(drive!=='car'||s.curb!==6601||current.id!=='curb:6601'))api.otherCar++
   if(zone!==undefined&&zone!==zoneId)api.otherZone++
   if(drive!==prev.drive)api.transitions++
   if(!phase)return
   const gap=ms-prev.ms
   if(phase.frames<gaps.length)gaps[phase.frames]=gap
   phase.frames++;phase.over50+=Number(gap>50);phase.over100+=Number(gap>100)
   if(!safeCamera)phase.unsafe++
   if(gap>phase.maxGap){phase.maxGap=gap;phase.slowestFrame=frame}
   const a=phase.start
   phase.movement=Math.max(phase.movement,Math.hypot(x-a.x,z-a.z))
   phase.cameraTravel=Math.max(phase.cameraTravel,Math.hypot(camera[0]-a.camera[0],camera[2]-a.camera[2]))
   phase.topSpeed=Math.max(phase.topSpeed,Math.abs(speed))
   if(drive!==prev.drive){
    phase.switches++
    const press=phase.press
    if(press){
     press.frameGapMs=gap;press.touchToFrameMs=ms-press.ms;press.result=frame;press.to=drive
     press.vehicle=current.id
     requestAnimationFrame(()=>{press.touchToNextRafMs=now()-press.ms})
    }
   }
  }).observe(node,{childList:true})
 },{once:true})
 api.begin=kind=>{
  if(!api.current||phase)throw Error('Invalid soak phase')
  zone??=api.current.zoneId
  phase={kind,start:api.current,startMs:now(),frames:0,over50:0,over100:0,maxGap:0,
   tasks:0,longestTask:0,resizes:0,taps:0,switches:0,drags:0,movement:0,cameraTravel:0,topSpeed:0,unsafe:0}
 }
 api.snapshot=()=>{
  const c=document.querySelector('#world'),v=window.visualViewport,counts={}
  const context=api.current.backend==='WebGL2'?c.getContext('webgl2'):null
  for(const [name,{stats,paired}] of Object.entries(api.gpu)){
   counts[name+'Created']=stats.created
   if(paired){
    counts[name+'Released']=stats.released
    counts[name+'Balance']=stats.created-stats.released
   }
  }
  return {end:api.current,counts,display:{screen:[screen.width,screen.height],window:[innerWidth,innerHeight],
   visual:v?[v.width,v.height,v.scale]:null,css:[c.clientWidth,c.clientHeight],dpr:devicePixelRatio,
   buffer:[c.width,c.height],drawingBuffer:context?[context.drawingBufferWidth,context.drawingBufferHeight]:null}}
 }
 api.end=()=>{
  const p=phase
  if(!p||p.frames<1||p.frames>gaps.length)throw Error('No frame or timing buffer exceeded')
  phase=undefined
  const ordered=gaps.slice(0,p.frames).sort()
  const at=q=>ordered[Math.ceil(q*ordered.length)-1]
  return {...p,...api.snapshot(),durationMs:now()-p.startMs,deltaYaw:api.current.yaw-p.start.yaw,
   p50:at(.5),p95:at(.95),p99:at(.99)}
 }
 api.audit=()=>{
  const {presses,transitions,missing,lost,hidden,changes,otherCar,otherZone,methods,longTasks}=api
  return {presses,transitions,missing,lost,hidden,changes,otherCar,otherZone,methods,longTasks}
 }
}

const median=xs=>{
 const a=xs.slice().sort((x,y)=>x-y),i=a.length>>1
 return a.length%2?a[i]:(a[i-1]+a[i])/2
}
// Compare like-for-like snapshots after three warm-up cycles. Normal garbage
// collection is allowed. Rising lower envelopes are review signals, not proof.
function trend(values){
 const v=values.slice(3),slopes=[]
 for(let i=0;i<v.length;i++)for(let j=i+1;j<v.length;j++)slopes.push((v[j]-v[i])/(j-i))
 const lows=[0,3,6].map(i=>Math.min(...v.slice(i,i+3)))
 const drift=median(v.slice(-3))-median(v.slice(0,3)),perCycle=median(slopes)
 return {first:values[0],last:values.at(-1),lows,drift,perCycle,
  rising:drift>0&&perCycle>0&&lows[0]<lows[1]&&lows[1]<lows[2]}
}
function summarize(samples){
 const trends={},review=[],timing={}
 for(const kind of ['board','exit','turn']){
  const group=samples.filter(p=>p.kind===kind)
  assert.deepEqual(group.map(s=>s.cycle),Array.from({length:cycles},(_,i)=>i+1))
  const taps=group.filter(g=>g.press)
  timing[kind]={frames:group.reduce((n,g)=>n+g.frames,0),over50:group.reduce((n,g)=>n+g.over50,0),
   over100:group.reduce((n,g)=>n+g.over100,0),maxGap:Math.max(...group.map(g=>g.maxGap)),
   medianPhaseP95:median(group.map(g=>g.p95)),unsafe:group.reduce((n,g)=>n+g.unsafe,0),
   touchToFrameMs:taps.length?{median:median(taps.map(g=>g.press.touchToFrameMs)),
    max:Math.max(...taps.map(g=>g.press.touchToFrameMs))}:null}
  const fields=group.map(({end,counts,memory})=>({geo:end.geo,textures:end.textures,bufferPixels:end.width*end.height,
   ...memory,...Object.fromEntries(Object.entries(counts).filter(([key])=>key.endsWith('Balance')))}))
  trends[kind]={}
  for(const name of Object.keys(fields[0])){
   const numbers=fields.map(o=>o[name])
   if(!numbers.every(Number.isFinite))continue
   const row=trends[kind][name]=trend(numbers)
   if(row.rising)review.push({kind,name,drift:row.drift,perCycle:row.perCycle})
  }
 }
 return {trends,review,timing}
}

let browser,local,page,cdp
const error=message=>{if(report.errors.length<12)report.errors.push(String(message).slice(0,240))}
async function memory(){
 if(!cdp)return null
 const {metrics}=await cdp.send('Performance.getMetrics')
 const heap=Object.fromEntries(metrics.filter(m=>['JSHeapUsedSize','JSHeapTotalSize'].includes(m.name))
  .map(m=>[m.name,m.value]))
 assert.ok(Number.isFinite(heap.JSHeapUsedSize),'Missing Chrome heap measurement')
 const {documents,nodes,jsEventListeners}=await cdp.send('Memory.getDOMCounters')
 return {...heap,documents,nodes,jsEventListeners}
}
async function wait(fn,arg=null,timeout=25000){
 const handle=await page.waitForFunction(fn,arg,{timeout})
 await handle.dispose()
}
const current=()=>page.evaluate(()=>window.__curbSoak.current)
async function settle(){
 const frame=await page.evaluate(()=>window.__curbSoak.current.frame)
 await wait(end=>window.__curbSoak.current.frame>=end,frame+settleFrames)
}
async function walk(key,axis,target){
 await page.keyboard.down(key)
 try{await wait(([k,n])=>window.__curbSoak.current[k]>n,[axis,target])}
 finally{await page.keyboard.up(key)}
 await wait(()=>Math.abs(window.__curbSoak.current.speed)<.01)
}
async function turn(){
 // A fresh game uses 0.006 radians per CSS pixel. Two same-direction drags
 // sweep 6.288 radians. Require both actual camera travel and a fixed player.
 const start=await page.evaluate(()=>{
  for(const x of [210,240,270])for(const y of [300,275,325])
   if(document.elementFromPoint(x,y)?.id==='world')return {x,y}
 })
 assert.ok(start,'No unobscured starting point on world canvas')
 for(let drag=0;drag<2;drag++){
  await page.mouse.move(start.x,start.y)
  await page.mouse.down()
  try{
   for(let j=1;j<=20;j++){
    await page.mouse.move(start.x+Math.round(j*524/20),start.y)
    await page.waitForTimeout(16)
   }
  }finally{await page.mouse.up()}
 }
}
async function measure(cycle,kind){
 const board=kind==='board',rotate=kind==='turn',drive=board?'car':null
 if(board)await wait(()=>{
  const f=window.__curbSoak.current
  return !f.busy&&f.drive===null&&f.action==='board'&&f.near==='bay-6601'
 })
 if(kind==='exit')await wait(()=>{
  const f=window.__curbSoak.current
  return !f.busy&&f.drive==='car'&&f.action==='exit'
 })
 await page.evaluate(k=>window.__curbSoak.begin(k),kind)
 if(rotate)await turn()
 else{
  await page.locator('#touch .use').tap({timeout:12000})
  await wait(mode=>{
   const f=window.__curbSoak.current
   return f.drive===mode&&!f.busy&&Math.abs(f.speed)<.01
  },drive)
 }
 await settle()
 const row={cycle,...await page.evaluate(()=>window.__curbSoak.end()),memory:await memory()}
 report.samples.push(row)
 const {end,press,display}=row
 assert.equal(end.backend,report.initial.end.backend);assert.equal(end.drive,drive)
 assert.ok(!end.busy&&Math.abs(end.speed)<.01&&end.offline==='ready')
 assert.ok([end.geo,end.textures,end.draws,end.triangles].every(Number.isFinite))
 assert.ok(display.buffer.every(n=>n>0)&&display.css.every(n=>n>0)&&display.dpr===dpr)
 assert.equal(row.switches,rotate?0:1);assert.equal(row.taps,rotate?0:1)
 if(rotate){
  assert.ok(row.drags>0&&Math.abs(row.deltaYaw)>6.1&&row.cameraTravel>.25,'Incomplete camera orbit')
  assert.ok(row.movement<.03&&row.topSpeed<.01,'Player moved during turn')
 }else{
  assert.ok(press?.trusted&&press.type==='touch'&&press.result>press.frame)
  assert.ok([press.frameGapMs,press.touchToFrameMs,press.touchToNextRafMs].every(Number.isFinite))
  assert.equal(press.from,board?null:'car');assert.equal(press.to,drive)
  if(board){
   assert.equal(press.near,'bay-6601');assert.equal(press.vehicle,'curb:6601')
   assert.equal(end.id,'curb:6601');assert.equal(end.curb,6601)
  }
 }
}

try{
 local=await host(dist,'/GTAMO-play/play/')
 const origin=new URL(local.url).origin
 assert.equal(new URL(origin).hostname,'127.0.0.1')
 browser=ENGINE==='chromium'?await chromium.launch({channel:'chromium'}):await webkit.launch()
 report.browser=browser.version()
 page=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:dpr,serviceWorkers:'allow'})
 // The static server already sends no-store. Keep the game's service worker
 // and its offline install enabled, but deny unrelated network destinations.
 const external=url=>/^https?:$/.test(url.protocol)&&url.origin!==origin
 await page.context().route(external,route=>{
  error('Non-loopback request denied')
  return route.abort()
 })
 page.context().on('request',request=>{
  if(external(new URL(request.url())))error('Unexpected network destination')
 })
 page.on('crash',()=>error('Page crashed'))
 page.on('pageerror',e=>error(e.message))
 page.on('response',r=>{if(r.status()>=400)error(r.status()+' '+new URL(r.url()).pathname)})
 if(ENGINE==='chromium'){
  cdp=await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
 }
 await page.addInitScript(observe)
 const url=local.url+'?diagnostics=1'+(GL==='1'?'&renderer=webgl':'')
 const res=await page.goto(url,{waitUntil:'domcontentloaded'})
 assert.equal(res.status(),200);assert.equal(sha(await res.body()),source.index)
 assert.equal(await enterGame(page),'#newGame')
 await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({state:'attached',timeout:120000})
 await wait(()=>!!window.__curbSoak.current)
 report.arrival=await current()
 assert.ok(['WebGPU','WebGL2'].includes(report.arrival.backend))
 if(GL==='1')assert.equal(report.arrival.backend,'WebGL2')
 await walk('w','x',33.55);await walk('d','z',-6.7)
 await wait(()=>window.__curbSoak.current.near==='bay-6601')
 await settle()
 report.initial={...await page.evaluate(()=>window.__curbSoak.snapshot()),memory:await memory()}
 for(let i=1;i<=cycles;i++)for(const kind of ['board','exit','turn'])await measure(i,kind)
 report.audit=await page.evaluate(()=>window.__curbSoak.audit())
 const {presses,transitions,missing,lost,hidden,otherCar,otherZone}=report.audit
 assert.deepEqual([presses,transitions,missing,lost,hidden,otherCar,otherZone],[2*cycles,2*cycles,0,0,0,0,0])
 assert.equal(page.url(),url);assert.equal(page.context().pages().length,1)
 const active=report.samples.at(-1).counts
 report.coverage={heap:!!cdp,gpuMethods:Object.keys(active).filter(k=>k.endsWith('Created')&&active[k]>0)}
 assert.equal(await page.evaluate(async()=>(await (await fetch('./version.json')).json()).build),source.build)
 assert.deepEqual(await inspect(),source)
 Object.assign(report,summarize(report.samples))
 assert.deepEqual(report.errors,[])
 report.complete=true
}catch(e){
 report.failure=String(e).slice(0,420)
 if(page&&!page.isClosed())try{
  report.last=await current()
  report.audit=await page.evaluate(()=>window.__curbSoak?.audit())
 }catch{}
 process.exitCode=1
}finally{
 try{await browser?.close()}finally{await local?.close()}
 report.finished=new Date().toISOString()
 const data=JSON.stringify(report,null,2)+'\n'
 await writeFile(join(out,'report.json'),data,{flag:'wx'})
 console.log(JSON.stringify({complete:report.complete,snapshots:report.samples.length,review:report.review,
  failure:report.failure,sha256:sha(data)}))
}
