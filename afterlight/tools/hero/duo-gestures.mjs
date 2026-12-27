// Street controls on the ten CSS viewports in https://webkit.org/blog/18486/.
// See design/duo-gestures.md. Reads public diagnostics and WebGL state only.
import {enterGame} from './enter-game.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'

const release=process.env.RELEASE??'dist',label=process.argv[2]??'duo'
const engine=process.env.ENGINE??'chromium',multi=engine==='chromium'
assert.match(label,/^[a-z0-9-]+$/)
assert.ok(['chromium','webkit'].includes(engine))
const site=process.env.SITE
assert.ok(!site||['https://penny323mo.github.io/GTAMO-play/','https://gtamo.vercel.app/'].includes(site))
const sha=data=>createHash('sha256').update(data).digest('hex')
const {build,files}=JSON.parse(await readFile(join(release,'version.json')))
assert.match(build,/^[0-9a-f]{20}$/)
assert.ok(Object.keys(files).length)
for(const [name,digest] of Object.entries(files)){
  assert.match(name,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.equal(sha(await readFile(join(release,name))),digest,name)
}
const folder=join('evidence','hero',label,'duo-'+engine)
await mkdir(join(folder,'..'),{recursive:true})
await mkdir(folder)
const sizes={}
for(const [key,width,svh,lvh] of [['op',382,580,618],['ol',594,368,406],['ip',669,867,902],['il',951,585,620],['split',385,571,609]]){
  sizes[key+'S']={width,height:svh}
  sizes[key+'L']={width,height:lvh}
}
// Isolate each pair to stay on the same clear stretch of pavement. The 3px
// split -> outer change matters even though both windows are portrait.
const pairs=[
  ['opS','ilS'],['ilS','splitS'],['splitS','ipS'],['ipS','olS'],['olS','opL'],
  ['opL','ipL'],['ipL','ilL'],['ilL','splitL'],['splitL','olL'],['olL','opS'],['splitL','opL']
]
for(const id of Object.keys(sizes))pairs.push([id,id.slice(0,-1)+(id.endsWith('S')?'L':'S')])
const only=process.env.CASE
const tests=pairs.map(([a,b])=>[a+'-'+b,a,()=>multi?change(a,b):single(a,b)])
if(multi)for(const kind of ['cancel','freeze','history'])tests.push([kind,'opS',()=>lifecycle(kind)])
const selected=tests.filter(([name],i)=>!only||name===only||
  (only==='gestures'&&i<pairs.length)||(only==='lifecycle'&&i>=pairs.length))
assert.ok(selected.length,'unknown CASE')
const cases=[],errors=[],screens={}
const report={build,probe:sha(await readFile(new URL(import.meta.url))),filesChecked:Object.keys(files).length,engine,site:site||'loopback',renderer:'webgl',
  mobileEmulation:true,physicalDevice:false,gestures:multi?'CDP multi-touch':'Playwright single tap',
  scope:only||'full',source:'https://webkit.org/blog/18486/',sizes,cases,screens,errors,complete:false}
const local=site?null:await host(release,'/GTAMO-play/'),url=site||local.url
let browser,page,cdp,row,native
const check=(ok,msg)=>{if(!ok)row.failures.push(msg)}
const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
const save=()=>writeFile(join(folder,'report.json'),JSON.stringify(report,null,2)+'\n')
async function shot(id){
  screens[id]=sha(await page.screenshot({path:join(folder,id+'.png')}))
}
const inspect=(fn,arg)=>native?native.evaluate(fn,arg):page.evaluate(fn,arg)
async function until(fn,arg,timeout){
  if(!native)return page.waitForFunction(fn,arg,{timeout})
  const end=Date.now()+timeout
  while(Date.now()<end){
    if(await native.evaluate(fn,arg))return
    await new Promise(done=>setTimeout(done,25))
  }
  throw Error('native page did not reach expected state')
}
async function state(){
  return inspect(()=>{
    const {frame,mode,action,x,y,z,yaw,speed,backend}=JSON.parse(document.querySelector('#diagnostics').textContent)
    return {frame,mode,action,x,y,z,yaw,speed,backend,pressed:document.querySelectorAll('#touch .pressed').length,
      stick:document.querySelector('#stick').style.transform}
  })
}
async function wait(frames=0,action=null,baseline=0){
  await until(([n,a])=>{
    const d=JSON.parse(document.querySelector('#diagnostics').textContent)
    return d.frame>=n&&d.mode==='street'&&(!a||d.action===a)&&
      (a!=='idle'||d.speed<.01)&&(a!=='run'||d.speed>4)
  },[baseline+frames,action],5500)
  return state()
}
async function idle(){
  const a=await wait(0,'idle'),b=await wait(8,null,a.frame)
  check(b.action==='idle'&&b.speed<.01&&distance(a,b)<.01&&b.yaw===a.yaw,'residual movement after release')
  check(b.pressed===0&&b.stick==='','residual pressed control after release')
  return b
}
async function projection(id){
  const {width:w,height:h}=sizes[id]
  const p=await inspect(()=>{
    const canvas=document.querySelector('#world'),gl=canvas.getContext('webgl2'),box=canvas.getBoundingClientRect()
    const program=gl.getParameter(gl.CURRENT_PROGRAM)
    const m=gl.getUniform(program,gl.getUniformLocation(program,'projectionMatrix'))
    return {inner:[innerWidth,innerHeight],css:[box.x,box.y,box.width,box.height],
      buffer:[canvas.width,canvas.height],viewport:[...gl.getParameter(gl.VIEWPORT)],
      projection:[m[0],m[5],m[8],m[9],m[11]],relativeError:Math.abs(m[5]/m[0]/(box.width/box.height)-1)}
  })
  row.projections[id]=p
  assert.deepEqual(p.inner,[w,h])
  assert.deepEqual(p.css,[0,0,w,h])
  assert.deepEqual(p.buffer,[w,h])
  assert.deepEqual(p.viewport,[0,0,w,h])
  assert.equal(p.projection[4],-1)
  check(p.relativeError<.00001,'stretched camera projection at '+id)
}
async function boot(id){
  await page.setViewportSize(sizes[id])
  const response=await page.goto(url+'?diagnostics=1&renderer=webgl',{waitUntil:'domcontentloaded'})
  assert.equal(response.status(),200)
  assert.equal(new URL(page.url()).origin,new URL(url).origin)
  await enterGame(page)
  await page.waitForSelector('body[data-ready=yes]',{timeout:90000})
  await pinBuild(id)
}
async function pinBuild(id){
  const pin=await inspect(async()=>await (await fetch('./version.json',{cache:'no-store'})).json())
  assert.equal(pin.build,build)
  assert.deepEqual(pin.files,files)
  row.start=await wait(6,'idle')
  assert.equal(row.start.backend,'WebGL2')
  await projection(id)
  row.events.length=0
}
// A fresh document needs its own observers after back navigation. The
// history probe uses a private session key only in its ephemeral context.
function observe(){
    if(!new URL(location.href).searchParams.has('diagnostics'))return
    for(const type of ['pointerdown','pointerup','pointercancel','pointermove','lostpointercapture','touchstart',
      'touchend','touchcancel','touchmove','resize','orientationchange','visibilitychange','freeze','resume',
      'pagehide','pageshow','blur','focus']){
      addEventListener(type,e=>{
        if((type==='blur'||type==='focus')&&e.target!==window)return
        const event={type,trusted:e.isTrusted,time:Math.round(performance.now()),
          frame:Number(document.querySelector('#diagnostics')?.dataset.frame),
          target:e.target?.id||e.target?.closest?.('button')?.dataset.key,ptr:e.pointerId,
          ids:e.touches?[...e.touches].map(t=>t.identifier):undefined,
          hidden:document.hidden,persisted:e.persisted}
        if((type==='pagehide'||type==='pageshow')&&sessionStorage.getItem('duo.history')){
          const log=JSON.parse(sessionStorage.getItem('duo.history'))
          sessionStorage.setItem('duo.history',JSON.stringify([...log,event]))
        }
        console.debug('duo-observe '+JSON.stringify(event))
      },{passive:true,capture:true})
    }
}
const input=(type,touchPoints)=>(native??cdp).send('Input.dispatchTouchEvent',{type,touchPoints})
const count=type=>row.events.filter(e=>e.type===type&&e.trusted).length
async function hold(sign,held=[]){
  const trio=await inspect(first=>['#pad','button.run','#world'].map((s,i)=>{
    const t=document.querySelector(s),b=t.getBoundingClientRect()
    const x=b.x+b.width*(i===2?.64:.5),y=b.y+b.height*(i===2?.43:.5)
    if(!t.contains(document.elementFromPoint(x,y)))throw Error('control unreachable '+s)
    return {x,y,id:first+i}
  }),held.length?21:11)
  const a=await state(),all=[...held,...trio],n=count('pointerdown')
  await input('touchStart',all)
  trio[0].y-=43
  trio[2].x+=24*sign
  await input('touchMove',all)
  const b=await wait(6,'run',a.frame)
  const touch=row.events.findLast(e=>e.type==='touchstart'&&e.trusted)
  assert.deepEqual(touch?.ids,all.map(p=>p.id))
  assert.equal(count('pointerdown')-n,3)
  check(b.stick!==''&&b.pressed===1,'three fingers did not set controls')
  check(Math.abs(b.yaw-a.yaw+.144*sign)<.001,'camera drag did not turn at expected rate')
  check(distance(a,b)>.04,'run command did not move avatar')
  return trio
}
async function end(trio){
  await input('touchEnd',[trio[1]])
  row.walk=await wait(2,'walk',(await state()).frame)
  check(row.walk.stick!==''&&row.walk.pressed===0,'lifting run also cleared movement')
  await input('touchEnd',[])
  row.rest=await idle()
  assert.deepEqual(row.events.findLast(e=>e.type==='touchend'&&e.trusted)?.ids,[])
}
async function change(from,to){
  const holdBar=sizes[from].width===sizes[to].width
  const trio=await hold(1)
  if(!screens[from+'-run'])await shot(from+'-run')
  const a=row.before=await state(),r=count('resize')
  await page.setViewportSize(sizes[to])
  const b=row.after=await wait(8,null,a.frame)
  check(count('resize')>r,'no trusted resize')
  check(a.yaw===b.yaw&&Math.abs(b.y-a.y)<.05&&distance(a,b)<2,'position or yaw discontinuity')
  await projection(to)
  const moves=count('pointermove')
  trio[0].x+=14
  trio[2].x+=19
  await input('touchMove',trio)
  const c=row.moved=await wait(12,null,b.frame)
  check(count('pointermove')>=moves+2,'old pointer events did not arrive')
  if(holdBar){
    check(b.action==='run'&&b.pressed===1&&b.stick!=='','toolbar interrupted a held gesture')
    check(c.action==='run'&&c.pressed===1&&distance(b,c)>.05,'toolbar interrupted movement')
    check(Math.abs(c.yaw-b.yaw+.114)<.001,'toolbar interrupted look')
    const [dx,dy]=(c.stick.match(/-?[\d.]+/g)??[]).map(Number)
    check(dx>0&&dy<0&&Math.abs(dx/-dy-14/43)<.001,'toolbar changed movement direction')
    await end(trio)
    return
  }
  check(b.action==='idle'&&b.speed<.01&&b.pressed===0&&b.stick==='','stale controls after screen change')
  check(c.action==='idle'&&c.speed<.01&&distance(b,c)<.01&&c.pressed===0&&c.stick===''&&c.yaw===a.yaw,
    'old touch IDs reactivated a control')
  const cleared=!c.pressed&&!c.stick
  if(!cleared){
    await shot(row.name+'-stale')
    await input('touchCancel',[])
  }
  const rest=row.braked=await idle()
  check(distance(a,rest)<1.5&&rest.yaw===a.yaw,'stale movement or camera turn during braking')
  // Fresh fingers arrive before OS releases the old ones. A delayed pointerup
  // for an abandoned run button must not release the new press.
  const fresh=await hold(-1,cleared?trio:[])
  if(cleared){
    const moving=await state()
    await input('touchEnd',trio)
    const stable=row.afterOldEnd=await wait(7,null,moving.frame)
    check(stable.action==='run'&&stable.pressed===1&&stable.stick!==''&&moving.yaw===stable.yaw,
      'delayed old finger release cancelled fresh input')
    assert.deepEqual(row.events.findLast(e=>e.type==='touchend'&&e.trusted)?.ids,[21,22,23])
  }
  await end(fresh)
}
async function single(from,to){
  const jump=async()=>{
    const n=count('touchstart')
    await page.locator('button.jump').tap()
    await page.waitForFunction(y=>{
      const d=JSON.parse(document.querySelector('#diagnostics').textContent)
      return d.action==='jump'&&d.y>y+.18
    },row.start.y,{timeout:4000})
    const e=row.events.findLast(e=>e.type==='touchstart'&&e.trusted)
    assert.equal(e?.target,'Space')
    assert.equal(e.ids.length,1)
    assert.equal(count('touchstart'),n+1)
    return state()
  }
  row.before=await jump()
  const n=count('resize')
  await page.setViewportSize(sizes[to])
  row.after=await wait(6,null,row.before.frame)
  check(count('resize')>n,'no trusted resize')
  await projection(to)
  if(!screens[to+'-street'])await shot(to+'-street')
  row.landed=await idle()
  row.rearmed=await jump()
  row.rest=await idle()
  for(const p of [row.before,row.after,row.landed,row.rearmed,row.rest]){
    check(distance(row.start,p)<.01&&row.start.yaw===p.yaw,'uncommanded displacement or rotation')
  }
  check(Math.abs(row.start.y-row.rest.y)<.01,'incorrect ground height after resuming')
}
// Playwright keeps its own pages visible even when another tab is selected.
// Only the suspension test uses a temporary native context on the same
// Playwright browser pipe. It needs a real foreground tab to hide the game.
async function nativeLifecycle(fn){
  await page.goto('about:blank')
  const root=await browser.newBrowserCDPSession()
  const {browserContextId}=await root.send('Target.createBrowserContext',{disposeOnDetach:true})
  try{
    const open=()=>root.send('Target.createTarget',{browserContextId,url:'about:blank'})
    const {targetId}=await open()
    const {sessionId}=await root.send('Target.attachToTarget',{targetId,flatten:false})
    let sequence=0
    const pending=new Map()
    root.on('Target.receivedMessageFromTarget',event=>{
      if(event.sessionId!==sessionId)return
      const data=JSON.parse(event.message)
      if(data.id)return pending.get(data.id)?.(data)
      const p=data.params
      if(data.method==='Runtime.consoleAPICalled'){
        const text=p.args[0]?.value
        if(p.type==='error')errors.push('native console error')
        if(p.type==='debug'&&typeof text==='string'&&text.startsWith('duo-observe ')){
          row.events.push(JSON.parse(text.slice(12)))
        }
      }
      if(data.method==='Runtime.exceptionThrown')errors.push(p.exceptionDetails.text)
      if(data.method==='Network.responseReceived'&&p.response.status>=400){
        errors.push([new URL(p.response.url).pathname,p.response.status])
      }
    })
    const send=(method,params={})=>new Promise((resolve,reject)=>{
      const id=++sequence
      const timeout=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method))},12000)
      pending.set(id,m=>{
        clearTimeout(timeout)
        pending.delete(id)
        if(m.error)reject(Error(m.error.message))
        else resolve(m.result)
      })
      root.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id,method,params})})
        .catch(e=>{clearTimeout(timeout);pending.delete(id);reject(e)})
    })
    const evaluate=async(fn,arg)=>{
      const expression='('+fn.toString()+')('+JSON.stringify(arg)+')'
      const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
      if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||'CDP evaluation error')
      return result.result.value
    }
    const suspend=async()=>{
      const peer=await open()
      await root.send('Target.activateTarget',{targetId:peer.targetId})
      await until(()=>document.hidden,null,3000)
      await send('Page.setWebLifecycleState',{state:'frozen'})
      const limit=Date.now()+3500
      while(!count('freeze')&&Date.now()<limit)await new Promise(done=>setTimeout(done,20))
      await send('Page.setWebLifecycleState',{state:'active'})
      await root.send('Target.activateTarget',{targetId})
      await root.send('Target.closeTarget',{targetId:peer.targetId})
      await until(()=>!document.hidden,null,3000)
    }
    native={evaluate,suspend,send}
    for(const domain of ['Page','Runtime','Network'])await send(domain+'.enable')
    await send('Emulation.setDeviceMetricsOverride',{...sizes.opS,deviceScaleFactor:1,mobile:true})
    await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:10})
    await send('Page.addScriptToEvaluateOnNewDocument',{source:'('+observe.toString()+')()'})
    await send('Page.navigate',{url:url+'?diagnostics=1&renderer=webgl'})
    // This CDP target has no Playwright Page and uses its own empty profile.
    // Tap the same two visible controls as New Game on a fresh installation.
    for(const selector of ['#titleMenu[aria-busy="false"] button#newGame','button#startJourney']){
      await until(s=>{
        const button=document.querySelector(s)
        if(!button||button.matches(':disabled,[aria-disabled="true"]')||button.closest('[hidden],[aria-busy="true"]'))return false
        const r=button.getBoundingClientRect()
        return r.width>0&&r.height>0&&button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
      },selector,30000)
      const point=await evaluate(s=>{
        const r=document.querySelector(s).getBoundingClientRect()
        return {x:r.x+r.width/2,y:r.y+r.height/2,id:25}
      },selector)
      await input('touchStart',[point])
      await input('touchEnd',[])
    }
    await until(()=>document.body?.dataset.ready==='yes',null,90000)
    assert.equal(await evaluate(()=>location.origin),new URL(url).origin)
    await pinBuild('opS')
    await fn()
    await projection('opS')
    const png=Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64')
    await writeFile(join(folder,'resumed.png'),png)
    screens.resumed=sha(png)
  }finally{
    native=null
    await root.send('Target.disposeBrowserContext',{browserContextId})
    await root.detach()
  }
}
async function lifecycle(kind){
  const trio=await hold(1)
  const a=row.before=await state()
  if(kind==='cancel'){
    await input('touchCancel',[])
    row.rest=await idle()
    check(count('pointercancel')===3&&count('touchcancel')>0,'no trusted cancellation')
  }else if(kind==='freeze'){
    await native.suspend()
    row.suspended=await state()
    check(!row.suspended.pressed&&!row.suspended.stick,'inputs remained pressed while suspended')
    row.paused=await inspect(()=>!document.querySelector('#pause').hidden)
    await input('touchEnd',trio)
    if(row.paused){
      const point=await inspect(()=>{
        const el=document.querySelector('#resume'),r=el.getBoundingClientRect()
        const x=r.x+r.width/2,y=r.y+r.height/2
        if(!el.contains(document.elementFromPoint(x,y)))throw Error('cannot resume game')
        return {x,y,id:25}
      })
      await input('touchStart',[point])
      await input('touchEnd',[])
    }
    const b=row.after=await wait(8,null,a.frame)
    const lifecycle=row.events.filter(e=>e.trusted&&['visibilitychange','freeze','resume'].includes(e.type))
    assert.deepEqual(lifecycle.map(e=>[e.type,e.hidden]),
      [['visibilitychange',true],['freeze',true],['resume',true],['visibilitychange',false]])
    check(!b.pressed&&!b.stick&&b.action==='idle','held inputs survived lifecycle suspension')
    row.rest=await idle()
  }else{
    await page.evaluate(()=>sessionStorage.setItem('duo.history','[]'))
    await page.goto('about:blank')
    await input('touchEnd',[])
    await page.goBack({waitUntil:'commit',timeout:15000})
    // BFCache restores the running game. A fresh document opens at the menu.
    if(!await page.locator('body[data-ready=yes]').count())await enterGame(page)
    await page.waitForSelector('body[data-ready=yes]',{timeout:90000})
    row.rest=await idle()
    row.navigation=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('duo.history')||'[]'))
    assert.deepEqual(row.navigation.filter(e=>e.trusted).map(e=>e.type),['pagehide','pageshow'])
    row.fromBFCache=row.navigation[1].persisted
    await projection('opS')
  }
  if(kind!=='history')check(distance(a,row.rest)<1.5&&a.yaw===row.rest.yaw,'continued travel after interruption')
  row.recovered=await state()
  await hold(-1)
  await input('touchCancel',[])
  row.end=await idle()
  check(distance(row.recovered,row.end)>.04,'controls did not recover')
}
async function run(name,from,fn){
  row={name,failures:[],projections:{},events:[]}
  cases.push(row)
  try{
    if(name==='freeze')await nativeLifecycle(fn)
    else{await boot(from);await fn()}
  }catch(e){
    row.failures.push(String(e).split('Browser logs:')[0].slice(0,420))
    if(name!=='freeze')await shot(name+'-error').catch(()=>{})
    if(cdp)await input('touchCancel',[]).catch(()=>{})
  }
  console.log(row.failures.length?'FAIL':'ok',name,...row.failures)
  await save()
}
try{
  browser=multi?await chromium.launch({channel:'chromium',ignoreDefaultArgs:['--disable-back-forward-cache']}):await webkit.launch()
  report.browser=browser.version()
  page=await browser.newPage({viewport:sizes.opS,deviceScaleFactor:1,hasTouch:true,isMobile:true})
  await page.addInitScript(observe)
  page.on('pageerror',e=>errors.push(String(e).slice(0,165)))
  page.on('crash',()=>errors.push('page crash'))
  page.on('console',m=>{
    if(m.type()==='error')errors.push(m.text().slice(0,160))
    if(!multi&&m.type()==='debug'&&m.text().startsWith('duo-observe '))row.events.push(JSON.parse(m.text().slice(12)))
  })
  page.on('response',r=>{if(r.status()>=400)errors.push([new URL(r.url()).pathname,r.status()])})
  if(multi){
    cdp=await page.context().newCDPSession(page)
    // A pagehide console message can outlive its execution context. Capture
    // the value on the protocol event before the old document is discarded.
    cdp.on('Runtime.consoleAPICalled',e=>{
      const text=e.args[0]?.value
      if(e.type==='debug'&&typeof text==='string'&&text.startsWith('duo-observe ')){
        row.events.push(JSON.parse(text.slice(12)))
      }
    })
    await cdp.send('Runtime.enable')
    await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:10})
  }
  for(const args of selected)await run(...args)
  report.passed=cases.filter(c=>!c.failures.length).length
  report.expected=selected.length
  report.selectedComplete=report.passed===report.expected&&!errors.length
  report.complete=!only&&report.selectedComplete
  console.log(build,engine,report.passed+'/'+report.expected,'browser errors',errors.length)
  if(!report.selectedComplete)process.exitCode=1
}finally{
  await save()
  await browser?.close()
  await local?.close()
}
