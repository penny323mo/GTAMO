// ENGINE=webkit|chromium [BUILD=...] [SITE=.../play/BUILD/] node tools/hero/pause-style.mjs STAGED_DIST NEW_DIRECTORY
// One fresh profile. Only regular taps, viewport changes and a pointer drag on the pad.
// No save, renderer, clock, DOM or game state is injected.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {regions,findWalk} from '../../src/world/walks.ts'
import {duo} from './duo-sizes.mjs'
import {host} from '../static.mjs'

const [dist,out]=process.argv.slice(2),{ENGINE='webkit',BUILD,SITE}=process.env
assert.ok(dist&&out&&process.argv.length===4,'Supply a sealed build and a new output directory')
assert.ok(['webkit','chromium'].includes(ENGINE))
const sha=b=>createHash('sha256').update(b).digest('hex')
const version=await readFile(join(dist,'version.json')),{game,build,files}=JSON.parse(version)
assert.equal(game,'GTAmo')
assert.match(build,/^[a-f0-9]{20}$/)
if(BUILD!==undefined)assert.equal(BUILD,build)
const path='/play/'+build+'/'
if(SITE!==undefined)assert.ok(['https://penny323mo.github.io/GTAMO-play'+path,'https://gtamo.vercel.app'+path].includes(SITE))
const logo='assets/gtamo-skyline.webp',scene='assets/macao-dusk.webp',font='assets/gtamo-tc.woff2'
const credits=['GEODATA.txt','macao.json.gz','THIRD-PARTY.txt']
for(const f of ['index.html','manifest.webmanifest','assets/long.glb',logo,scene,font,...credits])assert.ok(files[f],f)
for(const [name,hash] of Object.entries(files)){
  assert.match(name,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  const bytes=await readFile(join(dist,name))
  assert.equal(sha(bytes),hash,name)
  if(name===font)assert.equal(bytes.toString('ascii',0,4),'wOF2')
  if(name===logo||name===scene)assert.equal(bytes.toString('ascii',8,12),'WEBP')
}
const ccm=findWalk('ccm'),roma=findWalk('roma')
assert.ok(ccm&&roma)
const targets=['resume','showCreator','showPortrait','weather','time','atlas','pauseOptions','homeStreet','returnTitle']
const sizes=[{id:'safari',width:1280,height:723},{id:'upright',width:320,height:568},
  {id:'short',width:568,height:320},...duo]
const focus=['safari','upright','short','outer-upright','inner-wide']
assert.equal(sizes.length,13)
assert.equal(new Set(sizes.map(s=>s.id)).size,sizes.length)
assert.deepEqual(focus.map(id=>{const {width,height}=sizes.find(s=>s.id===id);return [width,height]}),
  [[1280,723],[320,568],[568,320],[382,580],[951,585]])
const report={build,engine:ENGINE,manifest:sha(version),script:sha(await readFile(new URL(import.meta.url))),
  site:SITE??'loopback',physicalDevice:false,viewportEmulation:true,dpr:2,started:new Date().toISOString(),
  input:'Playwright mobile viewport. Trial taps on nine controls per size, real button actions and pointer drag on movement pad.',
  layouts:[],actions:[],screens:{},navigations:[],errors:[],complete:false}
await mkdir(out)
const save=()=>writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
const local=SITE?null:await host(dist,'/GTAMO-play'+path),entry=SITE??local.url,url=entry+'?diagnostics=1'
let browser,page
const loc=s=>page.locator(s)
const wait=(fn,arg,timeout=25000)=>page.waitForFunction(fn,arg,{timeout})
const visible=s=>loc(s).waitFor({state:'visible'})
const hidden=s=>loc(s).waitFor({state:'hidden'})
async function tap(selector){
  await loc(selector).tap()
  report.actions.push(selector)
}
async function shot(id){
  const file=id+'.png',size=page.viewportSize(),png=await page.screenshot({timeout:20000})
  const width=png.readUInt32BE(16),height=png.readUInt32BE(20)
  assert.deepEqual([width,height],[size.width*report.dpr,size.height*report.dpr],file)
  await writeFile(join(out,file),png,{flag:'wx'})
  report.screens[id]={width,height,sha256:sha(png)}
  await save()
}
const settle=()=>page.evaluate(async()=>{
  await document.fonts.ready
  await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
})
async function resize({width,height}){
  await page.setViewportSize({width,height})
  await wait(([w,h])=>innerWidth===w&&innerHeight===h,[width,height])
  await settle()
}
async function branding(paused){
  const result=await page.evaluate(async paused=>{
    const q=s=>document.querySelector(s),heading=q(paused?'#pause h1 .gameLogo':'#launchTitle .gameLogo')
    const scene=q(paused?'#pause .pauseScene':'#launchArt')
    const area=q(paused?'#pause header':'#loading').getBoundingClientRect()
    await Promise.all([heading.decode(),scene.decode(),document.fonts.ready])
    const image=e=>{
      const b=e.getBoundingClientRect(),css=getComputedStyle(e)
      return {source:e.currentSrc,natural:[e.naturalWidth,e.naturalHeight],alt:e.alt,
        x:b.x,y:b.y,w:b.width,h:b.height,fit:css.objectFit,
        visible:e.complete&&b.width>0&&b.height>0&&css.visibility==='visible'&&+css.opacity>0&&
          b.x>=-.75&&b.y>=-.75&&b.right<=innerWidth+.75&&b.bottom<=innerHeight+.75&&
          b.x>=area.x-.75&&b.y>=area.y-.75&&b.right<=area.right+.75&&b.bottom<=area.bottom+.75}
    }
    const norm=s=>s.trim().replace(/["']/g,'')
    const family='GTAmo UI TC',faces=Array.from(document.fonts).filter(f=>norm(f.family)===family)
    const styles=[...document.querySelectorAll(paused?'#pause .options button, #pause .pauseCity':'#newGame, #openSettings')]
      .filter(e=>e.getClientRects().length).map(e=>norm(getComputedStyle(e).fontFamily.split(',')[0]))
    return {logo:image(heading),art:image(scene),area:[area.width,area.height],styles,
      faces:faces.map(f=>({status:f.status,weight:f.weight})),ready:document.fonts.check('700 16px "GTAmo UI TC"','澳門遊戲暫停繼續')}
  },paused)
  const {art,logo:mark,area,styles,ready,faces}=result
  assert.deepEqual(mark.natural,[2172,724])
  assert.ok(mark.visible&&mark.fit==='contain'&&Math.abs(mark.w-3*mark.h)<=1,JSON.stringify(mark))
  assert.equal(mark.alt,'GTAmo')
  assert.equal(mark.source,entry+logo)
  assert.equal(art.source,entry+scene)
  assert.deepEqual(art.natural,[1672,941])
  assert.ok(art.visible&&art.fit==='cover'&&Math.abs(art.w-area[0])<=1&&Math.abs(art.h-area[1])<=1,JSON.stringify(art))
  assert.ok(ready&&faces.some(f=>f.status==='loaded'),'GTAmo UI TC has not loaded')
  assert.ok(styles.length===(paused?10:2)&&styles.every(f=>f==='GTAmo UI TC'),'Wrong first font '+styles)
  return result
}
async function checkRelease(){
  const receipts=await page.evaluate(async names=>{
    const hashes={}
    for(const name of names){
      const r=await fetch('./'+name)
      if(!r.ok||r.redirected||r.url!==new URL(name,document.baseURI).href)throw Error('Unexpected '+name+' response')
      const hash=await crypto.subtle.digest('SHA-256',await r.arrayBuffer())
      hashes[name]=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
    }
    return {worker:navigator.serviceWorker.controller?.scriptURL,hashes}
  },['version.json',logo,scene,font])
  assert.equal(receipts.worker,entry+'sw.js')
  assert.deepEqual(receipts.hashes,{'version.json':report.manifest,[logo]:files[logo],[scene]:files[scene],[font]:files[font]})
  return receipts
}
const state=()=>page.evaluate(()=>{
  const e=document.querySelector('#diagnostics'),d=JSON.parse(e.textContent)
  return {mode:d.mode,frame:d.frame,frameTag:Number(e.dataset.frame),clock:d.clock,age:d.age,wet:d.wet,
    x:d.x,y:d.y,z:d.z,ground:d.ground,drive:d.drive,stop:d.service?.stop,backend:d.backend}
})
async function frozen(label){
  assert.ok(await loc('#pause').isVisible(),label+' left pause menu')
  assert.deepEqual(await state(),report.frozen,label+' changed the paused street')
}
async function layout(){
  return page.evaluate(()=>{
    const q=s=>document.querySelector(s),panel=q('#pause .panel'),panelBox=panel.getBoundingClientRect()
    const box=e=>{const {x,y,width,height}=e.getBoundingClientRect();return {x,y,width,height}}
    const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility==='visible'
    const errors=[],buttons=[]
    if(panelBox.left<-.5||panelBox.top<-.5||panelBox.right>innerWidth+.5||panelBox.bottom>innerHeight+.5)errors.push('panel outside viewport')
    if(panel.scrollWidth>panel.clientWidth+1||document.documentElement.scrollWidth>innerWidth+1)errors.push('horizontal overflow')
    if(panel.scrollHeight>panel.clientHeight+1&&!['auto','scroll'].includes(getComputedStyle(panel).overflowY))errors.push('unreachable footer')
    for(const e of [...document.querySelectorAll('#pause .options button')].filter(visible)){
      const rect=box(e),{x,y,width,height}=rect
      if(e.disabled||e.closest('[inert],[aria-disabled=true]')||width<44||height<44||+getComputedStyle(e).opacity===0)errors.push(e.id+' unavailable')
      if(e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1||x<panelBox.left-.5||x+width>panelBox.right+.5)errors.push(e.id+' clipped')
      for(const other of buttons){
        if(Math.min(x+width,other.x+other.width)-Math.max(x,other.x)>.5&&
           Math.min(y+height,other.y+other.height)-Math.max(y,other.y)>.5)errors.push(e.id+' overlaps '+other.id)
      }
      buttons.push({id:e.id,label:e.innerText.trim(),...rect})
    }
    return {panel:box(panel),scrollHeight:panel.scrollHeight,buttons,errors,city:q('.pauseCity').textContent.trim(),
      save:q('#localProgress').textContent,offline:q('#offline').textContent}
  })
}
async function actionable(selector){
  const control=loc(selector)
  await control.scrollIntoViewIfNeeded()
  await control.tap({trial:true,timeout:5000})
  const result=await control.evaluate(el=>{
    const b=el.getBoundingClientRect(),panel=el.closest('.panel'),p=panel.getBoundingClientRect()
    const target=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
    return {hit:el.contains(target),top:b.top,bottom:b.bottom,scroll:panel.scrollTop,
      fits:b.width>=44&&b.height>=44&&b.left>=p.left-.5&&b.right<=p.right+.5&&b.top>=p.top-.5&&b.bottom<=p.bottom+.5}
  })
  assert.ok(result.hit&&result.fits,selector+' not fully reachable '+JSON.stringify(result))
  return result
}
async function details(id,help,record){
  const selector=help?'#pauseHelp':'#pauseInfo',summary=selector+' summary',content=help?'#manual':'#pauseInfo a'
  const open=()=>loc(selector).evaluate(e=>e.open)
  assert.equal(await open(),false)
  await actionable(summary)
  await tap(summary)
  await visible(selector+'[open]')
  assert.ok(await open())
  await loc(selector).scrollIntoViewIfNeeded()
  await settle()
  const info=await loc(selector).evaluate(e=>{
    const box=e.getBoundingClientRect(),panel=e.closest('.panel'),p=panel.getBoundingClientRect()
    return {summary:e.querySelector('summary').innerText.trim(),text:e.innerText.trim(),links:[...e.querySelectorAll('a')].map(a=>a.href),
      fits:box.top>=p.top-.5&&box.bottom<=p.bottom+.5&&panel.scrollWidth<=panel.clientWidth+1&&e.scrollWidth<=e.clientWidth+1}
  })
  assert.equal(info.summary,help?'操作指南':'版本及授權')
  assert.ok(info.fits&&await loc(content).first().isVisible(),id+' '+selector+' cropped')
  if(help)for(const s of ['轉鏡','煞車','倒車','WASD'])assert.ok(info.text.includes(s),s)
  else{
    assert.deepEqual(info.links,credits.map(f=>entry+f))
    assert.ok(info.text.includes(report.frozen.backend)&&info.text.includes('程式授權'))
  }
  if(record)await shot(id+(help?'-help':'-info'))
  await tap(summary)
  await hidden(selector+'[open]')
  assert.equal(await open(),false)
  await frozen(id+' '+selector)
  return info
}
async function inspect(size){
  await resize(size)
  await loc('#pause header').scrollIntoViewIfNeeded()
  await settle()
  await frozen(size.id)
  const row={...size,...await layout(),hits:{}}
  report.layouts.push(row)
  row.brand=await branding(true)
  await shot('pause-'+size.id)
  assert.equal(row.city,'遊戲暫停')
  assert.ok(row.save.includes(ccm.zh)&&row.save.includes('MOP 300'))
  assert.ok(row.offline.includes('可離線遊玩')&&row.offline.includes(build.slice(0,8)))
  assert.deepEqual(row.errors,[],size.id)
  assert.deepEqual(row.buttons.map(b=>b.id).sort(),[...targets].sort(),size.id)
  for(const {id,label} of row.buttons){
    assert.ok(label,id+' has no name')
    row.hits[id]=await actionable('#'+id)
  }
  row.help=await details(size.id,true,focus.includes(size.id))
  row.info=await details(size.id,false,focus.includes(size.id))
  row.frozen=await state()
  await frozen(size.id+' after controls')
  await save()
}
async function street(stop,after=0){
  await wait(({id,zh,after})=>{
    const d=JSON.parse(document.querySelector('#diagnostics').textContent||'{}')
    return d.mode==='street'&&d.frame>after+6&&d.service?.stop===id&&d.service.save==='saved'&&
      d.drive===null&&Number.isFinite(d.ground)&&d.triangles>0&&document.querySelector('#street strong').textContent===zh
  },{id:stop.id,zh:stop.zh,after},40000)
  await visible('#hud')
  await hidden('#pause')
  assert.equal(await loc('#street small').textContent(),stop.pt)
}
async function walk(){
  const before=await state(),pad=await loc('#pad').boundingBox()
  assert.ok(pad&&pad.width&&pad.height)
  const cx=pad.x+pad.width/2,cy=pad.y+pad.height/2
  await page.mouse.move(cx,cy)
  await page.mouse.down()
  try{
    await page.mouse.move(cx,cy-pad.height*.34,{steps:3})
    await wait(({x,z})=>{
      const d=JSON.parse(document.querySelector('#diagnostics').textContent)
      return Math.hypot(d.x-x,d.z-z)>1
    },before)
  }finally{await page.mouse.up()}
  const after=await state(),distance=Math.hypot(after.x-before.x,after.z-before.z)
  assert.ok(distance>1&&after.frame>before.frame&&after.age>before.age&&after.clock>before.clock&&after.stop===ccm.id)
  report.walk={before,after,distance}
  await shot('resumed-walk')
}
// After the uninterrupted pause and walk, actually activate the remaining controls.
// Keep this phase separate: the quick time button deliberately changes the clock.
async function remainingActions(){
  await tap('#menu')
  await visible('#pause')
  const original=await state()
  for(const id of ['weather','time']){
    const label='#'+id+' span',before=await loc(label).textContent()
    await tap('#'+id)
    assert.notEqual(await loc(label).textContent(),before)
  }
  await tap('#atlas')
  await visible('#map[open]')
  await tap('#guideClose')
  await hidden('#map')
  await visible('#pause')
  await tap('#resume')
  await wait(({frame,wet})=>{
    const d=JSON.parse(document.querySelector('#diagnostics').textContent)
    return d.mode==='street'&&d.frame>frame&&d.wet===1-wet&&d.clock>=19.2&&d.clock<20.2
  },original)
  report.afterQuickSettings=await state()
  for(const [id,panel,back] of [['showPortrait','#portrait','#backToStreet'],['showCreator','#creator','#creatorCancel']]){
    await tap('#menu')
    await visible('#pause')
    const before=await state()
    await tap('#'+id)
    await visible(panel)
    await hidden('#pause')
    await tap(back)
    await hidden(panel)
    await visible('#hud')
    await wait(frame=>{
      const d=JSON.parse(document.querySelector('#diagnostics').textContent)
      return d.mode==='street'&&d.frame>frame
    },before.frame)
  }
  await tap('#menu')
  await visible('#pause')
  const before=await state()
  await tap('#homeStreet')
  await street(roma,before.frame)
  report.home=await state()
  assert.ok(Math.hypot(report.home.x-roma.point[0],report.home.z-roma.point[1])<.35)
  await tap('#menu')
  await visible('#pause')
  await Promise.all([page.waitForEvent('framenavigated',{predicate:f=>f===page.mainFrame(),timeout:45000}),tap('#returnTitle')])
  await page.waitForLoadState('domcontentloaded')
  await visible('#titleMenu[aria-busy=false] #continueGame:enabled')
  assert.equal(page.url(),url)
  assert.equal(await loc('#continueName').textContent(),roma.zh)
  report.activated=targets.filter(id=>report.actions.includes('#'+id))
  assert.deepEqual(report.activated,targets)
  await shot('returned-title')
}
try{
  browser=ENGINE==='chromium'?await chromium.launch({channel:'chromium'}):await webkit.launch()
  report.version=browser.version()
  const context=await browser.newContext({viewport:{width:1280,height:723},isMobile:true,hasTouch:true,deviceScaleFactor:report.dpr})
  page=await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('framenavigated',f=>{if(f===page.mainFrame())report.navigations.push(f.url())})
  page.on('pageerror',e=>report.errors.push(e.message.slice(0,300)))
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,300))})
  page.on('response',r=>{if(r.status()>=400)report.errors.push([new URL(r.url()).pathname,r.status()])})
  const nav=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
  assert.equal(nav.status(),200)
  assert.equal(page.url(),url)
  assert.equal(sha(await nav.body()),files['index.html'])
  await visible('#titleMenu[aria-busy=false] #newGame:enabled')
  assert.ok(await loc('#continueGame').isDisabled())
  assert.notEqual(await loc('body').getAttribute('data-ready'),'yes')
  await settle()
  report.title=await branding(false)
  await shot('title')
  await tap('#newGame')
  await visible('#journeySelect')
  const district='#districts button[data-region="'+regions.indexOf(ccm.region)+'"]'
  const stop='#startingStops button[data-walk="ccm"]'
  await tap(district)
  await tap(stop)
  for(const s of [district,stop])assert.equal(await loc(s).getAttribute('aria-pressed'),'true')
  assert.equal(await loc('#startName').textContent(),ccm.zh)
  await shot('selected-ccm')
  await tap('#startJourney')
  await loc('body[data-ready=yes][data-offline=ready]').waitFor({timeout:100000})
  await hidden('#loading')
  await visible('#world')
  await street(ccm)
  report.release=await checkRelease()
  await shot('street-ccm')
  await tap('#menu')
  await visible('#pause')
  report.frozen=await state()
  const baseline=report.frozen
  for(const key of ['clock','age','frame','x','y','z','ground'])assert.ok(Number.isFinite(baseline[key]),key)
  assert.equal(baseline.frameTag,baseline.frame)
  assert.ok(baseline.frame>0&&baseline.age>0&&baseline.stop===ccm.id&&baseline.drive===null)
  assert.ok(Math.hypot(baseline.x-ccm.point[0],baseline.z-ccm.point[1])<.35)
  for(const size of sizes)await inspect(size)
  await resize(sizes.find(s=>s.id==='inner-wide'))
  await tap('#pauseOptions')
  await visible('#gameOptions[open]')
  await tap('#cancelOptions')
  await hidden('#gameOptions')
  await frozen('cancel settings')
  await tap('#resume')
  await street(ccm,baseline.frame)
  await walk()
  await remainingActions()
  assert.equal(report.layouts.length,sizes.length)
  assert.deepEqual(report.navigations,[url,url])
  assert.deepEqual(report.errors,[])
  for(const [id,image] of Object.entries(report.screens))assert.equal(sha(await readFile(join(out,id+'.png'))),image.sha256,id)
  report.complete=true
}catch(e){
  report.failure=String(e.stack||e).slice(0,1800)
  console.error(report.failure)
  if(page&&!page.isClosed())await shot('failure').catch(()=>{})
  process.exitCode=1
}finally{
  await browser?.close()
  await local?.close()
  report.finished=new Date().toISOString()
  await save()
  console.log(JSON.stringify({engine:ENGINE,build,complete:report.complete,layouts:report.layouts.length,
    activated:report.activated?.length??0,images:Object.keys(report.screens).length,report:sha(await readFile(join(out,'report.json')))}))
}
