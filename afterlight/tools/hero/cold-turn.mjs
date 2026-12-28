// First free camera orbit after a new game. Real time and input, no save,
// camera, renderer or simulation overrides. A frame here means render()
// returned, not scanout. Record the next RAF and optional GPU fence separately.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {enterGame} from './enter-game.mjs'

const [dist,out]=process.argv.slice(2),{SITE,ENGINE='webkit',GL='0',RATE='1',DPR='3',FENCE='0'}=process.env
assert.ok(dist&&out&&['webkit','chromium'].includes(ENGINE))
if(SITE)assert.ok(['https://penny323mo.github.io/GTAMO-play/play/','https://gtamo.vercel.app/play/'].includes(SITE))
const sha=b=>createHash('sha256').update(b).digest('hex')
const version=await readFile(join(dist,'version.json')),{build,files}=JSON.parse(version)
const viewport={width:951,height:669}
const report={started:new Date().toISOString(),engine:ENGINE,physicalDevice:false,site:SITE??'loopback',
 build,manifest:sha(version),viewport,dpr:+DPR,cpuRate:+RATE,forceGL:GL==='1',errors:[],complete:false}
await mkdir(out)
const local=SITE?null:await host(dist,'/GTAMO-play/play/')
const url=SITE??local.url
let browser,page
function distribution(arr){
 const ordered=arr.slice().sort((a,b)=>a-b)
 const value=q=>ordered[Math.max(0,Math.ceil(ordered.length*q)-1)]
 return {min:value(0),p50:value(.50),p95:value(.95),p99:value(.99),max:value(1)}
}
function analyze(data){
 const {frames,events}=data
 const rows=[]
 for(const [i,press] of events.filter(e=>e.type==='keydown').entries()){
  const end=events.find(e=>e.type==='keyup'&&e.ms>press.ms)
  const origin=frames.filter(f=>f.ms<=press.ms).at(-1)
  const trace=frames.filter(f=>f.ms>press.ms&&f.ms<=end.ms)
  const move=trace.find(f=>Math.hypot(f.x-origin.x,f.z-origin.z)>.002)
  const drag=events.find(e=>e.type==='pointermove'&&e.ms>=press.ms&&e.ms<end.ms&&e.buttons===1)
  const turn=trace.find(f=>f.ms>=drag?.ms&&Math.abs(f.yaw-origin.yaw)>.3&&
    Math.hypot(f.camera[0]-origin.camera[0],f.camera[2]-origin.camera[2])>.05)
  const orbit=trace.map(f=>f.yaw)
  const gaps=trace.map((f,i)=>f.ms-(trace[i-1]??origin).ms)
  const delta=(r,e,key='ms')=>r?.[key]?r[key]-e.ms:null
  rows.push({pass:i,ms:press.ms-first(frames),frames:trace.length,span:end.ms-press.ms,orbit:Math.max(...orbit)-Math.min(...orbit),
   firstMove:delta(move,press),moveNext:delta(move,press,'raf'),firstTurn:delta(turn,drag),turnNext:delta(turn,drag,'raf'),
   gaps:distribution(gaps),slow50:gaps.filter(x=>x>50).length,slow100:gaps.filter(x=>x>100).length,
   triangles:distribution(trace.map(f=>f.triangles)),calls:distribution(trace.map(f=>f.draws)),
   gpuReady:distribution(trace.filter(f=>f.gpu).map(f=>f.gpu-f.ms)),queue:distribution(trace.map(f=>f.queued))})
 }
 return rows
}
function first(frames){return frames[0].ms}
try{
 browser=ENGINE==='webkit'?await webkit.launch():await chromium.launch({channel:'chromium'})
 report.browser=browser.version()
 page=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:+DPR})
 page.on('pageerror',e=>report.errors.push(e.message.slice(0,160)))
 page.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),new URL(r.url()).pathname])})
 if(+RATE!==1){
  assert.equal(ENGINE,'chromium')
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:+RATE})
 }
 await page.addInitScript(({fence})=>{
  const log=window.coldLog={frames:[],events:[]}
  const queued=[]
  let gl
  if(fence){
   log.calls=[]
   for(const [proto,names] of [
    [window.GPUDevice?.prototype,['createRenderPipeline','createComputePipeline','createShaderModule','createTexture','createBuffer','createBindGroup']],
    [window.GPUQueue?.prototype,['writeBuffer','writeTexture','submit','copyExternalImageToTexture']],
    [window.GPUCanvasContext?.prototype,['getCurrentTexture']]
   ]){
    if(!proto)continue
    for(const name of names){
     const fn=proto[name]
     if(typeof fn!=='function')continue
     proto[name]=function(...args){
      const start=performance.now()
      const result=fn.apply(this,args)
      const ms=performance.now()-start
      if(ms>=3||name==='createRenderPipeline')log.calls.push({name,start,ms})
      return result
     }
    }
   }
   const previous=HTMLCanvasElement.prototype.getContext
   HTMLCanvasElement.prototype.getContext=function(...a){
    const ctx=previous.apply(this,a)
    if(this.id==='world'&&a[0]==='webgl2'&&ctx)gl=ctx
    return ctx
   }
  }
  for(const type of ['keydown','keyup','click','pointermove','pointerdown','pointerup'])
   document.addEventListener(type,e=>{
    if(e.isTrusted)log.events.push({ms:performance.now(),ts:e.timeStamp,type,target:e.target.id,buttons:e.buttons,x:e.clientX,y:e.clientY,code:e.code})
   },true)
  document.addEventListener('DOMContentLoaded',()=>{
   const d=document.querySelector('#diagnostics')
   new MutationObserver(()=>{
    const ms=performance.now()
    const {x,z,speed,frame,age,camera,yaw,backend,draws,triangles,geo,textures,people}=JSON.parse(d.textContent)
    if(!frame||log.frames.at(-1)?.frame===frame)return
    const canvas=document.querySelector('#world')
    const row={ms,x,z,speed,frame,age,camera,yaw,backend,draws,triangles,geo,textures,people,width:canvas.width,height:canvas.height}
    log.frames.push(row)
    if(gl&&queued.length<12){
     const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
     if(sync){gl.flush();queued.push({row,sync})}
    }
    row.queued=queued.length
    requestAnimationFrame(()=>{
     row.raf=performance.now()
     while(queued.length){
      const p=queued[0],r=gl.clientWaitSync(p.sync,0,0)
      if(r===gl.TIMEOUT_EXPIRED)break
      if(r!==gl.WAIT_FAILED)p.row.gpu=performance.now()
      gl.deleteSync(p.sync)
      queued.shift()
     }
    })
   }).observe(d,{childList:true})
  },{once:true})
 },{fence:FENCE==='1'})
 const res=await page.goto(url+'?diagnostics=1'+(GL==='1'?'&renderer=webgl':''),{waitUntil:'domcontentloaded'})
 assert.equal(res.status(),200)
 assert.equal(sha(await res.body()),files['index.html'])
 report.menu=await enterGame(page)
 assert.equal(report.menu,'#newGame')
 await page.waitForFunction(()=>document.body.dataset.ready==='yes',null,{timeout:90000})
 for(let i=0;i<2;i++){
  await page.mouse.move(185,300)
  await page.mouse.down()
  await page.keyboard.down('w')
  // First reveal a near-opposite block in one flick. Then orbit twice.
  await page.mouse.move(686,300)
  await page.waitForTimeout(294)
  let logX=686
  for(const x of [190,874,190,874,185]){
   for(let n=1,from=logX;n<=15;n++) {
    await page.mouse.move(from+(x-from)*n/15,300)
    await page.waitForTimeout(15)
   }
   logX=x
  }
  await page.waitForTimeout(302)
  await page.keyboard.up('w')
  await page.mouse.up()
  await page.waitForTimeout(420)
 }
 report.data=await page.evaluate(()=>window.coldLog)
 const {frames,events}=report.data
 const f=frames[0]
 report.renderer={backend:f.backend,buffer:[f.width,f.height],triangles:f.triangles,draws:f.draws}
 const start=events.findLast(e=>e.type==='click'&&e.ms<=f.ms)
 report.startToFirst=start&&f.ms-start.ms
 report.turns=analyze(report.data)
 console.log(JSON.stringify([report.renderer,report.startToFirst,...report.turns],null,1))
 assert.equal(sha(await(await page.request.get(url+'version.json')).body()),report.manifest)
 assert.deepEqual(report.errors,[])
 assert.equal(report.turns.length,2)
 for(const r of report.turns){
  assert.ok(r.orbit>3.6&&r.firstMove!==null&&r.firstTurn!==null&&r.frames>10)
  assert.ok(r.gaps.max<120&&r.moveNext<100&&r.turnNext<100,'first input or camera stall')
 }
 report.complete=true
}finally{
 await browser?.close()
 await local?.close()
 report.script=sha(await readFile(new URL(import.meta.url)))
 await writeFile(join(out,'report.json'),JSON.stringify(report)+'\n',{flag:'wx'})
}
