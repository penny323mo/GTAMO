// ENGINE=webkit|chromium node tools/hero/lake-rides.mjs STAGED_DIST NEW_DIRECTORY
// Run from the lakeside to a passenger car, drive out, stop, get out and get back in.
// No state injection, clock override, location edits or storage manipulation.
import {enterGame} from './enter-game.mjs'
import {entryPoint} from '../../src/world/walks.ts'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {duo} from './duo-sizes.mjs'

const [dist,out]=process.argv.slice(2),{ENGINE='webkit',SITE,BUILD}=process.env
assert.ok(dist&&out&&process.argv.length===4,'Supply a sealed build and an unused output directory')
assert.ok(['webkit','chromium'].includes(ENGINE))
const sha=b=>createHash('sha256').update(b).digest('hex')
const manifest=await readFile(join(dist,'version.json')),{build,files}=JSON.parse(manifest)
assert.match(build,/^[a-f0-9]{20}$/)
if(BUILD)assert.equal(BUILD,build)
const path='/play/'+build+'/'
if(SITE!==undefined)assert.ok(['https://penny323mo.github.io/GTAMO-play'+path,'https://gtamo.vercel.app'+path].includes(SITE))
assert.ok(files['index.html']&&files['macao.json.gz']&&files['ribbon.wasm'])
for(const [name,digest] of Object.entries(files)){
  assert.match(name,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.equal(sha(await readFile(join(dist,name))),digest,name)
}
assert.equal(duo.length,10)
const multi=ENGINE==='chromium',dpr=2
const report={build,manifest:sha(manifest),script:sha(await readFile(new URL(import.meta.url))),assets:Object.keys(files).length,
  engine:ENGINE,physicalDevice:false,viewportEmulation:true,dpr,site:SITE??'loopback',started:new Date().toISOString(),
  rows:[],screens:{},errors:[],navigations:0,complete:false}
await mkdir(out)
const save=()=>writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
const local=SITE?null:await host(dist,'/GTAMO-play'+path),entry=SITE??local.url
let browser,page
const wait=(fn,arg,timeout=24000)=>page.waitForFunction(fn,arg,{timeout})
async function shot(id){
  const name=id+'.png',png=await page.screenshot({timeout:20000})
  await writeFile(join(out,name),png,{flag:'wx'})
  const width=png.readUInt32BE(16),height=png.readUInt32BE(20),size=page.viewportSize()
  assert.deepEqual([width,height],[size.width*dpr,size.height*dpr],name)
  report.screens[id]={width,height,sha256:sha(png)}
}
async function pin(){
  const result=await page.evaluate(async()=>{
    const worker=navigator.serviceWorker.controller
    const info=await new Promise((ok,bad)=>{
      const channel=new MessageChannel(),timer=setTimeout(()=>bad(Error('worker timeout')),9000)
      channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();ok(e.data)}
      worker.postMessage('version',[channel.port2])
    })
    const version=await fetch('./version.json',{cache:'no-store'})
    const hash=await crypto.subtle.digest('SHA-256',await version.arrayBuffer())
    return {active:info.build,worker:worker.scriptURL,manifest:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')}
  })
  assert.deepEqual(result,{active:build,worker:entry+'sw.js',manifest:sha(manifest)})
  return {build:result.active,script:new URL(result.worker).pathname,manifest:result.manifest}
}
try{
  browser=multi?await chromium.launch({channel:'chromium'}):await webkit.launch()
  report.version=browser.version()
  const {width,height}=duo.find(s=>s.id==='inner-wide')
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,isMobile:true,hasTouch:true})
  page=await context.newPage()
  page.setDefaultTimeout(18000)
  page.on('framenavigated',f=>{if(f===page.mainFrame())report.navigations++})
  page.on('response',r=>{if(r.status()>=400)report.errors.push([new URL(r.url()).pathname,r.status()])})
  page.on('pageerror',e=>report.errors.push(e.message.slice(0,250)))
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,250))})
  const url=entry+'?start=nam-van&diagnostics=1'
  const response=await page.goto(url,{waitUntil:'domcontentloaded'})
  assert.equal(response.status(),200)
  assert.equal(page.url(),url)
  await enterGame(page)
  await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:90000})
  report.release=await pin()
  await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).frame>=14)
  const state=()=>page.evaluate(()=>{
    const q=s=>document.querySelector(s)
    const {x,z,drive,action,speed,frame,yaw,heading,streetPlay,safeCamera,backend,ground,y,age,triangles,draws}=JSON.parse(q('#diagnostics').textContent)
    return {x,z,drive,action,speed,frame,yaw,heading,near:streetPlay?.near,prompt:streetPlay?.prompt,safeCamera,backend,ground,y,
      age,triangles,draws,gear:q('#gear').textContent,bodywork:q('#bodywork').textContent,use:q('#touch .use').getAttribute('aria-label')}
  })
  const snap=async(id,saveImage=true)=>{
    const d=await state()
    report.rows.push({id,...d})
    if(saveImage)await shot(id)
    await save()
    assert.ok(d.safeCamera,id+' camera')
    return d
  }
  const start=await snap('lake')
  const [x,z]=entryPoint('nam-van').point
  assert.ok(Math.hypot(start.x-x,start.z-z)<.25&&!start.drive)
  async function runTo(x,z,id){
    const p=await state(),delta=Math.atan2(x-p.x,z-p.z)-p.yaw
    const dx=-Math.atan2(Math.sin(delta),Math.cos(delta))/.006
    if(Math.abs(dx)>.5){
      const origin=dx<0?660:290
      await page.mouse.move(origin,261);await page.mouse.down()
      try{await page.mouse.move(origin+dx,261,{steps:4})}finally{await page.mouse.up()}
      await wait(([yaw,frame])=>{
        const d=JSON.parse(document.querySelector('#diagnostics').textContent)
        return d.frame>frame&&Math.cos(d.yaw-yaw)>.999
      },[p.yaw+delta,p.frame])
    }
    await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    try{
      await wait(([x,z])=>{
        const d=JSON.parse(document.querySelector('#diagnostics').textContent)
        return Math.hypot(d.x-x,d.z-z)<1
      },[x,z],18000)
    }finally{await page.keyboard.up('w');await page.keyboard.up('Shift')}
    await wait(()=>{
      const d=JSON.parse(document.querySelector('#diagnostics').textContent)
      return d.speed<.06&&d.action==='idle'
    })
    const stop=await snap(id)
    assert.ok(!stop.drive&&Math.hypot(x-stop.x,z-stop.z)<1.5,id)
    return stop
  }
  await runTo(-1206.38,353.75,'opening')
  const door=await runTo(-1200.13,377.96,'driver')
  assert.equal(door.near,'bay-255101')
  assert.equal(door.use,'上車')
  assert.ok(Math.hypot(door.x-start.x,door.z-start.z)>21)
  const use=async drive=>{
    await page.locator('#touch .use').tap()
    await wait(drive=>{
      const d=JSON.parse(document.querySelector('#diagnostics').textContent)
      return d.drive===drive&&document.querySelector('#touch .use').getAttribute('aria-label')===(drive?'落車':'上車')
    },drive,12000)
  }
  await use('car')
  const car=await snap('seated')
  assert.equal(car.bodywork,'車況 100%')
  assert.ok(Math.hypot(car.x+1200.29,car.z-379.57)<.05)
  await page.keyboard.down('w')
  try{
    await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).speed>=4)
    const rolling=await snap('moving',false)
    assert.equal(rolling.gear,'D')
    assert.equal(rolling.drive,'car')
  }finally{await page.keyboard.up('w')}
  await page.keyboard.down('Space')
  try{await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).speed===0)}
  finally{await page.keyboard.up('Space')}
  const stopped=await snap('aisle')
  assert.equal(stopped.bodywork,'車況 100%')
  assert.equal(stopped.gear,'N')
  const distMoved=Math.hypot(car.x-stopped.x,car.z-stopped.z)
  assert.ok(distMoved>1.7&&distMoved<7,'driven distance '+distMoved)
  await use(null)
  const outOfCar=await snap('alight')
  assert.equal(outOfCar.near,door.near)
  await use('car')
  const again=await snap('recovered')
  assert.ok(Math.hypot(again.x-stopped.x,again.z-stopped.z)<.03)
  assert.equal(again.bodywork,'車況 100%')
  assert.equal(report.navigations,1)
  assert.deepEqual(report.errors,[])
  for(const [id,shot] of Object.entries(report.screens))assert.equal(sha(await readFile(join(out,id+'.png'))),shot.sha256)
  report.complete=true
}catch(error){
  report.failure=String(error.stack||error).slice(0,1150)
  if(page)await shot('failure').catch(()=>{})
  console.error(report.failure)
  process.exitCode=1
}finally{
  await browser?.close()
  await local?.close()
  await save()
  console.log(JSON.stringify({engine:ENGINE,build,complete:report.complete,steps:report.rows.length,
    pictures:Object.keys(report.screens).length,report:sha(await readFile(join(out,'report.json')))}))
}
