// ENGINE=webkit|chromium node tools/hero/update-transfer.mjs FIRST_DIST NEXT_DIST NEW_DIRECTORY
// Optional DAMAGE=1 replaces one cached GLB byte and evicts one KTX2 in this
// fresh, isolated loopback browser context before measurement starts.
// Isolate installer traffic. Keep settings open so the old document cannot
// legitimately advance. offline-roll-forward.mjs covers natural navigation.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {channel} from 'node:diagnostics_channel'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'

const [from,to,out]=process.argv.slice(2),{ENGINE='webkit',SCOPE='/GTAMO-play/play/',DAMAGE='0'}=process.env
assert.ok(from&&to&&out&&process.argv.length===5&&['webkit','chromium'].includes(ENGINE))
assert.ok(['/GTAMO-play/play/','/play/'].includes(SCOPE))
assert.ok(['0','1'].includes(DAMAGE))
const sha=data=>createHash('sha256').update(data).digest('hex')
async function release(dir){
  const raw=await readFile(join(dir,'version.json')),{build,...manifest}=JSON.parse(raw)
  const sw=await readFile(join(dir,'sw.js'),'utf8'),files={...manifest.files,'version.json':sha(raw)}
  const header='const BUILD='+JSON.stringify(build)+',FILES='+JSON.stringify(files)+';\n'
  assert.equal(manifest.game,'GTAmo')
  assert.ok(sw.startsWith(header))
  assert.equal(sha(JSON.stringify(manifest)+sw.slice(header.length)).slice(0,20),build)
  const sizes={'sw.js':Buffer.byteLength(sw)}
  for(const [name,digest] of Object.entries(files)){
    assert.match(name,/^(?:assets\/)?[\w-][\w.-]*$/)
    const body=await readFile(join(dir,name))
    assert.equal(sha(body),digest,name)
    sizes[name]=body.length
  }
  return {build,files,sizes,worker:sha(sw)}
}
const a=await release(from),b=await release(to)
assert.notEqual(a.build,b.build)
const shared=Object.keys(b.files).filter(k=>a.files[k]===b.files[k])
const changed=Object.keys(b.files).filter(k=>a.files[k]!==b.files[k])
assert.ok(shared.length>0&&changed.includes('version.json'))
const model='assets/long.glb',tile='assets/asphalt_03_arm_1k.ktx2'
const repairs=DAMAGE==='1'?[model,tile]:[]
assert.ok(repairs.every(name=>shared.includes(name))&&shared.length>repairs.length)
const expected=['sw.js',...changed,...repairs]
const bytes=names=>names.reduce((n,k)=>n+b.sizes[k],0)
const report={started:new Date().toISOString(),engine:ENGINE,scope:SCOPE,physicalDevice:false,
  method:'Loopback registration.update() with the original settings dialog open. Completed uncompressed server response bodies only.',
  from:a.build,to:b.build,manifests:[a.files['version.json'],b.files['version.json']],workers:[a.worker,b.worker],
  shared:shared.length,sharedBytes:bytes(shared),changed,repairs,expectedBytes:bytes(expected),
  reusable:shared.length-repairs.length,reusableBytes:bytes(shared)-bytes(repairs),
  requests:[],checks:[],reloads:0,errors:[],ok:false}
await mkdir(out)
const server=await host(from,SCOPE),port=Number(new URL(server.url).port)
const starts=channel('http.server.request.start')
let browser
function observe({request,response}){
  if(request.socket.localPort!==port)return
  const file=request.url.slice(SCOPE.length)
  const known=request.method==='GET'&&request.url.startsWith(SCOPE)&&Object.hasOwn(b.sizes,file)
  const row={path:known?file:null,status:null,bytes:null,state:'pending'}
  report.requests.push(row)
  function finish(state){
    if(row.state!=='pending')return
    row.state=state
    if(response.headersSent)row.status=response.statusCode
    // host() calls end() with one uncompressed file Buffer.
    if(known&&state==='finished'&&row.status===200&&response._contentLength===b.sizes[file])
      row.bytes=b.sizes[file]
  }
  response.once('finish',()=>finish('finished'))
  response.once('close',()=>finish(response.writableFinished?'finished':'cancelled'))
  response.once('error',()=>finish('cancelled'))
}
async function damage(page){
  // A synthetic new Response() would have no source URL or basic type and
  // would bypass the worker's byte verification. Fetch a one-bit variant from
  // an uncontrolled, same-origin helper. Its two routes end with that page.
  const {origin,hostname}=new URL(server.url)
  assert.equal(hostname,'127.0.0.1')
  const fixture=origin+'/damage-fixture.html',url=server.url+model
  const body=await readFile(join(from,model)),offset=Math.floor(body.length/2)
  assert.equal(sha(body),a.files[model])
  body[offset]^=1
  const files={...a.files,[model]:sha(body)}
  delete files[tile]
  assert.notEqual(files[model],a.files[model])
  const helper=await page.context().newPage()
  try{
    await helper.route(fixture,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Cache fixture</title>'}))
    await helper.route(url,route=>route.fulfill({contentType:'model/gltf-binary',headers:{'Cache-Control':'no-store'},body}))
    await helper.goto(fixture)
    const name='macao-afterlight:'+SCOPE+':'+a.build
    await helper.evaluate(async({name,url,evict})=>{
      if(location.hostname!=='127.0.0.1'||navigator.serviceWorker.controller||!await caches.has(name))
        throw Error('Expected isolated uncontrolled loopback helper')
      const cache=await caches.open(name)
      const response=await fetch(url,{cache:'no-store',redirect:'error',credentials:'same-origin'})
      if(response.status!==200||response.type!=='basic'||response.url!==url||response.redirected)
        throw Error('Expected a basic same-URL response')
      await cache.put(url,response)
      if(!await cache.delete(evict))throw Error('KTX2 eviction did not occur')
    },{name,url,evict:server.url+tile})
  }finally{await helper.close()}
  report.damage={model,offset,before:a.files[model],after:files[model],evicted:tile}
  return {...a,files}
}
async function verify(page,release,phase){
  const proof=await page.evaluate(async({scope,build})=>{
    const name='macao-afterlight:'+scope+':'+build
    if(!await caches.has(name))return null
    const cache=await caches.open(name),hashes={}
    for(const key of await cache.keys()){
      if(!key.url.startsWith(document.baseURI))return null
      const path=key.url.slice(document.baseURI.length)
      const response=await cache.match(key)
      if(response?.status!==200||Object.hasOwn(hashes,path))return null
      const digest=await crypto.subtle.digest('SHA-256',await response.arrayBuffer())
      hashes[path]=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')
    }
    const channel=new MessageChannel()
    const served=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('controller timeout')),6000)
      channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data)}
      navigator.serviceWorker.controller.postMessage('version',[channel.port2])
    })
    return {served,hashes}
  },{scope:SCOPE,build:release.build})
  assert.ok(proof&&Object.keys(proof.hashes).length===Object.keys(release.files).length&&
    Object.entries(release.files).every(([path,digest])=>proof.hashes[path]===digest),'Incomplete or mixed cache')
  assert.deepEqual(proof.served,{build:a.build,cache:'macao-afterlight:'+SCOPE+':'+a.build})
  report.checks.push({phase,build:release.build,verified:Object.keys(proof.hashes).length,controller:proof.served.build})
}
try{
  browser=ENGINE==='webkit'?await webkit.launch():await chromium.launch({channel:'chromium'})
  report.browser=browser.version()
  const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:582,height:744}})
  const page=await context.newPage()
  page.on('pageerror',e=>report.errors.push(sha(e.message)))
  const nav=await page.goto(server.url,{waitUntil:'domcontentloaded'})
  assert.equal(nav.status(),200)
  assert.equal(sha(await nav.body()),a.files['index.html'])
  await page.locator('body[data-offline=ready] #titleMenu[aria-busy=false] #openSettings').tap({timeout:60000})
  const dialog=page.locator('#gameOptions[open]')
  await dialog.waitFor({state:'visible'})
  await verify(page,a,'before')
  page.on('framenavigated',frame=>{if(frame===page.mainFrame())report.reloads++})
  const retained=DAMAGE==='1'?await damage(page):a
  if(DAMAGE==='1')await verify(page,retained,'damaged')
  server.use(to)
  starts.subscribe(observe)
  await page.evaluate(async()=>{
    const reg=await navigator.serviceWorker.getRegistration()
    if(!reg?.active||reg.waiting||reg.installing)throw Error('Expected a single active worker')
    await reg.update()
    const limit=performance.now()+60000
    while(reg.waiting?.state!=='installed'){
      if(performance.now()>limit)throw Error('Timed out waiting for update installation')
      await new Promise(resolve=>setTimeout(resolve,40))
    }
  })
  starts.unsubscribe(observe)
  // No network probes for these proofs. Verify the entire contents of each
  // cache and ask the original page's controller which release it still serves.
  await verify(page,retained,'retained')
  await verify(page,b,'waiting')
  assert.ok(await dialog.isVisible())
  assert.equal(report.reloads,0)
  assert.deepEqual(report.errors,[])
  const {requests}=report
  assert.ok(requests.every(r=>r.state==='finished'&&r.status===200&&r.bytes!==null))
  const repeated=requests.filter(r=>shared.includes(r.path))
  report.downloadedBytes=requests.reduce((n,r)=>n+r.bytes,0)
  report.unchangedRequests=repeated.length
  report.unchangedBytes=repeated.reduce((n,r)=>n+r.bytes,0)
  console.log(ENGINE,a.build,b.build,{checks:report.checks.map(c=>c.verified),shared:shared.length,
    requests:requests.length,unchanged:repeated.length,totalBytes:report.downloadedBytes,unchangedBytes:report.unchangedBytes})
  if(DAMAGE==='1'){
    assert.deepEqual(repeated.map(r=>r.path).sort(),[...repairs].sort(),'only damaged shared files should be fetched')
    assert.equal(report.unchangedBytes,bytes(repairs))
  }else assert.equal(report.unchangedRequests,0,'installer fetched unchanged URLs')
  assert.deepEqual(requests.map(r=>r.path).sort(),[...expected].sort())
  assert.equal(report.downloadedBytes,report.expectedBytes)
  report.ok=true
}finally{
  starts.unsubscribe(observe)
  await browser?.close()
  await server.close()
  report.script=sha(await readFile(new URL(import.meta.url)))
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
}
