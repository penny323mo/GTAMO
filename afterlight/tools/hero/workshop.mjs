// Only a fresh, isolated test context is seeded. No writes to saved user profiles.
import {enterGame} from './enter-game.mjs'
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {host} from '../static.mjs'
import {duo} from './duo-sizes.mjs'
import {driveToService} from './service-driver.mjs'

const tag=process.argv[2],task=process.env.TASK??'repair',engine=process.env.ENGINE==='webkit'?webkit:chromium
assert.match(tag,/^[a-z0-9-]+$/)
const base=process.env.RELEASE??'dist',path='evidence/roma/'+tag+'/workshop-'+engine.name()
const {build}=JSON.parse(await readFile(base+'/version.json'))
await mkdir(path,{recursive:true})
const site=process.env.SITE
if(site)assert.ok(['https://penny323mo.github.io/GTAMO-play/','https://gtamo.vercel.app/'].includes(site))
const origin=site?{url:site,close:async()=>{}}:await host(base,'/GTAMO-play/')
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
const context=await browser.newContext(task==='drive'?{viewport:{width:1180,height:720}}:{viewport:{width:669,height:867},deviceScaleFactor:2,isMobile:true,hasTouch:true})
const page=await context.newPage()
page.setDefaultTimeout(12000)
const limit=setTimeout(()=>{console.error('Timed out '+task);void browser.close()},160000)
const errors=[],events=[],shots={}
const report={task,build,engine:engine.name(),version:browser.version(),at:new Date().toISOString(),origin:site??'loopback',
  mobileEmulation:task!=='drive',physicalDevice:false,events,errors,shots}
let safe={left:0,right:0,top:0,bottom:0}
page.on('console',m=>{if(m.type()==='error')errors.push([m.location().url?.split('/').at(-1),m.text().slice(0,240)])})
page.on('pageerror',err=>errors.push(err.message.slice(0,160)))
page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname])})
const state=async()=>page.locator('#diagnostics').evaluate(e=>JSON.parse(e.textContent))
const wait=(fn,arg,timeout=15000)=>page.waitForFunction(fn,arg,{timeout})
const snap=async(label,screen=true)=>{
 const {service,drive,x,z,heading,speed,streetPlay,safeCamera,frame,age,backend}=await state()
 const event={label,frame,age,x,z,speed,heading,drive,seed:streetPlay?.curb,service,safeCamera,backend}
 events.push(event)
 console.log(label,frame,x.toFixed(2),z.toFixed(2),speed.toFixed(2),drive,service?.status,service?.cash,service?.save)
 if(screen)shots[label]=createHash('sha256').update(await page.screenshot({path:path+'/'+label+'.png',scale:'css'})).digest('hex')
 return event
}

async function slot(p,seed,key='local'){
 return p.evaluate(({value,key})=>new Promise((done,fail)=>{
   const op=indexedDB.open('afterlight-street-progress',1)
   op.onupgradeneeded=()=>op.result.createObjectStore('slots')
   op.onerror=()=>fail(op.error)
   op.onsuccess=()=>{
     const db=op.result,tx=db.transaction('slots',value?'readwrite':'readonly'),store=tx.objectStore('slots')
     if(value)store.put(value,'local')
     const entry=store.get(key)
     tx.onabort=()=>fail(tx.error)
     tx.oncomplete=()=>done(entry.result)
     db.close()
   }
 }),{value:seed,key})
}
const view='?diagnostics=1&renderer='+(engine===chromium?'auto':'webgl')
async function open(dest=''){
 const r=await page.goto(origin.url+view+dest,{waitUntil:'domcontentloaded'})
 assert.equal(r.status(),200)
 await enterGame(page)
 await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:110000})
 assert.equal(await page.evaluate(async()=>(await (await fetch('./version.json')).json()).build),build)
}
async function advance(key,test,arg){
 await page.keyboard.down(key)
 try{await wait(test,arg)}finally{await page.keyboard.up(key)}
 await wait(()=>Math.abs(JSON.parse(document.querySelector('#diagnostics').textContent).speed)<.01)
}
async function board(){
 await advance('w',x=>JSON.parse(document.querySelector('#diagnostics').textContent).x>x,33.55)
 await advance('d',z=>JSON.parse(document.querySelector('#diagnostics').textContent).z>z,-6.7)
 if(task==='drive')await page.keyboard.press('e')
 else await page.locator('#touch .use').tap()
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).drive==='car')
 const ride=await snap('owner-'+events.length)
 assert.equal(ride.service.id,'curb:6601')
 assert.equal(ride.service.ownership,'owned')
 assert.ok(ride.safeCamera)
 return ride
}
const waitForTime=async delta=>wait(t=>JSON.parse(document.querySelector('#diagnostics').textContent).age>t,(await state()).age+delta)

const v1={cash:155,damage:1,stop:'roma',version:1,revision:1,ownerSeed:6601}
const pressService=()=>page.locator('#service').tap({timeout:5000})
const confirming=()=>wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).service.confirming===true)
async function bounds(label,rec=(report.layouts??=[])){
 const bad=await page.evaluate(safe=>{
   const fail=[],boxes=[]
   for(const selector of ['#guidePin','#openCreator','#heroView','#menu','#mapButton','#driving','#routeService','#toast','#pad','#touch button']){
     for(const n of document.querySelectorAll(selector)){
       const r=n.getBoundingClientRect()
       if(!r.width||getComputedStyle(n).visibility==='hidden')continue
       const id=n.id||n.dataset.key
       if(r.left<safe.left-.1||r.right>innerWidth-safe.right+.1||r.bottom>innerHeight-safe.bottom+.1||r.top<safe.top-.1)fail.push(id+' edge')
       if(n.clientWidth+1<n.scrollWidth||n.clientHeight+1<n.scrollHeight)fail.push(id+' clipped')
       for(const prev of boxes)if(Math.min(prev.r.right,r.right)-Math.max(prev.r.left,r.left)>.25&&
         Math.min(prev.r.bottom,r.bottom)-Math.max(prev.r.top,r.top)>.25)fail.push(id+' overlaps '+prev.id)
       if(n instanceof HTMLButtonElement){
         if(Math.min(r.width,r.height)<43.98)fail.push(id+' too small')
         if(!n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))fail.push(id+' covered')
       }
       boxes.push({r,id})
     }
   }
   const receipt=document.querySelector('.service-quote')
   if(receipt?.getBoundingClientRect().width){
     if(document.querySelector('#repairHeading').getBoundingClientRect().width)fail.push('stale heading arrow')
     for(const n of receipt.querySelectorAll('span'))if(n.offsetWidth&&n.clientWidth+1<n.scrollWidth)fail.push('quote text clipped')
   }
   return fail
 },safe)
 rec.push({label,safe,...page.viewportSize(),bad})
 assert.deepEqual(bad,[],label+': '+bad.join(', '))
}
async function repair(){
 await page.goto(origin.url+'?view=create')
 await slot(page,v1)
 await open()
 await snap('arrive')
 const owner=await board()
 assert.equal(owner.service.cash,155)
 assert.equal(owner.service.canTow,true)
 await pressService()
 await confirming()
 const first=await snap('tow-quote')
 assert.equal(first.service.cash,155)
 // changing screen cancels a pending quote and cannot transfer money
 await page.setViewportSize({width:382,height:580})
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).service.confirming===false)
 assert.equal((await snap('fold')).service.cash,155)
 await pressService()
 await confirming()
 await waitForTime(.52)
 await pressService()
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).service.cash===120,null,2800)
 const towed=await snap('towed')
 assert.equal(towed.service.status,'ready')
 assert.equal(towed.service.damage,1)
 assert.equal(towed.service.price,120)
 assert.ok(towed.safeCamera)
 await pressService()
 await confirming()
 await page.locator('.service-quote').waitFor({state:'visible',timeout:2000})
 await waitForTime(.48)
 assert.equal((await snap('repair-offer')).service.cash,120)
 await bounds('repair confirmation')
 await pressService()
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).service.status==='clean')
 await waitForTime(.25)
 const done=await snap('repaired')
 assert.equal(done.service.cash,0)
 assert.equal(done.service.damage,0)
 const record=await slot(page)
 assert.equal(record.cash,0);assert.equal(record.damage,0)
 assert.equal(record.revision,3)
 await context.setOffline(true)
 await open()
 const next=await board()
 assert.equal(next.service.cash,0)
 assert.equal(next.service.damage,0)
 assert.ok(next.service.save==='loaded')
 report.recovered=true
}
async function drive(){
 await page.goto(origin.url+'?view=create')
 await slot(page,{...v1,damage:.25,cash:300})
 await open()
 const ride=await board()
 assert.equal(ride.service.damage,.25)
 assert.equal(ride.service.canTow,false)
 const route=report.route=[]
 const read=async()=>{
   const d=await page.evaluate(()=>JSON.parse(document.querySelector('#diagnostics').textContent))
   const {age,x,z,speed,heading,safeCamera}=d
   route.push({age,x,z,speed,heading,safeCamera,damage:d.service.damage,contacts:d.life.contacts})
   return d
 }
 const end=await driveToService(page,read)
 const arrived=await snap('arrive-by-car')
 assert.equal(end.service.ready,true)
 assert.equal(end.service.inBay,true)
 assert.equal(arrived.service.price,42)
 assert.equal(arrived.service.cash,300)
 assert.equal(arrived.service.damage,.25)
 assert.equal(arrived.service.ownership,'owned')
 assert.ok(route.length>70&&Math.max(...route.map(d=>d.speed))>2)
 assert.equal(route.filter(d=>d.contacts!==0||!d.safeCamera||d.damage!==.25).length,0)
 await page.keyboard.press('r')
 await confirming()
 await waitForTime(.48)
 await bounds('desktop repair confirmation')
 await snap('desktop-quote')
 // Inspect the first payable frame, before the periodic HUD refresh can
 // hide a mismatch between the receipt and the actual condition indicator.
 await page.evaluate(()=>{
   const wallet=document.querySelector('#wallet')
   window.firstRepairPaint=new Promise(resolve=>{
     const observer=new MutationObserver(()=>{
       if(!wallet.textContent.includes('258'))return
       observer.disconnect()
       resolve(document.querySelector('#bodywork').textContent)
     })
     observer.observe(wallet,{childList:true,subtree:true,characterData:true})
   })
 })
 await page.keyboard.press('r')
 await statusIs('saved')
 report.repairCondition=await page.evaluate(()=>window.firstRepairPaint)
 assert.equal(report.repairCondition,'車況 100%')
 const paid=await snap('desktop-repaired')
 assert.equal(paid.service.cash,258)
 assert.equal(paid.service.damage,0)
 assert.deepEqual(await slot(page),{...v1,cash:258,damage:0,revision:2})
 await page.keyboard.press('e')
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).drive===null)
 await snap('stepped-out')
 await page.keyboard.press('e')
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).drive==='car')
 const next=await snap('got-back-in')
 assert.equal(next.service.id,'curb:6601')
 assert.equal(next.service.cash,258)
 assert.equal(next.service.damage,0)
 report.recovered=true
}
async function quoteLayouts(){
 await page.goto(origin.url+'?view=create')
 await slot(page,v1)
 await open()
 await board()
 const cdp=engine===chromium?await context.newCDPSession(page):null
 for(const phase of ['tow','repair']){
   // A fold or orientation change cancels the quote. A toolbar-only change
   // should preserve it, with the same price and no charge.
   const order=[...duo.filter(v=>!v.id.endsWith('-large')),...duo.filter(v=>v.id.endsWith('-large'))]
   for(const {width,height,id} of order){
     console.log(phase,id)
     if(cdp){
       safe=width>height?{left:id.endsWith('-large')?12:45,right:id.endsWith('-large')?45:12,top:12,bottom:23}:
         {left:7,right:34,top:30,bottom:25}
       await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:safe})
     }
     await page.setViewportSize({width,height})
     await wait(()=>!JSON.parse(document.querySelector('#diagnostics').textContent).service.confirming,null,2400)
     await waitForTime(.07)
     await bounds(phase+' '+id+' idle')
     await pressService()
     await confirming()
     await waitForTime(.08)
     const q=(await state()).service
     assert.equal(q.cash,phase==='tow'?155:120)
     assert.equal(q.canTow,phase==='tow')
     assert.equal(await page.locator('.service-quote').isVisible(),phase==='repair')
     await bounds(phase+' '+id+' quote')
     if(id.endsWith('wide')||id==='outer-upright')await snap(phase+'-'+id)
     if(!id.endsWith('-large')){
       const tall=duo.find(item=>item.id===id+'-large')
       await page.setViewportSize({width,height:tall.height})
       await waitForTime(.16)
       const retained=(await state()).service
       assert.equal(retained.confirming,true)
       assert.equal(retained.cash,q.cash)
       await bounds(phase+' '+id+' toolbar')
     }
   }
   await waitForTime(.47)
   await pressService()
   await wait(m=>JSON.parse(document.querySelector('#diagnostics').textContent).service.cash===m,phase==='tow'?120:0)
   await waitForTime(.15)
   await bounds(phase+' paid')
   await snap(phase+'-paid')
   // Preserve the original checks and check the live receipt next to the
   // radar after reflow. Do not pause the toast timer or alter the amount.
   for(const {id,width,height} of duo.filter(v=>v.width<540)){
     await page.setViewportSize({width,height})
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
     const notice=page.locator('#toast')
     assert.ok(await notice.isVisible(),phase+' '+id+' missing payment receipt')
     assert.match(await notice.textContent(),phase==='tow'?/已拖到維修點 · MOP 35/:/已修好，收費 MOP 120/)
     await bounds(phase+' '+id+' receipt',report.paidLayouts??=[])
   }
 }
 await snap('serviced')
}
async function recoverTow(){
 await page.goto(origin.url+'?view=create')
 await slot(page,v1)
 await open()
 await board()
 await pressService()
 await confirming()
 await waitForTime(.48)
 await pressService()
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).service.save==='saved')
 const saved=await snap('paid')
 assert.equal(saved.service.cash,120)
 assert.equal(saved.service.damage,1)
 assert.equal((await slot(page)).revision,2)
 await context.setOffline(true)
 await open()
 const resume=await board()
 assert.equal(resume.service.cash,120)
 assert.equal(resume.service.towFee,0)
 assert.equal(resume.service.canTow,true)
 assert.match(await page.locator('#serviceDistance').textContent(),/已付/)
 await pressService()
 await confirming()
 await waitForTime(.48)
 await snap('paid-again')
 assert.match(await page.locator('#serviceDistance').textContent(),/已付/)
 await pressService()
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).service.ready)
 const redelivered=await snap('redelivered')
 assert.equal(redelivered.service.cash,120)
 assert.equal((await slot(page)).revision,2)
 await pressService()
 await confirming()
 await waitForTime(.48)
 await pressService()
 await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).service.cash===0)
 await waitForTime(.4)
 assert.deepEqual(await slot(page),{...v1,cash:0,damage:0,revision:3})
 assert.equal(await slot(page,null,'local:tow'),undefined)
 await snap('finished')
 report.recovered=true
}
const loadedAt=stop=>wait(id=>JSON.parse(document.querySelector('#diagnostics').textContent).service.stop===id,stop)
const statusIs=status=>wait(s=>JSON.parse(document.querySelector('#diagnostics').textContent).service.save===s,status)
async function goHome(){
 await page.locator('#menu').tap()
 await page.locator('#homeStreet').tap()
 await loadedAt('roma')
}
async function travel(){
 await open()
 await statusIs('new')
 assert.equal(await slot(page),undefined)
 await open('&start=lotus')
 await loadedAt('lotus')
 await statusIs('saved')
 const away=await snap('lotus')
 assert.equal((await slot(page)).stop,'lotus')
 await context.setOffline(true)
 await open()
 await loadedAt('lotus')
 await statusIs('loaded')
 const restored=await snap('restored')
 assert.equal(restored.x,away.x)
 assert.equal(restored.z,away.z)
 await goHome()
 await statusIs('saved')
 assert.deepEqual(await slot(page),{...v1,cash:300,damage:0,revision:2})
 await snap('home')
 await open()
 await loadedAt('roma')
 const home=await snap('home-again',false)
 assert.equal(home.x,24)
 report.recovered=true
}
async function protectedSave(scenario){
 const record={...v1,stop:'lotus'}
 if(scenario==='future')record.version=2
 if(scenario==='corrupt')record.damage=-1
 await page.goto(origin.url+'?view=create')
 await slot(page,record)
 if(scenario==='unavailable'){
   await page.addInitScript(()=>{
     const open=IDBFactory.prototype.open
     IDBFactory.prototype.open=function(name,...options){
       if(name==='afterlight-street-progress')throw new DOMException('Blocked storage for test','SecurityError')
       return open.call(this,name,...options)
     }
   })
 }
 await open()
 if(scenario==='conflict'){
   await loadedAt('lotus')
   await statusIs('loaded')
   const other=await context.newPage()
   await other.goto(origin.url+'?view=create')
   Object.assign(record,{revision:2,cash:459,damage:.6})
   await slot(other,record)
   await other.close()
   if(await page.locator('#resume').isVisible())await page.locator('#resume').tap()
   await goHome()
 }else{
   await statusIs(scenario)
   await open('&start=lotus')
   await loadedAt('lotus')
   await goHome()
 }
 await statusIs(scenario)
 await page.locator('#menu').tap()
 const message=await page.locator('#localProgress').textContent()
 assert.match(message,scenario==='conflict'?/另一分頁/:/無法儲存/)
 await snap('protected-'+scenario)
 const verify=await context.newPage()
 await verify.goto(origin.url+'?view=create')
 assert.deepEqual(await slot(verify),record)
 await verify.close()
 report.protected=true
}
try{
 if(task==='repair')await repair()
 else if(task==='drive')await drive()
 else if(task==='layouts')await quoteLayouts()
 else if(task==='recover')await recoverTow()
 else if(task==='travel')await travel()
 else if(['conflict','future','corrupt','unavailable'].includes(task))await protectedSave(task)
 else throw Error('Unknown scenario')
 assert.deepEqual(errors,[])
 report.ok=true
} catch(e){
 console.error(String(e).slice(0,600))
 report.error=String(e).slice(0,260)
 await snap('failure').catch(()=>{})
 throw e
} finally{
 clearTimeout(limit)
 await writeFile(path+'/report.json',JSON.stringify(report,null,2)+'\n')
 await browser.close()
 await origin.close()
}
