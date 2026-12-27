// RELEASE=dist ENGINE=chromium node tools/hero/touch-pairs.mjs current
// Use WebKit for single-finger taps and resize coverage only. Neither is iPhone hardware.
import {enterGame} from './enter-game.mjs'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'

const release=process.env.RELEASE||'dist',label=process.argv[2]||'current'
assert.match(label,/^[a-z0-9-]+$/)
const engine=process.env.ENGINE||'chromium'
assert.ok(['chromium','webkit'].includes(engine))
const multi=engine==='chromium'
const dir='evidence/hero/'+label+'/touch-'+engine
await mkdir(dir,{recursive:true})
const {build,files}=JSON.parse(await readFile(join(release,'version.json')))
for(const [name,digest] of Object.entries(files)){
  assert.match(name,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.equal(createHash('sha256').update(await readFile(join(release,name))).digest('hex'),digest,name)
}
const portrait={width:390,height:844},landscape={width:844,height:390}
const rounds=[['portrait',portrait,landscape],['landscape',landscape,portrait]]
const errors=[],steps=[]
const report={build,engine,physicalDevice:false,orientation:'mobile viewport resize',renderer:'WebGL2',
  multiTouch:multi?'Chromium CDP Input.dispatchTouchEvent':'unsupported in Playwright WebKit; tap and resize only',
  steps,errors}
function record(name,result){
  steps.push({name,...result})
  console.log(name,JSON.stringify(result))
}
const origin=await host(release)
const browser=await (multi?chromium:webkit).launch(multi?{channel:'chromium'}:{})
const page=await browser.newPage({viewport:portrait,isMobile:true,hasTouch:true,deviceScaleFactor:1})
const cdp=multi?await page.context().newCDPSession(page):null
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
const tap=selector=>page.locator(selector).tap({timeout:7000})
const read=()=>page.evaluate(()=>JSON.parse(document.querySelector('#diagnostics').textContent))
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
async function wait(mode,action=null,after=0){
  return page.waitForFunction(({mode,action,after})=>{
    const d=JSON.parse(document.querySelector('#diagnostics').textContent||'{}')
    return d.mode===mode&&(!action||d.action===action)&&d.frame>after
  },{mode,action,after},{timeout:20000})
}
async function idle(){
  await wait('street','idle')
  const start=await read()
  await wait('street',null,start.frame+8)
  const end=await read()
  assert.equal(end.action,'idle')
  assert.ok(end.speed<.01&&distance(start,end)<.01,'movement after release')
  assert.equal(end.yaw,start.yaw)
  assert.deepEqual(await page.evaluate(()=>[document.querySelector('#stick').style.transform,
    document.querySelectorAll('#touch .pressed').length,window.touchLog.at(-1)?.ids]),['',0,[]])
  return end
}
// Read the actual shader state after rendering. CSS and framebuffer agreement
// alone cannot rule out a stale PerspectiveCamera matrix after a rotation.
async function projection(name,size,mode){
  await wait(mode,null,(await read()).frame+3)
  const state=await read()
  assert.equal(state.people,1)
  assert.equal(state.joints,52)
  assert.equal(state.visibleCuts,1)
  assert.equal(state.backend,'WebGL2')
  const out=await page.evaluate(()=>{
    const canvas=document.querySelector('#world'),gl=canvas.getContext('webgl2')
    const program=gl.getParameter(gl.CURRENT_PROGRAM)
    const m=gl.getUniform(program,gl.getUniformLocation(program,'projectionMatrix'))
    const box=canvas.getBoundingClientRect(),pane=document.querySelector('#previewArea').getBoundingClientRect()
    const w=box.width,h=box.height
    return {css:[box.x,box.y,w,h],buffer:[canvas.width,canvas.height],
      viewport:Array.from(gl.getParameter(gl.VIEWPORT)),projection:[m[0],m[5],m[8],m[9],m[11]],
      aspect:m[5]/m[0],relativeError:Math.abs(m[5]/m[0]/(w/h)-1),
      centre:[w*(1-m[8])/2,h*(1+m[9])/2],
      target:pane.width?[pane.x+pane.width/2,pane.y+pane.height/2]:[w/2,h/2]}
  })
  record(name,out)
  const {width:w,height:h}=size
  assert.deepEqual(out.css,[0,0,w,h])
  assert.deepEqual(out.buffer,[w,h])
  assert.deepEqual(out.viewport,[0,0,w,h])
  assert.equal(out.projection[4],-1)
  assert.ok(out.relativeError<.00001,'projection aspect drift')
  assert.ok(out.centre.every((v,i)=>Math.abs(v-out.target[i])<1),'camera aimed outside preview centre')
  await page.screenshot({path:dir+'/'+name+'.png'})
}
async function rotation(name,size,mode){
  const before=await read()
  await page.setViewportSize(size)
  await projection(name,size,mode)
  const after=await read()
  assert.deepEqual(after.look,before.look)
  if(mode==='street'){
    assert.ok(distance(before,after)<.01)
    assert.equal(before.yaw,after.yaw)
  }else assert.equal(before.angle,after.angle)
}
async function controls(){
  return page.evaluate(()=>{
    const points=['#pad','button.run','#world','button.jump'].map((selector,index)=>{
      const target=document.querySelector(selector),box=target.getBoundingClientRect()
      const x=box.x+box.width/2,y=box.y+box.height/2
      if(!box.width||!box.height||box.x<0||box.y<0||box.right>innerWidth||box.bottom>innerHeight||
        !target.contains(document.elementFromPoint(x,y)))throw Error('unreachable '+selector)
      return {x,y,id:index+11}
    })
    window.touchLog.length=0
    return points
  })
}
const events=()=>page.evaluate(()=>window.touchLog)
async function contact(type,points){
  await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points})
}
async function jump(name,where){
  await wait('street','jump')
  await page.waitForFunction(y=>{
    const s=JSON.parse(document.querySelector('#diagnostics').textContent)
    return s.action==='jump'&&s.y-y>.22
  },where.y,{timeout:5000})
  const air=await read()
  const log=await events()
  const start=log.findLast(e=>e.type==='touchstart')
  assert.equal(start.target,'Space')
  assert.equal(start.ids.length,multi?4:1)
  if(multi)assert.deepEqual(start.ids,[11,12,13,14])
  record(name+'-jump',{rise:air.y-where.y,ids:start.ids})
}
async function gesture(name){
  const points=await controls(),from=await read()
  assert.equal(from.action,'idle')
  if(!multi){
    await tap('button.jump')
    await jump(name,from)
    const rest=await idle()
    assert.ok(distance(from,rest)<.01)
    assert.equal(rest.yaw,from.yaw)
  }else{
    const [pad,run,view,leap]=points,trio=[pad,run,view]
    await contact('touchStart',trio)
    pad.y-=44
    await contact('touchMove',trio)
    await wait('street','run')
    const start=await read()
    assert.equal(start.yaw,from.yaw)
    view.x+=25
    await contact('touchMove',trio)
    await page.waitForFunction(s=>{
      const d=JSON.parse(document.querySelector('#diagnostics').textContent)
      return d.action==='run'&&Math.abs(d.yaw-s.yaw)>.1&&Math.hypot(d.x-s.x,d.z-s.z)>=4
    },start,{timeout:12000})
    const moved=await read()
    assert.equal(moved.action,'run')
    assert.ok(distance(start,moved)>=4)
    assert.ok(Math.abs(moved.yaw-start.yaw+.15)<.001)
    const log=await events()
    assert.deepEqual(log.filter(e=>e.type==='touchstart').map(e=>e.target),['pad','ShiftLeft','world'])
    assert.deepEqual(log.at(-1).ids,[11,12,13])
    record(name+'-run',{distance:distance(start,moved),yawDelta:moved.yaw-start.yaw,speed:moved.speed,ids:log.at(-1).ids})
    await page.screenshot({path:dir+'/'+name+'-run.png'})
    const ground=await read()
    await contact('touchStart',points)
    await jump(name,ground)
    await contact('touchEnd',[leap])
    assert.deepEqual((await events()).at(-1).ids,[11,12,13])
    await wait('street','run')
    await contact('touchEnd',[run])
    assert.deepEqual((await events()).at(-1).ids,[11,13])
    await wait('street','walk')
    const walk=await read()
    assert.ok(walk.speed<=3&&walk.speed>.1)
    view.x-=25
    await contact('touchMove',[pad,view])
    await contact('touchEnd',[])
    const rest=await idle()
    assert.ok(Math.abs(rest.yaw-from.yaw)<.001,'camera did not respond after jump and run release')
    record(name+'-release',{speed:rest.speed,walkSpeed:walk.speed,yaw:rest.yaw})
    await contact('touchStart',trio)
    await wait('street','run')
    await contact('touchCancel',[])
    const cancelled=await idle()
    assert.equal((await events()).at(-1).type,'touchcancel')
    await contact('touchStart',[view])
    view.x-=20
    await contact('touchMove',[view])
    await contact('touchEnd',[])
    await wait('street','idle',cancelled.frame+2)
    const rearmed=await idle()
    assert.ok(distance(cancelled,rearmed)<.01)
    assert.ok(Math.abs(rearmed.yaw-cancelled.yaw-.12)<.001,'camera stuck after cancellation')
    record(name+'-cancel',{speed:cancelled.speed,rearmedYaw:rearmed.yaw-cancelled.yaw})
  }
  const log=await events()
  assert.ok(log.length&&log.every(e=>e.trusted),'untrusted touch input')
  report[name+'Events']=log
}
try{
  if(cdp)await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
  await page.goto(origin.url+'?diagnostics=1&renderer=webgl')
  await enterGame(page)
  await page.locator('body[data-ready=yes]').waitFor({timeout:60000})
  await wait('street','idle',3)
  assert.equal(await page.evaluate(async()=>(await (await fetch('./version.json')).json()).build),build)
  await page.evaluate(()=>{
    window.touchLog=[]
    for(const type of ['touchstart','touchmove','touchend','touchcancel']){
      window.addEventListener(type,e=>{
        const el=e.target.closest('[data-key],#pad,#world,button')
        window.touchLog.push({type,trusted:e.isTrusted,target:el?.dataset.key||el?.id,
          ids:Array.from(e.touches,t=>t.identifier)})
      },{capture:true,passive:true})
    }
  })
  for(const [name,size,other] of rounds){
    if(name==='landscape'){
      await tap('#menu');await tap('#homeStreet')
      await wait('street','idle',(await read()).frame+3)
    }
    await projection(name+'-street',size,'street')
    await gesture(name)
    const here=await read()
    await rotation(name+'-street-turned',other,'street')
    await rotation(name+'-street-back',size,'street')
    await tap('#openCreator');await wait('creator','idle',4)
    await projection(name+'-creator',size,'creator')
    await tap('#category-hair')
    const hair=here.look.hair===2?3:2
    await tap('#hair-'+hair)
    await wait('creator',null,(await read()).frame+3)
    assert.equal((await read()).look.hair,hair)
    await rotation(name+'-creator-turned',other,'creator')
    await tap('#creatorSave')
    const back=await idle()
    assert.deepEqual(back.look,{...here.look,hair})
    assert.ok(distance(here,back)<.01)
    assert.equal(here.yaw,back.yaw)
    record(name+'-saved',{hair,positionDelta:distance(here,back),yawDelta:here.yaw-back.yaw})
    await projection(name+'-returned',other,'street')
  }
  assert.deepEqual(errors,[])
  report.complete=true
}catch(error){
  report.failure=String(error)
  report.lastState=await read().catch(()=>null)
  report.lastEvents=await events().catch(()=>null)
  await page.screenshot({path:dir+'/failure.png',timeout:5000}).catch(()=>{})
  throw error
}finally{
  await browser.close()
  await origin.close()
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n')
}
