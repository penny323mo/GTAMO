// Both anonymous, versioned bus trials. One WebKit process, fresh context per site.
import {enterGame} from './enter-game.mjs'
import {webkit} from 'playwright'
import {join} from 'node:path'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [release,dest,...only]=process.argv.slice(2)
assert.ok(release&&dest)
const sha=p=>createHash('sha256').update(p).digest('hex')
const local=name=>readFile(join(release,name))
const {build,files}=JSON.parse(await local('version.json'))
assert.match(build,/^[a-f0-9]{20}$/)
assert.equal(build,process.env.BUILD)
const expected={...files,'version.json':sha(await local('version.json'))}
for(const [name,h] of Object.entries(expected)){
 assert.match(name,/^(?:assets\/)?[A-Za-z0-9_][\w.-]+$/)
 assert.equal(sha(await local(name)),h)
}
assert.ok('assets/macao-dusk.webp' in expected)
assert.ok('assets/gtamo-skyline.webp' in expected)
assert.ok('assets/gtamo-tc.woff2' in expected)
assert.equal(Object.keys(expected).length,62)
const bases={vercel:'https://gtamo.vercel.app/',pages:'https://penny323mo.github.io/GTAMO-play/'}
const sizes={phone:{width:390,height:844}}
const query='?start=zone-b'
const hosts=only.length?only:Object.keys(bases)
assert.ok(hosts.every(v=>Object.hasOwn(bases,v)))
await mkdir(dest)
const browser=await webkit.launch()
const report={build,version:browser.version(),engine:'webkit',physicalDevice:false,script:sha(await readFile(new URL(import.meta.url))),
 created:new Date().toISOString(),input:'Normal public links. Click the menu destination. Touch taps on board and exit. Mouse pointer hold on accelerator and brake. Browser context in offline mode with a new tab after closing the old one. No state injection, sign-in, debug query or renderer override.',
 sizes,rows:[],complete:false}
const save=()=>writeFile(join(dest,'report.json'),JSON.stringify(report,null,2)+'\n')
async function run(site){
 const dir=join(dest,site)
 await mkdir(dir)
 const record={site,errors:[],events:[],images:{},sessions:[],release:[],pass:false}
 report.rows.push(record)
 const entry=bases[site]+'play/'+build+'/'
 record.entry=entry+query
 const context=await browser.newContext({isMobile:true,hasTouch:true,deviceScaleFactor:2,viewport:sizes.phone})
 assert.equal((await context.cookies()).length,0)
 record.startingCookies=0
 let p
 const runSession=async offline=>{
 const session={offline,navigations:0,network:[],failure:[]}
 record.sessions.push(session)
 p=await context.newPage()
 p.setDefaultTimeout(16000)
 p.on('framenavigated',f=>{if(f===p.mainFrame())session.navigations++})
 p.on('response',r=>{
   const u=new URL(r.url())
   if(u.protocol==='blob:'&&u.origin===new URL(entry).origin)return
   if(u.protocol==='data:')return
   if(!r.url().startsWith(entry)||r.status()>=400)record.errors.push([u.pathname,r.status()])
   session.network.push([u.pathname,r.status(),r.fromServiceWorker()])
 })
 p.on('requestfailed',r=>session.failure.push([new URL(r.url()).pathname,r.failure()?.errorText?.slice(0,76)]))
 p.on('pageerror',e=>record.errors.push(e.message.slice(0,168)))
 p.on('console',m=>{if(m.type()==='error')record.errors.push(m.text().slice(0,146))})
 const snap=async label=>record.images[label]=sha(await p.screenshot({path:join(dir,label+'.png')}))
 const check=async(stage,size,driving,ready=true)=>{
  const d=await p.evaluate(()=>{
   const q=s=>document.querySelector(s)
   const coords=s=>{
     const button=q(s),b=button.getBoundingClientRect(),cx=b.x+b.width/2,cy=b.y+b.height/2
     return {x:b.x,y:b.y,width:b.width,height:b.height,visible:!!button.getClientRects().length&&getComputedStyle(button).visibility==='visible',
      hit:button.contains(document.elementFromPoint(cx,cy)),key:button.dataset.key,label:button.getAttribute('aria-label')}
   }
   const buttons=Object.fromEntries(['.use','.run','.jump','#pad'].map(s=>[s,coords('#touch '+s)]))
   return {viewport:{width:innerWidth,height:innerHeight},mode:q('#play').dataset.controls,
     street:q('#street strong').textContent,translation:q('#street small').textContent,coarse:matchMedia('(pointer:coarse)').matches,
     buttons,pressed:q('#touch').querySelectorAll('.pressed').length,stick:q('#stick').style.transform,
     brakeKeys:[...q('#touch').querySelectorAll('.jump,.reverse,[data-key="Space"],[data-key="BrakeReverse"],[data-key="Reverse"]')].map(b=>b.dataset.key),
     drive:q('#driving').hidden?null:{speed:Number(q('#speed').textContent),gear:q('#gear').textContent,condition:q('#bodywork').textContent,
        service:q('#serviceDistance').textContent,arrow:q('#repairHeading').hasAttribute('hidden'),
        serviceHidden:q('#service').hidden,meter:coords('#driving'),status:coords('#routeService')}}
  })
  record.events.push({stage,...d})
  assert.deepEqual(d.viewport,sizes[size])
  assert.equal(d.street,'新城B區')
  assert.equal(d.translation.toLowerCase(),'zona b dos novos aterros urbanos')
  assert.equal(d.coarse,true)
  assert.equal(d.mode,driving?'drive':'walk')
  const entries=Object.entries(d.buttons)
  for(const [id,b] of entries){
   assert.ok(b.visible&&b.hit,stage+' inaccessible '+id)
   assert.ok(Math.min(b.width,b.height)>=44,stage+' undersized '+id)
   assert.ok(b.x>=-.5&&b.y>=-.5&&b.x+b.width<=d.viewport.width+.5&&b.y+b.height<=d.viewport.height+.5,id+' clipped')
  }
  for(let i=0;i<entries.length;i++)for(let j=i+1;j<entries.length;j++){
    const [x,a]=entries[i],[y,b]=entries[j]
    const dist=Math.hypot(a.x+a.width/2-b.x-b.width/2,a.y+a.height/2-b.y-b.height/2)
    assert.ok(dist+.5>=(a.width+b.width)/2,'overlap '+x+' '+y)
  }
  assert.equal(d.buttons['.run'].label,driving?'油門':'跑步')
  assert.equal(d.buttons['.run'].key,'ShiftLeft')
  assert.deepEqual(d.brakeKeys,[driving?'BrakeReverse':'Space'])
  assert.equal(d.buttons['.jump'].key,d.brakeKeys[0])
  assert.equal(d.buttons['.jump'].label,driving?'煞車':'跳躍')
  if(ready)assert.equal(d.buttons['.use'].label,driving?'落車':'揸巴士')
  if(driving){
   assert.equal(d.drive.condition,'車況 100%')
   assert.ok(d.drive.arrow&&d.drive.serviceHidden)
   assert.match(d.drive.service,/^巴士 · (可落車|停定先落車)$/)
   for(const z of [d.drive.status,d.drive.meter]){
    assert.ok(z.visible&&z.x>=-.5&&z.y>=-.5&&z.x+z.width<=d.viewport.width+.5&&z.y+z.height<=d.viewport.height+.5,stage+' clipped HUD')
   }
   const {meter,status}=d.drive
   assert.ok(status.x+status.width<=meter.x||meter.y+meter.height<=status.y||status.y+status.height<=meter.y,'driving panels overlap')
   assert.equal(d.drive.gear,ready?'N':'D')
   if(ready)assert.equal(d.drive.speed,0)
  }
  assert.equal(d.stick,'')
  assert.equal(d.pressed,0)
  return d
 }
 const ready=async (wheel)=>{
   await p.waitForFunction(drive=>{
     const q=s=>document.querySelector(s)
     return q('#play').dataset.controls===(drive?'drive':'walk')&&
       q('#touch .use').getAttribute('aria-label')===(drive?'落車':'揸巴士')&&
       (!drive||(q('#speed').textContent==='0'&&q('#gear').textContent==='N'))&&!q('#touch .pressed')
   },wheel)
 }
 const hold=async name=>{
   const loc=p.locator('#touch .'+name)
   const b=await loc.boundingBox()
   assert.ok(b)
   await p.mouse.move(b.x+b.width/2,b.y+b.height/2)
   await p.mouse.down()
   await p.locator('#touch .'+name+'.pressed').waitFor({state:'visible'})
 }
 const tap=()=>p.locator('#touch .use').tap()

  console.log(site,offline?'offline':'online',entry+query)
  const response=await p.goto(entry+query,{waitUntil:'domcontentloaded',timeout:60000})
  session.status=response.status();session.finalUrl=p.url();session.redirect=!!response.request().redirectedFrom()
  session.index=sha(await response.body())
  assert.equal(response.status(),200);assert.equal(p.url(),entry+query)
  assert.equal(session.index,expected['index.html'])
  assert.equal(session.redirect,false)
  session.choice=await enterGame(p)
  assert.equal(session.choice,'#visitGame')
  await p.locator('body[data-ready=yes]').waitFor({timeout:100000})
  await p.locator('body[data-offline=ready]').waitFor({timeout:130000})
  await ready(false)
  const worker=await p.evaluate(async()=>{
    const sw=navigator.serviceWorker.controller
    const info=await new Promise((ok,bad)=>{
      const ch=new MessageChannel(),timer=setTimeout(()=>bad(Error('worker timeout')),7000)
      ch.port1.onmessage=e=>{clearTimeout(timer);ok(e.data)}
      sw.postMessage('version',[ch.port2])
    })
    const cache=await caches.open(info.cache)
    const files={}
    for(const k of await cache.keys()){
      const r=await cache.match(k)
      const hash=await crypto.subtle.digest('SHA-256',await r.arrayBuffer())
      if(r.status!==200||!k.url.startsWith(new URL('./',document.baseURI).href))throw Error('cache entry')
      files[k.url.slice(new URL('./',document.baseURI).href.length)]=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
    }
    return {online:navigator.onLine,build:info.build,cache:info.cache,manifest:(await (await fetch('./version.json')).json()).build,scope:new URL(sw.scriptURL).pathname,files}
  })
  assert.equal(worker.online,!offline)
  assert.equal(worker.build,build)
  assert.equal(worker.scope,new URL(entry).pathname+'sw.js')
  assert.equal(worker.manifest,build)
  assert.deepEqual(worker.files,expected)
  delete worker.files;worker.verified=Object.keys(expected).length;record.release.push(worker)
  const prefix=offline?'offline-':''
  const capture=async (label,driving,settled=true)=>{const v=await check(prefix+label,'phone',driving,settled);await snap(prefix+label);return v}
  await capture('door',false)
  await tap();await ready(true);await capture('board',true)
  await hold('run')
  try{
    await p.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>=14)
    session.throttle=await p.evaluate(()=>({speed:Number(document.querySelector('#speed').textContent),held:document.querySelector('#touch .run').classList.contains('pressed')}))
    assert.ok(session.throttle.speed>=14&&session.throttle.held)
  }finally{await p.mouse.up()}
  const moving=await capture('moving',true,false)
  assert.equal(moving.drive.service,'巴士 · 停定先落車')
  assert.equal(moving.buttons['.use'].label,'停定先')
  assert.ok(moving.drive.speed>0)
  await hold('jump')
  try{
    session.braking=await p.evaluate(()=>({speed:Number(document.querySelector('#speed').textContent),held:document.querySelector('#touch .jump').classList.contains('pressed')}))
    assert.ok(session.braking.held&&session.braking.speed>0&&session.braking.speed<=session.throttle.speed+1)
    // 0 km/h rounds before neutral. Release on the first N, before the long-hold reversal.
    await p.waitForFunction(()=>{
      const gear=document.querySelector('#gear').textContent
      if(gear==='R'||!document.querySelector('#touch .jump.pressed[data-key="BrakeReverse"]'))throw Error('missed brake release')
      return gear==='N'&&document.querySelector('#speed').textContent==='0'
    })
  }finally{await p.mouse.up()}
  // Public HUD only. Observe consecutive display frames without injecting a game clock.
  session.braking.rest=await p.evaluate(()=>new Promise((resolve,reject)=>{
    const start=performance.now(),timer=setTimeout(()=>reject(Error('neutral observation timed out')),14000)
    let frames=0
    function observe(){
      const q=s=>document.querySelector(s),elapsedMs=performance.now()-start
      const gear=q('#gear').textContent,speed=q('#speed').textContent
      if(q('#driving').hidden||gear!=='N'||speed!=='0'||q('#touch .pressed')||q('#stick').style.transform){
        clearTimeout(timer);reject(Error('bus moved or lost neutral after brake release'));return
      }
      frames++
      if(elapsedMs>=520&&frames>=5){clearTimeout(timer);resolve({gear,speed,frames,elapsedMs});return}
      requestAnimationFrame(observe)
    }
    observe()
  }))
  await ready(true);await capture('stop',true)
  await tap();await ready(false);await capture('alight',false)
  await tap();await ready(true);await capture('again',true)
  assert.equal(session.navigations,1)
  assert.equal(p.url(),entry+query)
  assert.deepEqual(record.errors,[])
  session.complete=true
  console.log(site,offline?'offline':'online',session.status,session.throttle.speed,'->',session.braking.speed,'-> 0',worker.verified,'cache entries')
 }
 try{
   await runSession(false)
   await p.close()
   await context.setOffline(true)
   await runSession(true)
   record.pass=true
 }catch(e){
   record.failure=String(e).slice(0,350)
   console.error('FAIL',site,record.failure)
   if(p&&!p.isClosed()){
     record.images.failure=sha(await p.screenshot({path:join(dir,'failure.png')}).catch(()=>Buffer.alloc(0)))
     record.atFailure=await p.evaluate(()=>({online:navigator.onLine,status:document.body?.dataset?.ready,offline:document.body?.dataset?.offline,href:location.pathname})).catch(()=>null)
   }
 }finally{await context.close();await save()}
}
try{
 for(const site of hosts)await run(site)
 for(const row of report.rows)for(const [name,h]of Object.entries(row.images))assert.equal(sha(await readFile(join(dest,row.site,name+'.png'))),h)
 report.complete=report.rows.length===hosts.length&&report.rows.every(r=>r.pass)
 await save()
 console.log(JSON.stringify({pass:report.rows.filter(r=>r.pass).length,total:report.rows.length,pictures:report.rows.reduce((a,r)=>a+Object.keys(r.images).length,0),report:sha(await readFile(join(dest,'report.json')))}))
 if(!report.complete)process.exitCode=1
}finally{await browser.close()}
