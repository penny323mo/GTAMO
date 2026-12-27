// ENGINE=webkit|chromium [SITE=.../play/BUILD/] [BUILD=...] node tools/hero/visit-resume.mjs STAGED_DIST NEW_DIRECTORY
// A clean browser profile, normal menu taps and two real shared destinations.
// Diagnostics only measure the street. Never seed or change storage from the test.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {entryPoint,regions,findWalk} from '../../src/world/walks.ts'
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
for(const f of ['index.html','assets/macao-dusk.webp','assets/gtamo-skyline.webp','assets/gtamo-tc.woff2','assets/long.glb','manifest.webmanifest'])assert.ok(files[f],f)

const ccm=findWalk('ccm'),targets=[findWalk('mgm'),entryPoint('presidente')]
assert.ok(ccm&&targets.every(Boolean))
assert.equal(findWalk('presidente'),undefined,'The second visit must not be a saved walk')
const sizes=[{id:'short',width:568,height:320},{id:'upright',width:320,height:568},...duo]
assert.equal(sizes.length,12)
assert.equal(new Set(sizes.map(s=>s.id)).size,12)
const playSize=duo.find(s=>s.id==='inner-wide')
const report={build,engine:ENGINE,manifest:sha(manifest),script:sha(await readFile(new URL(import.meta.url))),
  site:SITE??'loopback',physicalDevice:false,viewportEmulation:true,dpr:2,started:new Date().toISOString(),
  input:'Real menu taps, saved-game resume and public start links. No storage injection or renderer override.',
  layouts:[],checks:[],visits:[],actions:[],screens:{},errors:[],navigations:[],complete:false}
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
async function resize({width,height}){
  await page.setViewportSize({width,height})
  await wait(([w,h])=>innerWidth===w&&innerHeight===h,[width,height])
  await page.evaluate(async()=>{
    await document.fonts.ready
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
  })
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
const link=walk=>entry+'?'+(walk?'start='+walk.id+'&':'')+'diagnostics=1'
const menu='#titleMenu[aria-busy="false"]'
async function title(saved,walk){
  await loc(menu+' #newGame:enabled').waitFor({timeout:45000})
  assert.equal(page.url(),link(walk))
  assert.equal(await page.title(),'GTAmo')
  assert.equal(await loc('#continueGame').isEnabled(),saved)
  assert.equal(await loc('#visitGame').isVisible(),!!walk)
  assert.ok(await loc('#play').evaluate(e=>e.inert))
  assert.notEqual(await loc('body').getAttribute('data-ready'),'yes')
  assert.ok(await loc('#journeySelect').isHidden()&&await loc('#launchInfo').isHidden())
  if(saved)assert.equal(await loc('#continueName').textContent(),ccm.zh)
  if(walk){
    assert.ok(await loc('#visitGame').isEnabled())
    assert.equal(await loc('#visitName').textContent(),walk.zh)
  }
}
async function open(walk){
  const nav=await page.goto(link(walk),{waitUntil:'domcontentloaded',timeout:60000})
  assert.equal(nav.status(),200)
  assert.equal(nav.request().redirectedFrom(),null)
  assert.equal(sha(await nav.body()),files['index.html'])
  await title(!!walk,walk)
  await wait(()=>document.querySelector('#launchArt')?.naturalWidth>0&&document.querySelector('#launchTitle .gameLogo')?.naturalWidth===2172)
}
async function unchanged(stage,baseline){
  const value=await slot()
  report.checks.push({stage,value})
  assert.deepEqual(value,baseline,'Shared visit changed the save at '+stage)
}
async function inspect(walk,size){
  await resize(size)
  const result=await page.evaluate(()=>{
    const q=s=>document.querySelector(s),bad=[],boxes={},labels={}
    const title=q('#launchTitle'),menu=q('#titleMenu')
    if(title.getAttribute('aria-label')!=='GTAmo'||menu.hidden||menu.getAttribute('aria-busy')!=='false'||
       !q('#play').inert||document.body.dataset.ready==='yes')bad.push('not on the title menu')
    const selectors=['#launchTitle .gameLogo','#visitGame','#continueGame','#newGame','#openSettings','#openHelp','#loading footer']
    for(const s of selectors){
      const e=q(s),b=e.getBoundingClientRect(),css=getComputedStyle(e)
      if(b.width<=0||b.height<=0||css.visibility!=='visible'||+css.opacity===0)bad.push(s+' hidden')
      if(b.left<-.5||b.top<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5)bad.push(s+' outside viewport')
      if(e instanceof HTMLButtonElement){
        if(e.disabled||e.matches('[aria-disabled=true]'))bad.push(s+' disabled')
        if(b.width<44||b.height<44)bad.push(s+' smaller than 44 CSS pixels')
        if(e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1)bad.push(s+' clipped')
        const x=b.left+b.width/2,y=b.top+b.height/2
        for(const [dx,dy] of [[0,0],[-14,0],[14,0],[0,-14],[0,14]]){
          if(!e.contains(document.elementFromPoint(x+dx,y+dy)))bad.push(s+' obstructed at '+dx+','+dy)
        }
      }
      for(const [other,r] of Object.entries(boxes)){
        if(Math.min(b.right,r.right)-Math.max(b.left,r.left)>.5&&
           Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>.5)bad.push(s+' overlaps '+other)
      }
      boxes[s]={left:b.left,top:b.top,right:b.right,bottom:b.bottom}
    }
    for(const id of ['visitName','continueName']){
      const e=q('#'+id),b=e.getBoundingClientRect(),container=e.closest('button').getBoundingClientRect()
      labels[id]=e.textContent
      if(!b.width||!b.height||b.left<container.left-.5||b.right>container.right+.5||
        b.top<container.top-.5||b.bottom>container.bottom+.5||
        e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1)bad.push(id+' clipped')
    }
    return {labels,boxes,bad}
  })
  report.layouts.push({visit:walk.id,...size,...result})
  assert.deepEqual(result.labels,{visitName:walk.zh,continueName:ccm.zh})
  await shot(walk.id+'-'+size.id)
  await save()
}
async function visitStreet(stage,walk,status,baseline){
  await loc('body[data-ready=yes][data-offline=ready]').waitFor({timeout:100000})
  await hidden('#loading')
  await visible('#world')
  await wait(()=>{
    const d=JSON.parse(document.querySelector('#diagnostics').textContent||'{}')
    return d.mode==='street'&&d.frame>=14&&Number.isFinite(d.ground)&&
      ['saved','loaded','conflict','corrupt'].includes(d.service?.save)
  })
  const state=await page.evaluate(async()=>{
    const q=s=>document.querySelector(s),d=JSON.parse(q('#diagnostics').textContent)
    const response=await fetch('./version.json'),hash=await crypto.subtle.digest('SHA-256',await response.arrayBuffer())
    return {label:[q('#street strong').textContent,q('#street small').textContent],
      worker:navigator.serviceWorker.controller?.scriptURL,
      manifest:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join(''),
      backend:d.backend,x:d.x,y:d.y,z:d.z,ground:d.ground,frame:d.frame,triangles:d.triangles,drive:d.drive,
      stop:d.service.stop,save:d.service.save,cash:d.service.cash,damage:d.service.damage}
  })
  const receipt=await slot()
  report.visits.push({stage,expected:walk.id,point:walk.point,state,receipt})
  await shot(stage)
  await save()
  assert.equal(state.worker,entry+'sw.js')
  assert.equal(state.manifest,sha(manifest))
  assert.deepEqual(state.label,[walk.zh,walk.pt],stage)
  assert.ok(state.triangles>0&&state.drive===null&&Math.abs(state.y-state.ground)<.005,stage+' invalid street')
  assert.ok(Math.hypot(state.x-walk.point[0],state.z-walk.point[1])<.35,stage+' displaced')
  assert.deepEqual([state.stop,state.save,state.cash,state.damage],[ccm.id,status,baseline.cash,baseline.damage])
  assert.deepEqual(receipt,baseline,stage+' changed the saved progress')
}
async function returnToTitle(walk,baseline){
  await tap('#menu')
  await visible('#returnTitle')
  const text=await loc('#localProgress').textContent()
  assert.ok(text.includes(ccm.zh)&&text.includes('MOP '+baseline.cash),text)
  await shot('pause-'+walk.id)
  await Promise.all([
    page.waitForEvent('framenavigated',{predicate:f=>f===page.mainFrame(),timeout:45000}),
    tap('#returnTitle')
  ])
  await page.waitForLoadState('domcontentloaded')
  await title(true)
  await unchanged('title-after-'+walk.id,baseline)
  await shot('title-after-'+walk.id)
}
try{
  browser=ENGINE==='chromium'?await chromium.launch({channel:'chromium'}):await webkit.launch()
  report.version=browser.version()
  const {width,height}=playSize
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:report.dpr,isMobile:true,hasTouch:true})
  page=await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('framenavigated',frame=>{if(frame===page.mainFrame())report.navigations.push(frame.url())})
  page.on('pageerror',e=>report.errors.push(e.message.slice(0,300)))
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,300))})
  page.on('response',r=>{if(r.status()>=400)report.errors.push([new URL(r.url()).pathname,r.status()])})
  await open()
  assert.equal(await slot(),undefined)
  await tap('#newGame')
  await visible('#journeySelect')
  await tap('#districts button[data-region="'+regions.indexOf(ccm.region)+'"]')
  const selector='#startingStops button[data-walk="ccm"]'
  await tap(selector)
  assert.equal(await loc(selector).getAttribute('aria-pressed'),'true')
  assert.equal(await loc('#startName').textContent(),ccm.zh)
  await tap('#startJourney')
  const expected={version:1,ownerSeed:6601,revision:1,stop:ccm.id,cash:300,damage:0}
  await visitStreet('first-ccm',ccm,'saved',expected)
  const baseline=report.baseline=await slot()
  assert.deepEqual(baseline,expected)
  for(const [index,walk] of targets.entries()){
    await open(walk)
    await unchanged('before-'+walk.id,baseline)
    for(const size of sizes)await inspect(walk,size)
    // Exercise the two smallest orientations, then return through the actual
    // pause control. The second menu no longer has a shared destination.
    await resize(sizes[index])
    await title(true,walk)
    await unchanged('after-layouts-'+walk.id,baseline)
    await tap('#visitGame')
    await visitStreet('visit-'+walk.id,walk,'loaded',baseline)
    await resize(playSize)
    await returnToTitle(walk,baseline)
    await tap('#continueGame')
    await visitStreet('resume-after-'+walk.id,ccm,'loaded',baseline)
    assert.equal(page.url(),link())
    await unchanged('resumed-after-'+walk.id,baseline)
  }
  assert.deepEqual(report.navigations,[link(),link(targets[0]),link(),link(targets[1]),link()])
  assert.equal(report.actions.filter(s=>s==='#visitGame').length,2)
  assert.equal(report.actions.filter(s=>s==='#continueGame').length,2)
  assert.equal(report.visits.length,5)
  assert.equal(report.layouts.length,24)
  assert.equal(report.checks.length,8)
  assert.deepEqual(report.layouts.filter(r=>r.bad.length).map(r=>[r.visit,r.id,r.bad]),[])
  assert.deepEqual(report.errors,[])
  for(const [id,img] of Object.entries(report.screens))assert.equal(sha(await readFile(join(out,id+'.png'))),img.sha256,id)
  report.complete=true
}catch(e){
  report.failure=String(e.stack||e).slice(0,1500)
  console.error(report.failure)
  if(page)await shot('failure').catch(()=>{})
  process.exitCode=1
}finally{
  await browser?.close()
  await local?.close()
  await save()
  console.log(JSON.stringify({engine:ENGINE,build,complete:report.complete,layouts:report.layouts.length,
    visits:report.visits.length,savedProgressChecks:report.checks.length,images:Object.keys(report.screens).length,
    report:sha(await readFile(join(out,'report.json')))}))
}
