// Fresh save, real controls, no scene or clock changes. RECORD=1 saves an uncut video.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {enterGame} from './enter-game.mjs'
import {recording,closePage} from './street-video.mjs'

const [dist,out]=process.argv.slice(2),{SITE,ENGINE='webkit',DPR='1',AUTO='0'}=process.env
assert.ok([1,2,3].includes(+DPR)&&['0','1'].includes(AUTO))
assert.ok(dist&&out&&['webkit','chromium'].includes(ENGINE))
if(SITE)assert.ok(['https://penny323mo.github.io/GTAMO-play/play/','https://gtamo.vercel.app/play/'].includes(SITE))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const version=await readFile(join(dist,'version.json')),{build,files}=JSON.parse(version)
const viewport={width:951,height:669}
const report={started:new Date().toISOString(),engine:ENGINE,physicalDevice:false,site:SITE??'loopback',
 build,manifest:sha(version),viewport,dpr:+DPR,automaticBackend:AUTO==='1',events:[],errors:[],shots:{},complete:false}
await mkdir(out)
const local=SITE?null:await host(dist,'/GTAMO-play/play/')
const url=SITE??local.url
let browser,page
async function mark(name){
 const d=await page.locator('#diagnostics').evaluate(el=>JSON.parse(el.textContent))
 const {frame,age,x,z,speed,drive,service,camera,safeCamera,heading,boarding}=d
 report.events.push({name,frame,age,x,z,speed,drive,service,camera,safeCamera,heading,boarding})
 console.log(name,frame,x,z,speed,drive,service?.id)
 return d
}
async function shot(name){
 report.shots[name]=sha(await page.screenshot({path:join(out,name+'.png'),scale:'css'}))
}
const wait=(fn,arg=null)=>page.waitForFunction(fn,arg,{timeout:20000})
async function advance(key,axis,at){
 await page.keyboard.down(key)
 try{
  await wait(([k,v])=>JSON.parse(document.querySelector('#diagnostics').textContent)[k]>v,[axis,at])
 }finally{await page.keyboard.up(key)}
 await wait(()=>Math.abs(JSON.parse(document.querySelector('#diagnostics').textContent).speed)<.01)
}
async function pedal(selector,until){
 const {x,y}=await page.locator('#touch '+selector).evaluate(button=>{
  const r=button.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
  if(button.disabled||r.width<44||r.height<44||!button.contains(document.elementFromPoint(x,y)))
   throw Error('Pedal obscured')
  return {x,y}
 })
 await page.mouse.move(x,y)
 await page.mouse.down()
 try{await wait(until)}finally{await page.mouse.up()}
}
function summary(rows){
 const range=values=>Math.max(...values)-Math.min(...values)
 const axes=[0,1,2].map(i=>range(rows.map(r=>r.camera[i])))
 const step=rows.slice(1).map((r,i)=>Math.hypot(...r.camera.map((v,j)=>v-rows[i].camera[j])))
 return {samples:rows.length,ms:rows.at(-1).ms,carX:range(rows.map(r=>r.x)),carZ:range(rows.map(r=>r.z)),
  maxSpeed:Math.max(...rows.map(r=>Math.abs(r.speed))),axes,maxStep:Math.max(...step),
  jumps:rows.slice(1).filter((r,i)=>r.camera[1]-rows[i].camera[1]>.5).length}
}
try{
 browser=ENGINE==='webkit'?await webkit.launch():await chromium.launch({channel:'chromium'})
 report.browser=browser.version()
 page=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:+DPR,
  ...recording(out,viewport.width,viewport.height)})
 page.on('pageerror',e=>report.errors.push(e.message.slice(0,180)))
 page.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),new URL(r.url()).pathname])})
 const response=await page.goto(url+'?diagnostics=1'+(AUTO==='1'?'':'&renderer=webgl'),{waitUntil:'domcontentloaded'})
 assert.equal(response.status(),200)
 assert.equal(sha(await response.body()),files['index.html'])
 report.menu=await enterGame(page)
 assert.equal(report.menu,'#newGame')
 await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:90000})
 assert.equal(sha(await (await page.request.get(url+'version.json')).body()),report.manifest)
 assert.equal(await page.evaluate(async()=>(await (await fetch('./version.json')).json()).build),build)
 const arrival=await mark('arrive')
 report.backend=arrival.backend
 report.buffer=await page.locator('#world').evaluate(canvas=>[canvas.width,canvas.height])
 assert.ok(['WebGL2','WebGPU'].includes(report.backend))
 if(AUTO!=='1')assert.equal(report.backend,'WebGL2')
 await advance('w','x',33.55)
 await advance('d','z',-6.7)
 await mark('board-zone')
 await page.locator('#touch .use').tap()
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).drive==='car')
 const d=await mark('boarded')
 assert.equal(d.service?.id,'curb:6601')
 assert.equal(d.service.ownership,'owned')
 assert.equal(d.service.damage,0)
 assert.equal(d.service.cash,300)
 await shot('boarded')
 await wait(()=>{
  const x=JSON.parse(document.querySelector('#diagnostics').textContent)
  return x.drive==='car'&&x.boarding===undefined&&x.streetPlay?.doorMotion!=='boarding'
 })
 await shot('stationary')
 report.samples=await page.evaluate(()=>new Promise(resolve=>{
  const start=performance.now(),rows=[]
  const sample=()=>{
   const ms=performance.now()-start
   const {frame,age,x,z,speed,camera,safeCamera,service}=JSON.parse(document.querySelector('#diagnostics').textContent)
   if(frame!==rows.at(-1)?.frame)rows.push({ms,frame,age,x,z,speed,camera,safeCamera,id:service?.id})
   if(ms<3500)requestAnimationFrame(sample)
   else resolve(rows)
  }
  requestAnimationFrame(sample)
 }))
 const a=report.still=summary(report.samples)
 console.log('stationary',a)
 assert.ok(a.samples>120&&a.ms>=3400)
 assert.ok(a.carX<1e-6&&a.carZ<1e-6&&a.maxSpeed<.01)
 assert.ok(report.samples.every(r=>r.safeCamera&&r.id==='curb:6601'))
 await shot('still-end')
 await page.evaluate(()=>{
  window.neutralInputs=[]
  for(const event of ['pointerdown','pointerup'])document.addEventListener(event,e=>{
   const b=e.target.closest?.('#touch .run,#touch .jump')
   if(b)window.neutralInputs.push([event,b.dataset.key,e.isTrusted])
  },true)
 })
 await pedal('.run',()=>JSON.parse(document.querySelector('#diagnostics').textContent).speed>1.5)
 const gas=await mark('accelerated')
 assert.ok(gas.speed>1.4&&gas.drive==='car')
 await pedal('.jump',()=>Math.abs(JSON.parse(document.querySelector('#diagnostics').textContent).speed)<.05)
 const stop=await mark('braked')
 assert.ok(Math.abs(stop.speed)<.05&&stop.drive==='car')
 await shot('braked')
 report.inputs=await page.evaluate(()=>window.neutralInputs)
 assert.deepEqual(report.inputs,['ShiftLeft','BrakeReverse'].flatMap(key=>[['pointerdown',key,true],['pointerup',key,true]]))
 assert.deepEqual(report.errors,[])
 assert.ok(a.maxStep<.002&&a.jumps===0,'Camera jumped in neutral')
 report.complete=true
}finally{
 try{if(page)await closePage(page,out,'neutral',report)}
 finally{
  await browser?.close()
  await local?.close()
  report.script=sha(await readFile(new URL(import.meta.url)))
  await writeFile(join(out,'report.json'),JSON.stringify(report)+'\n',{flag:'wx'})
 }
}
