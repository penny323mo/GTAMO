import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {extname,join} from 'node:path'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {webkit,chromium} from 'playwright'
// Exercise two sealed static trees under their public paths. Only the
// launcher's allowed origin is changed for this loopback-only server.
const [name,tree,out,prior,mode]=process.argv.slice(2)
assert.ok((name==='webkit'||name==='chromium')&&tree&&out)
let active=prior??tree
const game=process.env.PAGES_GAME==='1'
const site=game?'/GTAMO-play/game/':name==='webkit'?'/GTAMO-play/':'/'
const original=site==='/'?'https://gtamo.vercel.app':'https://penny323mo.github.io'
const types={'.webmanifest':'application/manifest+json','.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.ktx2':'image/ktx2','.woff2':'font/woff2','.svg':'image/svg+xml','.webp':'image/webp'}
const readBuild=async path=>JSON.parse(await readFile(join(path,'play/version.json'))).build
const build=await readBuild(tree)
const track={name,build,steps:[],errors:[],probe:0}
let origin,unlock
const firstInstall=new Promise(r=>{unlock=r})
let workerFetches=0
const server=createServer(async(req,res)=>{
  try{
    const u=new URL(req.url,origin)
    assert.ok(u.pathname.startsWith(site))
    const f=u.pathname.slice(site.length)+(u.pathname.endsWith('/')?'index.html':'')
    assert.match(f,/^[\w.\/-]+$/)
    assert.ok(!f.split('/').some(v=>v.startsWith('.')))
    if(f==='play/'+build+'/sw.js'&&++workerFetches===2)await firstInstall
    let data=await readFile(join(active,f))
    if(f===(game?'index.html':'latest/index.html'))data=Buffer.from(data.toString().replaceAll(original,origin))
    if(f==='play/version.json'&&u.searchParams.has('check'))track.probe++
    if(f==='play/version.json'&&u.searchParams.has('live'))track.live=(track.live??0)+1
    res.writeHead(200,{'Content-Type':types[extname(f)]||'application/octet-stream','Cache-Control':'no-store','Content-Length':data.length})
    res.end(data)
  }catch{res.writeHead(404);res.end()}
})
await mkdir(out)
await new Promise(r=>server.listen(0,'127.0.0.1',r))
origin='http://127.0.0.1:'+server.address().port
const root=origin+site,entry=game?root:root+'latest/',pin=root+'play/'+build+'/'
const browser=await (name==='webkit'?webkit.launch():chromium.launch({channel:'chromium'}))
try{
 const ctx=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:714,height:382}})
 const page=await ctx.newPage()
 page.on('pageerror',e=>track.errors.push(e.message))
 page.on('response',res=>{if(res.status()>=400)track.errors.push([res.status(),new URL(res.url()).pathname])})
 page.on('framenavigated',f=>{if(f===page.mainFrame())track.steps.push(f.url().slice(root.length))})
 page.setDefaultTimeout(17500)
 async function go(url,latest){
  await page.goto(url,{waitUntil:'commit'})
  await page.locator('#newGame:enabled').waitFor()
  if(latest){
   // A bookmark saved before the offline installation must also advance.
   assert.equal(page.url(),entry)
   assert.equal(await page.locator('link[rel="manifest"]').evaluate(link=>link.href),root+'play/manifest.webmanifest')
   unlock()
  }
  await page.waitForFunction(s=>document.body.dataset.offline==='ready'&&document.getElementById('titleVersion').textContent.endsWith(s),build.slice(0,8))
  const check=await page.evaluate(async()=>({
   base:document.baseURI,url:location.href,manifest:document.querySelector('link[rel="manifest"]').href,
   scope:navigator.serviceWorker.controller?.scriptURL,
   version:(await (await fetch('./version.json')).json()).build
  }))
  console.log(check)
  assert.equal(check.base,pin)
  assert.equal(check.url,latest?entry:pin)
  assert.equal(check.manifest,(latest?root+'play/':pin)+'manifest.webmanifest')
  assert.equal(check.scope,pin+'sw.js')
  assert.equal(check.version,build)
  return check.url
 }
 let saved=entry
 if(prior){
  const old=await readBuild(prior)
  assert.notEqual(old,build)
  await page.goto(entry,{waitUntil:'commit'})
  await page.waitForFunction(s=>document.body.dataset.offline==='ready'&&document.getElementById('titleVersion').textContent.endsWith(s),old.slice(0,8))
  saved=page.url()
  assert.equal(saved,entry)
  if(mode==='resume'){
   // A restored tab has an immutable document base but displays /latest/.
   // Change the published files while that same menu is offline. The
   // code under test, not a page.goto, must start the new navigation.
   await ctx.setOffline(true)
   await page.waitForFunction(()=>!navigator.onLine)
   active=tree
   const count=track.probe
   unlock()
   await ctx.setOffline(false)
   await page.waitForFunction(s=>document.body?.dataset.offline==='ready'&&
    document.getElementById('titleVersion')?.textContent.endsWith(s),build.slice(0,8),{timeout:9500})
   assert.equal(page.url(),entry)
   assert.equal(await page.evaluate(()=>document.baseURI),pin)
   assert.equal(track.probe,count+2)
   assert.ok(track.live>0)
   track.resumed=true
  }else active=tree
  track.from=old
 }
 const bookmark=await go(saved,true)
 await page.locator('#newGame').tap()
 await page.locator('#startJourney').tap()
 await page.locator('body[data-ready=yes]').waitFor({timeout:32000})
 await page.screenshot({path:out+'/street.png'})
 track.icons=await page.evaluate(()=>[...document.querySelectorAll('svg use')].filter(u=>u.getClientRects().length).map(u=>[u.getAttribute('href'),u.getBBox().width]))
 console.log(track.icons.slice(0,6))
 assert.ok(track.icons.length>=5&&track.icons.every(([href,w])=>w>0), 'missing inline symbols')
 await page.locator('#menu').tap()
 await page.locator('#returnTitle').waitFor()
 await ctx.setOffline(true)
 await page.locator('#returnTitle').tap()
 await page.locator('#newGame:enabled').waitFor({timeout:7000})
 await page.waitForFunction(s=>document.body.dataset.offline==='ready'&&document.getElementById('titleVersion')?.textContent.endsWith(s),build.slice(0,8))
 assert.equal(page.url(),entry)
 await ctx.setOffline(false)
 const prev=track.probe
 await go(bookmark,true)
 assert.equal(track.probe,prev+2)
 await go(pin,false)
 assert.deepEqual(track.errors,[])
 console.log('PASS',track)
}finally{
 unlock()
 await writeFile(out+'/report.json',JSON.stringify(track,null,2))
 await browser.close()
 server.close();server.closeAllConnections()
}
