// Read only. Both hosts are tested in fresh, uncredentialed browser contexts.
import {enterGame} from '../hero/enter-game.mjs'
import {chromium,webkit} from 'playwright'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const [host,tag,driver='chromium']=process.argv.slice(2)
const origin={pages:'https://penny323mo.github.io/GTAMO-play/',vercel:'https://gtamo.vercel.app/'}[host]
assert.ok(origin&&/^[a-z0-9-]+$/.test(tag))
const engine={chromium,webkit}[driver]
const dir='evidence/roma/'+tag+'/'+host+'-'+driver
await mkdir(dir,{recursive:true})
const src=process.env.RELEASE||'dist'
const read=k=>readFile(src+'/'+k)
const ver=JSON.parse(await read('version.json'))
const sha=b=>createHash('sha256').update(b).digest('hex')
const payload={...ver.files,'version.json':sha(await read('version.json')),'sw.js':sha(await read('sw.js'))}
const report={origin,driver,build:ver.build,physicalDevice:false,at:new Date().toISOString(),errors:[],responses:[],shots:[],localObjectUrls:0}
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
try{
 const context=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1})
 assert.equal((await context.cookies()).length,0)
 const page=await context.newPage()
 page.on('pageerror',e=>report.errors.push(e.message.slice(0,165)))
 page.on('response',r=>{
   const u=new URL(r.url())
   // GLB image buffers are local blob: URLs. They have an origin but no Pages subdirectory.
   const local=u.protocol==='blob:'&&u.origin===new URL(origin).origin
   if(local)report.localObjectUrls++
   if(r.status()>=400||(!local&&!r.url().startsWith(origin)))report.errors.push([r.status(),u.protocol,u.pathname])
 })
 const main=await page.goto(origin,{waitUntil:'domcontentloaded',timeout:60000})
 assert.equal(main.status(),200)
 assert.equal(page.url(),origin)
 assert.equal(main.request().redirectedFrom(),null)
 assert.equal(sha(await main.body()),payload['index.html'])
 console.log(host,driver,'no sign-in or redirect',main.status(),ver.build)
 await enterGame(page)
 await page.locator('body[data-ready=yes]').waitFor({timeout:90000})
 console.log('entered street scene',await page.locator('body').getAttribute('data-ready'))
 const st=await page.locator('#street').textContent()
 assert.match(st,/羅馬街/);assert.match(st,/Rua de Roma/i)
 await page.locator('body[data-offline=ready]').waitFor({timeout:120000})
 const fingerprints=await page.evaluate(async files=>{
  const keys=await caches.keys()
  const available=new Set()
  for(const key of keys)for(const request of await (await caches.open(key)).keys())available.add(request.url)
  const checks=[]
  for(const f of files){
    const u=new URL(f,document.baseURI).href
    const response=f==='sw.js'?await fetch(u,{cache:'no-store',redirect:'error'}):await caches.match(u)
    if(!response)throw Error('Cache miss '+f)
    const h=await crypto.subtle.digest('SHA-256',await response.arrayBuffer())
    checks.push([f,[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join(''),response.status,available.has(u)])
  }
  return checks
 },Object.keys(payload))
 report.responses=fingerprints
 for(const [name,h,status,cached] of fingerprints){
   assert.equal(status,200,name);assert.equal(h,payload[name],name)
   if(name!=='sw.js')assert.ok(cached,name)
 }
 console.log('matched',fingerprints.length,'files')
 await page.goto(origin+'?diagnostics=1',{waitUntil:'domcontentloaded'})
 await enterGame(page)
 await page.locator('body[data-ready=yes]').waitFor({timeout:60000})
 const readState=async()=>JSON.parse(await page.locator('#diagnostics').textContent())
 async function shot(name){
   const d=await readState()
   const bytes=await page.screenshot({path:dir+'/'+name+'.png'})
   const {x,y,z,action,frame,backend,roma,ground,speed,people}=d
   report.shots.push({name,x,y,z,action,frame,backend,roma,ground,speed,people,sha256:sha(bytes)})
   assert.ok(roma);assert.equal(people,1)
   console.log(name,backend,x,z,action)
   return d
 }
 const spawn=await shot('spawn')
 assert.ok(Math.abs(spawn.x-24)<.2)
 await page.keyboard.down('ShiftLeft');await page.keyboard.down('w')
 await page.waitForFunction(()=>{const d=JSON.parse(document.querySelector('#diagnostics').textContent);return d.x>=34&&d.action==='run'},null,{timeout:30000})
 const run=await shot('run')
 assert.ok(run.x-spawn.x>=9.8&&Math.abs(run.z-spawn.z)<.01)
 await page.keyboard.up('w');await page.keyboard.up('ShiftLeft')
 await context.setOffline(true)
 await page.reload({waitUntil:'domcontentloaded',timeout:60000})
 await enterGame(page)
 await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:60000})
 await shot('offline')
 assert.deepEqual(report.errors,[]);report.passed=true
}finally{
 await writeFile(dir+'/public.json',JSON.stringify(report,null,2)+'\n')
 await browser.close()
}
