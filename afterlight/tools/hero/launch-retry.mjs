// ENGINE=webkit|chromium [BUILD=...] node tools/hero/launch-retry.mjs STAGED_DIST NEW_DIRECTORY
// Loopback only. Break the real model transport, return a long HTTP error, or
// withhold the opening image. No document edits, synthetic app events or clock changes.
import {enterGame} from './enter-game.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createServer} from 'node:http'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {extname,join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {duo} from './duo-sizes.mjs'

const [dist,out]=process.argv.slice(2),{ENGINE='webkit',BUILD}=process.env
assert.ok(dist&&out&&process.argv.length===4,'Supply a sealed build and a new output directory')
assert.ok(['chromium','webkit'].includes(ENGINE))
const sha=b=>createHash('sha256').update(b).digest('hex')
const raw=await readFile(join(dist,'version.json')),{game,build,files}=JSON.parse(raw)
assert.equal(game,'GTAmo')
assert.match(build,/^[a-f0-9]{20}$/)
if(BUILD)assert.equal(build,BUILD)
const model='assets/long.glb',art='assets/macao-dusk.webp',scope='/GTAMO-play/play/'+build+'/'
const inventory=new Map([['version.json',raw],['sw.js',await readFile(join(dist,'sw.js'))]])
for(const [name,hash] of Object.entries(files)){
  assert.match(name,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.ok(!inventory.has(name),name)
  const bytes=await readFile(join(dist,name))
  assert.equal(sha(bytes),hash,name)
  inventory.set(name,bytes)
}
for(const name of ['index.html',art,model])assert.ok(files[name],name)
assert.ok(inventory.get(model).length>8192)
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json',
  '.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.gz':'application/gzip','.webmanifest':'application/manifest+json',
  '.wasm':'application/wasm','.txt':'text/plain; charset=utf-8','.ktx2':'image/ktx2','.glb':'model/gltf-binary','.woff2':'font/woff2'}
const short={id:'short',width:568,height:320},upright={id:'upright',width:320,height:568}
const sizes=[short,upright,...duo]
assert.equal(duo.length,10)
const token='lost-connection-'+'0123456789abcdef'.repeat(32)
const report={build,engine:ENGINE,manifest:sha(raw),script:sha(await readFile(new URL(import.meta.url))),
  started:new Date().toISOString(),site:'loopback',physicalDevice:false,viewportEmulation:true,dpr:2,
  assets:Object.keys(files).length,cases:[],complete:false}
await mkdir(out)
const save=()=>writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')

async function measure(page,{id,width,height}){
  await page.setViewportSize({width,height})
  await page.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height])
  const row=await page.evaluate(async()=>{
    await document.fonts.ready
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
    const q=s=>document.querySelector(s),retry=q('#retry'),progress=q('#progress')
    const bad=[],boxes={}
    for(const selector of ['#progress','#retry','#loading footer']){
      const e=q(selector),r=e.getBoundingClientRect(),s=getComputedStyle(e)
      boxes[selector]={left:r.left,top:r.top,right:r.right,bottom:r.bottom}
      if(r.width<=0||r.height<=0||s.visibility!=='visible'||+s.opacity===0)bad.push(selector+' hidden')
      if(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)bad.push(selector+' off screen')
      if(e.scrollWidth>e.clientWidth+1)bad.push(selector+' horizontal overflow')
      if(e.scrollHeight>e.clientHeight+1&&!['auto','scroll'].includes(s.overflowY))bad.push(selector+' clipped')
    }
    const rect=retry.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height/2
    if(rect.width<44||rect.height<44||retry.disabled)bad.push('retry tap target')
    for(const [dx,dy] of [[0,0],[-12,0],[12,0],[0,-12],[0,12]]){
      if(!retry.contains(document.elementFromPoint(x+dx,y+dy)))bad.push('retry obstructed')
    }
    for(const [a,b] of [['#progress','#retry'],['#loading footer','#retry'],['#progress','#loading footer']]){
      const r=boxes[a],s=boxes[b]
      if(Math.min(r.right,s.right)-Math.max(r.left,s.left)>.5&&
        Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top)>.5)bad.push(a+' overlaps '+b)
    }
    if(q('#loading').hidden||retry.hidden||document.body.dataset.ready==='yes')bad.push('incorrect failure state')
    if(!progress.innerText.trim().startsWith('未能啟動遊戲。'))bad.push('missing failure caption')
    if(retry.innerText.trim()!=='重新載入')bad.push('missing retry label')
    return {boxes,x,y,bad,text:progress.innerText,scroll:[progress.clientHeight,progress.scrollHeight]}
  })
  return {id,width,height,...row}
}

async function exercise(browser,kind,tapSize){
  const missing=kind==='missing-art',long=kind.startsWith('long-')
  const row={kind,requests:[],http:[],transport:[],errors:[],console:[],screens:{},layouts:[],navigations:0,complete:false}
  report.cases.push(row)
  // A pending service worker must not pre-cache a good copy before the model
  // request fails. In the artwork case it also sees the real, persistent 404.
  const gate=Promise.withResolvers()
  let broken=true,context,page
  const server=createServer(async(req,res)=>{
    try{
      const u=new URL(req.url,'http://127.0.0.1')
      if(u.pathname==='/favicon.ico'){res.writeHead(204);res.end();return}
      const file=u.pathname.slice(scope.length)||'index.html'
      if(!u.pathname.startsWith(scope)||!inventory.has(file))throw Error('Unexpected request '+u.pathname)
      const data=inventory.get(file)
      if(file==='sw.js'||file==='version.json')row.requests.push(file)
      res.setHeader('Cache-Control','no-store')
      if((file==='sw.js'&&!missing)||(file===model&&missing))await gate.promise
      if(res.destroyed)return
      if(file===art&&missing){
        row.requests.push('art-404');res.writeHead(404);res.end();return
      }
      if(broken&&file===model&&!missing&&long){
        // Three FileLoader reports the final URL on a non-200 response. A
        // redirect provides a real long, unbroken error in both browser engines.
        if(u.searchParams.get('interrupted')!==token){
          row.requests.push('redirect');res.writeHead(307,{Location:scope+model+'?interrupted='+token})
        }else{
          row.requests.push('model-503');res.writeHead(503)
        }
        res.end();return
      }
      res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Content-Length':data.length})
      if(broken&&file===model&&!missing){
        row.requests.push('partial-model');res.write(data.subarray(0,8192))
        setTimeout(()=>res.destroy(),120).unref()
        return
      }
      if(file===model)row.requests.push('model-ok')
      res.end(data)
    }catch(e){
      row.errors.push(String(e))
      if(!res.headersSent)res.writeHead(500)
      res.end()
    }
  })
  async function shot(name){
    const file=kind+'-'+name+'.png',png=await page.screenshot({timeout:15000})
    await writeFile(join(out,file),png,{flag:'wx'})
    row.screens[file]=sha(png)
  }
  try{
    await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok)})
    const entry='http://127.0.0.1:'+server.address().port+scope
    const {width,height}=tapSize
    context=await browser.newContext({isMobile:true,hasTouch:true,deviceScaleFactor:report.dpr,viewport:{width,height}})
    page=await context.newPage()
    page.setDefaultTimeout(20000)
    page.on('framenavigated',f=>{if(f===page.mainFrame())row.navigations++})
    page.on('pageerror',e=>row.errors.push(e.message.slice(0,300)))
    page.on('console',m=>{if(m.type()==='error')row.console.push(m.text().slice(0,420))})
    page.on('requestfailed',r=>row.transport.push([new URL(r.url()).pathname,r.failure()?.errorText]))
    page.on('response',r=>{if(r.status()>=400)row.http.push([new URL(r.url()).pathname,r.status()])})
    const response=await page.goto(entry,{waitUntil:'domcontentloaded',timeout:60000})
    assert.equal(response.status(),200)
    assert.equal(sha(await response.body()),files['index.html'])
    row.choice=await enterGame(page)
    assert.equal(row.choice,'#newGame')
    if(missing){
      await page.waitForFunction(()=>{
        const img=document.querySelector('#launchArt')
        return img?.complete&&img.naturalWidth===0
      })
      assert.ok(row.requests.includes('art-404'))
      assert.ok(await page.locator('#loading').isVisible())
      assert.ok(await page.locator('#launchTitle').isVisible())
      assert.ok(await page.locator('#progress').isVisible())
      assert.ok(await page.locator('#retry').isHidden())
      await shot('fallback')
      gate.resolve()
    }else{
      await page.locator('#retry').waitFor({state:'visible'})
      row.message=await page.locator('#progress').innerText()
      assert.match(row.message,/^未能啟動遊戲。.+/)
      if(long){
        assert.ok(row.requests.includes('redirect')&&row.requests.includes('model-503'))
        assert.ok(row.message.includes(token)&&row.message.includes('503'),'Expected the real long HTTP failure')
      }else{
        assert.ok(row.requests.includes('partial-model'))
        assert.ok(row.transport.some(([path])=>path===scope+model),'Missing failed model transfer')
      }
      // End on the intended viewport so the tap uses the measured coordinates,
      // with no Playwright auto-scroll, forced action or direct reload call.
      const layouts=long&&kind==='long-upright'?[...sizes.filter(s=>s.id!==tapSize.id),tapSize]:[tapSize]
      for(const size of layouts){
        const result=await measure(page,size)
        row.layouts.push(result)
        await shot(size.id)
        assert.deepEqual(result.bad,[],size.id)
        assert.equal(result.text,row.message)
        await page.locator('#retry').tap({trial:true,timeout:5000})
      }
      const {x,y}=row.layouts.at(-1)
      assert.equal(row.navigations,1)
      broken=false
      gate.resolve()
      await Promise.all([
        page.waitForEvent('framenavigated',{predicate:f=>f===page.mainFrame()}),
        page.touchscreen.tap(x,y)
      ])
      await page.waitForLoadState('domcontentloaded')
      row.retryChoice=await enterGame(page)
      assert.ok(['#newGame','#continueGame'].includes(row.retryChoice))
    }
    // Distinguish an interactive scene from an interrupted WebKit worker installation.
    const diagnose=async()=>page.evaluate(async()=>{
      const registrations=await navigator.serviceWorker.getRegistrations()
      const cachesByScope=[]
      for(const k of await caches.keys()){
        const c=await caches.open(k),list=await c.keys()
        cachesByScope.push([k,list.length,list.slice(-3).map(v=>new URL(v.url).pathname)])
      }
      return {ready:document.body.dataset.ready,offline:document.body.dataset.offline,
        note:document.querySelector('#offline')?.textContent,control:navigator.serviceWorker.controller?.state,
        registrations:registrations.map(r=>[r.scope,r.installing?.state,r.waiting?.state,r.active?.state]),cachesByScope}
    })
    const trace=setTimeout(()=>{void diagnose().then(check=>{row.pending=check;console.log('still pending',JSON.stringify(check))}).catch(()=>{})},8500)
    try{
      await page.locator(missing?'body[data-ready=yes]':'body[data-ready=yes][data-offline=ready]').waitFor({timeout:90000})
    }catch(e){row.timeout=await diagnose();throw e}finally{clearTimeout(trace)}
    row.final=await page.evaluate(async()=>({
      build:(await (await fetch('./version.json')).json()).build,
      navigation:performance.getEntriesByType('navigation')[0]?.type??['navigate','reload','back_forward'][performance.navigation?.type],
      ready:document.body.dataset.ready,offline:document.body.dataset.offline,
      controller:navigator.serviceWorker.controller?.scriptURL??null,
      retryHidden:document.querySelector('#retry').hidden,
      loadingHidden:document.querySelector('#loading').hidden
    }))
    assert.equal(row.final.build,build)
    assert.equal(row.final.navigation,missing?'navigate':'reload')
    assert.equal(row.final.ready,'yes')
    assert.ok(row.final.retryHidden&&row.final.loadingHidden)
    assert.ok(await page.locator('#world').isVisible())
    assert.ok(row.requests.includes('model-ok'))
    assert.equal(page.url(),entry)
    assert.equal(row.navigations,missing?1:2)
    if(missing)assert.notEqual(row.final.offline,'ready','Incomplete PWA advertised as ready')
    else assert.equal(row.final.controller,entry+'sw.js')
    for(const [path,status] of row.http)
      assert.ok(missing?path===scope+art&&status===404:long&&path===scope+model&&status===503,path+' '+status)
    assert.deepEqual(row.errors,[])
    await shot('street')
    row.complete=true
  }catch(e){
    row.failure=String(e.stack||e).slice(0,1200)
    if(page)await shot('failure').catch(()=>{})
  }finally{
    gate.resolve()
    await context?.close()
    await new Promise(ok=>{server.close(ok);server.closeAllConnections()})
    await save()
  }
}
let browser
try{
  browser=await (ENGINE==='chromium'?chromium:webkit).launch(ENGINE==='chromium'?{channel:'chromium'}:{})
  report.browser=browser.version()
  await exercise(browser,'transport',short)
  await exercise(browser,'long-upright',upright)
  await exercise(browser,'long-duo',duo.find(s=>s.id==='outer-wide'))
  await exercise(browser,'missing-art',short)
  for(const row of report.cases){
    console.log(row.kind,row.complete?'PASS':row.failure)
    for(const [file,hash] of Object.entries(row.screens))assert.equal(sha(await readFile(join(out,file))),hash)
  }
  assert.ok(report.cases.every(r=>r.complete),'Launch failure or recovery checks failed. See report.json')
  assert.equal(report.cases[1].layouts.length,sizes.length)
  report.complete=true
  console.log('LAUNCH_RETRY_VERIFIED',ENGINE,build,report.cases.length+'/4')
}finally{
  await browser?.close()
  await save()
}
