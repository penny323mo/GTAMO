// node tools/hero/sun-facades.mjs STAGED_DIST NEW_DIRECTORY [PRIOR_REPORT]
// Optional SITE is the complete versioned public directory. Read the game's
// diagnostics for measurements only. Every action uses ordinary WebKit input.
import {enterGame} from './enter-game.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {webkit} from 'playwright'
import {host} from '../static.mjs'

const [dist,out,prior]=process.argv.slice(2),{SITE}=process.env
assert.ok(dist&&out&&process.argv.length<=5,'Supply a staged release and an unused output directory')
const sha=b=>createHash('sha256').update(b).digest('hex')
const manifest=await readFile(join(dist,'version.json'))
const {build,files}=JSON.parse(manifest)
assert.match(build,/^[0-9a-f]{20}$/)
const path='/play/'+build+'/',query='?start=sun-yat-sen&diagnostics=1'
if(SITE!==undefined)assert.ok(['https://gtamo.vercel.app'+path,'https://penny323mo.github.io/GTAMO-play'+path].includes(SITE),
  'SITE must match the staged public release directory exactly')
assert.equal(sha(await readFile(join(dist,'index.html'))),files['index.html'])
await mkdir(out)
const report={build,manifest:sha(manifest),script:sha(await readFile(new URL(import.meta.url))),
  started:new Date().toISOString(),engine:'webkit',physicalDevice:false,viewport:[594,368],dpr:2,
  input:'One spawn and four stationary views by pointer drag. Only read public diagnostics. No game state writes.',
  navigations:0,actions:[],screenshots:{},errors:[],complete:false}
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
let origin,browser,context,page
const read=()=>page.locator('#diagnostics').evaluate(el=>{
  const {camera,target,safeCamera,triangles,draws,frame,age,x,y,z,yaw,heading,speed,action,drive,backend,streetPlay:s}=JSON.parse(el.textContent)
  const text=id=>document.querySelector(id).textContent
  return {camera,target,safeCamera,triangles,draws,frame,age,x,y,z,yaw,heading,speed,action,drive,backend,canHail:s.canHail,hail:s.hail,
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
const reference=prior?JSON.parse(await readFile(prior)):null
if(reference){
  assert.ok(reference.complete&&reference.script===report.script&&reference.engine===report.engine)
  report.comparedWith=reference.build
}
const delta=(p,q)=>Math.hypot(...p.map((n,i)=>n-q[i]))
async function view(label,heading,dy=0){
  const start=await read()
  if(heading!==undefined){
    const dx=-wrap(heading-start.yaw)/.006
    assert.ok(Math.abs(dx)<399)
    report.actions.push({dx,dy,heading})
    await page.mouse.move(297-dx/2,172-dy/2)
    await page.mouse.down()
    try{await page.mouse.move(297+dx/2,172+dy/2,{steps:7})}finally{await page.mouse.up()}
    await wait(({heading,frame})=>{
      const d=JSON.parse(document.querySelector('#diagnostics').textContent)
      return d.frame>frame+12&&Math.cos(d.yaw-heading)>.99995
    },{heading,frame:start.frame},16000)
  }
  await page.waitForTimeout(650)
  const a=await capture(label),b=report.screenshots[label].after
  assert.ok(Math.hypot(a.x+445.5,a.z-255)<.1&&a.speed<.01&&!a.drive&&a.safeCamera&&a.triangles>0)
  assert.ok(delta(a.camera,b.camera)<.01&&delta(a.target,b.target)<.01)
  const bearing=(360+Math.atan2(a.target[0]-a.camera[0],a.camera[2]-a.target[2])*180/Math.PI)%360
  report.screenshots[label].bearing=bearing
  console.log(label,bearing.toFixed(1),a.triangles,a.draws,a.backend)
  if(reference){
    const r=reference.screenshots[label].before
    assert.ok(delta(r.camera,a.camera)<.035&&delta(r.target,a.target)<.035,label+' camera mismatch')
    assert.ok(Math.abs(wrap(r.yaw-a.yaw))<.0061,label+' heading mismatch')
  }
}
try{
  if(!SITE)origin=await host(dist,'/GTAMO-play'+path)
  const entry=SITE??origin.url,url=entry+query
  report.url=SITE?url:'loopback/'+query
  browser=await webkit.launch()
  report.version=browser.version()
  context=await browser.newContext({viewport:{width:594,height:368},deviceScaleFactor:2,isMobile:true,hasTouch:true})
  assert.equal((await context.cookies()).length,0)
  page=await context.newPage()
  page.on('framenavigated',f=>{if(f===page.mainFrame())report.navigations++})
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
  await enterGame(page,{allowLegacy:build==='1cc4534e0ebbc8f0b998'})
  await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:130000})
  assert.equal(await page.locator('#street strong').textContent(),'孫逸仙大馬路')
  assert.equal(await page.locator('#street small').textContent(),'Avenida Dr. Sun Yat-Sen')
  await view('junction')
  await view('hotel',-1.956,-94)
  await view('avenue',Math.PI,40)
  await view('housing',2.48,-40)
  assert.equal(report.navigations,1)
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
  console.log(JSON.stringify({build,complete:report.complete,
    pictures:Object.keys(report.screenshots),failure:report.failure,errors:report.errors,report:sha(await readFile(file))}))
}
