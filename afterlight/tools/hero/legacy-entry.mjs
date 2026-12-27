// Hold an original, pin-only client open while proving the separate play entry.
// Only the isolated loopback run seeds a wardrobe through that version's own controls.
import {enterGame} from './enter-game.mjs'
import {chromium,webkit} from 'playwright'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {host} from '../static.mjs'
const [label,newRoot,oldRoot]=process.argv.slice(2)
assert.match(label,/^[a-z0-9-]+$/)
const engine=process.env.ENGINE==='chromium'?chromium:webkit
const site=process.env.SITE
if(site)assert.ok(['https://penny323mo.github.io/GTAMO-play/','https://gtamo.vercel.app/'].includes(site))
const local=site?null:await host(oldRoot,'/GTAMO-play/')
const root=site??local.url, url=root+'play/'+(site?'':'index.html')
const next=JSON.parse(await readFile(newRoot+'/play/version.json'))
const old=site?null:JSON.parse(await readFile(oldRoot+'/version.json'))
const dir='evidence/legacy/'+label+'/'+engine.name()
await mkdir(dir,{recursive:true})
const errors=[],events=[],shots={}
const report={engine:engine.name(),origin:site??'loopback',old:old?.build,current:next.build,physicalDevice:false,errors,events,shots}
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:1067,height:602},deviceScaleFactor:1.2})
function monitor(p){
 p.on('pageerror',e=>errors.push(String(e).slice(0,240)))
 p.on('response',r=>{if(r.status()>=400)errors.push([new URL(r.url()).pathname,r.status()])})
}
const args='?start=roma&diagnostics=1&renderer=webgl'
async function go(p,target){
 const response=await p.goto(target,{waitUntil:'domcontentloaded',timeout:38000})
 assert.equal(response.status(),200)
 await enterGame(p,{allowLegacy:!!local&&new URL(target).pathname===new URL(root).pathname})
 await p.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:100000})
 await p.waitForFunction(()=>Number(document.querySelector('#diagnostics')?.dataset.frame)>4,null,{timeout:22000})
}
async function snapshot(p,label){
 const rec=await p.evaluate(async()=>{
   const s=JSON.parse(document.querySelector('#diagnostics').textContent)
   const controller=navigator.serviceWorker.controller
   const reg=await navigator.serviceWorker.getRegistration()
   const version=await (await fetch('./version.json')).json()
   const count=(await (await caches.open('macao-afterlight:'+new URL(reg.scope).pathname+':'+version.build)).keys()).length
   return {version:version.build,worker:new URL(controller.scriptURL).pathname,scope:new URL(reg.scope).pathname,count,
     icon:document.querySelector('.location-mark use')?.getAttribute('href'),
     action:document.querySelector('#touch .use').getBoundingClientRect().width,
     street:document.querySelector('#street strong').textContent,
     x:s.x,z:s.z,look:s.look,renderer:s.backend,frame:s.frame,drive:s.drive,people:s.life?.people,
     retained:s.retained,camera:s.safeCamera,triangles:s.triangles}
 })
 const item={label,...rec};events.push(item)
 console.log(label,item.version,item.icon,item.action,item.street,item.scope,item.count,item.frame)
 const png=await p.screenshot({path:dir+'/'+label+'.png'})
 shots[label]=createHash('sha256').update(png).digest('hex')
 return item
}
function verify(rec,look){
 assert.equal(rec.version,next.build)
 assert.equal(rec.scope,new URL(root+'play/').pathname)
 assert.equal(rec.worker,rec.scope+'sw.js')
 assert.equal(rec.icon,'#i-map')
 assert.ok(rec.action>=44)
 assert.equal(rec.street,'羅馬街')
 assert.equal(rec.x,24)
 assert.equal(rec.z,-10.56)
 assert.equal(rec.count,Object.keys(next.files).length+1)
 assert.ok(rec.retained&&rec.camera&&rec.people>0)
 if(look)assert.deepEqual(rec.look,look)
}
try{
 let look,first
 if(local){
   first=await context.newPage()
   monitor(first)
   await first.goto(root+'?view=create&diagnostics=1&renderer=webgl')
   await first.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:95000})
   await first.locator('#category-hair').tap()
   await first.locator('#hair-2').tap()
   await first.locator('#hairColor-4').tap()
   await first.locator('#creatorSave').tap()
   await first.waitForFunction(()=>JSON.parse(document.querySelector('#diagnostics').textContent).mode==='street',null,{timeout:60000})
   const start=await snapshot(first,'original')
   assert.equal(start.version,old.build)
   assert.equal(start.look.hair,2);assert.equal(start.look.hairColor,4)
   look=start.look
   local.use(newRoot)
   await first.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update()})
   await first.waitForFunction(async()=>(await navigator.serviceWorker.getRegistration()).waiting?.state==='installed',null,{timeout:45000})
 }
 const p=await context.newPage()
 monitor(p)
 if(first){
    await go(p,root+args+'&v='+next.build)
    const held=await snapshot(p,'ordinary-link-stale')
    assert.equal(held.version,old.build)
    assert.equal(held.icon,'#i-pin')
    assert.equal(held.action,0)
 }
 await go(p,url+args)
 const fresh=await snapshot(p,'new-link')
 verify(fresh,look)
 if(first){
   const still=await first.evaluate(async()=>(await (await fetch('./version.json')).json()).build)
   assert.equal(still,old.build)
 }
 await p.keyboard.down('w')
 try{
   await p.waitForFunction(()=>JSON.parse(document.querySelector('#diagnostics').textContent).x>=34,null,{timeout:17000})
 }finally{await p.keyboard.up('w')}
 const run=await snapshot(p,'on-the-street')
 assert.ok(run.x>=34&&run.camera)
 await context.setOffline(true)
 await go(p,url+args)
 const offline=await snapshot(p,'offline')
 verify(offline,look)
 assert.deepEqual(errors,[])
 report.ok=true
}catch(e){
 report.error=String(e).slice(0,320)
 for(const [i,p]of context.pages().entries())await p.screenshot({path:dir+'/error-'+i+'.png',timeout:5000}).catch(()=>{})
 throw e
}finally{
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n')
 await browser.close()
 await local?.close()
}
