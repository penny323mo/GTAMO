// Exercise a real navigation whose initial response races first activation.
// The observer and the game share a clean, isolated origin. No controller
// replacement, fake storage or synthetic readiness flags.
import {enterGame} from './enter-game.mjs'
import {chromium,webkit} from 'playwright'
import {createServer} from 'node:http'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {extname,join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'

const [dist,dir]=process.argv.slice(2)
assert.ok(dist&&dir)
await mkdir(dir,{recursive:false})
const engine=process.env.ENGINE==='webkit'?webkit:chromium
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json',
 '.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.gz':'application/gzip','.webmanifest':'application/manifest+json',
 '.wasm':'application/wasm','.txt':'text/plain; charset=utf-8','.ktx2':'image/ktx2','.glb':'model/gltf-binary'}
const {build,files}=JSON.parse(await readFile(join(dist,'version.json')))
const sha=buf=>createHash('sha256').update(buf).digest('hex')
const allowed=new Set([...Object.keys(files),'version.json','sw.js'])
const scope=process.env.SCOPE||'/GTAMO-play/'
assert.ok(['/GTAMO-play/','/GTAMO-play/play/','/GTAMO-play/play/'+build+'/','/play/','/play/'+build+'/','/'].includes(scope))
const early=process.env.PEER==='early',peerTest=process.env.PEER==='1'||early
const childScope=process.env.CHILD==='1'?scope+'play/'+build+'/':null
const previous=process.env.PREVIOUS
assert.ok([peerTest,!!childScope,!!previous].filter(Boolean).length<=1)
let previousHTML
if(previous){
  const old=JSON.parse(await readFile(join(previous,'version.json')))
  const entry=Object.keys(files).find(k=>/^assets\/index-[\w-]+\.js$/.test(k))
  assert.notEqual(old.build,build);assert.ok(entry);assert.equal(old.files[entry],files[entry])
  previousHTML=await readFile(join(previous,'index.html'))
  assert.equal(sha(previousHTML),old.files['index.html'])
}
const pending=Promise.withResolvers(),resume=Promise.withResolvers()
const neighbour=Promise.withResolvers(),deliver=Promise.withResolvers()
const errors=[],shots={},report={build,engine:engine.name(),scope,peerTest,early,childScope,previousHTML:previousHTML&&sha(previousHTML),physicalDevice:false,errors,shots}
report.menu=[]
let hits=0,holding=true
const server=createServer(async(req,res)=>{
 try{
   const url=new URL(req.url,'http://127.0.0.1')
   hits++
   if(url.pathname==='/observe'){
     res.writeHead(200,{'Content-Type':'text/html'});res.end('<title>Offline activation probe</title>');return
   }
   if(peerTest&&url.pathname===scope&&url.searchParams.has('previous')){
     neighbour.resolve()
     await deliver.promise
     res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'})
     res.end('<title>Previous view</title><p>Do not change this tab</p>');return
   }
   const child=childScope&&url.pathname.startsWith(childScope)
   const name=url.pathname.slice(child?childScope.length:scope.length)||'index.html'
   assert.ok(url.pathname.startsWith(scope)&&allowed.has(name))
   const delayed=holding&&!child&&url.searchParams.has('start')&&name==='index.html'
   const data=delayed&&previousHTML?previousHTML:await readFile(join(dist,name))
   if(delayed){
     pending.resolve()
     await resume.promise
   }
   res.writeHead(200,{'Content-Type':mime[extname(name)],'Cache-Control':'no-store'});res.end(data)
 }catch{res.writeHead(404);res.end()}
})
await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)})
const base='http://127.0.0.1:'+server.address().port
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:669,height:867},deviceScaleFactor:2})
const observer=await context.newPage(),page=await context.newPage()
const peer=peerTest?await context.newPage():null
const child=childScope?await context.newPage():null
const close=()=>new Promise(ok=>{server.close(ok);server.closeAllConnections()})
page.on('pageerror',e=>errors.push(String(e).slice(0,180)))
page.on('response',r=>{if(r.status()>=400)errors.push(r.status())})
// Read the initial browser state before the game's own registration code.
await page.addInitScript(()=>{
  window.initiallyControlled=!!navigator.serviceWorker.controller
})
async function inspect(label){
 const d=await page.evaluate(async()=>{
   const sw=navigator.serviceWorker,reg=await sw.getRegistration()
   const keys=(await caches.keys()).filter(key=>key.startsWith('macao-afterlight:'+new URL('./',document.baseURI).pathname+':'))
   const controlled=sw.controller
   const meta=controlled&&await new Promise((ok,fail)=>{
     const channel=new MessageChannel(),timer=setTimeout(()=>fail(Error('version timeout')),5000)
     channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();ok(e.data)}
     controlled.postMessage('version',[channel.port2])
   })
   return {initial:window.initiallyControlled,active:reg?.active?.state,worker:controlled&&new URL(controlled.scriptURL).pathname,
    offline:document.body.dataset.offline,ready:document.body.dataset.ready,version:meta?.build,
    pages:keys.length,assets:keys.length?(await(await caches.open(keys[0])).keys()).length:0,
    station:document.querySelector('#street strong')?.textContent,action:document.querySelector('#touch .use')?.getAttribute('aria-label'),
    nav:performance.getEntriesByType('navigation')[0].type}
 })
 console.log(label,JSON.stringify(d));report[label]=d
 const image=await page.screenshot({path:join(dir,label+'.png')})
 shots[label]=sha(image)
 return d
}
async function check(label){
 await page.locator('body[data-ready=yes]').waitFor({timeout:40000})
 await page.locator('body[data-offline=ready]').waitFor({timeout:12000}).catch(()=>{})
 const d=await inspect(label)
 assert.equal(d.active,'activated');assert.equal(d.worker,scope+'sw.js')
 assert.equal(d.version,build);assert.equal(d.offline,'ready');assert.equal(d.ready,'yes')
 assert.equal(d.pages,1);assert.equal(d.assets,allowed.size-1)
 assert.equal(d.station,'新城B區');assert.equal(d.action,'揸巴士')
 return d
}
try{
 await observer.goto(base+'/observe')
 const childIdentity=async()=>child.evaluate(()=>navigator.serviceWorker.controller?.scriptURL)
 if(child){
   await child.goto(base+childScope+'?start=roma',{waitUntil:'domcontentloaded'})
   report.menu.push({stage:'child',choice:await enterGame(child)})
   await child.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:40000})
   report.childBefore=await childIdentity()
   assert.equal(report.childBefore,base+childScope+'sw.js')
 }
 const old=peer?.goto(base+scope+'?previous=1',{waitUntil:'domcontentloaded',timeout:50000})
 if(old)await Promise.race([neighbour.promise,wait(6000,null,{ref:false}).then(()=>{throw Error('no previous navigation')})])
 if(early){
   deliver.resolve()
   assert.equal((await old).status(),200)
   assert.equal(await peer.evaluate(()=>!!navigator.serviceWorker.controller),false)
 }
 const nav=page.goto(base+scope+'?start=zone-b',{waitUntil:'domcontentloaded',timeout:50000})
 await Promise.race([pending.promise,wait(6000,null,{ref:false}).then(()=>{throw Error('no new navigation')})])
 await observer.evaluate(async root=>{
   const reg=await navigator.serviceWorker.register(root+'sw.js',{scope:root,updateViaCache:'none'})
   const w=reg.installing??reg.waiting??reg.active
   if(w.state!=='activated')await new Promise((ok,fail)=>{
     const timer=setTimeout(()=>fail(Error('activation timeout')),30000)
     w.addEventListener('statechange',()=>{
       if(w.state==='activated'){clearTimeout(timer);ok()}
       if(w.state==='redundant'){clearTimeout(timer);fail(Error('installation failed'))}
     })
   })
 },scope)
 assert.equal(await observer.evaluate(()=>!!navigator.serviceWorker.controller),false)
 // A root worker has no outside-scope observer on the same origin.
 if(scope==='/')await observer.close()
 if(old){
   deliver.resolve()
   assert.equal((await old).status(),200)
   assert.equal(await peer.evaluate(()=>!!navigator.serviceWorker.controller),false)
 }
 holding=false;resume.resolve()
 assert.equal((await nav).status(),200)
 report.menu.push({stage:'arrival',choice:await enterGame(page)})
 if(peer||previousHTML){
   await page.locator('body[data-ready=yes]:is([data-offline=incomplete],[data-offline=ready])').waitFor({timeout:40000})
   const state=await inspect('blocked')
   if(peer){
     report.otherControlled=await peer.evaluate(()=>!!navigator.serviceWorker.controller)
     assert.equal(report.otherControlled,false,'a different client was taken over')
     assert.equal(await peer.title(),'Previous view')
   }
   assert.equal(state.initial,false);assert.equal(state.worker,null)
   assert.equal(state.offline,'incomplete');assert.equal(state.assets,allowed.size-1)
   await peer?.close()
   // The next normal, user-initiated navigation may now use the cached build.
   await page.reload({waitUntil:'domcontentloaded'})
   report.menu.push({stage:'afterClose',choice:await enterGame(page)})
   assert.equal((await check('afterClose')).nav,'reload')
 }else{
   const arrival=await check('arrival')
   assert.equal(arrival.initial,false,'the first response must actually miss activation')
   assert.equal(arrival.nav,'navigate')
 }
 if(scope!=='/')assert.equal(await observer.evaluate(()=>!!navigator.serviceWorker.controller),false)
 if(child){
   report.childAfter=await childIdentity()
   assert.equal(report.childAfter,report.childBefore)
   await child.close()
 }
 await close()
 const last=hits
 await context.setOffline(true)
 await page.reload({waitUntil:'domcontentloaded'})
 report.menu.push({stage:'offline',choice:await enterGame(page)})
 assert.equal((await check('offline')).nav,'reload')
 assert.equal(last,hits)
 report.networkAfterStop=hits-last
 assert.deepEqual(errors,[])
 report.passed=true
}finally{
 deliver.resolve();resume.resolve()
 await browser.close()
 if(server.listening)await close()
 await writeFile(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
}
