// Run from the app directory with two sealed, distinct release directories.
// ENGINE=webkit node tools/hero/upgrade.mjs path/to/old path/to/new [label]
import {enterGame} from './enter-game.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'

const [from,to,label='upgrade']=process.argv.slice(2)
assert.ok(from&&to,'Supply the old and the new sealed build directories')
assert.match(label,/^[a-z0-9-]+$/)
const engine=process.env.ENGINE==='webkit'?webkit:chromium
const dir='evidence/hero/'+label+'/'+engine.name()
await mkdir(dir,{recursive:true})
const hash=data=>createHash('sha256').update(data).digest('hex')
async function bundle(folder){
  const raw=await readFile(join(folder,'version.json'))
  const {build,...release}=JSON.parse(raw)
  const worker=await readFile(join(folder,'sw.js'),'utf8')
  const files={...release.files,'version.json':hash(raw)}
  const header='const BUILD='+JSON.stringify(build)+',FILES='+JSON.stringify(files)+';\n'
  assert.equal(worker.slice(0,header.length),header)
  assert.equal(hash(JSON.stringify(release)+worker.slice(header.length)).slice(0,20),build)
  for(const [name,expected] of Object.entries(files)){
    assert.match(name,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
    assert.equal(hash(await readFile(join(folder,name))),expected,name)
  }
  return {build,files}
}
const old=await bundle(from),next=await bundle(to)
const models=['assets/long.glb','assets/cuts.glb']
assert.notEqual(old.build,next.build)
assert.notEqual(old.files['version.json'],next.files['version.json'])
for(const name of models)assert.ok(next.files[name],name)
const origin=await host(from),scope=origin.url
const cache=release=>'macao-afterlight:'+new URL(scope).pathname+':'+release.build
const errors=[],steps=[]
const report={engine:engine.name(),physicalDevice:false,from:old.build,to:next.build,steps,errors}
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
const step=(name,details={})=>{
  steps.push({name,...details})
  console.log(name,JSON.stringify(details))
}
const read=page=>page.locator('#diagnostics').evaluate(el=>JSON.parse(el.textContent))
async function stage(page,mode){
  await page.waitForFunction(expected=>{
    const s=JSON.parse(document.querySelector('#diagnostics').textContent||'{}')
    return s.mode===expected&&s.frame>5
  },mode,{timeout:60000})
}
async function open(page,hasCreator,allowLegacy=false){
  await page.goto(scope+'?diagnostics=1&renderer=webgl'+(hasCreator?'&view=create':''),{waitUntil:'domcontentloaded'})
  const choice=await enterGame(page,{allowLegacy})
  await page.locator('body[data-ready=yes]').waitFor({timeout:60000})
  await page.waitForFunction(()=>document.body.dataset.offline==='ready',null,{timeout:60000})
  if(hasCreator)await stage(page,'creator')
  return choice
}
async function until(check){
  const end=Date.now()+60000
  while(!await check()){
    if(Date.now()>end)throw Error('Timed out waiting for worker lifecycle transition')
    await new Promise(resolve=>setTimeout(resolve,120))
  }
}
async function version(page,slot='controller'){
  return page.evaluate(async({slot,scope})=>{
    const service=navigator.serviceWorker
    const reg=await service.getRegistration(scope)
    const worker=slot==='controller'?service.controller:reg?.[slot]
    if(!worker)throw Error('missing worker '+slot)
    return new Promise((resolve,reject)=>{
      const pair=new MessageChannel()
      const timeout=setTimeout(()=>reject(Error('worker did not acknowledge version')),9000)
      pair.port1.onmessage=e=>{
        clearTimeout(timeout);pair.port1.close()
        resolve({build:e.data.build,cache:e.data.cache,state:worker.state})
      }
      worker.postMessage('version',[pair.port2])
    })
  },{slot,scope})
}
async function serving(page,release){
  const actual=await version(page)
  assert.deepEqual(actual,{build:release.build,cache:cache(release),state:'activated'})
  const fromWorker=await page.evaluate(async scope=>(await fetch(scope+'version.json')).json(),scope)
  assert.equal(fromWorker.build,release.build)
  return actual
}
async function wardrobe(page,seed){
  return page.evaluate(data=>new Promise((resolve,reject)=>{
    const open=indexedDB.open('afterlight-wardrobe',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('looks')
    open.onerror=()=>reject(open.error)
    open.onsuccess=()=>{
      const db=open.result,tx=db.transaction('looks',data?'readwrite':'readonly')
      const table=tx.objectStore('looks')
      const op=data?table.put(data,'lead'):table.get('lead')
      tx.oncomplete=()=>{db.close();resolve(op.result)}
      tx.onabort=()=>reject(tx.error)
    }
  }),seed)
}
async function payloads(page,release,method){
  const actual=await page.evaluate(async({scope,cacheName,names,method})=>{
    const out={}
    const cached=await caches.open(cacheName)
    const keys=await cached.keys()
    for(const name of names){
      const url=scope+name
      const response=method==='fetch'?await fetch(url):await cached.match(url)
      if(!response?.ok)throw Error('missing '+name)
      const digest=await crypto.subtle.digest('SHA-256',await response.arrayBuffer())
      out[name]=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')
    }
    return {out,count:keys.length}
  },{scope,cacheName:cache(release),names:Object.keys(release.files),method})
  assert.equal(actual.count,Object.keys(release.files).length)
  assert.deepEqual(actual.out,release.files)
  return actual.count
}
try{
  const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1})
  context.on('page',page=>{
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push([m.location().url.split('/').at(-1),m.text().slice(0,240)])})
  })
  // Same origin, outside the worker scope. This observer does not keep the old
  // worker alive, and makes no game or service-worker requests on our behalf.
  const watcher=await context.newPage()
  const observeURL=new URL('../upgrade-observer',scope).href
  await watcher.route(observeURL,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Upgrade observer</title><link rel="icon" href="data:,">'}))
  await watcher.goto(observeURL)
  const first=await context.newPage()
  const hasCreator=!!old.files['assets/cuts.glb']
  await open(first,hasCreator,true)
  await serving(first,old)
  let expected
  if(hasCreator){
    await first.locator('#category-hair').tap()
    await first.locator('#hair-2').tap()
    await first.locator('#hairColor-4').tap()
    await first.locator('#creatorSave').tap()
    await stage(first,'street')
    expected=(await read(first)).look
    assert.equal(expected.hair,2)
    assert.equal(expected.hairColor,4)
  }else{
    // The original sealed prototype predates the wardrobe. Explicitly seed
    // one v1 record here and test a real UI save again after the migration.
    expected={version:1,face:1,eyes:2,nose:1,mouth:2,ears:3,hair:2,skin:1,hairColor:4,iris:1,
      shirt:5,pants:4,shoes:1,bag:2,height:172,build:13,shoulders:22,muscle:27}
    await wardrobe(first,expected)
  }
  assert.deepEqual(await wardrobe(first),expected)
  step('old-ready',{payloads:await payloads(first,old,'cache'),save:hasCreator?'creator-ui':'seeded-v1',hair:expected.hair})
  // A second running game tab prevents activation when the first tab closes.
  const second=await context.newPage()
  await open(second,hasCreator,true)
  await serving(second,old)
  origin.use(to)
  await first.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()})
  await until(()=>first.evaluate(async()=>{
    const reg=await navigator.serviceWorker.getRegistration()
    return reg.waiting?.state==='installed'&&!document.querySelector('#upgrade').hidden
  }))
  const waiting=await version(first,'waiting')
  assert.deepEqual(waiting,{build:next.build,cache:cache(next),state:'installed'})
  await serving(first,old);await serving(second,old)
  step('waiting-with-two-documents',{old:old.build,waiting:waiting.build,
    oldPayloads:await payloads(first,old,'fetch'),stagedPayloads:await payloads(first,next,'cache')})
  await first.close()
  await serving(second,old)
  assert.deepEqual(await version(second,'waiting'),waiting)
  step('one-old-document-left',{controller:old.build,waiting:waiting.build})
  await second.close()
  await watcher.bringToFront()
  await until(()=>watcher.evaluate(async({scope,prior,current})=>{
    const r=await navigator.serviceWorker.getRegistration(scope)
    return !r.waiting&&!r.installing&&r.active?.state==='activated'&&
      !await caches.has(prior)&&await caches.has(current)
  },{scope,prior:cache(old),current:cache(next)}))
  const active=await version(watcher,'active')
  assert.deepEqual(active,{build:next.build,cache:cache(next),state:'activated'})
  step('activated-after-last-close',{active:active.build,retired:old.build})
  const requests=origin.requests.length
  await origin.close()
  await assert.rejects(fetch(scope+'sw.js'),e=>e.cause?.code==='ECONNREFUSED')
  await context.setOffline(true)
  const cold=await context.newPage()
  await open(cold,true)
  await serving(cold,next)
  const recovered=await read(cold)
  assert.equal(recovered.people,1);assert.equal(recovered.joints,52);assert.equal(recovered.visibleCuts,1)
  assert.deepEqual(recovered.look,expected)
  assert.deepEqual(await wardrobe(cold),expected)
  step('offline-new-creator',{payloads:await payloads(cold,next,'fetch'),
    digests:Object.fromEntries(models.map(n=>[n,next.files[n]])),hair:recovered.look.hair})
  await cold.screenshot({path:dir+'/upgraded.png'})
  await cold.locator('#category-hair').tap()
  await cold.locator('#hair-4').tap()
  await cold.locator('#creatorSave').tap()
  await stage(cold,'street')
  const played=await read(cold)
  assert.deepEqual(played.look,{...expected,hair:4})
  await cold.keyboard.down('Shift');await cold.keyboard.down('w')
  await cold.waitForFunction(x=>{
    const s=JSON.parse(document.querySelector('#diagnostics').textContent)
    return s.action==='run'&&s.x>x+4
  },played.x,{timeout:30000})
  await cold.keyboard.up('w');await cold.keyboard.up('Shift')
  await cold.screenshot({path:dir+'/offline-run.png'})
  await cold.reload({waitUntil:'domcontentloaded'})
  assert.equal(await enterGame(cold),null,'Creator reload must stay in the standalone creator')
  await stage(cold,'creator')
  assert.deepEqual((await read(cold)).look,played.look)
  assert.deepEqual(await wardrobe(cold),played.look)
  const choice=await open(cold,false)
  assert.ok(['#newGame','#continueGame'].includes(choice))
  await stage(cold,'street')
  await serving(cold,next)
  step('offline-menu-street',{choice,build:next.build})
  assert.equal(origin.requests.length,requests)
  assert.deepEqual(errors,[])
  step('offline-save-run-reload',{hair:played.look.hair,networkRequests:origin.requests.length-requests})
  await context.close()
  report.complete=true
}finally{
  await browser.close();await origin.close()
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n')
}
