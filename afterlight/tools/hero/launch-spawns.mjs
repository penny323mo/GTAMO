// ENGINE=webkit|chromium node tools/hero/launch-spawns.mjs STAGED_DIST NEW_DIRECTORY
// Each trip begins with a new browser context. Only real menu taps and keyboard
// movement enter the street. Reopen the same URL to verify the saved selection.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {journeyStart,regions,walks} from '../../src/world/walks.ts'
import {host} from '../static.mjs'
import {duo} from './duo-sizes.mjs'

const [dist,out]=process.argv.slice(2),{ENGINE='webkit',SITE,BUILD}=process.env
assert.ok(dist&&out&&process.argv.length===4,'Supply a sealed release and an unused output directory')
assert.ok(['webkit','chromium'].includes(ENGINE))
const sha=b=>createHash('sha256').update(b).digest('hex')
const manifest=await readFile(join(dist,'version.json')),{build,...release}=JSON.parse(manifest)
const {files}=release
assert.match(build,/^[a-f0-9]{20}$/)
if(BUILD)assert.equal(build,BUILD)
assert.equal(release.game,'GTAmo')
assert.ok(files['index.html']&&files['macao.json.gz']&&files['ribbon.wasm'])
for(const [name,digest] of Object.entries(files)){
  assert.match(name,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.equal(sha(await readFile(join(dist,name))),digest,name)
}
const worker=await readFile(join(dist,'sw.js'),'utf8')
const prefix='const BUILD='+JSON.stringify(build)+',FILES='+JSON.stringify({...files,'version.json':sha(manifest)})+';\n'
assert.ok(worker.startsWith(prefix),'Worker does not match manifest')
assert.equal(sha(JSON.stringify(release)+worker.slice(prefix.length)).slice(0,20),build)
const path='/play/'+build+'/'
if(SITE!==undefined)assert.ok(['https://penny323mo.github.io/GTAMO-play'+path,'https://gtamo.vercel.app'+path].includes(SITE))
assert.deepEqual(regions,['皇朝街區','文化海濱','酒店區'])
assert.equal(walks.length,12)
assert.equal(new Set(walks.map(w=>w.id)).size,12)
const groups=regions.map(name=>walks.filter(w=>w.region===name).map(journeyStart))
assert.deepEqual(groups.map(g=>g.length),[4,4,4])
const {width,height}=duo.find(s=>s.id==='inner-wide'),dpr=2
const report={build,manifest:sha(manifest),script:sha(await readFile(new URL(import.meta.url))),assets:Object.keys(files).length,
  engine:ENGINE,site:SITE??'loopback',physicalDevice:false,viewportEmulation:true,viewport:{width,height},dpr,
  started:new Date().toISOString(),required:walks.length,regions,rows:[],screens:{},complete:false}
await mkdir(out)
const save=()=>writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
const local=SITE?null:await host(dist,'/GTAMO-play'+path),entry=SITE??local.url
const url=entry+'?diagnostics=1&renderer=webgl'
let browser

async function shot(page,name){
  const bytes=await page.screenshot({timeout:20000})
  const size=[bytes.readUInt32BE(16),bytes.readUInt32BE(20)]
  assert.deepEqual(size,[width*dpr,height*dpr],name)
  await writeFile(join(out,name+'.png'),bytes,{flag:'wx'})
  report.screens[name]={size,sha256:sha(bytes)}
}
async function pin(page){
  const active=await page.evaluate(async()=>{
    const sw=navigator.serviceWorker.controller
    const info=await new Promise((resolve,reject)=>{
      const channel=new MessageChannel(),timer=setTimeout(()=>reject(Error('Worker timeout')),9000)
      channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data)}
      sw.postMessage('version',[channel.port2])
    })
    const res=await fetch('./version.json',{cache:'no-store'})
    const hash=await crypto.subtle.digest('SHA-256',await res.arrayBuffer())
    return {build:info.build,worker:sw.scriptURL,manifest:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')}
  })
  assert.deepEqual(active,{build,worker:entry+'sw.js',manifest:report.manifest})
  return active
}
async function title(page,response,previous){
  assert.equal(response.status(),200)
  assert.equal(response.request().redirectedFrom(),null)
  assert.equal(sha(await response.body()),files['index.html'])
  assert.equal(page.url(),url)
  await page.locator('#titleMenu[aria-busy="false"]').waitFor({state:'visible',timeout:30000})
  assert.equal(await page.locator('body[data-ready=yes]').count(),0,'Street launched before a choice')
  assert.ok(await page.locator('#visitGame').isHidden())
  assert.ok(await page.locator('#newGame').isEnabled())
  assert.equal(await page.locator('#continueGame').isEnabled(),!!previous)
  if(previous)assert.equal(await page.locator('#continueName').textContent(),previous.zh)
}
async function choose(page,walk,region){
  const tap=s=>page.locator(s).tap()
  await tap('#newGame')
  await page.locator('#journeySelect').waitFor({state:'visible'})
  assert.deepEqual(await page.locator('#districts button').evaluateAll(list=>
    list.map(b=>[b.dataset.region,b.querySelector('span').textContent])),regions.map((name,i)=>[String(i),name]))
  await tap('#districts button[data-region="'+region+'"]')
  assert.deepEqual(await page.locator('#districts button[aria-pressed=true]').evaluateAll(bs=>bs.map(b=>b.dataset.region)),[String(region)])
  const stops=await page.locator('#startingStops button').evaluateAll(list=>
    list.map(b=>[b.dataset.walk,b.querySelector('b').textContent,b.querySelector('small').textContent]))
  assert.deepEqual(stops,groups[region].map(w=>[w.id,w.zh,w.pt]))
  await tap('#startingStops button[data-walk="'+walk.id+'"]')
  assert.deepEqual(await page.locator('#startingStops button[aria-pressed=true]').evaluateAll(bs=>bs.map(b=>b.dataset.walk)),[walk.id])
  assert.equal(await page.locator('#startName').textContent(),walk.zh)
  await shot(page,walk.id+'-district')
  await tap('#startJourney')
  await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:90000})
  assert.ok(await page.locator('#loading').isHidden())
  assert.equal(page.url(),url)
}
async function arrival(page,walk){
  await page.waitForFunction(id=>{
    const d=JSON.parse(document.querySelector('#diagnostics').textContent)
    const stored=d.service?.save===(id==='roma'?'new':'saved')
    return stored&&d.frame>=14&&Number.isFinite(d.ground)&&Math.abs(d.y-d.ground)<.005
  },walk.id,{timeout:24000})
  const d=await page.evaluate(()=>{
    const q=s=>document.querySelector(s),radar=q('#radar')
    const {x,y,z,yaw,heading,ground,speed,frame,mode,action,drive,backend,safeCamera,camera,target,service,zoneId,draws,triangles}=
      JSON.parse(q('#diagnostics').textContent)
    const pixels=radar.getContext('2d').getImageData(0,0,radar.width,radar.height).data
    let solid=0,ink=0
    for(let i=3;i<pixels.length;i+=4){if(pixels[i]>80)solid++;if(pixels[i-3]>100)ink++}
    return {x,y,z,yaw,heading,ground,speed,frame,mode,action,drive,backend,safeCamera,camera,target,service,zoneId,draws,triangles,
      label:[q('#street strong').textContent,q('#street small').textContent],map:{solid,ink,visible:radar.getBoundingClientRect().width>0}}
  })
  assert.deepEqual([d.mode,d.action,d.drive,d.backend],['street','idle',null,'WebGL2'])
  assert.deepEqual(d.label,[walk.zh,walk.pt])
  assert.deepEqual([d.service.stop,d.service.cash,d.service.damage],[walk.id,300,0])
  assert.ok(Math.hypot(d.x-walk.point[0],d.z-walk.point[1])<.02,'Incorrect spawn')
  assert.ok(Math.abs(d.speed)<.01&&Math.abs(d.y-d.ground)<.005,'Unstable spawn')
  assert.ok(Math.cos(d.heading-walk.yaw)>.995&&Math.cos(d.yaw-walk.yaw)>.995,'Incorrect heading')
  const arm=Math.hypot(...d.camera.map((v,i)=>v-d.target[i]))
  // Starts use different pitches. At the Arc the default hero's eye is about
  // 0.835 m above ground. Check the chosen pitch and full camera arm together.
  const elevation=Math.atan2(Math.sin(walk.pitch)+.08,Math.cos(walk.pitch))
  assert.ok(d.safeCamera&&arm>3.1&&d.camera[1]>=d.target[1]+Math.sin(elevation)*arm-.005,'Obstructed camera')
  assert.ok(d.triangles>0&&d.draws>0&&d.map.visible&&d.map.solid>5000&&d.map.ink>200,'Empty scene or radar')
  return d
}
async function run(page,walk){
  // Capture the actual frame crossing four metres before letting go of W.
  await page.keyboard.down('Shift')
  try{
    await page.keyboard.down('w')
    try{
      const frame=await page.waitForFunction(({point:[x,z],yaw})=>{
        const d=JSON.parse(document.querySelector('#diagnostics').textContent),dx=d.x-x,dz=d.z-z
        const forward=dx*Math.sin(yaw)+dz*Math.cos(yaw),lateral=Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw))
        if(d.action==='run'&&forward>4)return {forward,lateral,x:d.x,z:d.z,speed:d.speed,frame:d.frame,
          camera:d.safeCamera,stop:d.service.stop,drive:d.drive,draws:d.draws,triangles:d.triangles}
        return false
      },walk,{timeout:12000})
      const d=await frame.jsonValue()
      await frame.dispose()
      assert.ok(d.lateral<.15&&d.speed>4&&d.camera&&d.draws>0&&d.triangles>0,'Blocked or unsafe running route')
      assert.equal(d.drive,null);assert.equal(d.stop,walk.id)
      return d
    }finally{await page.keyboard.up('w')}
  }finally{await page.keyboard.up('Shift')}
}
async function visit(walk){
  const region=regions.indexOf(walk.region)
  const row={id:walk.id,region,expected:walk.point,errors:[],navigations:0,passed:false}
  report.rows.push(row)
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,isMobile:true,hasTouch:true})
  let page
  try{
    page=await context.newPage()
    page.setDefaultTimeout(18000)
    page.on('framenavigated',f=>{if(f===page.mainFrame())row.navigations++})
    page.on('response',r=>{if(r.status()>=400)row.errors.push([new URL(r.url()).pathname,r.status()])})
    page.on('pageerror',e=>row.errors.push(e.message.slice(0,250)))
    page.on('console',m=>{if(m.type()==='error')row.errors.push(m.text().slice(0,250))})
    await title(page,await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000}))
    if(walk===walks[0])await shot(page,'title')
    await choose(page,walk,region)
    row.release=await pin(page)
    row.spawn=await arrival(page,walk)
    await shot(page,walk.id+'-spawn')
    row.run=await run(page,walk)
    assert.ok(row.run.frame>row.spawn.frame)
    await shot(page,walk.id+'-moved')
    // Roma uses a first-visit marker. Other stops use the v1 local slot.
    // The public Continue button must reconstruct the exact choice in both cases.
    await title(page,await page.reload({waitUntil:'domcontentloaded',timeout:60000}),walk)
    row.resume=await page.locator('#continueName').textContent()
    assert.equal(row.navigations,2)
    assert.deepEqual(row.errors,[])
    row.passed=true
  }catch(error){
    row.failure=String(error.stack||error).slice(0,900)
    if(page)await shot(page,walk.id+'-failure').catch(()=>{})
    console.error(walk.id,row.failure)
  }finally{
    await context.close()
    await save()
  }
  console.log(walk.id,row.passed?'PASS':'FAIL',row.spawn?.service.save,row.run?.forward,row.resume)
}
try{
  browser=ENGINE==='chromium'?await chromium.launch({channel:'chromium'}):await webkit.launch()
  report.version=browser.version()
  for(const walk of walks)await visit(journeyStart(walk))
  report.byRegion=groups.map((group,i)=>report.rows.filter(r=>r.passed&&r.region===i&&group.some(w=>w.id===r.id)).length)
  assert.deepEqual(report.byRegion,[4,4,4])
  assert.equal(Object.keys(report.screens).length,37)
  for(const [name,s] of Object.entries(report.screens))assert.equal(sha(await readFile(join(out,name+'.png'))),s.sha256)
  report.complete=true
}catch(error){
  report.failure=String(error.stack||error).slice(0,1100)
  console.error(report.failure)
  process.exitCode=1
}finally{
  await browser?.close()
  await local?.close()
  await save()
  console.log(JSON.stringify({build,engine:ENGINE,complete:report.complete,passed:report.rows.filter(r=>r.passed).length,
    required:report.required,pictures:Object.keys(report.screens).length,report:sha(await readFile(join(out,'report.json')))}))
}
