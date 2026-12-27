// ENGINE=webkit|chromium [SITE=.../play/BUILD/] node tools/hero/opening.mjs STAGED_DIST NEW_DIRECTORY
// Choose New Game and the default district, then hold a real character request
// while resizing the cold launch. No document edits or clock override.
import {enterGame} from './enter-game.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {duo} from './duo-sizes.mjs'

const [dist,out]=process.argv.slice(2),{ENGINE='webkit',SITE,BUILD}=process.env
assert.ok(dist&&out&&process.argv.length===4,'Supply a sealed build and unused output directory')
assert.ok(['webkit','chromium'].includes(ENGINE))
const sha=b=>createHash('sha256').update(b).digest('hex')
const manifest=await readFile(join(dist,'version.json')),{build,files}=JSON.parse(manifest)
assert.match(build,/^[a-f0-9]{20}$/)
if(BUILD)assert.equal(build,BUILD)
const path='/play/'+build+'/'
if(SITE!==undefined)assert.ok(['https://penny323mo.github.io/GTAMO-play'+path,'https://gtamo.vercel.app'+path].includes(SITE))
for(const [name,hash] of Object.entries(files)){
  assert.match(name,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.equal(sha(await readFile(join(dist,name))),hash,name)
}
const art='assets/macao-dusk.webp',model='assets/long.glb',dpr=2
for(const name of ['index.html','manifest.webmanifest','touch.png','mark.svg',art,model])assert.ok(files[name],name)
assert.equal(duo.length,10)
const sizes=[{id:'safari',width:1280,height:723},...duo,
  {id:'wide',width:1280,height:720},{id:'short',width:568,height:320},
  {id:'upright',width:320,height:568},{id:'panorama',width:932,height:348}]
const report={build,manifest:sha(manifest),script:sha(await readFile(new URL(import.meta.url))),
  engine:ENGINE,physicalDevice:false,viewportEmulation:true,dpr,site:SITE??'loopback',started:new Date().toISOString(),
  assets:Object.keys(files).length,verified:{},held:model,intercepted:0,rows:[],screens:{},errors:[],navigations:0,complete:false}
await mkdir(out)
const save=()=>writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
// A fast installation can take control and fulfil the model from its cache
// before Playwright sees that request. On loopback only, let the real worker
// download once interception is established. Its full offline checks still run.
const gate=Promise.withResolvers(),requested=Promise.withResolvers()
const local=SITE?null:await host(dist,'/GTAMO-play'+path,name=>name==='sw.js'?requested.promise:undefined)
const entry=SITE??local.url
let browser,page
async function shot(id){
  const file=id+'.png',png=await page.screenshot({timeout:20000}),size=page.viewportSize()
  await writeFile(join(out,file),png,{flag:'wx'})
  const width=png.readUInt32BE(16),height=png.readUInt32BE(20)
  assert.deepEqual([width,height],[size.width*dpr,size.height*dpr],file)
  report.screens[id]={width,height,sha256:sha(png)}
}
async function verify(url,file,n){
  const u=new URL(url,entry)
  assert.equal(u.origin+u.pathname,entry+file)
  const response=await page.request.get(u.href,{maxRedirects:0})
  try{
    assert.equal(response.status(),200,file)
    const bytes=await response.body(),digest=sha(bytes)
    assert.equal(digest,file==='version.json'?sha(manifest):files[file],file)
    if(n)assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[n,n],file)
    report.verified[file]=digest
    return bytes
  }finally{await response.dispose()}
}
function observe(){
  const q=s=>document.querySelector(s),root=q('#loading'),track=q('#launchTrack'),seen=[]
  return new Promise(resolve=>{
    const watch=new MutationObserver(read)
    function read(){
      const now=track.getAttribute('aria-valuenow'),text=q('#launchPercent').textContent.trim()
      const row={now,text,hidden:root.hidden,retry:!q('#retry').hidden}
      if(JSON.stringify(seen.at(-1))!==JSON.stringify(row))seen.push(row)
      if(row.hidden||row.retry){watch.disconnect();resolve(seen)}
    }
    watch.observe(root,{attributes:true,childList:true,characterData:true,subtree:true})
    read()
  })
}
async function layout({id,width,height}){
  await page.setViewportSize({width,height})
  await page.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height])
  const row=await page.evaluate(async()=>{
    await document.fonts.ready
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
    const q=s=>document.querySelector(s),bad=[],boxes={}
    const title=q('#launchTitle'),art=q('#launchArt'),bar=q('#launchTrack')
    function check(condition,name){if(!condition)bad.push(name)}
    check(!q('#loading').hidden&&!document.body.dataset.ready&&q('#retry').hidden,'premature exit or retry')
    check(title.getAttribute('aria-label')==='GTAmo','title')
    check(art.complete&&art.naturalWidth>0&&art.naturalHeight>0,'art decode')
    const frame=art.getBoundingClientRect()
    check(frame.width>0&&frame.height>0&&getComputedStyle(art).visibility==='visible','art hidden')
    const now=bar.getAttribute('aria-valuenow'),text=q('#launchPercent').textContent.trim()
    check(bar.getAttribute('role')==='progressbar'&&now!==null&&+now>=0&&+now<100,'progress prematurely complete')
    check(text===Math.round(+now)+'%','progress mismatch')
    check(q('#progress').textContent.trim().length>0,'loading caption')
    check(q('#loading footer').textContent.includes('OpenStreetMap'),'map credit')
    for(const selector of ['#launchTitle','#progress','#launchPercent','#launchTrack','#loading footer']){
      const e=q(selector),style=getComputedStyle(e)
      const r=(e===title?e.querySelector('.gameLogo'):e).getBoundingClientRect()
      check(r.width>0&&r.height>0&&style.visibility==='visible'&&+style.opacity>0,selector+' hidden')
      check(r.left>=-.5&&r.top>=-.5&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5,selector+' offscreen')
      if(e!==title)check(e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1,selector+' clipped')
      for(const [other,b] of Object.entries(boxes)){
        if(e.contains(q(other))||q(other).contains(e))continue
        const x=Math.min(b.right,r.right)-Math.max(b.left,r.left)
        const y=Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)
        check(x<=.5||y<=.5,selector+' overlaps '+other)
      }
      boxes[selector]={left:r.left,top:r.top,right:r.right,bottom:r.bottom}
    }
    return {bad,boxes,now:+now,text,caption:q('#progress').textContent.trim(),art:[art.naturalWidth,art.naturalHeight]}
  })
  report.rows.push({id,width,height,...row})
  await shot(id)
  await save()
  assert.deepEqual(row.bad,[],id+' '+row.bad.join(', '))
}
try{
  browser=ENGINE==='chromium'?await chromium.launch({channel:'chromium'}):await webkit.launch()
  report.version=browser.version()
  const context=await browser.newContext({viewport:{width:1280,height:723},deviceScaleFactor:dpr,isMobile:true,hasTouch:true})
  page=await context.newPage()
  page.setDefaultTimeout(25000)
  page.on('framenavigated',f=>{if(f===page.mainFrame())report.navigations++})
  page.on('pageerror',err=>report.errors.push(err.message.slice(0,240)))
  page.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),new URL(r.url()).pathname])})
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,240))})
  await page.route(entry+model,async route=>{
    report.intercepted++
    requested.resolve()
    await gate.promise
    await route.continue()
  },{times:1})
  const response=await page.goto(entry,{waitUntil:'domcontentloaded',timeout:60000})
  assert.equal(response.status(),200)
  assert.equal(page.url(),entry)
  assert.equal(sha(await response.body()),files['index.html'])
  await page.locator('#titleMenu').waitFor({state:'visible'})
  assert.equal(report.intercepted,0,'A character request started before the menu choice')
  report.choice=await enterGame(page)
  assert.equal(report.choice,'#newGame')
  await Promise.race([requested.promise,new Promise((_,bad)=>setTimeout(()=>bad(Error('No model request')),20000).unref())])
  const history=page.evaluate(observe).catch(e=>({failure:e.message}))
  await page.waitForFunction(()=>document.querySelector('#launchArt')?.naturalWidth>0&&document.querySelector('#launchTitle .gameLogo')?.naturalWidth===2172)
  const meta=await page.evaluate(()=>{
    const q=s=>document.querySelector(s)
    return {title:document.title,apple:q('meta[name=apple-mobile-web-app-title]')?.content,
      icon:q('link[rel=icon]')?.href,touch:q('link[rel=apple-touch-icon]')?.href,
      manifest:q('link[rel=manifest]')?.href,art:q('#launchArt').currentSrc,logo:q('#launchTitle .gameLogo').currentSrc}
  })
  assert.equal(meta.title,'GTAmo');assert.equal(meta.apple,'GTAmo')
  const web=JSON.parse(await verify(meta.manifest,'manifest.webmanifest'))
  assert.equal(web.name,'GTAmo');assert.equal(web.short_name,'GTAmo')
  assert.equal(web.scope,'./');assert.equal(web.start_url,'./')
  await verify(meta.art,art)
  await verify(meta.logo,'assets/gtamo-skyline.webp')
  await verify('assets/gtamo-tc.woff2','assets/gtamo-tc.woff2')
  await verify(meta.touch,'touch.png',180)
  await verify(meta.icon,'mark.svg')
  for(const [name,size,mask] of [['192',192,false],['512',512,false],['mask',512,true]]){
    const file='lantern-'+name+'.png',icon=web.icons.find(i=>new URL(i.src,entry).pathname===new URL(file,entry).pathname)
    assert.ok(icon&&icon.sizes===size+'x'+size&&icon.type==='image/png'&&(icon.purpose==='maskable')===mask,file)
    await verify(icon.src,file,size)
  }
  await verify('version.json','version.json')
  report.name=web.name
  for(const size of sizes)await layout(size)
  await page.setViewportSize({width:951,height:585})
  gate.resolve()
  await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:90000})
  report.history=await history
  assert.ok(Array.isArray(report.history)&&report.history.length>=2,'No launch milestones')
  let last=-1
  for(const {now,text,hidden,retry} of report.history){
    assert.ok(!retry&&now!==null&&+now>=0&&+now<=100&&+now>=last,'Progress regressed or invalid')
    assert.equal(text,Math.round(+now)+'%')
    if(!hidden)assert.ok(+now<100)
    last=+now
  }
  assert.equal(last,100)
  assert.equal(report.history.at(-1).hidden,true)
  assert.equal(await page.locator('#loading').isVisible(),false)
  assert.equal(await page.locator('#world').isVisible(),true)
  assert.equal(await page.locator('#retry').isVisible(),false)
  assert.equal(page.url(),entry)
  await shot('street')
  assert.equal(report.intercepted,1)
  assert.equal(report.navigations,1)
  assert.equal(report.rows.length,15)
  assert.deepEqual(report.errors,[])
  for(const [id,s] of Object.entries(report.screens))assert.equal(sha(await readFile(join(out,id+'.png'))),s.sha256)
  report.complete=true
}catch(e){
  report.failure=String(e.stack||e).slice(0,1100)
  console.error(report.failure)
  if(page)await shot('failure').catch(()=>{})
  process.exitCode=1
}finally{
  requested.resolve()
  gate.resolve()
  await browser?.close()
  await local?.close()
  await save()
  console.log(JSON.stringify({build,engine:ENGINE,complete:report.complete,viewports:report.rows.length,
    screenshots:Object.keys(report.screens).length,report:sha(await readFile(join(out,'report.json')))}))
}
