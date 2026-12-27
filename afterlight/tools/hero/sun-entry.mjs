// ENGINE=webkit node tools/hero/sun-entry.mjs STAGED_DIST NEW_DIRECTORY
// Optional SITE is an exact, public, versioned game URL. No diagnostics, renderer override or saved profile.
import {enterGame} from './enter-game.mjs'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {duo} from './duo-sizes.mjs'

const {PNG}=createRequire(import.meta.url)('playwright-core/lib/utilsBundle')
const [dist,out]=process.argv.slice(2)
assert.ok(dist&&out&&process.argv.length===4,'Supply a staged dist and a new output directory')
const {SITE,ENGINE='webkit',BUILD}=process.env
assert.ok(['webkit','chromium'].includes(ENGINE))
const sha=p=>createHash('sha256').update(p).digest('hex')
const manifest=await readFile(join(dist,'version.json'))
const {build,files}=JSON.parse(manifest)
assert.match(build,/^[a-f0-9]{20}$/)
if(BUILD)assert.equal(build,BUILD)
const path='/play/'+build+'/'
if(SITE!==undefined)assert.ok(['https://gtamo.vercel.app'+path,'https://penny323mo.github.io/GTAMO-play'+path].includes(SITE),'Unapproved SITE or wrong build')
const expected={...files,'version.json':sha(manifest)}
assert.ok('assets/macao-dusk.webp' in expected)
assert.ok('assets/gtamo-skyline.webp' in expected)
assert.ok('assets/gtamo-tc.woff2' in expected)
assert.equal(Object.keys(expected).length,62)
for(const [name,h] of Object.entries(expected)){
  assert.match(name,/^(?:assets\/)?[A-Za-z0-9_][\w.-]+$/)
  assert.equal(sha(await readFile(join(dist,name))),h,'Damaged release file '+name)
}
const query='?start=sun-yat-sen'
const sizes=[...duo.filter(({id})=>/^(outer|inner)-(upright|wide)$/.test(id)),
  {id:'phone',width:390,height:844},{id:'phone-wide',width:844,height:390}]
assert.equal(sizes.length,6)
const report={build,engine:ENGINE,physicalDevice:false,created:new Date().toISOString(),
  url:(SITE??'loopback/GTAMO-play'+path)+query,script:sha(await readFile(new URL(import.meta.url))),
  input:'Anonymous fresh context for each size. Real keyboard Shift+W. Close page, set browser offline, stop loopback origin if present, then open a new page. No game state writes.',
  rows:[],complete:false}
await mkdir(out)
const save=()=>writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')

// Distinguish repeated yellow markings from an isolated kerb stripe. Exclude sky and HUD.
// Compare masks on the same page before and after normal walking input, never across devices.
function road(bytes){
  const {data:p,width:w,height:h}=PNG.sync.read(bytes)
  const mask=new Uint8Array(w*h)
  let pixels=0,sampled=0,rows=0
  for(let y=Math.ceil(.2*h);y<.77*h;y++){
    let runs=0,last=-w
    for(let x=Math.ceil(.08*w);x<.92*w;x++){
      const k=y*w+x,i=4*k,r=p[i],g=p[i+1],b=p[i+2]
      sampled++
      if(r>=155&&g>=128&&r-g<=65&&r-g>=2&&g-b>=30&&r-b>=50){
        mask[k]=1;pixels++
        if(x-last>.02*w)runs++
        last=x
      }
    }
    if(runs>=3)rows++
  }
  return {mask,metrics:{w,h,pixels,sampled,fraction:pixels/sampled,rows}}
}

async function checkWorker(page,offline,entry){
  const proof=await page.evaluate(async()=>{
    const controller=navigator.serviceWorker.controller
    const info=await new Promise((resolve,reject)=>{
      const ch=new MessageChannel(),timer=setTimeout(()=>reject(Error('Worker timeout')),7000)
      ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();resolve(e.data)}
      controller.postMessage('version',[ch.port2])
    })
    if(!await caches.has(info.cache))throw Error('Missing offline cache')
    const cache=await caches.open(info.cache),scope=new URL('./',location.href).href
    const files={}
    for(const key of await cache.keys()){
      const r=await cache.match(key)
      if(r.status!==200||!key.url.startsWith(scope))throw Error('Invalid cache entry')
      const hash=await crypto.subtle.digest('SHA-256',await r.arrayBuffer())
      files[key.url.slice(scope.length)]=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
    }
    const version=await (await fetch('./version.json')).json()
    return {controller:info.build,script:controller.scriptURL,online:navigator.onLine,
      version:version.build,manifest:document.querySelector('link[rel=manifest]').href,files}
  })
  assert.equal(proof.online,!offline)
  assert.equal(proof.script,entry+'sw.js')
  assert.equal(proof.controller,build)
  assert.equal(proof.version,build)
  assert.equal(proof.manifest,entry+'manifest.webmanifest')
  assert.deepEqual(proof.files,expected)
  return {controller:proof.controller,version:proof.version,online:proof.online,verified:Object.keys(proof.files).length,
    versionSha:proof.files['version.json'],manifestSha:proof.files['manifest.webmanifest']}
}

async function hud(page,size){
  const d=await page.evaluate(()=>{
    const q=s=>document.querySelector(s)
    const bounds=s=>{
      const el=q(s),b=el.getBoundingClientRect(),css=getComputedStyle(el)
      return {x:b.x,y:b.y,w:b.width,h:b.height,label:el.getAttribute('aria-label'),
        visible:!!el.getClientRects().length&&css.visibility==='visible'&&Number(css.opacity)>0,
        hit:el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}
    }
    const textFit=selector=>{
      const node=q(selector)
      return {available:node.clientWidth,content:node.scrollWidth,fit:node.scrollWidth<=node.clientWidth&&node.scrollHeight<=node.clientHeight}
    }
    return {width:innerWidth,height:innerHeight,chineseBox:textFit('#street strong'),portugueseBox:textFit('#street small'),street:q('#street strong').textContent,
      portuguese:q('#street small').textContent,streetBox:bounds('#street'),mode:q('#play').dataset.controls,
      coarse:matchMedia('(pointer:coarse)').matches,debug:q('#diagnostics').textContent,
      buttons:Object.fromEntries(['#pad','.run','.jump','.use'].map(s=>[s,bounds('#touch '+s)]))}
  })
  assert.equal(d.width,size.width);assert.equal(d.height,size.height)
  assert.equal(d.street,'孫逸仙大馬路');assert.equal(d.portuguese,'Avenida Dr. Sun Yat-Sen')
  assert.equal(d.mode,'walk');assert.equal(d.coarse,true);assert.equal(d.debug,'')
  const inside=b=>b.visible&&b.x>=-.5&&b.y>=-.5&&b.x+b.w<=d.width+.5&&b.y+b.h<=d.height+.5
  assert.ok(inside(d.streetBox),'Street label clipped')
  const buttons=Object.entries(d.buttons)
  for(const [id,b] of buttons)assert.ok(inside(b)&&b.hit&&Math.min(b.w,b.h)>=44,'Inaccessible '+id)
  for(let i=0;i<buttons.length;i++)for(let j=i+1;j<buttons.length;j++){
    const a=buttons[i][1],b=buttons[j][1]
    assert.ok(Math.hypot(a.x+a.w/2-b.x-b.w/2,a.y+a.h/2-b.y-b.h/2)+.5>=(a.w+b.w)/2,'Touch controls overlap')
  }
  assert.equal(d.buttons['.run'].label,'跑步');assert.equal(d.buttons['.jump'].label,'跳躍')
  return d
}

async function run(browser,size){
  const {id,width,height}=size,dir=join(out,id)
  await mkdir(dir)
  const row={...size,errors:[],sessions:[],pass:false}
  report.rows.push(row)
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:true,isMobile:true})
  let origin,page
  try{
    if(!SITE)origin=await host(dist,'/GTAMO-play'+path)
    const entry=SITE??origin.url,url=entry+query
    row.startingCookies=(await context.cookies()).length
    assert.equal(row.startingCookies,0)
    for(const offline of [false,true]){
      if(offline){
        await context.setOffline(true)
        if(origin){await origin.close();origin=null}
      }
      const phase=offline?'offline':'online'
      const session={phase,navigations:0,images:{},serviceResponses:0,pass:false}
      row.sessions.push(session)
      page=await context.newPage()
      page.on('framenavigated',f=>{if(f===page.mainFrame())session.navigations++})
      page.on('pageerror',e=>row.errors.push(e.message.slice(0,190)))
      page.on('console',m=>{if(m.type()==='error')row.errors.push(m.text().slice(0,190))})
      page.on('requestfailed',r=>row.errors.push([new URL(r.url()).pathname,r.failure()?.errorText?.slice(0,120)]))
      page.on('response',r=>{
        const u=new URL(r.url())
        if(u.protocol==='data:'||u.protocol==='blob:'&&u.origin===new URL(entry).origin)return
        if(r.status()>=400||!r.url().startsWith(entry))row.errors.push([u.pathname,r.status()])
        if(r.fromServiceWorker())session.serviceResponses++
      })
      const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
      session.status=response.status();session.index=sha(await response.body());session.viaWorker=response.fromServiceWorker()
      assert.equal(session.status,200);assert.equal(session.index,expected['index.html'])
      assert.equal(response.request().redirectedFrom(),null);assert.equal(page.url(),url)
      if(offline)assert.equal(session.viaWorker,true,'Offline document did not come from the worker')
      await enterGame(page)
      await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:130000})
      session.cache=await checkWorker(page,offline,entry)
      session.hud=await hud(page,size)
      const shot=async name=>{
        const file=join(dir,phase+'-'+name+'.png')
        const png=await page.screenshot({path:file})
        const {mask,metrics}=road(png)
        const digest=sha(png)
        assert.equal(sha(await readFile(file)),digest)
        session.images[name]={sha256:digest,...metrics}
        assert.equal(metrics.w,width*2);assert.equal(metrics.h,height*2)
        return mask
      }
      const before=await shot('entry')
      const marking=session.images.entry
      assert.ok(marking.fraction>.008&&marking.rows>=marking.h*.01,'Insufficient repeated yellow paint '+JSON.stringify(marking))
      let after
      await page.keyboard.down('Shift')
      try{
        await page.keyboard.down('w')
        try{
          await page.waitForTimeout(1490)
          after=await shot('run')
        }finally{await page.keyboard.up('w')}
      }finally{await page.keyboard.up('Shift')}
      await page.waitForTimeout(320)
      let changed=0
      for(let k=0;k<before.length;k++)if(before[k]&&!after[k])changed++
      session.changedMarking=changed/marking.pixels
      assert.ok(session.changedMarking>.35,'No visible travel past the markings')
      assert.equal(page.url(),url);assert.equal(session.navigations,1)
      assert.deepEqual(row.errors,[])
      await page.close()
      session.pass=true
      console.log(id,phase,marking.pixels,marking.rows,session.changedMarking.toFixed(3),session.cache.verified)
    }
    assert.deepEqual(row.errors,[])
    row.pass=true
  }catch(e){
    row.failure=String(e).slice(0,380)
    console.error(id,row.failure,row.errors.slice(0,3))
    if(page&&!page.isClosed())await page.screenshot({path:join(dir,'failure.png'),timeout:6000}).catch(()=>{})
  }finally{
    await context.close()
    await origin?.close()
    await save()
  }
}
const browser=await (ENGINE==='webkit'?webkit.launch():chromium.launch({channel:'chromium'}))
try{
  report.version=browser.version()
  for(const size of sizes)await run(browser,size)
  report.complete=report.rows.length===sizes.length&&report.rows.every(row=>row.pass)
  // A complete DOM string can still be clipped on screen. Check both.
  report.clipped=report.rows.filter(r=>r.sessions.some(s=>s.hud&&(!s.hud.chineseBox.fit||!s.hud.portugueseBox.fit))).map(r=>r.id)
  report.allLabelsFit=report.complete&&!report.clipped.length
  await save()
  console.log(JSON.stringify({pass:report.rows.filter(r=>r.pass).length,total:sizes.length,
    pictures:report.rows.flatMap(r=>r.sessions).reduce((n,s)=>n+Object.keys(s.images).length,0),
    allLabelsFit:report.allLabelsFit,clipped:report.clipped,report:sha(await readFile(join(out,'report.json')))}))
  if(!report.complete||!report.allLabelsFit)process.exitCode=1
}finally{await browser.close()}
