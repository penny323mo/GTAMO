// ENGINE=webkit|chromium [BUILD=...] node tools/hero/replace-start.mjs STAGED_DIST NEW_DIRECTORY
// Two real, disjoint PWA scopes share one clean loopback origin and one save.
// The second has no warm worker masking the model fault. Only the HTTP server
// controls delivery. One guarded, loopback-only fixture models a paid tow after
// a genuine first trip. Both tabs then change progress only with game controls.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createServer} from 'node:http'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {extname,join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {findWalk,journeyStart,regions} from '../../src/world/walks.ts'
import {duo} from './duo-sizes.mjs'

const [dist,out]=process.argv.slice(2),{ENGINE='webkit',BUILD}=process.env
assert.ok(dist&&out&&process.argv.length===4,'Supply a sealed build and an unused output directory')
assert.ok(['webkit','chromium'].includes(ENGINE))
const sha=b=>createHash('sha256').update(b).digest('hex')
const manifest=await readFile(join(dist,'version.json')),{build,...release}=JSON.parse(manifest)
const {files}=release,worker=await readFile(join(dist,'sw.js'))
assert.equal(release.game,'GTAmo')
assert.match(build,/^[0-9a-f]{20}$/)
if(BUILD)assert.equal(build,BUILD)
const header='const BUILD='+JSON.stringify(build)+',FILES='+JSON.stringify({...files,'version.json':sha(manifest)})+';\n'
assert.ok(worker.toString().startsWith(header))
assert.equal(sha(JSON.stringify(release)+worker.toString().slice(header.length)).slice(0,20),build)
const payload=new Map([['version.json',manifest],['sw.js',worker]])
for(const [name,digest] of Object.entries(files)){
  assert.match(name,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.ok(!payload.has(name),name)
  const bytes=await readFile(join(dist,name))
  assert.equal(sha(bytes),digest,name)
  payload.set(name,bytes)
}
const prior=findWalk('ccm'),next=journeyStart(findWalk('mgm')),staleChoice=findWalk('lotus'),model='assets/long.glb'
assert.ok(prior&&next&&staleChoice&&files[model]&&files['index.html'])
const original='/GTAMO-play/play/'+build+'/',replacement='/play/'+build+'/'
const {width,height}=duo.find(s=>s.id==='inner-wide'),dpr=2
const report={build,engine:ENGINE,physicalDevice:false,viewportEmulation:true,viewport:{width,height},dpr,
  started:new Date().toISOString(),site:'loopback',scopes:[original,replacement],manifest:sha(manifest),
  script:sha(await readFile(new URL(import.meta.url))),idle:[],actions:[],screens:{},visits:[],errors:[],
  fault:{file:model,requests:0,responses:[],console:[]},complete:false}
await mkdir(out)
const save=()=>writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json',
  '.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp',
  '.glb':'model/gltf-binary','.gz':'application/gzip','.ktx2':'image/ktx2','.txt':'text/plain; charset=utf-8',
  '.wasm':'application/wasm','.woff2':'font/woff2','.ogg':'audio/ogg'}
const requested=Promise.withResolvers(),deny=Promise.withResolvers(),restore=Promise.withResolvers()
let broken=true,expectFault=false,browser,page,origin
const server=createServer(async(req,res)=>{
  try{
    const {pathname}=new URL(req.url,'http://127.0.0.1')
    if(pathname==='/favicon.ico'){res.writeHead(204);res.end();return}
    const scope=[original,replacement].find(s=>pathname.startsWith(s))
    assert.ok(scope,'Unexpected scope '+pathname)
    const file=pathname.slice(scope.length)||'index.html'
    const bytes=payload.get(file)
    assert.ok(bytes,'Unexpected asset '+file)
    res.setHeader('Cache-Control','no-store')
    if(scope===replacement&&broken){
      // Avoid a service-worker prefetch racing the real GLTF loader. The original
      // scope remains installed. The second installation resumes after the fault.
      if(file==='sw.js')await restore.promise
      if(file===model){
        report.fault.requests++
        requested.resolve()
        await deny.promise
        if(!res.destroyed){res.writeHead(503);res.end()}
        return
      }
    }
    if(res.destroyed)return
    res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Content-Length':bytes.length})
    res.end(bytes)
  }catch(e){
    report.errors.push(String(e))
    if(!res.headersSent)res.writeHead(500)
    res.end()
  }
})
const loc=s=>page.locator(s)
async function tap(selector){
  await loc(selector).tap()
  report.actions.push(selector)
}
async function shot(label){
  const png=await page.screenshot({timeout:20000})
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[width*dpr,height*dpr],label)
  await writeFile(join(out,label+'.png'),png,{flag:'wx'})
  report.screens[label]=sha(png)
  await save()
}
const url=scope=>origin+scope+'?diagnostics=1'
async function go(scope){
  const res=await page.goto(url(scope),{waitUntil:'domcontentloaded',timeout:60000})
  assert.equal(res.status(),200)
  assert.equal(res.request().redirectedFrom(),null)
  assert.equal(sha(await res.body()),files['index.html'])
}
async function navigateByTap(selector){
  await Promise.all([
    page.waitForEvent('framenavigated',{predicate:f=>f===page.mainFrame(),timeout:45000}),
    tap(selector)
  ])
  await page.waitForLoadState('domcontentloaded')
}
async function title(scope,walk){
  await loc('#titleMenu[aria-busy="false"] #newGame:enabled').waitFor({timeout:30000})
  assert.equal(page.url(),url(scope))
  assert.equal(await loc('#continueGame').isEnabled(),!!walk)
  if(walk)assert.equal(await loc('#continueName').textContent(),walk.zh)
  assert.ok(await loc('#launchInfo').isHidden())
  assert.ok(await loc('#visitGame').isHidden())
  assert.ok(await loc('#journeySelect').isHidden())
  assert.ok(await loc('#play').evaluate(e=>e.inert))
  assert.notEqual(await loc('body').getAttribute('data-ready'),'yes')
}
// A no-input observation window, sampled each real frame. The test intentionally
// leaves both the empty and saved menu untouched before making the next choice.
async function observeTitle(label,scope,walk){
  await title(scope,walk)
  const result=await page.evaluate(()=>new Promise(resolve=>{
    const since=performance.now(),q=s=>document.querySelector(s)
    let frames=0
    function sample(){
      const elapsed=performance.now()-since
      const ok=q('#titleMenu').getClientRects().length>0&&q('#play').inert&&
        q('#launchInfo').hidden&&q('#journeySelect').hidden&&document.body.dataset.ready!=='yes'
      frames++
      if(!ok||elapsed>=3000)resolve({ok,frames,elapsed})
      else requestAnimationFrame(sample)
    }
    sample()
  }))
  report.idle.push({label,...result})
  assert.ok(result.ok&&result.frames>1&&result.elapsed>=3000,label+' entered the street automatically')
  await title(scope,walk)
  await shot(label)
}
async function slots(tab=page){
  return tab.evaluate(()=>new Promise((ok,fail)=>{
    const op=indexedDB.open('afterlight-street-progress')
    op.onupgradeneeded=()=>op.transaction.abort()
    op.onblocked=()=>fail(Error('Save database blocked'))
    op.onerror=()=>fail(op.error)
    op.onsuccess=()=>{
      const db=op.result,tx=db.transaction('slots','readonly'),store=tx.objectStore('slots')
      const keys=store.getAllKeys(),rows=store.getAll()
      tx.oncomplete=()=>{db.close();ok(Object.fromEntries(keys.result.map((key,i)=>[key,rows.result[i]])))}
      tx.onabort=()=>{db.close();fail(tx.error)}
    }
  }))
}
// This is the sole test-side write. Refuse any other origin, page or slot.
async function paidTowFixture(context,initial){
  assert.equal(origin,'http://127.0.0.1:'+server.address().port)
  assert.equal(page.url(),url(original))
  assert.equal(context.pages().length,1)
  assert.equal(page.context(),context)
  assert.equal(report.fixture,undefined)
  assert.deepEqual(initial,{local:{version:1,revision:1,ownerSeed:6601,cash:300,damage:0,stop:prior.id}})
  const local={...initial.local,revision:initial.local.revision+1,cash:120,damage:1}
  const fixture={local,'local:tow':{...local,version:2,towPaid:true}}
  await page.evaluate(({expectedURL,initial,fixture})=>new Promise((resolve,reject)=>{
    if(location.hostname!=='127.0.0.1'||location.href!==expectedURL||location.protocol!=='http:'||
      !document.querySelector('#titleMenu[aria-busy="false"]')||!document.querySelector('#play').inert)
      return reject(Error('Fixture requires the isolated loopback menu'))
    const op=indexedDB.open('afterlight-street-progress',1)
    op.onupgradeneeded=()=>op.transaction.abort()
    op.onblocked=()=>reject(Error('Fixture database blocked'))
    op.onerror=()=>reject(op.error)
    op.onsuccess=()=>{
      const db=op.result,tx=db.transaction('slots','readwrite'),store=tx.objectStore('slots')
      tx.onabort=()=>{db.close();reject(tx.error??Error('Unexpected pre-existing slot'))}
      tx.oncomplete=()=>{db.close();resolve()}
      const count=store.count(),check=store.get('local')
      check.onsuccess=()=>{
        const row=check.result
        if(count.result!==1||!row||Object.keys(row).length!==6||
          !Object.entries(initial.local).every(([key,value])=>row[key]===value)){tx.abort();return}
        store.put(fixture.local,'local')
        store.add(fixture['local:tow'],'local:tow')
      }
    }
  }),{expectedURL:url(original),initial,fixture})
  assert.deepEqual(await slots(),fixture)
  report.fixture={origin:'isolated loopback context',initial,paidTow:fixture}
  return fixture
}
async function choose(walk){
  await tap('#newGame')
  await loc('#journeySelect').waitFor({state:'visible'})
  await tap('#districts button[data-region="'+regions.indexOf(walk.region)+'"]')
  const selector='#startingStops button[data-walk="'+walk.id+'"]'
  await tap(selector)
  assert.equal(await loc(selector).getAttribute('aria-pressed'),'true')
  assert.equal(await loc('#startName').textContent(),walk.zh)
  await tap('#startJourney')
}
async function confirm(label,previous,shown=prior,selected=next){
  await choose(selected)
  await loc('#replaceJourney[open] #confirmJourney').waitFor({state:'visible'})
  const message=await loc('#replaceDetails').textContent()
  assert.ok(message.includes(shown.zh)&&message.includes(selected.zh),message)
  assert.deepEqual(await slots(),previous,'Selection alone replaced the save')
  await shot(label)
  if(broken)assert.equal(report.fault.requests,0,'The model loaded before confirmation')
  await tap('#confirmJourney')
}
const clean=(walk,revision)=>({local:{version:1,ownerSeed:6601,revision,stop:walk.id,cash:300,damage:0}})
async function street(label,scope,walk,status,expected){
  await loc('body[data-ready=yes][data-offline=ready]').waitFor({timeout:100000})
  await page.waitForFunction(({id,status})=>{
    const d=JSON.parse(document.querySelector('#diagnostics').textContent||'{}')
    return d.mode==='street'&&d.frame>=12&&d.service?.stop===id&&d.service.save===status
  },{id:walk.id,status},{timeout:30000})
  const state=await page.evaluate(async()=>{
    const q=s=>document.querySelector(s),d=JSON.parse(q('#diagnostics').textContent)
    const resp=await fetch('./version.json'),hash=await crypto.subtle.digest('SHA-256',await resp.arrayBuffer())
    return {label:[q('#street strong').textContent,q('#street small').textContent],
      worker:navigator.serviceWorker.controller?.scriptURL,
      manifest:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join(''),
      frame:d.frame,triangles:d.triangles,x:d.x,z:d.z,drive:d.drive,
      stop:d.service.stop,status:d.service.save,cash:d.service.cash,damage:d.service.damage}
  })
  const receipt=await slots()
  report.visits.push({label,state,receipt})
  assert.equal(page.url(),url(scope))
  assert.equal(state.worker,origin+scope+'sw.js')
  assert.equal(state.manifest,report.manifest)
  assert.deepEqual(state.label,[walk.zh,walk.pt])
  assert.ok(state.triangles>0&&Math.hypot(state.x-walk.point[0],state.z-walk.point[1])<.35)
  assert.deepEqual([state.stop,state.status,state.cash,state.damage,state.drive],
    [walk.id,status,expected.local.cash,expected.local.damage,null])
  assert.deepEqual(receipt,expected)
  assert.ok(await loc('#loading').isHidden())
  assert.ok(await loc('#world').isVisible())
  await shot(label)
  return receipt
}
async function returnToTitle(walk,cash=300){
  await tap('#menu')
  await loc('#returnTitle').waitFor({state:'visible'})
  const progress=await loc('#localProgress').textContent()
  assert.ok(progress.includes(walk.zh)&&progress.includes('MOP '+cash),progress)
  await navigateByTap('#returnTitle')
}
function watch(tab){
  tab.setDefaultTimeout(20000)
  tab.on('pageerror',e=>report.errors.push(e.message.slice(0,300)))
  tab.on('response',r=>{
    if(r.status()<400)return
    const path=new URL(r.url()).pathname
    if(expectFault&&path===replacement+model&&r.status()===503)report.fault.responses.push([path,503])
    else report.errors.push([path,r.status()])
  })
  tab.on('console',m=>{
    if(m.type()!=='error')return
    const text=m.text().slice(0,400)
    if(expectFault&&(/503|long\.glb/.test(text)||m.location().url===origin+replacement+model))report.fault.console.push(text)
    else report.errors.push(text)
  })
}
try{
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)})
  origin='http://127.0.0.1:'+server.address().port
  browser=ENGINE==='chromium'?await chromium.launch({channel:'chromium'}):await webkit.launch()
  report.version=browser.version()
  const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width,height},deviceScaleFactor:dpr})
  page=await context.newPage()
  watch(page)
  await go(original)
  await observeTitle('idle-empty',original)
  assert.deepEqual(await slots(),{})
  await choose(prior)
  const initial=await street('prior-ccm',original,prior,'saved',clean(prior,1))
  await returnToTitle(prior)
  await title(original,prior)
  const fixture=await paidTowFixture(context,initial)
  // Reload so the game itself validates both records and restores the old values.
  await go(original)
  await title(original,prior)
  await tap('#continueGame')
  const before=await street('paid-tow-ccm',original,prior,'loaded',fixture)
  await returnToTitle(prior,fixture.local.cash)
  await title(original,prior)
  assert.deepEqual(await slots(),before)

  // Switch to a cold sibling scope without changing the origin or profile.
  await go(replacement)
  await title(replacement,prior)
  assert.deepEqual(await slots(),before)
  assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller?.scriptURL??null),null)
  expectFault=true
  await confirm('confirm-fault',before)
  await Promise.race([requested.promise,new Promise((_,bad)=>setTimeout(()=>bad(Error('No model request after confirmation')),20000).unref())])
  report.fault.pending=await slots()
  assert.deepEqual(report.fault.pending,before,'Replaced the save before the model arrived')
  assert.equal(await loc('body[data-ready=yes]').count(),0)
  deny.resolve()
  await loc('#retry').waitFor({state:'visible'})
  report.fault.message=await loc('#progress').innerText()
  assert.match(report.fault.message,/^未能啟動遊戲。.*long\.glb.*503/)
  assert.equal(report.fault.requests,1)
  assert.deepEqual(report.fault.responses,[[replacement+model,503]])
  report.fault.after=await slots()
  assert.deepEqual(report.fault.after,before,'Model failure replaced the save')
  assert.equal(await loc('body[data-ready=yes]').count(),0)
  await shot('failed-model')

  // Restore delivery and let the real worker complete before the user retry.
  broken=false
  restore.resolve()
  await loc('body[data-offline=ready]').waitFor({timeout:90000})
  assert.deepEqual(await slots(),before)
  expectFault=false
  await navigateByTap('#retry')
  await observeTitle('idle-after-failure',replacement,prior)
  assert.deepEqual(await slots(),before,'Retry started or saved a new game without a choice')
  await confirm('confirm-normal',before)
  const completed=await street('replacement-mgm',replacement,next,'saved',clean(next,before.local.revision+1))
  assert.ok(!Object.hasOwn(completed,'local:tow'),'Fresh journey retained a tow credit')
  assert.deepEqual([before.local.cash,before.local.damage,completed.local.cash,completed.local.damage],[120,1,300,0])
  await returnToTitle(next)
  await observeTitle('idle-after-replacement',replacement,next)
  assert.deepEqual(await slots(),completed)
  await tap('#continueGame')
  const resumed=await street('resumed-mgm',replacement,next,'loaded',completed)
  assert.deepEqual(resumed,completed)
  // Keep this actual title page alive while the second tab commits a different
  // start through the same menu. No fixture writes participate in this race.
  await returnToTitle(next)
  await title(replacement,next)
  const stale=page
  const staleNavigation=await stale.evaluate(()=>performance.timeOrigin)
  const peer=await context.newPage()
  page=peer
  watch(peer)
  await peer.bringToFront()
  await go(replacement)
  await title(replacement,next)
  assert.equal(context.pages().length,2)
  await confirm('peer-confirm-ccm',completed,next,prior)
  const winner=await street('peer-committed-ccm',replacement,prior,'saved',clean(prior,completed.local.revision+1))
  await returnToTitle(prior)
  await title(replacement,prior)
  assert.deepEqual(await slots(peer),winner)

  page=stale
  await stale.bringToFront()
  await title(replacement,next)
  assert.equal(await stale.evaluate(()=>performance.timeOrigin),staleNavigation,'Stale tab reloaded before the conflict')
  assert.deepEqual(await slots(stale),winner)
  report.conflict={stale:completed,peer:winner,attempted:staleChoice.id}
  await confirm('stale-confirm-lotus',winner,next,staleChoice)
  const protectedSlot=await street('stale-lotus-conflict',replacement,staleChoice,'conflict',winner)
  assert.deepEqual(protectedSlot,winner)
  await tap('#menu')
  await loc('#returnTitle').waitFor({state:'visible'})
  const warning=await loc('#localProgress').innerText()
  assert.match(warning,/另一分頁已更新，今次進度未儲存/)
  report.conflict.warning=warning
  report.conflict.after=await slots(peer)
  assert.deepEqual(report.conflict.after,winner)
  await shot('stale-conflict-warning')
  await navigateByTap('#returnTitle')
  await title(replacement,prior)
  assert.deepEqual(await slots(),winner,'Returning to the title wrote stale progress')
  await peer.close()
  await tap('#continueGame')
  report.conflict.reopened=await street('reopened-peer-ccm',replacement,prior,'loaded',winner)
  assert.deepEqual(report.conflict.reopened,winner)
  assert.equal(report.actions.filter(s=>s==='#confirmJourney').length,4)
  assert.equal(report.visits.length,7)
  assert.equal(report.idle.length,3)
  assert.deepEqual(report.errors,[])
  for(const [label,digest] of Object.entries(report.screens))assert.equal(sha(await readFile(join(out,label+'.png'))),digest)
  report.complete=true
}catch(e){
  report.failure=String(e.stack||e).slice(0,1550)
  console.error(report.failure)
  if(page)await shot('failure').catch(()=>{})
  process.exitCode=1
}finally{
  deny.resolve();restore.resolve()
  await browser?.close()
  if(server.listening)await new Promise(ok=>{server.close(ok);server.closeAllConnections()})
  await save()
  console.log(JSON.stringify({engine:ENGINE,build,complete:report.complete,idle:report.idle.length,visits:report.visits.length,
    screens:Object.keys(report.screens).length,report:sha(await readFile(join(out,'report.json')))}))
}
