// RELEASE=<20-hex build> node --import ./tools/hero/profile-observer.mjs tools/hero/street-controls.mjs DIST NEW_OUTPUT road
// Observe an unmodified, sealed game and the ordinary public-input driver. No clock, pose or input interception.
import {chromium,webkit} from 'playwright'
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const [script,dist,out,action]=process.argv.slice(1)
assert.ok(script.endsWith('street-controls.mjs')&&dist&&out&&action)
const raw=await readFile(join(dist,'version.json'))
const {build}=JSON.parse(raw)
assert.equal(build,process.env.RELEASE,'RELEASE must match the sealed build')
const sha=b=>createHash('sha256').update(b).digest('hex')
const engine=process.env.ENGINE??'chromium'
const report={build,manifest:sha(raw),script:sha(await readFile(script)),observer:sha(await readFile(new URL(import.meta.url))),
 action,engine,physicalDevice:false,backend:process.env.BACKEND??'webgl',record:process.env.RECORD==='1',vehicle:process.env.VEHICLE,
 figure:process.env.FIGURE,motion:process.env.MOTION,started:new Date().toISOString(),extractions:[]}
function observeFrames(){
 const gl=globalThis.WebGL2RenderingContext?.prototype
 const timings={origin:performance.timeOrigin,marks:[],raf:[],post:[],programs:[],tasks:[]}
 const time=()=>performance.now()
 const record=(name,events)=>timings.marks.push([name,time(),events])
 let frame=0
 document.addEventListener('DOMContentLoaded',()=>{
  record('dom')
  const el=document.querySelector('#diagnostics')
  if(el)new MutationObserver(()=>{
   frame=Number(el.dataset.frame)
   timings.post.push([frame,time()])
  }).observe(el,{childList:true})
 })
 document.addEventListener('click',e=>{
  if(!frame)record('click',e.target.closest?.('button')?.id)
 },{capture:true,passive:true})
 const loop=t=>{
  timings.raf.push([frame,t,time()])
  requestAnimationFrame(loop)
 }
 requestAnimationFrame(loop)
 if(PerformanceObserver.supportedEntryTypes?.includes('longtask'))
  new PerformanceObserver(list=>{for(const t of list.getEntries())timings.tasks.push([t.startTime,t.duration])}).observe({type:'longtask',buffered:true})
 if(gl){
  const links=new WeakMap()
  let total=0
  for(const name of ['linkProgram','getProgramInfoLog','getShaderInfoLog','getProgramParameter']){
   const op=gl[name]
   gl[name]=function(...args){
    if(name==='linkProgram')links.set(args[0],++total)
    const at=time(),result=op.apply(this,args),ms=time()-at
    if(name==='linkProgram'||ms>.5)timings.programs.push([frame,at,ms,name,links.get(args[0])])
    return result
   }
  }
 }
 Object.defineProperty(window,'__frameObserver',{value:()=>timings})
}
const type=engine==='webkit'?webkit:chromium
const launch=type.launch.bind(type)
type.launch=async options=>{
 const browser=await launch(options)
 const create=browser.newPage.bind(browser)
 browser.newPage=async options=>{
  const page=await create(options)
  await page.addInitScript(observeFrames)
  const handle=page.evaluateHandle.bind(page)
  page.evaluateHandle=async (fn,arg)=>{
    const ref=await handle(fn,arg)
    if(fn.name!=='observe')return ref
    for(const name of ['jsonValue','evaluate']){
      const method=ref[name].bind(ref)
      ref[name]=async (...args)=>{
        if(name==='evaluate'&&!String(args[0]).includes('.splice('))return method(...args)
        const at=performance.timeOrigin+performance.now()
        const data=await method(...args)
        report.extractions.push({name,at,end:performance.timeOrigin+performance.now(),count:data.frames?.length??data.entries?.length})
        return data
      }
    }
    return ref
  }
  const context=page.context(),close=context.close.bind(context)
  context.close=async options=>{
    try{
      const data=await page.evaluate(()=>JSON.stringify(window.__frameObserver()))
      const timings=JSON.parse(data)
      for(const sample of report.extractions){sample.at-=timings.origin;sample.end-=timings.origin}
      await writeFile(join(out,'profile.json'),JSON.stringify({...report,...timings})+'\n',{flag:'wx'})
    }finally{await close(options)}
  }
  return page
 }
 return browser
}
