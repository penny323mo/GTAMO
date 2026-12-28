// ENGINE=webkit|chromium SCOPE=/play/ node tools/hero/first-play-update.mjs LEGACY TARGET OUT [MIDDLE LAST]
// Optionally provide PENDING=SEALED_INTERMEDIATE to model a previously staged worker.
// The old controller has no menu protocol. Only a subsequent ordinary visit
// after the verified handoff can display the new release. No forced reload.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
const [from,to,out,middle,last]=process.argv.slice(2)
assert.equal(Boolean(middle),Boolean(last))
const {ENGINE='webkit',SCOPE='/play/'}=process.env
assert.ok(from&&to&&out&&['webkit','chromium'].includes(ENGINE))
assert.ok(['/','/GTAMO-play/','/play/','/GTAMO-play/play/'].includes(SCOPE))
const sha=raw=>createHash('sha256').update(raw).digest('hex')
async function release(dir){
  const version=await readFile(join(dir,'version.json'))
  const {build,...manifest}=JSON.parse(version)
  const files={...manifest.files,'version.json':sha(version)}
  const worker=await readFile(join(dir,'sw.js'),'utf8')
  const header='const BUILD='+JSON.stringify(build)+',FILES='+JSON.stringify(files)+';\n'
  assert.ok(worker.startsWith(header))
  assert.equal(sha(JSON.stringify(manifest)+worker.slice(header.length)).slice(0,20),build)
  for(const [name,digest] of Object.entries(files)){
    assert.match(name,/^(?:assets\/)?[\w-][\w.-]*$/)
    assert.equal(sha(await readFile(join(dir,name))),digest,name)
  }
  const entry=await readFile(join(dir,'index.html'),'utf8')
  return {build,files,menu:entry.includes('id="titleMenu"'),
    stamp:entry.match(/<meta name="afterlight-release" content="([a-f0-9]{64})">/)?.[1]??null}
}
const a=await release(from),b=await release(to)
const classic=!a.menu
const rootInstall=SCOPE==='/'||SCOPE==='/GTAMO-play/'
if(rootInstall&&a.build==='a670592f53a88009eddd'){
  assert.equal(a.files['version.json'],'05fe74809f91667610af6b1029a699f935b69de76f9c33329507cf7808e0e1be')
  assert.equal(a.menu,true)
}else assert.ok(['0bd974cdab614c5e7797','b1695632022f45f315ab','1cc4534e0ebbc8f0b998','9a58ccf24d9d153228f1'].includes(a.build))
assert.ok(!classic||!middle,'four-generation sequence uses a menu capable initial release')
assert.notEqual(a.build,b.build)
await mkdir(out)
const server=await host(from,SCOPE),url=server.url
const browser=ENGINE==='webkit'?await webkit.launch():await chromium.launch({channel:'chromium'})
const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:582,height:744},deviceScaleFactor:1})
const report={engine:ENGINE,browser:browser.version(),scope:SCOPE,physicalDevice:false,
  from:a.build,to:b.build,steps:[],errors:[]}
context.on('page',p=>{
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),new URL(r.url()).pathname])})
})
async function open(r){
  const page=await context.newPage()
  const res=await page.goto(url,{waitUntil:'domcontentloaded'})
  assert.equal(res.status(),200)
  assert.equal(sha(await res.body()),r.files['index.html'])
  await page.locator(r.menu?'#titleMenu[aria-busy="false"] #newGame:enabled':'body[data-ready=yes]').waitFor({timeout:60000})
  await page.locator('body[data-offline=ready]').waitFor({timeout:60000})
  return page
}
async function advance(directory,release,previous){
  server.use(directory)
  const page=await context.newPage()
  const res=await page.goto(url,{waitUntil:'domcontentloaded'})
  assert.equal(res.status(),200)
  assert.equal(sha(await res.body()),previous.files['index.html'])
  await page.locator('meta[name="afterlight-release"][content="'+release.stamp+'"]').waitFor({state:'attached',timeout:45000})
  await page.locator('#titleMenu[aria-busy="false"] #newGame:enabled').waitFor({timeout:30000})
  await page.locator('body[data-offline=ready]').waitFor({timeout:45000})
  return page
}
async function retained(page){
  return page.evaluate(async scope=>{
    const prefix='macao-afterlight:'+scope+':'
    const names=await caches.keys(),bindings=[]
    for(const name of names.filter(k=>k.startsWith(prefix+'views:'))){
      const cache=await caches.open(name)
      for(const key of await cache.keys()){
        if(!key.url.includes('/.view/'))continue
        const row=await cache.match(key)
        if(row)bindings.push((await row.json()).build)
      }
    }
    return {builds:names.filter(k=>k.startsWith(prefix)&&/^[a-f0-9]{20}$/.test(k.slice(prefix.length)))
      .map(k=>k.slice(prefix.length)).sort(),bindings:bindings.sort()}
  },SCOPE)
}
async function check(page,r,name){
  assert.equal(page.url(),url)
  const state=await page.evaluate(async({names,classic})=>{
    const version=await new Promise((resolve,reject)=>{
      const ch=new MessageChannel(),timer=setTimeout(()=>reject(Error('controller timeout')),5000)
      ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();resolve(e.data)}
      navigator.serviceWorker.controller.postMessage('version',[ch.port2])
    })
    const hashes={}
    for(const file of names){
      const response=await fetch('./'+file)
      if(!response.ok)throw Error('unavailable '+file+' '+response.status)
      const bytes=await crypto.subtle.digest('SHA-256',await response.arrayBuffer())
      hashes[file]=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
    }
    const slot=await new Promise((ok,no)=>{
      const store=classic?'looks':'slots'
      const op=indexedDB.open(classic?'afterlight-wardrobe':'afterlight-street-progress')
      op.onupgradeneeded=()=>op.transaction.abort()
      op.onerror=()=>no(op.error)
      op.onsuccess=()=>{
        const db=op.result,tx=db.transaction(store,'readonly'),read=tx.objectStore(store).get(classic?'lead':'local')
        tx.oncomplete=()=>{db.close();ok(read.result)}
        tx.onabort=()=>{db.close();no(tx.error)}
      }
    })
    return {version,hashes,slot,options:classic?null:localStorage.getItem('gtamo.options.v1'),
      stamp:document.querySelector('meta[name="afterlight-release"]')?.content??null}
  },{names:Object.keys(r.files),classic})
  assert.equal(state.stamp,r.stamp)
  assert.equal(state.version.build,r.build)
  assert.equal(state.version.cache,'macao-afterlight:'+SCOPE+':'+r.build)
  assert.deepEqual(state.hashes,r.files)
  const png=await page.screenshot({path:join(out,name+'.png')})
  const step={name,build:r.build,files:Object.keys(r.files).length,stop:state.slot?.stop,hair:state.slot?.hair,shot:sha(png)}
  report.steps.push(step);console.log(JSON.stringify(step))
  return {slot:state.slot,options:state.options}
}
try{
  const game=await open(a)
  if(classic){
    for(const id of ['openCreator','category-hair','hair-2','hairColor-4','creatorSave'])
      await game.locator('#'+id).tap({timeout:15000})
    await game.locator('#creator').waitFor({state:'hidden'})
  }else{
    await game.locator('#openSettings').tap()
    await game.locator('[data-option="rain"] button[data-value="1"]').tap()
    await game.locator('#applyOptions').tap()
    await game.locator('#newGame').tap()
    await game.locator('#districts button').nth(1).tap()
    await game.locator('#startingStops [data-walk="ccm"]').tap()
    await game.locator('#startJourney').tap()
    await game.waitForFunction(()=>document.body.dataset.ready==='yes'&&document.querySelector('#street').innerText.includes('文化中心'),null,{timeout:60000})
  }
  const saved=await check(game,a,'running')
  if(classic){
    assert.equal(saved.slot.hair,2)
    assert.equal(saved.slot.hairColor,4)
  }else{
    assert.equal(saved.slot.stop,'ccm')
    assert.equal(JSON.parse(saved.options).rain,1)
  }
  let reloads=0
  game.on('framenavigated',frame=>{if(frame===game.mainFrame())reloads++})
  if(process.env.PENDING){
    const pending=await release(process.env.PENDING)
    assert.notEqual(pending.build,b.build)
    server.use(process.env.PENDING)
    const waitingTab=await open(a)
    const limit=Date.now()+45000
    let found=false
    while(Date.now()<limit&&!found){
      found=await waitingTab.evaluate(async expected=>{
        const r=await navigator.serviceWorker.getRegistration()
        return r.waiting?.state==='installed'&&await caches.has(expected)
      },'macao-afterlight:'+SCOPE+':'+pending.build)
      if(!found)await new Promise(resolve=>setTimeout(resolve,150))
    }
    assert.ok(found,'a previous install must actually be waiting')
    report.pending=pending.build
    assert.deepEqual(await check(waitingTab,a,'earlier-waiting'),saved)
    await waitingTab.close()
  }
  server.use(to)
  // This navigation is already served by the pre-protocol worker. Its
  // ordinary register/update request starts the actual browser upgrade.
  const arrival=await open(a)
  await arrival.locator(classic?'#openCreator':'#openSettings').tap()
  const draft=arrival.locator(classic?'#creator':'[data-option="rain"] button[data-value="0"]')
  if(!classic)await draft.tap()
  const until=Date.now()+45000
  let lifecycle
  while(Date.now()<until){
    lifecycle=await arrival.evaluate(async id=>{
      const r=await navigator.serviceWorker.getRegistration()
      const worker=r.waiting??r.active
      if(r.installing||!worker)return false
      return new Promise(resolve=>{
        const ch=new MessageChannel(),timer=setTimeout(()=>{ch.port1.close();resolve(false)},800)
        ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();resolve(e.data?.build===id&&worker.state)}
        worker.postMessage('installed-release',[ch.port2])
      })
    },b.build)
    if(lifecycle==='activated')break
    await new Promise(resolve=>setTimeout(resolve,180))
  }
  assert.equal(lifecycle,'activated','installed candidate must make ordinary navigation available')
  if(classic)assert.equal(await draft.isVisible(),true)
  else assert.equal(await draft.getAttribute('aria-pressed'),'true')
  assert.deepEqual(await check(arrival,a,'dialog-kept'),saved)
  const second=await open(b)
  assert.deepEqual(await check(second,b,'next-visit'),saved)
  assert.deepEqual(await check(game,a,'old-live'),saved)
  await second.close()
  await arrival.close()
  let latest=b
  if(middle&&last){
    const c=await release(middle),d=await release(last)
    assert.equal(new Set([a.build,b.build,c.build,d.build]).size,4)
    const occupied=await advance(middle,c,b)
    await occupied.locator('#continueGame').tap()
    await occupied.waitForFunction(()=>document.body.dataset.ready==='yes'&&document.querySelector('#street').innerText.includes('文化中心'),null,{timeout:60000})
    assert.deepEqual(await check(occupied,c,'middle'),saved)
    const next=await advance(last,d,c)
    assert.deepEqual(await check(next,d,'latest'),saved)
    assert.deepEqual(await check(occupied,c,'middle-still-live'),saved)
    assert.deepEqual(await check(game,a,'original-still-live'),saved)
    const all=await retained(next)
    assert.deepEqual(all.builds,[a,b,c,d].map(r=>r.build).sort())
    assert.ok(all.bindings.includes(c.build))
    await occupied.close()
    // Give client reservations time to commit. The following ordinary
    // entry is the trigger, not a test-only service worker message.
    await next.waitForFunction(()=>performance.now()>12500)
    const reentry=await open(d)
    assert.deepEqual(await check(reentry,d,'after-close'),saved)
    const remaining=await retained(reentry)
    report.retention={all,remaining}
    assert.deepEqual(remaining.builds,[a,b,d].map(r=>r.build).sort())
    assert.ok(!remaining.bindings.includes(c.build))
    assert.ok(remaining.bindings.includes(d.build))
    assert.deepEqual(await check(game,a,'original-after-gc'),saved)
    await reentry.close()
    latest=d
  }
  await server.close()
  await context.setOffline(true)
  const fresh=await open(latest)
  if(classic){
    await fresh.locator('#newGame').tap()
    await fresh.locator('#startJourney').tap()
  }else await fresh.locator('#continueGame').tap()
  await fresh.waitForFunction(name=>document.body.dataset.ready==='yes'&&document.querySelector('#street').innerText.includes(name),
    classic?'羅馬街':'文化中心',{timeout:60000})
  assert.deepEqual(await check(fresh,latest,'offline-continue'),saved)
  assert.deepEqual(await check(game,a,'offline-original'),saved)
  assert.equal(reloads,0)
  assert.deepEqual(report.errors,[])
  report.ok=true
}finally{
  report.script=sha(await readFile(new URL(import.meta.url)))
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  await browser.close()
  await server.close()
}
