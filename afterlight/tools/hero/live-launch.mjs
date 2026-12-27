// From afterlight: ENGINE=webkit|chromium BUILD=<sealed id> [SITE=<exact /play/ URL>] node tools/hero/live-launch.mjs STAGED_DIST NEW_DIRECTORY
// No query, installed profile, debug state, seed data, cache writes or forced navigation.
// A fresh anonymous context for each public host. Reopen offline in the same profile.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {duo} from './duo-sizes.mjs'
import {findWalk,regions} from '../../src/world/walks.ts'

const [dist,out]=process.argv.slice(2),{ENGINE='webkit',BUILD,SITE}=process.env
assert.ok(dist&&out&&process.argv.length===4,'Expected STAGED_DIST NEW_DIRECTORY')
assert.ok(['webkit','chromium'].includes(ENGINE))
assert.match(BUILD,/^[a-f0-9]{20}$/)
const sites={pages:'https://penny323mo.github.io/GTAMO-play/play/',vercel:'https://gtamo.vercel.app/play/'}
if(SITE!==undefined)assert.ok(Object.values(sites).includes(SITE),'SITE must be an exact public /play/ URL')
const runs=Object.entries(sites).filter(([,url])=>SITE===undefined||SITE===url)
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const raw=await readFile(join(dist,'version.json')),{build,...release}=JSON.parse(raw),{game,files}=release
assert.equal(game,'GTAmo')
assert.equal(build,BUILD)
const expected={...files,'version.json':sha(raw)}
const worker=await readFile(join(dist,'sw.js'))
const header='const BUILD='+JSON.stringify(build)+',FILES='+JSON.stringify(expected)+';\n'
assert.ok(worker.toString().startsWith(header))
assert.equal(sha(JSON.stringify(release)+worker.toString().slice(header.length)).slice(0,20),build)
for(const f of ['index.html','manifest.webmanifest','assets/macao-dusk.webp','assets/gtamo-skyline.webp','assets/gtamo-tc.woff2','assets/long.glb','mark.svg','touch.png'])assert.ok(files[f],f)
for(const [f,h] of Object.entries(files)){
  assert.match(f,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.ok(!['version.json','sw.js'].includes(f))
  assert.equal(sha(await readFile(join(dist,f))),h,f)
}
const ccm=findWalk('ccm'),region=regions.indexOf(ccm.region)
assert.ok(region>=0)
const {width,height}=duo.find(s=>s.id==='inner-wide'),viewport={width,height},dpr=2
const report={build,game,manifest:sha(raw),worker:sha(worker),script:sha(await readFile(new URL(import.meta.url))),
  engine:ENGINE,viewport,dpr,physicalDevice:false,viewportEmulation:true,started:new Date().toISOString(),
  input:'Fresh anonymous mobile contexts. Public /play/ URL and touch controls only. New offline tab in the same context.',
  required:runs.length,rows:[],complete:false}
const save=()=>writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
const defaults={time:15.9,rain:0,look:1},chosen={time:19.2,rain:1,look:.7}
const option=(key,n)=>'#gameOptions [data-option="'+key+'"] button[data-value="'+n+'"]'
const start='#districts button[data-region="'+region+'"]',stop='#startingStops button[data-walk="ccm"]'
const expectedImages=['title-new','settings','choose-ccm','first-ccm','pause','title-saved','continued-ccm','title-offline','offline-ccm']
await mkdir(out)
const browser=ENGINE==='chromium'?await chromium.launch({channel:'chromium'}):await webkit.launch()
report.version=browser.version()

async function run(site,entry){
  const dir=join(out,site)
  await mkdir(dir)
  const record={site,entry,documentCount:0,navigations:[],titles:[],settings:[],visits:[],actions:[],images:{},errors:[],complete:false}
  report.rows.push(record)
  const context=await browser.newContext({isMobile:true,hasTouch:true,viewport,deviceScaleFactor:dpr})
  let page
  const q=s=>page.locator(s)
  const tap=async selector=>{
    await q(selector).tap()
    record.actions.push(selector)
  }
  async function shot(label){
    assert.ok(!Object.hasOwn(record.images,label))
    const bytes=await page.screenshot({timeout:20000})
    assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[width*dpr,height*dpr])
    await writeFile(join(dir,label+'.png'),bytes,{flag:'wx'})
    record.images[label]=sha(bytes)
  }
  function monitor(p){
    p.setDefaultTimeout(20000)
    p.on('pageerror',e=>record.errors.push(['pageerror',e.name]))
    p.on('console',m=>{if(m.type()==='error')record.errors.push(['console',m.type(),sha(m.text())])})
    p.on('framenavigated',f=>{
      if(f!==p.mainFrame())return
      record.documentCount++
      if(f.url()!==entry)record.errors.push(['unexpected main document'])
    })
    p.on('response',r=>{
      const url=r.url()
      if(url.startsWith('data:')||url.startsWith('blob:'+new URL(entry).origin+'/'))return
      if(!url.startsWith(entry)||r.status()>=400)record.errors.push(['unexpected response',r.status(),sha(url)])
    })
    p.on('requestfailed',r=>record.errors.push(['requestfailed',r.resourceType(),sha(r.url())]))
  }
  async function checkDocument(response,stage,offline){
    assert.ok(response&&response.request().isNavigationRequest())
    assert.equal(response.status(),200)
    assert.equal(response.request().redirectedFrom(),null)
    assert.ok(response.url()===entry&&page.url()===entry,'Unexpected redirect or login')
    const index=sha(await response.body())
    assert.equal(index,files['index.html'])
    const fromWorker=response.fromServiceWorker()
    if(offline&&ENGINE==='chromium')assert.equal(fromWorker,true)
    record.navigations.push({stage,offline,index,status:response.status(),fromWorker})
  }
  async function open(stage,offline){
    page=await context.newPage()
    monitor(page)
    await checkDocument(await page.goto(entry,{waitUntil:'domcontentloaded',timeout:60000}),stage,offline)
  }
  async function checkArt(stage,paused=false){
    const result=await page.evaluate(async paused=>{
      const q=s=>document.querySelector(s)
      const title=q(paused?'#pause h1 .gameLogo':'#launchTitle .gameLogo')
      const hero=q(paused?'#pause .pauseScene':'#launchArt')
      await Promise.all([title.decode(),hero.decode(),document.fonts.ready])
      const src=img=>[img.currentSrc,img.naturalWidth,img.naturalHeight,getComputedStyle(img).objectFit]
      const face=s=>s.split(',')[0].trim().replace(/["']/g,'')
      const loaded=[...document.fonts].some(f=>face(f.family)==='GTAmo UI TC'&&f.status==='loaded')
      const font=face(getComputedStyle(q(paused?'#resume':'#newGame')).fontFamily)
      return {logo:src(title),hero:src(hero),font,loaded,ready:document.fonts.check('700 16px "GTAmo UI TC"','開始遊戲繼續暫停')}
    },paused)
    assert.deepEqual(result,{logo:[entry+'assets/gtamo-skyline.webp',2172,724,'contain'],
      hero:[entry+'assets/macao-dusk.webp',1672,941,'cover'],font:'GTAmo UI TC',loaded:true,ready:true})
    ;(record.branding??=[]).push({stage,...result})
  }
  async function title(stage,saved,offline=false){
    await q('#titleMenu[aria-busy="false"] #newGame:enabled').waitFor({timeout:45000})
    assert.equal(await page.title(),game)
    assert.equal(await q('#launchTitle').getAttribute('aria-label'),game)
    assert.ok(await q('#launchTitle').isVisible()&&await q('#continueGame').isVisible())
    assert.equal(await q('#continueGame').isEnabled(),saved)
    assert.equal(await q('#continueName').textContent(),saved?ccm.zh:'未有存檔')
    assert.ok(await q('#visitGame').isHidden()&&await q('#retry').isHidden())
    await page.waitForFunction(()=>{const a=document.querySelector('#launchArt');return a.complete&&a.naturalWidth>0&&document.querySelector('#launchTitle .gameLogo')?.naturalWidth===2172})
    await checkArt(stage)
    // Sample the shipped UI on every display frame without issuing any gestures.
    const idle=await page.evaluate(saved=>new Promise((resolve,reject)=>{
      const since=performance.now(),q=s=>document.querySelector(s)
      let frames=0
      const timer=setTimeout(()=>reject(Error('Title observation timeout')),15000)
      function sample(){
        const elapsed=performance.now()-since
        const ok=q('#titleMenu').getClientRects().length>0&&!q('#newGame').disabled&&q('#continueGame').disabled!==saved&&
          q('#play').inert&&q('#launchInfo').hidden&&q('#journeySelect').hidden&&document.body.dataset.ready!=='yes'
        frames++
        if(!ok||elapsed>=3000){clearTimeout(timer);resolve({ok,frames,elapsed,online:navigator.onLine});return}
        requestAnimationFrame(sample)
      }
      sample()
    }),saved)
    assert.ok(idle.ok&&idle.frames>1&&idle.elapsed>=3000&&idle.online===!offline,'Unexpected auto-entry or connectivity')
    assert.equal(page.url(),entry)
    record.titles.push({stage,saved,...idle})
    await shot(stage)
    await save()
  }
  async function options(stage,apply=false){
    await tap('#openSettings')
    await q('#gameOptions[open]').waitFor()
    const inspect=()=>q('#gameOptions [data-option]').evaluateAll(rows=>Object.fromEntries(rows.map(row=>
      [row.dataset.option,[...row.querySelectorAll('button[aria-pressed=true]')].map(b=>Number(b.dataset.value))])))
    const values=object=>Object.fromEntries(Object.entries(object).map(([k,v])=>[k,[v]]))
    const before=await inspect()
    assert.deepEqual(before,values(apply?defaults:chosen))
    if(apply)for(const [key,n] of Object.entries(chosen))await tap(option(key,n))
    const after=await inspect()
    assert.deepEqual(after,values(chosen))
    if(apply)await shot('settings')
    await tap(apply?'#applyOptions':'#cancelOptions')
    await q('#gameOptions').waitFor({state:'hidden'})
    assert.ok(await q('#titleMenu').isVisible()&&await q('#play').evaluate(e=>e.inert))
    assert.equal(await q('#menuMessage').textContent(),'')
    record.settings.push({stage,before,after})
  }
  async function verifyCache(offline){
    const result=await page.evaluate(async()=>{
      const sw=navigator.serviceWorker.controller,reg=await navigator.serviceWorker.getRegistration()
      if(!sw||!reg||sw.state!=='activated')throw Error('Missing active controller')
      const info=await new Promise((resolve,reject)=>{
        const ch=new MessageChannel(),timer=setTimeout(()=>reject(Error('Worker timeout')),8000)
        ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();resolve(e.data)}
        sw.postMessage('version',[ch.port2])
      })
      if(!await caches.has(info.cache))throw Error('Missing worker cache')
      const cache=await caches.open(info.cache),entries={},root=reg.scope
      const hash=async response=>{
        if(response.status!==200)throw Error('Unreadable release entry')
        const buf=await crypto.subtle.digest('SHA-256',await response.arrayBuffer())
        return [...new Uint8Array(buf)].map(n=>n.toString(16).padStart(2,'0')).join('')
      }
      for(const key of await cache.keys()){
        if(!key.url.startsWith(root))throw Error('Wrong cache scope')
        const file=key.url.slice(root.length)
        if(Object.hasOwn(entries,file))throw Error('Duplicate cache entry')
        entries[file]=await hash(await cache.match(key))
      }
      return {scope:root,controller:sw.scriptURL,online:navigator.onLine,manifest:await hash(await fetch('./version.json')),
        cache:info.cache,build:info.build,entries}
    })
    assert.equal(result.online,!offline)
    assert.equal(result.controller,entry+'sw.js')
    assert.equal(result.scope,entry)
    assert.equal(result.cache,'macao-afterlight:'+new URL(entry).pathname+':'+build)
    assert.equal(result.build,build)
    assert.equal(result.manifest,report.manifest)
    assert.deepEqual(result.entries,expected)
    const {entries,...verified}=result
    return {...verified,verified:Object.keys(entries).length}
  }
  async function street(stage,offline=false){
    await q('body[data-ready=yes][data-offline=ready]').waitFor({timeout:140000})
    await page.waitForFunction(()=>!document.querySelector('#play').inert&&document.querySelector('#play').dataset.controls==='walk')
    await page.waitForFunction(zh=>document.querySelector('#localProgress').textContent==='本機進度 · '+zh+'　MOP 300',ccm.zh)
    const hud=await page.evaluate(()=>{
      const q=s=>document.querySelector(s),canvas=q('#world')
      return {label:[q('#street strong').textContent,q('#street small').textContent],time:q('#clock').textContent,
        canvas:[canvas.width,canvas.height],engine:q('#engine').textContent,save:q('#localProgress').textContent,
        credit:[q('#credit').textContent.trim(),q('#credit a').href],
        offline:q('#offline').textContent,move:q('#pad').getBoundingClientRect().width}
    })
    assert.deepEqual(hud.label,[ccm.zh,ccm.pt])
    assert.match(hud.time,/^19:[1-5]\d$/)
    assert.ok(hud.canvas.every(n=>n>0)&&hud.move>=44)
    assert.match(hud.engine,/^(WebGL2|WebGPU)$/)
    assert.deepEqual(hud.credit,['© OpenStreetMap contributors','https://www.openstreetmap.org/copyright'])
    assert.equal(hud.save,'本機進度 · '+ccm.zh+'　MOP 300')
    assert.equal(hud.offline,'可離線遊玩 · '+build.slice(0,8))
    assert.ok(await q('#world').isVisible()&&await q('#menu').isVisible()&&await q('#loading').isHidden())
    assert.equal(page.url(),entry)
    await shot(stage)
    const cache=await verifyCache(offline)
    record.visits.push({stage,hud,cache})
    await save()
  }
  try{
    record.startingCookies=(await context.cookies()).length
    assert.equal(record.startingCookies,0)
    await open('fresh',false)
    await title('title-new',false)
    // Fetch the unversioned files directly too. The browser's controlling worker
    // would otherwise be able to answer all three visits from one cached copy.
    record.publicFiles={}
    for(const [file,digest] of [['version.json',report.manifest],['sw.js',report.worker]]){
      const response=await context.request.get(entry+file,{maxRedirects:0,timeout:45000})
      try{
        assert.equal(response.status(),200)
        assert.equal(response.url(),entry+file)
        const hash=sha(await response.body())
        assert.equal(hash,digest,file)
        record.publicFiles[file]=hash
      }finally{await response.dispose()}
    }
    await options('fresh',true)
    await tap('#newGame')
    await q('#journeySelect').waitFor()
    assert.equal(await q('#startingStops button[aria-pressed=true]').getAttribute('data-walk'),'roma')
    await tap(start)
    assert.equal(await q(start).getAttribute('aria-pressed'),'true')
    await tap(stop)
    assert.equal(await q('#startingStops button[aria-pressed=true]').getAttribute('data-walk'),ccm.id)
    assert.equal(await q('#startName').textContent(),ccm.zh)
    assert.equal(await q(stop+' small').textContent(),ccm.pt)
    assert.ok(await q('#play').evaluate(o=>o.inert))
    await shot('choose-ccm')
    await tap('#startJourney')
    await street('first-ccm')
    await tap('#menu')
    await q('#returnTitle').waitFor()
    assert.ok(await q('#localProgress').isVisible())
    await checkArt('pause',true)
    await shot('pause')
    const [response]=await Promise.all([
      page.waitForResponse(r=>r.request().isNavigationRequest()&&r.url()===entry,{timeout:45000}),
      page.waitForEvent('framenavigated',{predicate:f=>f===page.mainFrame(),timeout:45000}),
      tap('#returnTitle')
    ])
    await page.waitForLoadState('domcontentloaded')
    await checkDocument(response,'returned',false)
    await title('title-saved',true)
    await options('returned')
    await tap('#continueGame')
    await street('continued-ccm')
    await page.close()
    assert.equal(context.pages().length,0)
    await context.setOffline(true)
    await open('reopened',true)
    await title('title-offline',true,true)
    await options('reopened')
    await tap('#continueGame')
    await street('offline-ccm',true)
    assert.deepEqual(record.navigations.map(v=>v.offline),[false,false,true])
    assert.deepEqual(record.titles.map(t=>t.saved),[false,true,true])
    assert.deepEqual(record.visits.map(v=>v.stage),['first-ccm','continued-ccm','offline-ccm'])
    assert.deepEqual(record.settings.map(v=>v.stage),['fresh','returned','reopened'])
    assert.deepEqual(record.actions,['#openSettings',...Object.entries(chosen).map(([key,n])=>option(key,n)),'#applyOptions',
      '#newGame',start,stop,'#startJourney','#menu','#returnTitle','#openSettings','#cancelOptions','#continueGame',
      '#openSettings','#cancelOptions','#continueGame'])
    assert.deepEqual(Object.keys(record.images),expectedImages)
    for(const [id,digest] of Object.entries(record.images))assert.equal(sha(await readFile(join(dir,id+'.png'))),digest)
    assert.equal(record.documentCount,3)
    assert.deepEqual(record.errors,[])
    record.complete=true
    console.log('LIVE_LAUNCH_VERIFIED',site,ENGINE,build,record.visits.length,'visits,',expectedImages.length,'PNGs')
  }catch(e){
    record.failure=String(e.message).replace(/https?:\/\/[^\s"']+/g,'[URL]').slice(0,500)
    if(page&&!page.isClosed()&&page.url()===entry)await shot('failure').catch(()=>{})
    console.error('LIVE_LAUNCH_FAILED',site,ENGINE,record.failure)
  }finally{
    await context.close()
    if(record.errors.length)record.complete=false
    await save()
  }
}
try{
  for(const [site,entry] of runs)await run(site,entry)
  report.complete=report.rows.length===report.required&&report.rows.every(r=>r.complete)
  await save()
  console.log(JSON.stringify({engine:ENGINE,build,passed:report.rows.filter(r=>r.complete).length,required:report.required,
    screenshots:report.rows.reduce((n,r)=>n+Object.keys(r.images).length,0),report:sha(await readFile(join(out,'report.json')))}))
  if(!report.complete)process.exitCode=1
}finally{await browser.close()}
