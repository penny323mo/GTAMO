import {host} from '../static.mjs'
import {chromium,webkit} from 'playwright'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {join} from 'node:path'
const [oldRoot,newRoot,out]=process.argv.slice(2)
const name=process.env.ENGINE??'webkit',scope=process.env.PAGES_GAME==='1'?'/GTAMO-play/game/play/':name==='webkit'?'/GTAMO-play/play/':'/play/'
const [a,b]=await Promise.all([oldRoot,newRoot].map(async f=>JSON.parse(await readFile(join(f,'version.json')))))
assert.notEqual(a.build,b.build)
await mkdir(out)
const server=await host(oldRoot,scope)
const browser=await (name==='webkit'?webkit.launch():chromium.launch({channel:'chromium'}))
const counts={nav:0,probe:0,errors:[]},stats=[]
try{
 const context=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:382,height:580},timezoneId:'America/New_York'})
 const page=await context.newPage()
 page.on('pageerror',e=>counts.errors.push(e.message))
 page.on('framenavigated',f=>{if(f===page.mainFrame())counts.nav++})
 page.on('request',r=>{const u=new URL(r.url());if(u.searchParams.has('live')&&u.pathname===scope+'version.json')counts.probe++})
 async function checkpoint(v,id){
  await page.waitForFunction(d=>document.body.dataset.offline==='ready'&&document.querySelector('#titleVersion').textContent.endsWith(d),v.build.slice(0,8),{timeout:18000})
  const info=await page.evaluate(()=>({
   version:document.querySelector('#titleVersion').textContent,
   updated:document.querySelector('#titleUpdated').textContent,
   stamp:document.querySelector('#titleUpdated').dateTime,
   status:document.querySelector('#titleFresh').textContent
  }))
  assert.equal(info.updated,'更新 '+new Date(Date.parse(info.stamp)+8*3600000).toISOString().slice(0,16).replaceAll('-','/').replace('T',' '))
  assert.equal(page.url(),server.url)
  stats.push({id,...info,...counts})
  await page.screenshot({path:join(out,id+'.png')})
  console.log(id,info.version,info.updated,info.status,counts.nav,counts.probe)
 }
 await page.goto(server.url,{waitUntil:'domcontentloaded'})
 await checkpoint(a,'before')
 await page.waitForFunction(()=>!document.querySelector('#titleFresh').textContent)
 assert.ok(counts.probe>0,'no network check on arrival')
 await context.setOffline(true)
 await page.waitForFunction(()=>document.querySelector('#titleFresh').textContent==='離線')
 await checkpoint(a,'offline')
 server.use(newRoot)
 const started=Date.now()
 await context.setOffline(false)
 await checkpoint(b,'updated')
 counts.elapsed=Date.now()-started
 assert.equal(counts.nav,2)
 assert.ok(counts.probe>=2)
 await page.locator('#newGame').tap()
 await page.locator('#startJourney').tap()
 await page.locator('body[data-ready=yes]').waitFor({timeout:32000})
 assert.equal(counts.nav,2)
 assert.deepEqual(counts.errors,[])
 counts.passed=true
}finally{
 await writeFile(join(out,'report.json'),JSON.stringify({name,scope,physicalDevice:false,counts,stats},null,2))
 await browser.close();await server.close()
}
