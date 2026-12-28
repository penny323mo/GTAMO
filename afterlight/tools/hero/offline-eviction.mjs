// Offline recovery in a new Chromium context. Only the local game server
// is used. No real account, saved profile or installed app is touched.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {host} from '../static.mjs'
import {enterGame} from './enter-game.mjs'

const stage=process.argv[2]
assert.ok(stage&&process.argv.length===3)
const raw=await readFile(join(stage,'version.json'))
const sha=value=>createHash('sha256').update(value).digest('hex')
const {build,files}=JSON.parse(raw)
const digest=sha(raw)
for(const [asset,hash] of Object.entries(files)){
 assert.match(asset,/^(?:assets\/)?[\w-][\w.-]*$/)
 assert.equal(sha(await readFile(join(stage,asset))),hash)
}
const old={build:'b1695632022f45f315ab',digest:'10217e6a48c065cf1d083008dcb4bf85b578dfcefb19a7cd0f8b1b49cb104437'}
assert.notEqual(old.build,build)
const browser=await chromium.launch({channel:'chromium'})
async function check(scope){
 const local=await host(stage,scope)
 const context=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:582,height:744}})
 try{
  const seed=await context.newPage()
  const fresh=await context.newPage()
  const tools=await context.newCDPSession(seed)
  const versions=new Map()
  tools.on('ServiceWorker.workerVersionUpdated',e=>{
   for(const v of e.versions)versions.set(v.versionId,v)
  })
  await tools.send('ServiceWorker.enable')
  await seed.goto(local.url+'version.json')
  await seed.evaluate(async root=>{
   await navigator.serviceWorker.register(root+'sw.js',{scope:root})
   let deadline
   try{
    await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>{
     deadline=setTimeout(()=>reject(Error('Worker did not activate')),30000)
    })])
   }finally{clearTimeout(deadline)}
  },local.url)
  const id=await seed.evaluate(async({root,build,old})=>{
   const prefix='macao-afterlight:'+new URL(root).pathname+':'
   if(!await caches.has(prefix+build)||await caches.has(prefix+old.build))throw Error('Unexpected initial caches')
   // Model eviction by retaining only the verified migration marker, no
   // predecessor cache. A worker restart is essential to drop cached state.
   const sessions=await caches.open(prefix+'views:'+build)
   await sessions.put(root+'.view/initial',new Response(JSON.stringify(old)))
   return (await navigator.serviceWorker.ready).active.scriptURL
  },{root:local.url,build,old})
  const active=()=>[...versions.values()].find(v=>v.scriptURL===id&&v.status==='activated')
  for(let n=0;n<100&&!active();n++)await seed.waitForTimeout(20)
  const v=active()
  assert.ok(v,'expected a local active service worker')
  await context.setOffline(true)
  await tools.send('ServiceWorker.stopWorker',{versionId:v.versionId})
  for(let n=0;n<100&&versions.get(v.versionId)?.runningStatus!=='stopped';n++)await seed.waitForTimeout(20)
  assert.equal(versions.get(v.versionId).runningStatus,'stopped')
  const errors=[]
  fresh.on('pageerror',e=>errors.push(e.message))
  const page=await fresh.goto(local.url,{waitUntil:'domcontentloaded',timeout:20000})
  assert.ok(page?.fromServiceWorker())
  assert.equal(sha(await page.body()),files['index.html'])
  const navigation=await fresh.evaluate(()=>{
   const timing=performance.getEntriesByType('navigation')[0]
   return {firstByte:timing.responseStart,domContentLoaded:timing.domContentLoadedEventStart}
  })
  assert.ok(navigation.firstByte>=0&&navigation.domContentLoaded>=navigation.firstByte)
  assert.equal(await enterGame(fresh),'#newGame')
  await fresh.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:45000})
  const readback=await fresh.evaluate(async()=>{
   const res=await fetch('./version.json')
   return Array.from(new Uint8Array(await res.arrayBuffer()))
  })
  assert.equal(sha(Buffer.from(readback)),digest)
  const street=await fresh.locator('#street').innerText()
  assert.ok(street.includes('羅馬街'))
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({scope,build,digest,workerRestarted:true,offline:true,navigation,street,errors,browser:browser.version()}))
 }finally{await context.close();await local.close()}
}
try{
 for(const scope of ['/GTAMO-play/','/','/GTAMO-play/play/','/play/'])await check(scope)
}finally{await browser.close()}
