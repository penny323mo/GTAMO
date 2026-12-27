// Run against a sealed build. The real game, Service Worker and navigation
// run in fresh contexts on loopback. Only the test server controls delivery.
import {enterGame} from './enter-game.mjs'
import {strict as assert} from 'node:assert'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve,extname} from 'node:path'
import {chromium,webkit} from 'playwright'

const root=process.env.RELEASE??'dist'
const {build,files}=JSON.parse(await readFile(resolve(root,'version.json')))
const engine=process.env.ENGINE==='chromium'?chromium:webkit
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json',
 '.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.gz':'application/gzip','.webmanifest':'application/manifest+json',
 '.wasm':'application/wasm','.txt':'text/plain; charset=utf-8','.ktx2':'image/ktx2','.glb':'model/gltf-binary'}
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
const expected=['assets/cuts.glb','assets/long.glb']
const clock=()=>performance.now()
async function exercise(leave){
 const waitForBoth=Promise.withResolvers(),release=Promise.withResolvers(),pending=new Map()
 const since=clock(),events=[],failures=[],faults=[],consoleErrors=[]
 const log=(what,detail)=>events.push([Math.round(clock()-since),what,detail])
 let holding=true
 const server=createServer(async(req,res)=>{
   try{
     const url=new URL(req.url,'http://127.0.0.1')
     const file=url.pathname.slice(1)||'index.html'
     if(file==='favicon.ico'){res.writeHead(204);res.end();return}
     if(!Object.hasOwn(files,file)&&!['sw.js','version.json'].includes(file))throw Error('Unexpected URL')
     if(file==='sw.js')await release.promise
     const data=await readFile(resolve(root,file))
     res.writeHead(200,{'Content-Type':mime[extname(file)],'Content-Length':data.length,'Cache-Control':'no-store'})
     // The destination's first byte arrives after the old fetch is cancelled.
     if(file==='index.html'&&url.searchParams.has('next'))await new Promise(ok=>setTimeout(ok,350))
     if(holding&&expected.includes(file)){
       res.write(data.subarray(0,8192));pending.set(file,res)
       log('partial',file)
       if(pending.size===2)waitForBoth.resolve()
       return
     }
     res.end(data)
   }catch{res.writeHead(404);res.end()}
 })
 await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok)})
 const url='http://127.0.0.1:'+server.address().port+'/'
 const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:669,height:867},deviceScaleFactor:2})
 try{
   const page=await context.newPage()
   page.on('console',msg=>{
     if(msg.type()==='error'){consoleErrors.push(msg.text());log('error',msg.text())}
     if(msg.text()==='retry-shown'||msg.text()==='page-hidden')log(msg.text())
   })
   page.on('pageerror',e=>faults.push(String(e)))
   page.on('requestfailed',req=>{
     const file=new URL(req.url()).pathname.slice(1)
     log('transport',file+' '+req.failure()?.errorText)
     if(expected.includes(file))failures.push(file)
   })
   await page.addInitScript(()=>{
     window.addEventListener('pagehide',()=>console.log('page-hidden'))
     window.addEventListener('DOMContentLoaded',()=>{
       const retry=document.querySelector('#retry')
       new MutationObserver(()=>{if(!retry.hidden)console.log('retry-shown')}).observe(retry,{attributes:true,attributeFilter:['hidden']})
     })
   })
   await page.goto(url+'?view=create&renderer=webgl')
   await Promise.race([waitForBoth.promise,new Promise((_,reject)=>setTimeout(()=>reject(Error('No model requests')),15000).unref())])
   await page.waitForTimeout(80)
   holding=false
   if(leave){
     log('navigate')
     const toStreet=page.goto(url+'?diagnostics=1&renderer=webgl&next=1',{waitUntil:'domcontentloaded'})
     await toStreet
     release.resolve()
     const choice=await enterGame(page)
     assert.equal(choice,'#newGame')
     log('menu',choice)
     assert.deepEqual(consoleErrors,[])
     assert.ok(!events.some(([,e])=>e==='retry-shown'))
   }else{
     log('network-loss')
     for(const res of pending.values())res.destroy()
     await page.locator('#retry').waitFor({state:'visible',timeout:3000})
     assert.match(await page.locator('#progress').innerText(),/未能啟動遊戲/)
     assert.ok(consoleErrors.some(t=>/TypeError/.test(t)))
     log('retry')
     release.resolve()
     await Promise.all([
       page.waitForEvent('framenavigated',{predicate:f=>f===page.mainFrame()}),
       page.locator('#retry').tap()
     ])
     await page.waitForLoadState('domcontentloaded')
     assert.equal(await enterGame(page),null,'Creator retry must stay in the standalone creator')
   }
   await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:70000})
   const final=await page.evaluate(async()=>({
     build:(await (await fetch('./version.json')).json()).build,
     retry:document.querySelector('#retry').hidden,
     creator:!document.querySelector('#creator').hidden,
     mode:new URL(location.href).searchParams.get('view')??'street',
     controller:!!navigator.serviceWorker.controller,
   }))
   log('ready',final)
   assert.deepEqual(failures.sort(),expected)
   assert.deepEqual(faults,[])
   if(leave)assert.deepEqual(consoleErrors,[])
   assert.deepEqual(final,{build,retry:true,creator:!leave,mode:leave?'street':'create',controller:true})
 }finally{
   release.resolve()
   console.log(JSON.stringify({engine:engine.name(),build,physicalDevice:false,case:leave?'navigation':'transport failure and retry',events,faults}))
   await context.close()
   await new Promise(ok=>{server.close(ok);server.closeAllConnections()})
 }
}
try{
 await exercise(true)
 await exercise(false)
 console.log('STARTUP_CHECKS_PASSED',build,engine.name(),'2/2')
}finally{await browser.close()}
