// Run from afterlight: ENGINE=webkit node tools/hero/scoped-entry.mjs OLD_DIST NEW_DIST LABEL
// Real loopback workers, multiple live tabs and one persistent wardrobe per fresh browser context.
import {enterGame} from './enter-game.mjs'
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {createServer} from 'node:http'
import {extname,resolve} from 'node:path'
import {chromium,webkit} from 'playwright'

const [previous,candidate,label]=process.argv.slice(2)
assert.ok(previous&&candidate)
assert.match(label,/^[a-z0-9-]+$/)
const browserType=process.env.ENGINE==='chromium'?chromium:webkit
const root=process.env.SCOPE??'/GTAMO-play/'
assert.ok(['/','/GTAMO-play/'].includes(root))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
async function release(dir){
 const version=await readFile(resolve(dir,'version.json')),manifest=JSON.parse(version)
 assert.match(manifest.build,/^[a-f0-9]{20}$/)
 const files=new Map()
 for(const [file,digest] of Object.entries({...manifest.files,'version.json':sha(version),'sw.js':null})){
   assert.match(file,/^(?:assets\/)?[\w.-]+$/)
   assert.ok(!file.startsWith('.')&&!file.includes('/.'))
   const bytes=await readFile(resolve(dir,file))
   if(digest)assert.equal(sha(bytes),digest,file)
   else assert.ok(bytes.includes('BUILD="'+manifest.build+'"'))
   files.set(file,bytes)
 }
 return {build:manifest.build,files}
}
const old=await release(previous),next=await release(candidate)
const predatesMenu=!old.files.get('index.html').includes('id="titleMenu"')
assert.notEqual(old.build,next.build)
const play=root+'play/',child=play+next.build+'/'
const output='evidence/legacy/'+label+'/'+browserType.name()
await mkdir(output,{recursive:true})
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json',
 '.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.gz':'application/gzip','.webmanifest':'application/manifest+json',
 '.wasm':'application/wasm','.txt':'text/plain; charset=utf-8','.ktx2':'image/ktx2','.glb':'model/gltf-binary'}
let current=old
const events=[],errors=[],shots={},hits=[]
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://127.0.0.1').pathname
 const scope=[child,play,root].find(s=>path.startsWith(s))
 const file=scope&&(path.slice(scope.length)||'index.html')
 const bytes=file&&(scope!==child||current===next)&&current.files.get(file)
 if(!bytes){res.writeHead(404);res.end();return}
 hits.push([scope,file])
 res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-store'})
 res.end(bytes)
})
await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok)})
const base='http://127.0.0.1:'+server.address().port
const stop=async()=>{if(server.listening)await new Promise(done=>{server.close(done);server.closeAllConnections()})}
const browser=await browserType.launch(browserType===chromium?{channel:'chromium'}:{})
const report={old:old.build,next:next.build,root,child,engine:browserType.name(),version:browser.version(),physicalDevice:false,events,errors,shots,menu:[]}
const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:1067,height:602},deviceScaleFactor:1.2})
const args='?start=roma&diagnostics=1&renderer=webgl'
context.on('page',p=>{
 p.on('pageerror',e=>errors.push(String(e).slice(0,220)))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))})
 p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname])})
})
async function open(page,scope,suffix=args){
 const nav=await page.goto(base+scope+suffix,{waitUntil:'domcontentloaded',timeout:45000})
 assert.equal(nav.status(),200)
 const choice=await enterGame(page,{allowLegacy:scope!==child&&predatesMenu})
 if(choice)report.menu.push({scope,choice})
 await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:90000})
 if(!suffix.startsWith('?view=create'))await street(page)
}
async function street(page){
 await page.waitForFunction(()=>{
   const d=JSON.parse(document.querySelector('#diagnostics').textContent||'{}')
   return d.mode==='street'&&d.frame>3
 },null,{timeout:60000})
}
async function snapshot(page,name,scope,expected,look,shot=true){
 const rec=await page.evaluate(async()=>{
   const c=navigator.serviceWorker.controller
   const reg=await navigator.serviceWorker.getRegistration()
   const channel=new MessageChannel()
   const info=await new Promise((ok,no)=>{
     const timer=setTimeout(()=>no(Error('controller timeout')),6000)
     channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();ok(e.data)}
     c.postMessage('version',[channel.port2])
   })
   const version=await(await fetch('./version.json')).json()
   const keys=await(await caches.open(info.cache)).keys()
   const state=JSON.parse(document.querySelector('#diagnostics').textContent)
   const {look,x,z,frame,safeCamera,backend,triangles}=state
   return {worker:new URL(c.scriptURL).pathname,scope:new URL(reg.scope).pathname,
     waiting:reg.waiting?.state??null,cache:info.cache,controlled:info.build,manifest:version.build,
     paths:keys.map(k=>new URL(k.url).pathname).sort(),look,x,z,frame,safeCamera,backend,triangles,
     street:document.querySelector('#street strong').textContent}
 })
 const {paths,...data}=rec
 events.push({name,...data,cached:paths.length})
 console.log(name,rec.scope,rec.controlled,rec.manifest,rec.waiting,paths.length,rec.x,rec.z)
 assert.equal(rec.scope,scope)
 assert.equal(rec.worker,scope+'sw.js')
 assert.equal(rec.cache,'macao-afterlight:'+scope+':'+expected.build)
 assert.equal(rec.controlled,expected.build)
 assert.equal(rec.manifest,expected.build)
 assert.deepEqual(paths,[...expected.files.keys()].filter(k=>k!=='sw.js').map(k=>scope+k).sort())
 assert.equal(rec.street,'羅馬街')
 assert.ok(rec.triangles>0&&rec.safeCamera)
 if(look)assert.deepEqual(rec.look,look)
 if(shot)shots[name]=sha(await page.screenshot({path:output+'/'+name+'.png'}))
 return rec
}
async function waitForUpdate(page){
 await page.evaluate(async()=>{await(await navigator.serviceWorker.getRegistration()).update()})
 await page.waitForFunction(async()=>(await navigator.serviceWorker.getRegistration()).waiting?.state==='installed',null,{timeout:60000})
}
try{
 const parent=await context.newPage()
 await open(parent,root,'?view=create&diagnostics=1&renderer=webgl')
 for(const id of ['category-hair','hair-2','hairColor-4','creatorSave'])await parent.locator('#'+id).tap()
 await street(parent)
 const {look}=await snapshot(parent,'old-root',root,old)
 assert.equal(look.hair,2);assert.equal(look.hairColor,4)
 const held=await context.newPage()
 await open(held,play)
 await snapshot(held,'old-play',play,old,look)
 current=next
 await waitForUpdate(parent)
 await waitForUpdate(held)
 const fresh=await context.newPage()
 // Changing the query alone still serves the resident parent, even with an update waiting.
 await open(fresh,play,args+'&v='+next.build)
 const stale=await snapshot(fresh,'query-pinned',play,old,look)
 assert.equal(stale.waiting,'installed')
 // A diagnostic or another component may have awaited ready before
 // the child registration existed. Reading it must not strand the child.
 if(process.env.READ_PARENT==='1')await fresh.addInitScript(path=>{
   if(location.pathname===path)window.initialScope=navigator.serviceWorker.ready.then(reg=>new URL(reg.scope).pathname)
 },child)
 await open(fresh,child)
 if(process.env.READ_PARENT==='1'){
   report.initialScope=await fresh.evaluate(()=>window.initialScope)
   assert.equal(report.initialScope,play)
 }
 const joined=await snapshot(fresh,'new-child',child,next,look)
 assert.equal(joined.x,24);assert.equal(joined.z,-10.56)
 assert.equal(hits.some(([s,f])=>s===child&&f==='sw.js'),true)
 await fresh.keyboard.down('w')
 try{await fresh.waitForFunction(()=>JSON.parse(document.querySelector('#diagnostics').textContent).x>=34,null,{timeout:20000})}
 finally{await fresh.keyboard.up('w')}
 assert.ok((await snapshot(fresh,'walk',child,next,look)).x>=34)
 await context.setOffline(true)
 await stop()
 const count=hits.length
 await open(fresh,child)
 const resumed=await snapshot(fresh,'offline-child',child,next,look)
 assert.equal(resumed.x,24);assert.equal(resumed.z,-10.56)
 for(const [page,scope,name] of [[parent,root,'root-still-open'],[held,play,'play-still-open']]){
   const rec=await snapshot(page,name,scope,old,look,false)
   assert.equal(rec.waiting,'installed')
 }
 assert.equal(hits.length,count)
 assert.equal(context.pages().length,3)
 assert.deepEqual(errors,[])
 report.networkAfterStop=hits.length-count
 report.ok=true
}catch(e){
 report.failure=String(e).slice(0,350)
 for(const [i,p]of context.pages().entries())await p.screenshot({path:output+'/failure-'+i+'.png',timeout:3000}).catch(()=>{})
 throw e
}finally{
 await writeFile(output+'/report.json',JSON.stringify(report,null,2)+'\n')
 await browser.close()
 await stop()
}
