// ENGINE=webkit|chromium node tools/hero/offline-roll-forward.mjs FIRST_DIST NEXT_DIST NEW_DIRECTORY
// Two unmodified sealed games. An active player must keep the old map as a
// menu and a new tab switch to the new release at the same permanent URL.
import {host} from '../static.mjs'
import {webkit,chromium} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [from,to,out]=process.argv.slice(2)
const {ENGINE='webkit',SCOPE='/play/'}=process.env
assert.ok(from&&to&&out&&['webkit','chromium'].includes(ENGINE))
assert.ok(['/play/','/GTAMO-play/play/'].includes(SCOPE))
const sha=raw=>createHash('sha256').update(raw).digest('hex')
async function release(dir){
  const bytes=await readFile(join(dir,'version.json'))
  const {build,...release}=JSON.parse(bytes)
  const worker=await readFile(join(dir,'sw.js'),'utf8'),files={...release.files,'version.json':sha(bytes)}
  const header='const BUILD='+JSON.stringify(build)+',FILES='+JSON.stringify(files)+';\n'
  assert.ok(worker.startsWith(header));assert.equal(sha(JSON.stringify(release)+worker.slice(header.length)).slice(0,20),build)
  for(const [path,digest] of Object.entries(files)){
    assert.match(path,/^(?:assets\/)?[\w-][\w.-]*$/)
    assert.equal(sha(await readFile(join(dir,path))),digest,path)
  }
  const html=await readFile(join(dir,'index.html'),'utf8')
  return {build,files,stamp:html.match(/<meta name="afterlight-release" content="([a-f0-9]{64})">/)[1]}
}
const a=await release(from),b=await release(to)
assert.notEqual(a.build,b.build);assert.notEqual(a.stamp,b.stamp)
await mkdir(out)
const server=await host(from,SCOPE),url=server.url
const browser=ENGINE==='webkit'?await webkit.launch():await chromium.launch({channel:'chromium'})
const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:582,height:744},deviceScaleFactor:1})
const report={engine:ENGINE,scope:SCOPE,browser:browser.version(),physicalDevice:false,from:a.build,to:b.build,steps:[],errors:[]}
const record=(name,details)=>{report.steps.push({name,...details});console.log(name,JSON.stringify(details))}
const menu='#titleMenu[aria-busy="false"]'
const loaded='body[data-offline="ready"]'
const tap=async(page,css)=>page.locator(css).tap({timeout:12000})
const title=async(page,release)=>{
  await page.locator('meta[name="afterlight-release"][content="'+release.stamp+'"]').waitFor({state:'attached',timeout:25000})
  await page.locator(menu+' #newGame:enabled').waitFor({timeout:25000})
  await page.locator(loaded).waitFor({timeout:45000})
  assert.equal(page.url(),url)
}
async function open(release){
  const page=await context.newPage()
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await title(page,release)
  return page
}
const stored=p=>p.evaluate(()=>new Promise((ok,no)=>{
  const op=indexedDB.open('afterlight-street-progress')
  op.onupgradeneeded=()=>op.transaction.abort()
  op.onerror=()=>no(op.error)
  op.onsuccess=()=>{
    const db=op.result,tx=db.transaction('slots','readonly'),read=tx.objectStore('slots').get('local')
    tx.oncomplete=()=>{db.close();ok(read.result)}
    tx.onabort=()=>{db.close();no(tx.error)}
  }
}))
async function check(page,release,name){
  const got=await page.evaluate(async files=>{
    const sw=navigator.serviceWorker.controller,channel=new MessageChannel()
    const served=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('version timeout')),7000)
      channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data)}
      sw.postMessage('version',[channel.port2])
    })
    const digests={}
    for(const name of files){
      const r=await fetch('./'+name)
      if(!r.ok)throw Error('asset '+name+' status '+r.status)
      const h=await crypto.subtle.digest('SHA-256',await r.arrayBuffer())
      digests[name]=Array.from(new Uint8Array(h),n=>n.toString(16).padStart(2,'0')).join('')
    }
    return {served,digests,stamp:document.querySelector('meta[name="afterlight-release"]').content,
      options:localStorage.getItem('gtamo.options.v1')}
  },Object.keys(release.files))
  assert.equal(page.url(),url);assert.equal(got.stamp,release.stamp)
  assert.deepEqual(got.served,{build:release.build,cache:'macao-afterlight:'+SCOPE+':'+release.build})
  assert.deepEqual(got.digests,release.files)
  const slot=await stored(page)
  const image=await page.screenshot({path:join(out,name+'.png')})
  record(name,{build:got.served.build,files:Object.keys(got.digests).length,stop:slot?.stop,shot:sha(image)})
  return {slot,options:got.options}
}
context.on('page',p=>{
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,240))})
  p.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),new URL(r.url()).pathname])})
})
try{
  const game=await open(a)
  await tap(game,'#openSettings')
  await tap(game,'[data-option="rain"] button[data-value="1"]')
  await tap(game,'#applyOptions')
  await tap(game,'#newGame')
  await game.locator('#districts button').nth(1).tap()
  await tap(game,'#startingStops [data-walk="ccm"]')
  await tap(game,'#startJourney')
  await game.locator('body[data-ready="yes"]').waitFor({timeout:60000})
  await game.waitForFunction(()=>document.querySelector('#street').innerText.includes('文化中心'))
  const saved=await check(game,a,'running')
  assert.equal(saved.slot.stop,'ccm')
  assert.equal(JSON.parse(saved.options).rain,1)
  let gameReloads=0
  game.on('framenavigated',frame=>{if(frame===game.mainFrame())gameReloads++})
  const idle=await open(a)
  await tap(idle,'#openSettings')
  const draft='[data-option="rain"] button[data-value="0"]'
  await tap(idle,draft)
  // Repeat the exact public navigation. No direct registration.update(),
  // cache edits, state injection or manual close of any previous game.
  server.use(to)
  const arrival=await context.newPage()
  await arrival.goto(url,{waitUntil:'domcontentloaded'})
  await arrival.waitForFunction(async()=>(await navigator.serviceWorker.getRegistration())?.waiting?.state==='installed',null,{timeout:60000})
  await title(arrival,b)
  assert.deepEqual(await check(arrival,b,'natural-entry'),saved)
  await arrival.close()
  await idle.bringToFront()
  assert.ok(await idle.locator('#gameOptions[open]').isVisible())
  assert.equal(await idle.locator(draft).getAttribute('aria-pressed'),'true')
  assert.deepEqual(await check(idle,a,'dialog-kept'),saved)
  await tap(idle,'#cancelOptions')
  await title(idle,b)
  assert.deepEqual(await check(idle,b,'automatic-menu'),saved)
  const fresh=await open(b)
  assert.deepEqual(await check(fresh,b,'fresh'),saved)
  await tap(fresh,'#continueGame')
  await fresh.locator('body[data-ready="yes"], #loading.failed').first().waitFor({timeout:60000})
  assert.equal(await fresh.locator('#loading.failed').count(),0,await fresh.locator('#progress').textContent())
  await fresh.waitForFunction(()=>document.querySelector('#street').innerText.includes('文化中心'))
  assert.deepEqual(await check(fresh,b,'continue'),saved)
  await game.bringToFront()
  assert.deepEqual(await check(game,a,'old-live'),saved)
  assert.equal(gameReloads,0)
  await fresh.close()
  await server.close()
  await context.setOffline(true)
  const cold=await open(b)
  assert.deepEqual(await check(cold,b,'offline-menu'),saved)
  await tap(cold,'#continueGame')
  await cold.locator('body[data-ready="yes"], #loading.failed').first().waitFor({timeout:60000})
  assert.equal(await cold.locator('#loading.failed').count(),0,await cold.locator('#progress').textContent())
  await cold.waitForFunction(()=>document.querySelector('#street').innerText.includes('文化中心'))
  assert.deepEqual(await check(cold,b,'offline-run'),saved)
  assert.deepEqual(await check(game,a,'offline-original'),saved)
  assert.equal(gameReloads,0)
  assert.deepEqual(report.errors,[])
  report.ok=true
}finally{
  report.script=sha(await readFile(new URL(import.meta.url)))
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  await browser.close();await server.close()
}
