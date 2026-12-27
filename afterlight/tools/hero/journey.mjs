// ENGINE=webkit|chromium [SITE=.../play/BUILD/] [BUILD=...] node tools/hero/journey.mjs STAGED_DIST NEW_DIRECTORY
// The only query enables read-only telemetry. No start, save, renderer or clock override.
// Tap real menu controls. Use the on-screen pad to move and read the game's own save.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {walks,regions,findWalk,journeyStart} from '../../src/world/walks.ts'
import {duo} from './duo-sizes.mjs'
import {host} from '../static.mjs'

const [dist,out]=process.argv.slice(2),{ENGINE='webkit',SITE,BUILD}=process.env
assert.ok(dist&&out&&process.argv.length===4,'Supply a sealed build and a new output directory')
assert.ok(['webkit','chromium'].includes(ENGINE))
const sha=b=>createHash('sha256').update(b).digest('hex')
const manifest=await readFile(join(dist,'version.json')),{game,build,files}=JSON.parse(manifest)
assert.equal(game,'GTAmo')
assert.match(build,/^[a-f0-9]{20}$/)
if(BUILD)assert.equal(build,BUILD)
const path='/play/'+build+'/'
if(SITE!==undefined)assert.ok(['https://penny323mo.github.io/GTAMO-play'+path,'https://gtamo.vercel.app'+path].includes(SITE))
for(const [file,hash] of Object.entries(files)){
  assert.match(file,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.equal(sha(await readFile(join(dist,file))),hash,file)
}
for(const f of ['index.html','assets/macao-dusk.webp','assets/long.glb','manifest.webmanifest'])assert.ok(files[f],f)
const cases=[{id:'safari',width:1280,height:723},...duo,{id:'wide',width:1280,height:720},
  {id:'short',width:568,height:320},{id:'upright',width:320,height:568},{id:'panorama',width:932,height:348}]
const groups=regions.map(r=>walks.filter(s=>s.region===r).map(journeyStart)),ccm=findWalk('ccm'),other=journeyStart(findWalk('mgm'))
assert.equal(cases.length,15)
assert.equal(new Set(cases.map(s=>s.id)).size,15)
assert.deepEqual(groups.map(g=>g.length),[4,4,4])
assert.equal(walks.length,12)
assert.ok(ccm&&other)
const report={build,engine:ENGINE,manifest:sha(manifest),script:sha(await readFile(new URL(import.meta.url))),
  site:SITE??'loopback',physicalDevice:false,viewportEmulation:true,dpr:2,started:new Date().toISOString(),
  input:'Menu taps and a pointer drag on the on-screen pad. Diagnostics enabled only for measurement.',
  layouts:[],stops:[],settings:[],visits:[],actions:[],screens:{},errors:[],navigations:[],complete:false}
await mkdir(out)
const save=()=>writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
const local=SITE?null:await host(dist,'/GTAMO-play'+path),entry=SITE??local.url
let browser,page
const loc=s=>page.locator(s)
const wait=(fn,arg,timeout=25000)=>page.waitForFunction(fn,arg,{timeout})
const visible=s=>loc(s).waitFor({state:'visible'})
const hidden=s=>loc(s).waitFor({state:'hidden'})
async function tap(selector){
  await loc(selector).tap()
  report.actions.push(selector)
}
async function shot(id){
  const file=id+'.png',size=page.viewportSize(),png=await page.screenshot({timeout:20000})
  const width=png.readUInt32BE(16),height=png.readUInt32BE(20)
  assert.deepEqual([width,height],[size.width*report.dpr,size.height*report.dpr],file)
  await writeFile(join(out,file),png,{flag:'wx'})
  report.screens[id]={width,height,sha256:sha(png)}
}
async function title(saved=false){
  await loc('#titleMenu[aria-busy="false"] #newGame:enabled').waitFor({timeout:45000})
  await visible('#continueGame')
  assert.equal(await loc('#continueGame').isEnabled(),saved)
  if(saved)assert.equal((await loc('#continueName').textContent()).trim(),ccm.zh)
  assert.notEqual(await loc('body').getAttribute('data-ready'),'yes','Automatic entry before a choice')
  assert.equal(await page.title(),'GTAmo')
  assert.equal(await loc('#launchInfo').isVisible(),false,'Loading screen started without a choice')
  assert.equal(await loc('#retry').isVisible(),false)
  assert.equal(await loc('#visitGame').isVisible(),false)
}
async function resize({width,height}){
  await page.setViewportSize({width,height})
  await wait(([w,h])=>innerWidth===w&&innerHeight===h,[width,height])
  await page.evaluate(async()=>{
    await document.fonts.ready
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
  })
}
async function inspect(size){
  await resize(size)
  const info=await page.evaluate(()=>{
    const q=s=>document.querySelector(s),art=q('#launchArt'),bad=[],boxes={}
    const image=art.getBoundingClientRect(),style=getComputedStyle(art)
    if(!art.complete||!art.naturalWidth||!art.naturalHeight||style.visibility!=='visible'||+style.opacity===0||
      image.width<innerWidth-1||image.height<innerHeight-1)bad.push('missing or undersized opening image')
    if(q('#launchTitle').getAttribute('aria-label')!=='GTAmo')bad.push('wrong title')
    if(document.body.dataset.ready==='yes'||!q('#continueGame').disabled)bad.push('unexpected start or save')
    for(const s of ['#launchTitle','#newGame','#continueGame','#openSettings','#openHelp']){
      const e=q(s),b=(s==='#launchTitle'?e.querySelector('.gameLogo'):e).getBoundingClientRect()
      const css=getComputedStyle(e),button=e instanceof HTMLButtonElement
      if(b.width<=0||b.height<=0||css.visibility!=='visible'||+css.opacity===0)bad.push(s+' hidden')
      if(b.left<-.5||b.top<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5)bad.push(s+' outside viewport')
      if(button){
        if(b.width<44||b.height<44)bad.push(s+' smaller than 44 CSS pixels')
        if(e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1)bad.push(s+' clipped')
        if(s!=='#continueGame'&&(e.disabled||!e.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))))bad.push(s+' obstructed')
      }
      for(const [other,r] of Object.entries(boxes)){
        if(Math.min(b.right,r.right)-Math.max(b.left,r.left)>.5&&
           Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>.5)bad.push(s+' overlaps '+other)
      }
      boxes[s]={left:b.left,top:b.top,right:b.right,bottom:b.bottom}
    }
    return {bad,boxes,art:[art.naturalWidth,art.naturalHeight]}
  })
  report.layouts.push({...size,...info})
  await shot('title-'+size.id)
  await save()
}
const options={time:19.2,rain:1,look:.7}
async function settings(stage,expected){
  await visible('#gameOptions')
  const values=await loc('#gameOptions [data-option]').evaluateAll(rows=>Object.fromEntries(rows.map(r=>[
    r.dataset.option,[...r.querySelectorAll('button[aria-pressed="true"]')].map(b=>Number(b.dataset.value))
  ])))
  report.settings.push({stage,values})
  for(const [key,value] of Object.entries(expected))assert.deepEqual(values[key],[value],stage+' '+key)
}
async function chooseOption(key,value){
  const selector='#gameOptions [data-option="'+key+'"] button[data-value="'+value+'"]'
  await tap(selector)
  assert.equal(await loc(selector).getAttribute('aria-pressed'),'true')
}
const regionSelector=i=>'#districts button[data-region="'+i+'"]'
const stopSelector=id=>'#startingStops button[data-walk="'+id+'"]'
async function chooseRegion(i){
  await tap(regionSelector(i))
  assert.equal(await loc('#districts button[aria-pressed=true]').count(),1)
  assert.equal(await loc(regionSelector(i)).getAttribute('aria-pressed'),'true')
  const ids=await loc('#startingStops button[data-walk]').evaluateAll(nodes=>nodes.map(b=>b.dataset.walk))
  assert.deepEqual(ids.sort(),groups[i].map(w=>w.id).sort())
}
async function choose(stop){
  const s=stopSelector(stop.id)
  await tap(s)
  assert.equal(await loc(s).getAttribute('aria-pressed'),'true')
  assert.equal(await loc('#startingStops button[aria-pressed=true]').count(),1)
  assert.equal(await loc(s+' b').textContent(),stop.zh)
  assert.equal(await loc(s+' small').textContent(),stop.pt)
  assert.equal(await loc('#startName').textContent(),stop.zh)
  assert.ok(await loc('#startJourney').isEnabled())
}

// A read-only check of the actual slot, including its revision. Never create,
// seed, replace, clear or upgrade the database from the harness.
async function slot(){
  return page.evaluate(()=>new Promise((resolve,reject)=>{
    const op=indexedDB.open('afterlight-street-progress')
    op.onupgradeneeded=()=>op.transaction.abort()
    op.onerror=()=>reject(op.error)
    op.onblocked=()=>reject(Error('Save database blocked'))
    op.onsuccess=()=>{
      const db=op.result,tx=db.transaction('slots','readonly'),read=tx.objectStore('slots').get('local')
      tx.oncomplete=()=>{db.close();resolve(read.result)}
      tx.onabort=()=>{db.close();reject(tx.error)}
    }
  }))
}
async function street(stage){
  await loc('body[data-ready=yes][data-offline=ready]').waitFor({timeout:100000})
  await visible('#world')
  await hidden('#loading')
  await wait(([zh,pt])=>document.querySelector('#street strong').textContent===zh&&
    document.querySelector('#street small').textContent===pt,[ccm.zh,ccm.pt])
  const saveStatus=stage==='ccm-first'?'saved':'loaded'
  await wait(expected=>{
    const d=JSON.parse(document.querySelector('#diagnostics').textContent||'{}')
    return d.mode==='street'&&d.frame>=8&&d.service?.stop==='ccm'&&d.service.save===expected
  },saveStatus)
  const receipt=await slot()
  assert.equal(receipt?.stop,ccm.id,stage+' saved stop')
  assert.ok(receipt.revision>=1)
  const state=await page.evaluate(async()=>{
    const q=s=>document.querySelector(s),r=await fetch('./version.json')
    const bytes=await crypto.subtle.digest('SHA-256',await r.arrayBuffer())
    return {worker:navigator.serviceWorker.controller?.scriptURL,
      manifest:Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join(''),
      label:[q('#street strong').textContent,q('#street small').textContent],clock:q('#clock').textContent}
  })
  assert.equal(state.worker,entry+'sw.js')
  assert.equal(state.manifest,sha(manifest))
  assert.deepEqual(state.label,[ccm.zh,ccm.pt])
  report.visits.push({stage,...state,receipt,saveStatus})
  await shot(stage)
  await save()
  return receipt
}
async function walk(){
  await wait(()=>{
    const d=JSON.parse(document.querySelector('#diagnostics').textContent||'{}')
    return d.mode==='street'&&d.frame>10&&d.service?.stop==='ccm'&&Number.isFinite(d.ground)
  })
  const read=()=>page.evaluate(()=>{
    const {x,y,z,frame,ground,backend,triangles,drive,service,clock,wet}=JSON.parse(document.querySelector('#diagnostics').textContent)
    return {x,y,z,frame,ground,backend,triangles,drive,stop:service.stop,clock,wet}
  })
  const start=await read(),[x,z]=ccm.point
  assert.ok(Math.hypot(start.x-x,start.z-z)<.35,'Wrong spawn coordinates')
  assert.ok(Math.abs(start.y-start.ground)<.01&&start.triangles>0&&start.drive===null,'Missing playable street')
  assert.ok(start.clock>=options.time&&start.clock<options.time+1,'Time setting was not applied')
  assert.equal(start.wet,options.rain)
  const pad=await loc('#pad').boundingBox()
  assert.ok(pad&&pad.width>0&&pad.height>0,'Missing on-screen movement pad')
  const cx=pad.x+pad.width/2,cy=pad.y+pad.height/2
  await page.mouse.move(cx,cy)
  await page.mouse.down()
  try{
    await page.mouse.move(cx,cy-pad.height*.34,{steps:3})
    await wait(([x,z])=>{
      const d=JSON.parse(document.querySelector('#diagnostics').textContent)
      return Math.hypot(d.x-x,d.z-z)>1
    },[start.x,start.z])
  }finally{await page.mouse.up()}
  const after=await read()
  const distance=Math.hypot(after.x-start.x,after.z-start.z)
  assert.ok(distance>1&&after.frame>start.frame&&after.stop===ccm.id)
  report.walk={start,after,distance}
  await shot('ccm-walk')
}
async function returnToTitle(){
  await tap('#menu')
  await visible('#returnTitle')
  await tap('#returnTitle')
  await title(true)
}
async function reload(saved){
  const nav=await page.reload({waitUntil:'domcontentloaded',timeout:60000})
  assert.equal(nav.status(),200)
  assert.equal(sha(await nav.body()),files['index.html'])
  await title(saved)
}
try{
  browser=ENGINE==='chromium'?await chromium.launch({channel:'chromium'}):await webkit.launch()
  report.version=browser.version()
  const context=await browser.newContext({viewport:{width:1280,height:723},isMobile:true,hasTouch:true,deviceScaleFactor:report.dpr})
  page=await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('framenavigated',frame=>{if(frame===page.mainFrame())report.navigations.push(frame.url())})
  page.on('pageerror',e=>report.errors.push(e.message.slice(0,320)))
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,320))})
  page.on('response',r=>{if(r.status()>=400)report.errors.push([new URL(r.url()).pathname,r.status()])})
  const nav=await page.goto(entry+'?diagnostics=1',{waitUntil:'domcontentloaded',timeout:60000})
  assert.equal(nav.status(),200)
  assert.equal(page.url(),entry+'?diagnostics=1')
  assert.equal(sha(await nav.body()),files['index.html'])
  await title()
  await wait(()=>document.querySelector('#launchArt')?.naturalWidth>0&&document.querySelector('#launchTitle .gameLogo')?.naturalWidth===2172)
  for(const size of cases)await inspect(size)
  assert.deepEqual(report.layouts.filter(r=>r.bad.length).map(r=>[r.id,r.bad]),[])
  await resize(duo.find(s=>s.id==='inner-wide'))
  await tap('#openHelp')
  await visible('#controlHelp')
  assert.ok((await loc('#controlHelp').innerText()).includes('移動'))
  await shot('help')
  await tap('#closeHelp')
  await hidden('#controlHelp')
  await title()
  const defaults={time:15.9,rain:0,look:1}
  await tap('#openSettings')
  await settings('initial',defaults)
  await chooseOption('time',11)
  await tap('#cancelOptions')
  await hidden('#gameOptions')
  await tap('#openSettings')
  await settings('after-cancel',defaults)
  for(const [key,value] of Object.entries(options))await chooseOption(key,value)
  await settings('selected',options)
  await shot('options')
  await tap('#applyOptions')
  await hidden('#gameOptions')
  await reload(false)
  await tap('#openSettings')
  await settings('after-reload',options)
  await tap('#cancelOptions')
  await hidden('#gameOptions')
  await tap('#newGame')
  await visible('#journeySelect')
  assert.equal(await loc(regionSelector(0)).getAttribute('aria-pressed'),'true')
  assert.equal(await loc(stopSelector('roma')).getAttribute('aria-pressed'),'true')
  assert.equal(await loc('#startName').textContent(),findWalk('roma').zh)
  await tap('#backTitle')
  await title()
  await tap('#newGame')
  await visible('#journeySelect')
  assert.equal(await loc('#districts button[data-region]').count(),3)
  for(const [i,group] of groups.entries()){
    await chooseRegion(i)
    for(const stop of group){
      await choose(stop)
      report.stops.push({region:i,id:stop.id,zh:stop.zh,pt:stop.pt})
      await shot('pick-'+stop.id)
    }
    await save()
  }
  assert.equal(new Set(report.stops.map(s=>s.id)).size,12)
  assert.notEqual(await loc('body').getAttribute('data-ready'),'yes')
  await chooseRegion(regions.indexOf(ccm.region))
  await choose(ccm)
  await tap('#startJourney')
  await street('ccm-first')
  await walk()
  await returnToTitle()
  await shot('continue-available')
  await tap('#continueGame')
  await street('ccm-continued')
  await returnToTitle()
  const before=await slot()
  await tap('#newGame')
  await visible('#journeySelect')
  await chooseRegion(regions.indexOf(other.region))
  await choose(other)
  await tap('#startJourney')
  await visible('#confirmJourney')
  await visible('#cancelJourney')
  const text=await loc('#replaceDetails').textContent()
  assert.ok(text.includes(ccm.zh)&&text.includes(other.zh),'Replacement must identify both saved and selected stops')
  await shot('replace-prompt')
  await tap('#cancelJourney')
  await hidden('#confirmJourney')
  await visible('#journeySelect')
  await tap('#backTitle')
  await title(true)
  const after=await slot()
  assert.deepEqual(after,before,'Cancellation modified the save')
  await reload(true)
  assert.deepEqual(await slot(),before,'Cancelled save changed after reopening')
  report.cancellation={before,after,requested:other.id}
  await tap('#openSettings')
  await settings('after-game-and-reload',options)
  await tap('#cancelOptions')
  await hidden('#gameOptions')
  await tap('#continueGame')
  assert.deepEqual(await street('ccm-after-cancel'),before,'Continue overwrote the cancelled save')
  assert.deepEqual(report.errors,[])
  assert.equal(report.layouts.length,15)
  assert.equal(report.visits.length,3)
  for(const [id,image] of Object.entries(report.screens))assert.equal(sha(await readFile(join(out,id+'.png'))),image.sha256,id)
  report.complete=true
}catch(e){
  report.failure=String(e.stack||e).slice(0,1400)
  console.error(report.failure)
  if(page)await shot('failure').catch(()=>{})
  process.exitCode=1
}finally{
  await browser?.close()
  await local?.close()
  await save()
  console.log(JSON.stringify({engine:ENGINE,build,complete:report.complete,layouts:report.layouts.length,
    stopsSelected:report.stops.length,visits:report.visits.length,images:Object.keys(report.screens).length,
    report:sha(await readFile(join(out,'report.json')))}))
}
