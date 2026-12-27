import {enterGame} from './hero/enter-game.mjs'
import {chronometre} from './timing.mjs'
import {host} from './static.mjs'
import {chromium,webkit} from 'playwright'
import {mkdir,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const engine=process.env.ENGINE==='webkit'?webkit:chromium
const base=await host('dist')
const errors=[]
const stamp=JSON.parse(await readFile('dist/version.json','utf8'))
const output='output/playwright/release-'+engine.name()
await mkdir(output,{recursive:true})
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
try{
 const context=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1})
 const url=base.url+'?diagnostics=1&renderer='+(process.env.RENDERER||'auto')
 const run=async p=>{
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{if(m.type()==='error')console.log('browser',m.text().slice(0,300))})
  await p.goto(url,{waitUntil:'domcontentloaded'})
  await enterGame(p)
  await p.locator('body[data-ready=yes]').waitFor({timeout:60000})
  await p.waitForFunction(()=>+document.querySelector('#diagnostics').dataset.frame>6)
  await p.waitForFunction(()=>document.body.dataset.offline==='ready',null,{timeout:24000})
  assert.ok(await p.evaluate(()=>!!navigator.serviceWorker.controller))
  const version=await p.evaluate(()=>fetch('./version.json').then(r=>r.json()))
  assert.equal(version.build,stamp.build)
  const count=await p.evaluate(async()=>{
    const keys=await caches.keys()
    const result=[]
    for(const key of keys)result.push([key,await (await caches.open(key)).keys().then(v=>v.length)])
    return result
  })
  assert.ok(count.some(([key,n])=>key.endsWith(stamp.build)&&n===Object.keys(stamp.files).length+1))
  console.log(engine.name(),version.build,count)
 }
 const page=await context.newPage()
 const watch=chronometre()
 await run(page)
 await page.screenshot({path:output+'/online.png'})
 const size=base.requests.length
 // SW update traffic can bypass the page-level emulator. Shut the origin itself down too.
 await base.close()
 await assert.rejects(fetch(base.url+'sw.js'),e=>e.cause?.code==='ECONNREFUSED')
 console.log('Origin shutdown confirmed by an independent HTTP client')
 await context.setOffline(true)
 const cold=await context.newPage()
 await run(cold)
 await cold.keyboard.down('w')
 await cold.waitForFunction(()=>JSON.parse(document.querySelector('#diagnostics').textContent).x>25,null,{timeout:18000})
 await cold.keyboard.up('w')
 await cold.screenshot({path:output+'/offline.png'})
 await cold.reload({waitUntil:'domcontentloaded'})
 await enterGame(cold)
 await cold.locator('body[data-ready=yes]').waitFor({timeout:45000})
 await cold.waitForFunction(()=>document.body.dataset.offline==='ready')
 const privateResponse=await cold.evaluate(()=>fetch('./private/profile').then(r=>r.status).catch(()=>0))
 assert.notEqual(privateResponse,200)
 console.log('HTTP after disconnect',base.requests.slice(size))
 assert.equal(base.requests.length,size)
 assert.deepEqual(errors,[])
 console.log('offline launch + movement + refresh + private route isolation verified',watch(),'ms')
 await context.close()
}finally{await browser.close();await base.close()}
