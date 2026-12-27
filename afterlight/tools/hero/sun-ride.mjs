// node tools/hero/sun-ride.mjs STAGED_DIST NEW_DIRECTORY
// Optional SITE is the complete versioned public directory. Read the game's
// diagnostics for measurements only. Every action uses ordinary WebKit input.
import {enterGame} from './enter-game.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {webkit} from 'playwright'
import {host} from '../static.mjs'

const [dist,out]=process.argv.slice(2),{SITE}=process.env
assert.ok(dist&&out&&process.argv.length===4,'Supply a staged release and an unused output directory')
const sha=b=>createHash('sha256').update(b).digest('hex')
const manifest=await readFile(join(dist,'version.json'))
const {build,files}=JSON.parse(manifest)
assert.match(build,/^[0-9a-f]{20}$/)
const path='/play/'+build+'/',query='?start=sun-yat-sen&renderer=webgl&diagnostics=1'
if(SITE!==undefined)assert.ok(['https://gtamo.vercel.app'+path,'https://penny323mo.github.io/GTAMO-play'+path].includes(SITE),
  'SITE must match the staged public release directory exactly')
assert.equal(sha(await readFile(join(dist,'index.html'))),files['index.html'])
await mkdir(out)
const report={build,manifest:sha(manifest),script:sha(await readFile(new URL(import.meta.url))),
  started:new Date().toISOString(),engine:'webkit',physicalDevice:false,viewport:[594,368],dpr:2,
  input:'Touch buttons, mouse camera drag, W and Space. Only read public diagnostics. No game state writes.',
  actions:[],screenshots:{},errors:[],complete:false}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
let origin,browser,context,page
const read=()=>page.locator('#diagnostics').evaluate(el=>{
  const {frame,age,x,y,z,yaw,heading,speed,action,drive,backend,streetPlay:s}=JSON.parse(el.textContent)
  const text=id=>document.querySelector(id).textContent
  return {frame,age,x,y,z,yaw,heading,speed,action,drive,backend,canHail:s.canHail,hail:s.hail,
    interaction:s.action,near:s.near,mode:document.querySelector('#play').dataset.controls,
    button:document.querySelector('#touch .use').getAttribute('aria-label'),clock:text('#clock'),
    hint:text('#context'),kmh:text('#speed'),bodywork:text('#bodywork')}
})
const wait=(check,arg,timeout=45000)=>page.waitForFunction(check,arg,{timeout})
async function capture(label){
  const before=await read(),png=await page.screenshot({timeout:15000}),after=await read()
  const file=join(out,label+'.png'),digest=sha(png)
  await writeFile(file,png,{flag:'wx'})
  assert.equal(sha(await readFile(file)),digest)
  report.screenshots[label]={sha256:digest,before,after}
  console.log(label,before.frame,before.age.toFixed(2),before.action,before.button,before.x.toFixed(2),before.z.toFixed(2))
  return before
}
async function tap(name){
  const button=page.getByRole('button',{name,exact:true})
  await button.waitFor({state:'visible',timeout:10000})
  report.actions.push({tap:name,age:(await read()).age})
  await button.tap({timeout:5000})
}
async function hold(key,fn){
  report.actions.push({down:key,age:(await read()).age})
  await page.keyboard.down(key)
  try{await fn()}finally{
    await page.keyboard.up(key)
    report.actions.push({up:key,age:(await read()).age})
  }
}
try{
  if(!SITE)origin=await host(dist,'/GTAMO-play'+path)
  const entry=SITE??origin.url,url=entry+query
  report.url=url
  browser=await webkit.launch()
  report.version=browser.version()
  context=await browser.newContext({viewport:{width:594,height:368},deviceScaleFactor:2,isMobile:true,hasTouch:true})
  assert.equal((await context.cookies()).length,0)
  page=await context.newPage()
  page.on('pageerror',e=>report.errors.push(e.message.slice(0,180)))
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,180))})
  page.on('requestfailed',r=>report.errors.push([new URL(r.url()).pathname,r.failure()?.errorText]))
  page.on('response',r=>{
    if(/^(data:|blob:)/.test(r.url()))return
    if(!r.url().startsWith(entry)||r.status()>=400)report.errors.push([new URL(r.url()).pathname,r.status()])
  })
  const res=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
  assert.equal(res.status(),200)
  assert.equal(res.request().redirectedFrom(),null)
  assert.equal(page.url(),url)
  report.index=sha(await res.body())
  assert.equal(report.index,files['index.html'])
  const live=await context.request.get(entry+'version.json',{maxRedirects:0})
  assert.equal(live.status(),200)
  assert.equal(sha(await live.body()),report.manifest)
  await enterGame(page)
  await page.locator('body[data-ready=yes]').waitFor({timeout:130000})
  assert.equal(await page.locator('#street strong').textContent(),'孫逸仙大馬路')
  assert.equal(await page.locator('#street small').textContent(),'Avenida Dr. Sun Yat-Sen')
  const start=await capture('entry')
  assert.equal(start.mode,'walk');assert.equal(start.drive,null)
  assert.ok(distance(start,{x:-445.5,z:255})<.1)
  // The first saloon waits at the red signal after approaching from the east.
  await wait(()=>{
    const d=JSON.parse(document.querySelector('#diagnostics').textContent)
    return d.age>=6.55&&d.streetPlay.canHail&&document.querySelector('#touch .use').getAttribute('aria-label')==='截車'
  },null,100000)
  const offer=await capture('offer')
  assert.ok(offer.age<10&&offer.canHail&&offer.button==='截車')
  await tap('截車')
  await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.hail?.phase==='waiting')
  const waiting=await capture('waiting'),car=waiting.hail
  assert.equal(car.kind,'car');assert.equal(car.speed,0)
  assert.ok(distance(start,car)>5&&distance(start,car)<11.5)
  // Look at the stopped saloon using a horizontal drag on the visible world.
  const target=Math.atan2(car.x-waiting.x,car.z-waiting.z)
  const drag=-wrap(target-waiting.yaw)/.006
  assert.ok(Math.abs(drag)<410)
  const from=297-drag/2,to=297+drag/2
  report.actions.push({drag:[from,174,to,174],age:waiting.age})
  await page.mouse.move(from,174);await page.mouse.down()
  try{await page.mouse.move(to,174,{steps:5})}finally{await page.mouse.up()}
  await wait(target=>{
    const {yaw}=JSON.parse(document.querySelector('#diagnostics').textContent)
    return Math.cos(target-yaw)>.999
  },target,8000)
  await capture('approach')
  await hold('w',()=>wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).streetPlay.action==='take'))
  await wait(()=>document.querySelector('#touch .use').getAttribute('aria-label')==='上車')
  const door=await capture('door')
  assert.equal(door.hail.id,car.id);assert.equal(door.near,'ride-'+car.id)
  assert.equal(door.hail.speed,0);assert.ok(distance(door.hail,car)<.01)
  assert.ok(distance(door,start)>5&&distance(door,car)<=3.48)
  await tap('上車')
  await wait(()=>document.querySelector('#play').dataset.controls==='drive')
  const seated=await capture('seated')
  assert.equal(seated.drive,'car');assert.equal(seated.hail,null)
  assert.ok(distance(seated,car)<.1&&seated.age<30)
  await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).age>=10.4)
  // Continue across the marked junction before braking, leaving the box clear.
  await hold('w',async()=>{
    await wait(x=>JSON.parse(document.querySelector('#diagnostics').textContent).x<x-10,seated.x)
    const moving=await capture('driving')
    assert.ok(moving.speed>2&&Number(moving.kmh)>0&&moving.mode==='drive')
    await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).x< -475.8)
  })
  await hold('Space',()=>wait(()=>Math.abs(JSON.parse(document.querySelector('#diagnostics').textContent).speed)<.01))
  await wait(()=>document.querySelector('#touch .use').getAttribute('aria-label')==='落車'&&
    document.querySelector('#speed').textContent==='0')
  const stopped=await capture('stopped')
  report.metresStraightLine=distance(stopped,seated)
  assert.ok(stopped.x< -475.8&&report.metresStraightLine>38&&Math.abs(stopped.speed)<.01)
  await tap('落車')
  await wait(()=>document.querySelector('#play').dataset.controls!=='drive')
  const outOfCar=await capture('alight')
  assert.equal(outOfCar.drive,null);assert.notEqual(outOfCar.action,'drive')
  assert.ok(distance(outOfCar,stopped)>1&&distance(outOfCar,stopped)<3.5)
  assert.equal(page.url(),url)
  assert.deepEqual(report.errors,[])
  report.complete=true
}catch(e){
  report.failure=String(e).slice(0,420)
  if(page)try{await capture('failure')}catch{}
  process.exitCode=1
}finally{
  try{await context?.close()}finally{
    try{await browser?.close()}finally{await origin?.close()}
  }
  const file=join(out,'report.json')
  await writeFile(file,JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify({build,complete:report.complete,metres:report.metresStraightLine,
    pictures:Object.keys(report.screenshots),failure:report.failure,errors:report.errors,report:sha(await readFile(file))}))
}
