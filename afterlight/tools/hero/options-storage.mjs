// ENGINE=webkit|chromium [BUILD=...] node tools/hero/options-storage.mjs STAGED_DIST NEW_DIRECTORY
// Throw only on localStorage.setItem during the selected real UI action.
// Native reads, sessionStorage, IndexedDB and ordinary successful writes stay intact.
// The fault is scoped to one page in a new browser context on a loopback server.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {duo} from './duo-sizes.mjs'
import {host} from '../static.mjs'

const [dist,out]=process.argv.slice(2),{ENGINE='webkit',BUILD}=process.env
assert.ok(dist&&out&&process.argv.length===4,'Supply a sealed build and a new output directory')
assert.ok(['webkit','chromium'].includes(ENGINE))
const sha=b=>createHash('sha256').update(b).digest('hex')
const manifest=await readFile(join(dist,'version.json')),{game,build,files}=JSON.parse(manifest)
assert.equal(game,'GTAmo')
assert.match(build,/^[a-f0-9]{20}$/)
if(BUILD)assert.equal(build,BUILD)
const path='/play/'+build+'/'
for(const [file,hash] of Object.entries(files)){
  assert.match(file,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.equal(sha(await readFile(join(dist,file))),hash,file)
}
for(const f of ['index.html','assets/macao-dusk.webp','assets/long.glb','manifest.webmanifest'])assert.ok(files[f],f)
const key='gtamo.options.v1',warning='設定只適用於今次遊戲'
const defaults={time:15.9,rain:0,look:1},night={time:19.2,rain:1,look:.7},evening={time:15.9,rain:0,look:1.35}
const {width,height}=duo.find(s=>s.id==='inner-upright'),dpr=2
const report={build,manifest:sha(manifest),script:sha(await readFile(new URL(import.meta.url))),
  engine:ENGINE,site:'loopback',physicalDevice:false,viewportEmulation:true,viewport:{width,height},dpr,
  started:new Date().toISOString(),fault:'SecurityError on localStorage.setItem only during each denied action',
  actions:[],rows:[],screens:{},errors:[],failedChecks:[],complete:false}
await mkdir(out)
const save=()=>writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
const local=await host(dist,'/GTAMO-play'+path),url=local.url+'?diagnostics=1'
let browser,page
const loc=s=>page.locator(s)
const visible=s=>loc(s).waitFor({state:'visible'})
const hidden=s=>loc(s).waitFor({state:'hidden'})
const read=()=>page.evaluate(key=>localStorage.getItem(key),key)
const frames=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
async function tap(selector){
  await loc(selector).tap()
  report.actions.push(selector)
}
async function shot(label){
  const png=await page.screenshot({timeout:20000})
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[width*dpr,height*dpr],label)
  await writeFile(join(out,label+'.png'),png,{flag:'wx'})
  report.screens[label]=sha(png)
  await save()
}
async function denyWhileTapping(selector){
  assert.equal(page.url(),url)
  const restore=await page.evaluateHandle(({origin,key})=>{
    if(location.hostname!=='127.0.0.1'||location.origin!==origin)throw Error('Expected loopback origin')
    const prototype=Storage.prototype,original=Object.getOwnPropertyDescriptor(prototype,'setItem')
    const target=window.localStorage
    let attempts=0,other=0
    Object.defineProperty(prototype,'setItem',{...original,value:function(name,value){
      if(this!==target)return Reflect.apply(original.value,this,arguments)
      if(name===key)attempts++
      else other++
      throw new DOMException('Write disabled for the isolated storage test','SecurityError')
    }})
    return ()=>{
      Object.defineProperty(prototype,'setItem',original)
      return {attempts,other,restored:prototype.setItem===original.value}
    }
  },{origin:new URL(local.url).origin,key})
  let result
  try{
    await tap(selector)
    await frames()
  }finally{
    try{result=await restore.evaluate(release=>release())}finally{await restore.dispose()}
  }
  assert.ok(result.restored,'Storage setter did not revert to the native implementation')
  return result
}
async function dialog(button,expected){
  await tap(button)
  await visible('#gameOptions')
  const actual=await loc('#gameOptions [data-option]').evaluateAll(rows=>Object.fromEntries(rows.map(r=>[
    r.dataset.option,[...r.querySelectorAll('button[aria-pressed=true]')].map(e=>Number(e.dataset.value))
  ])))
  for(const [name,value] of Object.entries(expected))assert.deepEqual(actual[name],[value],'Session setting '+name)
}
async function select(values){
  for(const [name,value] of Object.entries(values)){
    const s='#gameOptions [data-option="'+name+'"] button[data-value="'+value+'"]'
    await tap(s)
    assert.equal(await loc(s).getAttribute('aria-pressed'),'true')
  }
}
async function status(title){
  return page.evaluate(title=>{
    const selector=title?'#titleMenu #menuMessage':'#pause #optionsWarning'
    const el=document.querySelector(selector)
    if(!el)return {exists:false,visible:false,text:''}
    const b=el.getBoundingClientRect(),style=getComputedStyle(el)
    const visible=b.width>0&&b.height>0&&style.visibility==='visible'&&+style.opacity>0
    const hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)
    const unobstructed=el.contains(hit)||(style.pointerEvents==='none'&&el.parentElement===hit)
    const onscreen=b.x>=-.5&&b.y>=-.5&&b.right<=innerWidth+.5&&b.bottom<=innerHeight+.5
    const unclipped=el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1
    return {exists:true,hidden:el.hidden,role:el.getAttribute('role'),text:el.textContent.trim(),visible,onscreen,unobstructed,unclipped}
  },title)
}
// Collect every missing warning before failing, so one bad shortcut cannot mask the other.
async function exercise(label,selector,expected,afterSuccess,title=false){
  const previous=await status(title),stored=await read()
  const row={label,selector,previous,stored}
  report.rows.push(row)
  const check=(ok,message)=>{if(!ok)report.failedChecks.push(label+': '+message)}
  check(!(previous.visible&&previous.text.includes(warning)),'stale warning before action')
  row.denial=await denyWhileTapping(selector)
  check(row.denial.attempts===1&&row.denial.other===0,'expected exactly one rejected options write')
  if(selector==='#applyOptions')await hidden('#gameOptions')
  const denied=row.denied=await status(title)
  check(denied.exists&&denied.role==='status','missing status region in active menu')
  check(denied.visible&&denied.onscreen&&denied.unclipped&&denied.unobstructed,'missing, hidden or obstructed warning')
  check(denied.text===(title&&previous.text?previous.text+' ':'')+warning,'wrong warning text')
  if(!title){
    row.quickLabels=await page.evaluate(()=>['#time span','#weather span'].map(s=>document.querySelector(s).textContent))
    check(row.quickLabels[0]===(expected.time>18?'入夜':'日間')&&row.quickLabels[1]===(expected.rain?'下雨':'晴天'),
      'quick labels did not reflect the current session')
  }
  if(title){
    row.priorSaveWarning=previous.text||null
    if(previous.text)check(denied.text.startsWith(previous.text)&&denied.text.endsWith(warning),'overwrote the existing save warning')
  }
  assert.equal(await read(),stored,'Rejected write reached persistent storage')
  await shot(label+'-denied')
  // The dialog derives these values from current game options, not localStorage.
  await dialog(title?'#openSettings':'#pauseOptions',expected)
  if(selector!=='#applyOptions'){
    await tap('#cancelOptions')
    await hidden('#gameOptions')
  }
  // A real second press uses the native setter. Check on the same menu, without
  // a navigation that might merely clear the warning by discarding the document.
  await tap(selector)
  if(selector==='#applyOptions')await hidden('#gameOptions')
  await frames()
  const recovered=row.recovered=await status(title)
  row.persisted=JSON.parse(await read())
  assert.deepEqual(row.persisted,afterSuccess,label+' recovery write')
  if(title)check(recovered.text===previous.text,'saved title options left or erased a warning')
  else check(recovered.hidden&&!recovered.visible&&!recovered.text,'pause warning did not clear after success')
  await shot(label+'-restored')
}
async function quickCommit(selector,expected){
  // Recovery toggles back to the old value. A third tap proves the shortcut
  // really persists a changed value when storage is available again.
  const before=await read()
  await tap(selector)
  await frames()
  const raw=await read()
  assert.notEqual(raw,before,selector+' did not write the changed setting')
  assert.deepEqual(JSON.parse(raw),expected,selector+' changed the wrong settings')
  assert.ok(!(await status(false)).visible,selector+' left a stale warning')
  await dialog('#pauseOptions',expected)
  await tap('#cancelOptions')
  await hidden('#gameOptions')
  report.rows.at(-1).changedAfterRecovery=JSON.parse(raw)
}
async function street(expected,after=0){
  await page.waitForFunction(({time,rain,after})=>{
    const d=JSON.parse(document.querySelector('#diagnostics').textContent||'{}')
    return d.mode==='street'&&d.frame>after+8&&d.service?.stop==='ccm'&&d.service.save==='saved'&&
      d.wet===rain&&d.clock>=time&&d.clock<time+1&&d.triangles>0
  },{...expected,after},{timeout:30000})
  return page.evaluate(()=>{
    const {frame,wet,clock,triangles,service}=JSON.parse(document.querySelector('#diagnostics').textContent)
    return {frame,wet,clock,triangles,stop:service.stop,save:service.save}
  })
}
try{
  browser=ENGINE==='chromium'?await chromium.launch({channel:'chromium'}):await webkit.launch()
  report.version=browser.version()
  const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width,height},deviceScaleFactor:dpr})
  page=await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror',e=>report.errors.push(e.message.slice(0,300)))
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,300))})
  page.on('response',r=>{if(r.status()>=400)report.errors.push([new URL(r.url()).pathname,r.status()])})
  const nav=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
  assert.equal(nav.status(),200)
  assert.equal(sha(await nav.body()),files['index.html'])
  await visible('#titleMenu[aria-busy=false] #newGame:enabled')
  assert.equal(page.url(),url)
  assert.equal(await read(),null)
  await dialog('#openSettings',defaults)
  await select(night)
  await exercise('title','#applyOptions',night,night,true)
  await tap('#newGame')
  await visible('#journeySelect')
  await tap('#districts button[data-region="1"]')
  await tap('#startingStops button[data-walk="ccm"]')
  assert.equal(await loc('#startName').textContent(),'澳門文化中心')
  await tap('#startJourney')
  await loc('body[data-ready=yes][data-offline=ready]').waitFor({timeout:100000})
  await hidden('#loading')
  await visible('#world')
  report.first=await street(night)
  assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller?.scriptURL),local.url+'sw.js')
  await tap('#menu')
  await visible('#pause')
  const dryNight={...night,rain:0},dryDay={...dryNight,time:11}
  await exercise('weather','#weather',dryNight,night)
  await quickCommit('#weather',dryNight)
  await exercise('time','#time',dryDay,dryNight)
  await quickCommit('#time',dryDay)
  await dialog('#pauseOptions',dryDay)
  await select(evening)
  await exercise('pause-options','#applyOptions',evening,evening)
  await tap('#resume')
  await hidden('#pause')
  report.resumed=await street(evening,report.first.frame)
  await tap('#menu')
  await visible('#returnTitle')
  await Promise.all([
    page.waitForEvent('framenavigated',{predicate:f=>f===page.mainFrame(),timeout:45000}),
    tap('#returnTitle')
  ])
  await page.waitForLoadState('domcontentloaded')
  await visible('#titleMenu[aria-busy=false] #continueGame:enabled')
  assert.equal(page.url(),url)
  assert.equal(await loc('#continueName').textContent(),'澳門文化中心')
  assert.equal((await status(true)).text,'')
  assert.deepEqual(JSON.parse(await read()),evening)
  await dialog('#openSettings',evening)
  await shot('persisted-after-reload')
  await tap('#cancelOptions')
  await hidden('#gameOptions')
  assert.equal(report.rows.length,4)
  assert.equal(Object.keys(report.screens).length,9)
  for(const [label,digest] of Object.entries(report.screens))assert.equal(sha(await readFile(join(out,label+'.png'))),digest)
  assert.deepEqual(report.errors,[])
  assert.deepEqual(report.failedChecks,[])
  report.complete=true
}catch(e){
  report.failure=String(e.stack||e)
  if(page&&!page.isClosed())await shot('failure').catch(error=>{report.screenshotError=String(error)})
  console.error(report.failure)
  process.exitCode=1
}finally{
  await browser?.close()
  await local.close()
  report.finished=new Date().toISOString()
  await save()
  console.log(JSON.stringify({engine:ENGINE,build,complete:report.complete,checks:report.rows.length,
    failedChecks:report.failedChecks,screens:Object.keys(report.screens).length,report:sha(await readFile(join(out,'report.json')))}))
}
