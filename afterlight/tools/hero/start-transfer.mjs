// Passive loopback measurement. No routing, throttling, SW overrides or ResourceTiming estimates.
// A finished response means its body was handed off by Node, not received or drawn by the device.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {channel} from 'node:diagnostics_channel'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {extname,join} from 'node:path'
import {gzipSync} from 'node:zlib'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {enterGame} from './enter-game.mjs'

const [dist,out]=process.argv.slice(2),{ENGINE='webkit',CACHE_STYLE:style}=process.env
assert.ok(style===undefined||style==='pages'||style==='vercel','Expected CACHE_STYLE=pages or vercel')
const eligible=/^assets\/(?:index-[a-zA-Z0-9_-]+\.(?:js|css)|rapier_wasm3d_bg-[a-zA-Z0-9_-]+\.wasm)$/
const policy=style==='pages'?'max-age=600':'public, max-age=0, must-revalidate'
assert.ok(dist&&out&&process.argv.length===4&&['webkit','chromium'].includes(ENGINE))
const sha=b=>createHash('sha256').update(b).digest('hex')
const raw=await readFile(join(dist,'version.json')),{build,...release}=JSON.parse(raw),{files}=release
const manifest=sha(raw),expected={...files,'version.json':manifest}
const worker=await readFile(join(dist,'sw.js')),workerHash=sha(worker)
const header='const BUILD='+JSON.stringify(build)+',FILES='+JSON.stringify(expected)+';\n'
assert.equal(release.game,'GTAmo')
assert.ok(worker.toString().startsWith(header))
assert.equal(sha(JSON.stringify(release)+worker.toString().slice(header.length)).slice(0,20),build)
const scope='/GTAMO-play/play/',assets=new Map()
for(const [name,digest] of Object.entries({...expected,'sw.js':workerHash})){
  assert.match(name,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  const bytes=await readFile(join(dist,name))
  assert.equal(sha(bytes),digest,name)
  const asset={name,bytes:bytes.length,sha256:digest}
  if(style&&eligible.test(name))asset.gzip=gzipSync(bytes)
  assets.set(scope+name,asset)
}
assets.set(scope,assets.get(scope+'index.html'))
// The normal host always sends no-store. The optional origins change only the hashed
// entry bundles and Rapier WASM. These are header fixtures, not captured CDN traffic.
// Use a real HTTP cache, never Playwright routing or a patched SW. Weak validators
// identify the underlying sealed bytes across gzip and identity representations.
const sentBody=new WeakMap()
async function fixture(){
  const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8',
    '.json':'application/json','.webmanifest':'application/manifest+json','.wasm':'application/wasm','.gz':'application/gzip',
    '.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.txt':'text/plain; charset=utf-8',
    '.ktx2':'image/ktx2','.glb':'model/gltf-binary','.ogg':'audio/ogg'}
  const server=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    const asset=assets.get(req.url)
    if(req.method!=='GET'||!asset||req.headers.host!=='127.0.0.1:'+req.socket.localPort){
      res.writeHead(404);res.end();return
    }
    try{
      let body
      res.setHeader('Content-Type',mime[extname(asset.name)]??'application/octet-stream')
      if(asset.gzip){
        const tag='"'+asset.sha256+'"'
        res.setHeader('Cache-Control',policy)
        res.setHeader('ETag','W/'+tag)
        if(style==='pages')res.setHeader('Vary','Accept-Encoding')
        const matches=(req.headers['if-none-match']??'').split(',').some(v=>v.trim()==='*'||v.trim().replace(/^W\//,'')===tag)
        if(matches){
          sentBody.set(res,0);res.statusCode=304;res.end();return
        }
        const compressed=(req.headers['accept-encoding']??'').split(',').some(item=>{
          const [name,weight]=item.trim().toLowerCase().split(/\s*;\s*/)
          return name==='gzip'&&(!weight||Number(weight.replace(/^q=/,''))>0)
        })
        if(compressed){body=asset.gzip;res.setHeader('Content-Encoding','gzip')}
      }
      body??=await readFile(join(dist,asset.name))
      res.setHeader('Content-Length',body.length)
      sentBody.set(res,body.length)
      res.end(body)
    }catch{
      if(res.headersSent){res.destroy();return}
      res.removeHeader('Content-Encoding');res.removeHeader('ETag')
      res.writeHead(500,{'Cache-Control':'no-store'});res.end()
    }
  })
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)})
  return {url:'http://127.0.0.1:'+server.address().port+scope,
    close:()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections()})}
}
const viewport={width:951,height:669},dpr=3
const report={started:new Date().toISOString(),engine:ENGINE,physicalDevice:false,site:'loopback',viewport,dpr,
  build,manifest,worker:workerHash,script:sha(await readFile(new URL(import.meta.url))),
  cacheStyle:style??'no-store',fixture:style?{policy,vary:style==='pages'?'Accept-Encoding':null,
    validation:'Weak ETag (SHA-256), If-None-Match, gzip if accepted. Local compression, not CDN bytes.',
    files:[...assets.values()].filter(a=>a.gzip).map(a=>a.name)}:null,
  protocol:'Anonymous mobile context, immediate menu entry, tab closed then reopened online in the same profile.',
  units:'ms from visit start (browser marks aligned via timeOrigin, approximate across processes). Body bytes for finished, sealed GETs only. No headers, cancelled bytes, scanout or client delivery inferred.',
  visits:[],complete:false}
await mkdir(out)
const local=style?await fixture():await host(dist,scope),port=Number(new URL(local.url).port)
const starts=channel('http.server.request.start')
const clock=()=>performance.timeOrigin+performance.now()
let visit,origin,browser
function observe({request,response}){
  if(!visit||request.socket.localPort!==port||request.method!=='GET')return
  const epoch=origin,asset=assets.get(request.url),at=()=>Math.round(clock()-epoch)
  // Never persist headers, cookies, queries, unknown paths or client identifiers.
  const row={path:asset?(request.url===scope?'./':asset.name):null,start:at(),end:null,status:null,
    state:'pending',bytes:null,sha256:asset?.sha256??null,conditional:!!request.headers['if-none-match']}
  visit.requests.push(row)
  function finish(state){
    if(row.state!=='pending')return
    row.state=state;row.end=at()
    if(response.headersSent)row.status=response.statusCode
    if(state!=='finished'||!asset)return
    if(row.status===304&&asset.gzip&&row.conditional&&sentBody.get(response)===0){row.bytes=0;return}
    if(row.status!==200)return
    // static.mjs ends one uncompressed Buffer, whose measured length Node records.
    // The optional origin records exactly the Buffer supplied to end(). Count it
    // only after finish, and only if the measured size matches the representation.
    const length=style?sentBody.get(response):response._contentLength
    row.encoding=response.getHeader('content-encoding')??'identity'
    const expectedSize=row.encoding==='gzip'?asset.gzip?.length:asset.bytes
    if(Number.isSafeInteger(length)&&length===expectedSize)row.bytes=length
  }
  response.once('finish',()=>finish('finished'))
  response.once('close',()=>finish(response.writableFinished?'finished':'cancelled'))
  response.once('error',()=>finish('cancelled'))
}
function summarize(rows){
  const seen=new Set(),sent=new Set(),repeats={}
  let finishedBytes=0,repeatBytes=0,repeatRequests=0,finished200=0,finished304=0,repeat200=0
  for(const r of rows){
    if(r.path===null)continue
    if(seen.has(r.path)){repeatRequests++;repeats[r.path]=(repeats[r.path]??1)+1}
    seen.add(r.path)
    if(r.state!=='finished')continue
    if(r.status===304){finished304++;continue}
    if(r.status!==200)continue
    finished200++
    if(r.bytes===null)continue
    finishedBytes+=r.bytes
    if(sent.has(r.path)){repeatBytes+=r.bytes;repeat200++}
    sent.add(r.path)
  }
  return {requests:rows.length,repeatRequests,repeats,finished200,finished304,repeat200,finishedBytes,repeatBytes,
    cancelled:rows.filter(r=>r.state==='cancelled').length,
    pending:rows.filter(r=>r.state==='pending').length,
    unmeasured:rows.filter(r=>r.state==='finished'&&r.bytes===null).length}
}
starts.subscribe(observe)
try{
  browser=ENGINE==='webkit'?await webkit.launch():await chromium.launch({channel:'chromium'})
  report.browser=browser.version()
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:dpr})
  await context.addInitScript(()=>{
    if(window.top!==window||location.protocol!=='http:')return
    const sw=navigator.serviceWorker,now=()=>performance.now()
    const trace=window.__startTransfer={initialController:!!sw.controller,changes:[],clicks:[],ready:null,offlineReady:null}
    sw.addEventListener('controllerchange',()=>trace.changes.push({at:now(),controlled:!!sw.controller}))
    document.addEventListener('click',e=>{
      const id=e.target.closest?.('button')?.id
      if(e.isTrusted&&['newGame','startJourney','continueGame'].includes(id))
        trace.clicks.push({at:now(),id,controlled:!!sw.controller})
    },true)
    const observer=new MutationObserver(()=>{
      const body=document.body
      if(body?.dataset.ready==='yes'&&trace.ready===null)trace.ready={at:now(),controlled:!!sw.controller}
      if(body?.dataset.offline==='ready'&&trace.offlineReady===null)trace.offlineReady={at:now(),controlled:!!sw.controller}
      if(trace.ready&&trace.offlineReady)observer.disconnect()
    })
    observer.observe(document,{subtree:true,attributes:true,attributeFilter:['data-ready','data-offline']})
  })
  for(const phase of ['fresh','reopen']){
    const page=await context.newPage()
    origin=clock()
    const row=visit={phase,requests:[],versionReads:0,errors:[],complete:false}
    page.on('request',request=>{
      if(request.url()===local.url+'version.json'&&request.resourceType()==='fetch')row.versionReads++
    })
    report.visits.push(row)
    page.on('pageerror',error=>row.errors.push(sha(error.message)))
    const nav=await page.goto(local.url,{waitUntil:'domcontentloaded',timeout:60000})
    assert.ok(nav&&nav.status()===200&&page.url()===local.url&&!nav.request().redirectedFrom())
    row.fromWorker=nav.fromServiceWorker()
    row.menu=await enterGame(page)
    await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:140000})
    row.timing=await page.evaluate(epoch=>{
      const trace=window.__startTransfer,delta=performance.timeOrigin-epoch
      const stamp=v=>({...v,at:Math.round(v.at+delta)})
      const click=trace.clicks.at(-1)
      return {initialController:trace.initialController,changes:trace.changes.map(stamp),clicks:trace.clicks.map(stamp),
        ready:stamp(trace.ready),offlineReady:stamp(trace.offlineReady),clickToReady:Math.round(trace.ready.at-click.at),
        backend:document.querySelector('#engine').textContent,online:navigator.onLine}
    },origin)
    // Read back only CacheStorage after both marks. No extra network GET for proofs.
    const proof=await page.evaluate(async({build,scope})=>{
      const name='macao-afterlight:'+scope+':'+build
      if(!await caches.has(name))return null
      const cache=await caches.open(name),files={}
      for(const key of await cache.keys()){
        if(!key.url.startsWith(document.baseURI))return null
        const path=key.url.slice(document.baseURI.length)
        const res=await cache.match(key)
        if(res?.status!==200||Object.hasOwn(files,path))return null
        const sum=await crypto.subtle.digest('SHA-256',await res.arrayBuffer())
        files[path]=Array.from(new Uint8Array(sum),v=>v.toString(16).padStart(2,'0')).join('')
      }
      return files
    },{build,scope})
    assert.ok(proof&&Object.keys(proof).length===Object.keys(expected).length&&
      Object.entries(expected).every(([file,hash])=>proof[file]===hash),'Incomplete or mixed cache')
    row.verified=Object.keys(proof).length
    if(process.env.CHECK_SYNC==='1')assert.equal(row.versionReads,1,'one status check per controller')
    await page.close()
    assert.equal(row.timing.initialController,phase==='reopen')
    assert.equal(row.fromWorker,phase==='reopen')
    assert.ok(row.timing.online&&row.timing.offlineReady.controlled&&row.timing.clickToReady>=0)
    if(phase==='fresh')assert.ok(row.timing.changes.some(c=>c.controlled))
    assert.equal(row.menu,phase==='fresh'?'#newGame':'#continueGame')
    assert.deepEqual(row.errors,[])
    row.complete=true
  }
  await context.close()
}finally{
  await browser?.close()
  await local.close()
  starts.unsubscribe(observe)
  for(const row of report.visits){
    row.totals=summarize(row.requests)
    row.hashed=summarize(row.requests.filter(r=>r.path&&eligible.test(r.path)))
    if(row.timing)row.byFirstReady=summarize(row.requests.filter(r=>r.state==='finished'&&r.end<=row.timing.ready.at))
    row.complete&&=row.totals.pending===0&&row.requests.every(r=>r.state!=='finished'||r.path===null||r.bytes!==null)
  }
  report.complete=report.visits.length===2&&report.visits.every(v=>v.complete)&&report.visits[0].totals.finishedBytes>0
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify({build,cacheStyle:report.cacheStyle,complete:report.complete,visits:report.visits.map(({phase,timing,totals,hashed})=>({phase,timing,totals,hashed}))}))
}
assert.ok(report.complete,'Incomplete server measurements')
