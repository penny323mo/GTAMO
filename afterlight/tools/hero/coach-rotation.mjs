// Run from afterlight: node tools/hero/coach-rotation.mjs dist NEW_DIRECTORY [case ids...]
// WebKit first-paint check. A correct HUD can be composited over a stretched
// canvas while the CSS box and drawing buffer briefly have different aspects.
import {enterGame} from './enter-game.mjs'
import {webkit} from 'playwright'
import {join} from 'node:path'
import {createRequire} from 'node:module'
import {duo} from './duo-sizes.mjs'
import {host} from '../static.mjs'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
// Already provided by the pinned local Playwright installation.
const {PNG}=createRequire(import.meta.url)('playwright-core/lib/utilsBundle')
const [release,dest,...only]=process.argv.slice(2)
assert.ok(release&&dest)
const {build,files}=JSON.parse(await readFile(join(release,'version.json')))
const sha=p=>createHash('sha256').update(p).digest('hex')
assert.match(build,/^[0-9a-f]{20}$/)
if(process.env.BUILD)assert.equal(build,process.env.BUILD)
for(const [file,digest] of Object.entries(files)){
 assert.match(file,/^(?:assets\/)?[A-Za-z0-9_][\w.-]+$/)
 assert.equal(sha(await readFile(join(release,file))),digest)
}
const sizes=Object.fromEntries(duo.map(({id,width,height})=>[id,{width,height}]))
sizes.phone={width:390,height:844}
sizes.landscape={width:844,height:390}
const pairs=[
 ['outer-upright','outer-wide'],['outer-wide','outer-upright'],
 ['inner-upright','inner-wide'],['inner-wide','inner-upright'],
 ['phone','landscape'],['landscape','phone'],['split','inner-wide'],['split-large','outer-wide-large'],
 ['outer-upright-large','outer-wide-large'],['outer-wide-large','outer-upright-large'],
 ['inner-upright-large','inner-wide-large'],['inner-wide-large','inner-upright-large']
].filter(([a])=>!only.length||only.includes(a))
assert.ok(pairs.length)
if(only.length)assert.equal(new Set(only).size,pairs.length)
const live=process.env.SITE
if(live)assert.ok(['https://penny323mo.github.io/GTAMO-play/','https://gtamo.vercel.app/'].some(prefix=>[prefix,prefix+'play/',prefix+'play/'+build+'/'].includes(live)))
await mkdir(dest)
const browser=await webkit.launch()
const loop=live?null:await host(release,'/GTAMO-play/play/'+build+'/')
const entry=live??loop.url
const query='?start=zone-b'
const report={build,version:browser.version(),engine:'webkit',physicalDevice:false,site:live??'loopback',
  entry:new URL(entry).pathname+query,sha256:sha(await readFile(new URL(import.meta.url))),assets:Object.keys(files).length,
  input:'Playwright touch taps to board and exit, mouse pointer for hold, rotate by CSS viewport resize; no game, clock or browser state injection',
  sizes,rows:[],complete:false}
const save=()=>writeFile(join(dest,'report.json'),JSON.stringify(report,null,2)+'\n')
// Locate the contiguous blue pane on the bus rear, away from the sky and HUD.
// Use the same physical feature after braking as each size's reference.
function pane(bytes){
  const {width:w,height:h,data:p}=PNG.sync.read(bytes)
  let best=[0,0],start,mid=Math.round(w/2)
  const blue=(x,y)=>{
    const i=(w*y+x)*4
    return p[i]>=19&&p[i]<=44&&p[i+1]>=49&&p[i+1]<=87&&p[i+2]>=75&&p[i+2]<=128&&p[i+1]-p[i]>=21&&p[i+2]-p[i+1]>=21
  }
  for(let y=Math.ceil(h*.36);y<h;y++){
   if(blue(mid,y)){
    if(!start)start=y
    if(y-start>best[1]-best[0])best=[start,y]
   }else start=0
  }
  const cy=Math.round((best[1]+best[0])/2)
  let left=mid,right=mid
  while(left>1&&blue(left-1,cy))left--
  while(right<w-1&&blue(right+1,cy))right++
  const width=right-left+1,height=best[1]-best[0]+1
  return {width,height,x:left,y:best[0],bottom:best[1],clipped:best[1]>=h-1,
    aspect:width/height,image:[w,h]}
}
async function verifyPanes(record,dir){
 const panes=record.panes={}
 for(const name of ['board','instant','coast','stop','again']){
   const bytes=await readFile(join(dir,name+'.png'))
   assert.equal(sha(bytes),record.images[name])
   panes[name]=pane(bytes)
 }
 for(const [name,window] of Object.entries(panes)){
   const label=record.from+' '+name
   assert.ok(window.width>=95&&window.height>=34&&!window.clipped,label+' missing or clipped rear pane')
   assert.ok(Math.abs(window.aspect/panes.stop.aspect-1)<.085,label+' stretched rear pane')
 }
}
async function run(from,to){
 const dir=join(dest,from)
 await mkdir(dir)
 const record={from,to,errors:[],events:[],images:{},navigations:0}
 report.rows.push(record)
 const context=await browser.newContext({isMobile:true,hasTouch:true,deviceScaleFactor:2,viewport:sizes[from]})
 const p=await context.newPage()
 p.setDefaultTimeout(14000)
 p.on('framenavigated',f=>{if(f===p.mainFrame())record.navigations++})
 p.on('response',r=>{if(r.status()>=400)record.errors.push([new URL(r.url()).pathname,r.status()])})
 p.on('pageerror',e=>record.errors.push(e.message.slice(0,220)))
 p.on('console',m=>{if(m.type()==='error')record.errors.push(m.text().slice(0,220))})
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
 try{
  const response=await p.goto(entry+query,{waitUntil:'domcontentloaded'})
  assert.equal(response.status(),200);assert.equal(p.url(),entry+query)
  record.choice=await enterGame(p)
  assert.equal(record.choice,'#visitGame')
  await p.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:90000})
  await ready(false)
  record.release=await p.evaluate(async()=>{
    const worker=navigator.serviceWorker.controller
    const info=await new Promise((ok,bad)=>{
      const ch=new MessageChannel(),timer=setTimeout(()=>bad(Error('worker timeout')),7000)
      ch.port1.onmessage=e=>{clearTimeout(timer);ok(e.data)}
      worker.postMessage('version',[ch.port2])
    })
    return {active:info.build,manifest:(await(await fetch('./version.json')).json()).build,scope:new URL(worker.scriptURL).pathname}
  })
  assert.deepEqual(record.release,{active:build,manifest:build,scope:new URL(entry).pathname+'sw.js'})
  await check('door',from,false);await snap('door')
  await tap();await ready(true);await check('board',from,true);await snap('board')
  await hold('run')
  try{
    await p.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>=14)
    record.throttle=await p.evaluate(()=>({speed:Number(document.querySelector('#speed').textContent),held:document.querySelector('#touch .run').classList.contains('pressed')}))
    assert.ok(record.throttle.speed>=14&&record.throttle.held)
    const captureProjection=()=>p.evaluate(()=>{
      const canvas=document.querySelector('#world'),gl=canvas.getContext('webgl2'),box=canvas.getBoundingClientRect()
      const prog=gl?.getParameter(gl.CURRENT_PROGRAM),loc=prog&&gl.getUniformLocation(prog,'projectionMatrix'),m=loc&&gl.getUniform(prog,loc)
      return {now:performance.now(),box:[box.width,box.height],buffer:[canvas.width,canvas.height],aspect:m?m[5]/m[0]:null,projection:m?[m[0],m[5],m[11]]:null}
    })
    record.projection=[await captureProjection()]
    await p.setViewportSize(sizes[to])
    await p.waitForFunction(({width,height})=>innerWidth===width&&innerHeight===height&&!document.querySelector('#touch .pressed'),sizes[to])
    record.projection.push(await captureProjection())
    await snap('instant')
    record.projection.push(await captureProjection())
    const rotated=await check('rotated',to,true,false)
    assert.equal(rotated.drive.service,'巴士 · 停定先落車')
    assert.equal(rotated.buttons['.use'].label,'停定先')
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(null)))))
    record.projection.push(await captureProjection())
  }finally{await p.mouse.up()}
  const moving=record.events.at(-1)
  assert.ok(moving.drive.speed>0,'speed did not survive rotation')
  await snap('coast')
  await hold('jump')
  try{
    record.braking=await p.evaluate(()=>({speed:Number(document.querySelector('#speed').textContent),held:document.querySelector('#touch .jump').classList.contains('pressed')}))
    assert.ok(record.braking.held&&record.braking.speed>0&&record.braking.speed<=record.throttle.speed+1)
    // 0 km/h rounds before neutral. Release on the first N, before the long-hold reversal.
    await p.waitForFunction(()=>{
      const gear=document.querySelector('#gear').textContent
      if(gear==='R'||!document.querySelector('#touch .jump.pressed[data-key="BrakeReverse"]'))throw Error('missed brake release')
      return gear==='N'&&document.querySelector('#speed').textContent==='0'
    })
  }finally{await p.mouse.up()}
  // Public HUD only. Observe consecutive display frames without injecting a game clock.
  record.braking.rest=await p.evaluate(()=>new Promise((resolve,reject)=>{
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
  await ready(true);await check('stop',to,true);await snap('stop')
  await tap();await ready(false);await check('alight',to,false);await snap('alight')
  await tap();await ready(true);await check('again',to,true);await snap('again')
  assert.equal(p.url(),entry+query);assert.equal(record.navigations,1)
  assert.deepEqual(record.errors,[])
  await verifyPanes(record,dir)
  record.pass=true
  console.log('PASS',from,'->',to,record.throttle.speed,moving.drive.speed,record.braking.speed,'-> 0')
 }catch(e){
  if(!record.images.again)await snap('failure').catch(()=>{})
  record.failure=e.message.slice(0,330)
  console.error('FAIL',from,record.failure)
 }finally{await context.close();await save()}
}
try{
 for(const [a,b] of pairs)await run(a,b)
 report.complete=report.rows.length===pairs.length&&report.rows.every(r=>r.pass)
 for(const row of report.rows)for(const [name,h]of Object.entries(row.images))assert.equal(sha(await readFile(join(dest,row.from,name+'.png'))),h)
 await save()
 console.log(JSON.stringify({pass:report.rows.filter(r=>r.pass).length,total:report.rows.length,pictures:report.rows.reduce((a,r)=>a+Object.keys(r.images).length,0),report:sha(await readFile(join(dest,'report.json')))}))
 if(!report.complete)process.exitCode=1
}finally{await browser.close();await loop?.close()}
