// RELEASE=dist ENGINE=chromium ROUTE_KIND=candidate node tools/roma/run-route.mjs roma-r1
// A fixture run is always explicitly non-release. One local desktop browser at a time.
import {enterGame} from '../hero/enter-game.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'

const release=process.env.RELEASE||'dist',engine=process.env.ENGINE||'chromium'
const kind=process.env.ROUTE_KIND||'fixture',label=process.argv[2]||'current'
assert.match(label,/^[a-z0-9-]+$/)
assert.ok(['chromium','webkit'].includes(engine))
assert.ok(['fixture','candidate'].includes(kind))
const dir=join('evidence','roma',label,engine)
await mkdir(dir,{recursive:true})
const digest=b=>createHash('sha256').update(b).digest('hex')
const version=await readFile(join(release,'version.json'))
const {build,...manifest}=JSON.parse(version)
const sw=await readFile(join(release,'sw.js'),'utf8')
const files={...manifest.files,'version.json':digest(version)}
const header='const BUILD='+JSON.stringify(build)+',FILES='+JSON.stringify(files)+';\n'
assert.ok(sw.startsWith(header),'worker header differs from the sealed manifest')
assert.equal(digest(JSON.stringify(manifest)+sw.slice(header.length)).slice(0,20),build)
for(const [name,expected] of Object.entries(files)){
  assert.match(name,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.equal(digest(await readFile(join(release,name))),expected,name)
}
const startX=24,startZ=-10.56,forward=Math.PI/2
const viewport={width:960,height:540},angle=v=>Math.atan2(Math.sin(v),Math.cos(v))
const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
const delta=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)
const origin=await host(release),scope=origin.url
const errors=[],cases=[],shots=[],tracks=[]
const report={build,engine,kind,scope,viewport,started:new Date().toISOString(),physicalDevice:false,
  note:'Headless desktop WebGL2. Instrumented browser timings include real screenshots. No physical iPhone or street authenticity verdict.',
  expected:{x:startX,z:startZ,yaw:forward,endX:124,footwayMetres:kind==='candidate'?.105:undefined},cases,shots,errors}
let browser,page

// Observe the actual float texture sent to the GPU. A Three.js skeleton with
// 52 joints occupies a 16x16 RGBA texture. Inspect only affine matrices and
// pass every original call and argument through unmodified. No clock control.
function observe(){
  const logs=[],errors=[],proto=WebGL2RenderingContext.prototype,send=proto.texSubImage2D
  const watch=window.__romaRoute={logs,errors,readEye:false}
  let pose,upload=0,mode,consecutive=0
  proto.texSubImage2D=function(...args){
    const data=args[8]
    if(data instanceof Float32Array&&data.length===1024&&args[4]===16&&args[5]===16){
      let joints=0,hash=2166136261
      for(let i=0;i<data.length;i+=16)if(Math.abs(data[i+15]-1)<1e-4){
        joints++
        for(let k=i;k<i+15;k++)hash=Math.imul(hash^Math.round(data[k]*10000),16777619)
      }
      if(joints===52){pose=(hash>>>0).toString(16);upload++}
    }
    return send.apply(this,args)
  }
  // The last visible shader may optimise viewMatrix away. In that case
  // model * inverse(modelView) yields the same camera world transform.
  function eye(){
    const gl=document.querySelector('#world').getContext('webgl2')
    const pr=gl.getParameter(gl.CURRENT_PROGRAM)
    const read=n=>{
      const loc=gl.getUniformLocation(pr,n)
      return loc&&new DOMMatrix(gl.getUniform(pr,loc))
    }
    const m=read('viewMatrix')?.inverse()||read('modelMatrix').multiply(read('modelViewMatrix').inverse())
    const p=read('projectionMatrix')
    const camera={x:m.m41,y:m.m42,z:m.m43,yaw:Math.atan2(-m.m31,-m.m33),
      pitch:Math.asin(Math.min(1,Math.max(-1,m.m32))),focal:p.m22,aspect:p.m22/p.m11,cx:p.m31,cy:p.m32}
    if(!Object.values(camera).every(Number.isFinite))throw Error('invalid camera matrices')
    return camera
  }
  watch.eye=eye
  document.addEventListener('DOMContentLoaded',()=>{
    const output=document.querySelector('#diagnostics')
    const capture=()=>{
      if(!output.textContent)return
      try{
        const d=JSON.parse(output.textContent)
        if(mode!==d.mode){mode=d.mode;consecutive=0}
        const {frame,action,phase,x,y,z,yaw,heading,speed,people,joints,visibleCuts,backend}=d
        const row={ms:performance.now(),mode,frame,action,phase,pose,upload,x,y,z,yaw,heading,speed,people,joints,visibleCuts,
          backend,hair:d.look.hair,draws:d.draws,triangles:d.triangles,geo:d.geo,textures:d.textures,
          roma:d.roma,zoneId:d.zoneId,ground:d.ground,camera:d.camera}
        if(++consecutive<=12||watch.readEye)row.eye=eye()
        logs.push(row)
      }catch(e){if(errors.length<5)errors.push(String(e))}
    }
    new MutationObserver(capture).observe(output,{childList:true})
    capture()
  },{once:true})
}
async function sample(){
  return page.evaluate(()=>{
    const w=window.__romaRoute
    return {...w.logs.at(-1),eye:w.eye()}
  })
}
const mark=()=>page.evaluate(()=>window.__romaRoute.logs.length)
const since=at=>page.evaluate(at=>window.__romaRoute.logs.slice(at),at)
async function saveTrace(){
  const data=await page.evaluate(()=>({rows:window.__romaRoute.logs,errors:window.__romaRoute.errors}))
  errors.push(...data.errors)
  tracks.push(data.rows)
}
async function wait(expected,ms=20000){
  await page.waitForFunction(({mode='street',action,after=-1,x,steps=0,hair,slow=false})=>{
    const r=window.__romaRoute.logs.at(-1)
    return r&&r.mode===mode&&(!action||r.action===action)&&r.frame>after+steps&&
      (x==null||r.x>=x)&&(hair==null||r.hair===hair)&&(!slow||r.speed<.01)
  },expected,{timeout:ms})
}
async function shot(name){
  const before=await sample(),file=name+'.png'
  const bytes=await page.screenshot({path:join(dir,file)})
  const after=await sample()
  shots.push({file,sha256:digest(bytes),before,after})
}
function avatar(d){
  assert.equal(d.backend,'WebGL2')
  assert.equal(d.people,1);assert.equal(d.joints,52);assert.equal(d.visibleCuts,1)
  assert.ok(d.pose&&d.upload>0,'no 52-joint GPU pose recorded')
  if(kind==='candidate'&&d.mode==='street'){
    assert.equal(d.roma,true,'missing active Roma section')
    assert.ok(Number.isInteger(d.zoneId)&&d.zoneId>0&&Number.isFinite(d.ground),'missing street geometry diagnostics')
    assert.ok(Array.isArray(d.camera)&&d.camera.length===3&&d.camera.every(Number.isFinite),'missing camera diagnostics')
    if(d.eye)assert.ok(Math.hypot(d.camera[0]-d.eye.x,d.camera[1]-d.eye.y,d.camera[2]-d.eye.z)<.003,'rendered and diagnostic camera disagree')
  }
}
function footway(d){
  if(kind==='candidate')assert.ok(Math.abs(d.ground-.105)<.002&&Math.abs(d.y-d.ground)<.002,
    'hero left the 105 mm north footway at x='+d.x+' y='+d.y+' ground='+d.ground)
}
function spawn(d){
  avatar(d);footway(d)
  assert.ok(Math.abs(d.x-startX)<.001&&Math.abs(d.z-startZ)<.001,'wrong Roma spawn '+[d.x,d.z])
  assert.ok(Math.abs(angle(d.yaw-forward))<.001&&Math.abs(angle(d.heading-forward))<.001,'wrong spawn heading')
}
async function idle(){
  await wait({action:'idle',slow:true})
  const a=await sample()
  await wait({after:a.frame,steps:6})
  const b=await sample()
  assert.ok(b.action==='idle'&&b.speed<.01&&distance(a,b)<.005,'movement after release')
  return b
}
async function home(){
  await page.locator('#menu').click()
  const frame=(await sample()).frame
  await page.locator('#homeStreet').click()
  await wait({after:frame,steps:4})
  const a=await idle();spawn(a)
  return a
}
function segment(rows){
  const a=rows[0],b=rows.at(-1)
  assert.ok(rows.length>=2&&a.mode===b.mode&&b.frame>a.frame&&b.ms>a.ms,'missing frame interval')
  const elapsedMs=b.ms-a.ms,frames=b.frame-a.frame
  const gaps=rows.slice(1).map((r,i)=>r.ms-rows[i].ms)
  const stalled=gaps.flatMap((ms,i)=>ms>=100?[{ms,before:rows[i],after:rows[i+1]}]:[])
  gaps.sort((a,b)=>a-b)
  return {from:a,to:b,frames,samples:rows.length,elapsedMs,fps:frames*1000/elapsedMs,
    framesOver33ms:gaps.filter(t=>t>1000/30).length,stalled,maxFrameMs:gaps.at(-1),p95FrameMs:gaps[Math.floor(gaps.length*.95)],metres:distance(a,b),
    distinctPose:new Set(rows.map(r=>r.pose)).size,distinctPhase:new Set(rows.map(r=>r.phase)).size}
}
function moving(rows,action){
  const moving=rows.filter(r=>r.action===action)
  const s=segment(moving)
  assert.ok(s.distinctPose>=4&&s.distinctPhase>=4&&s.metres>.45,action+' pose or travel stalled')
  assert.ok(moving.every(d=>d.pose&&d.joints===52&&d.visibleCuts===1&&d.people===1),'missing avatar during '+action)
  assert.ok(moving.at(-1).upload>moving[0].upload,'no independent new skin matrices')
  return s
}
async function runCase(name,fn){
  const item={name},before=performance.now()
  cases.push(item)
  try{await fn(item);item.ok=true}
  catch(e){
    item.ok=false;item.error=String(e);item.stack=e.stack?.split('\n').slice(1,4)
    await page.keyboard.up('w').catch(()=>{});await page.keyboard.up('Shift').catch(()=>{})
    await shot('failure-'+name).catch(()=>{})
  }finally{
    item.wallMs=performance.now()-before
    console.log(name,item.ok?'ok':item.error,Math.round(item.wallMs)+'ms')
  }
}
async function motion(item){
  await home()
  const at=await mark()
  await page.keyboard.down('w')
  try{
    await wait({action:'walk',x:startX+.85})
    await shot('01-walk')
    const walk=await sample()
    await page.keyboard.down('Shift')
    await wait({action:'run',x:walk.x+2})
    await shot('02-run')
    const run=await sample()
    await page.keyboard.up('Shift')
    await wait({action:'walk',x:run.x+1.3})
    await shot('03-walk-again')
    const rows=await since(at)
    item.walk=moving(rows.filter(r=>r.frame<=walk.frame),'walk')
    item.run=moving(rows.filter(r=>r.frame>walk.frame&&r.frame<=run.frame),'run')
    item.walkAgain=moving(rows.filter(r=>r.frame>run.frame),'walk')
    assert.ok(item.run.to.speed>5.2&&item.walk.to.speed>2&&item.walkAgain.to.speed<2.3,'wrong gait speeds')
  }finally{await page.keyboard.up('w');await page.keyboard.up('Shift')}
  item.rest=await idle()
}
async function route(item){
  await home()
  item.segments=[]
  // Sample the last rendered frame and its index in the same browser task.
  const {at,start}=await page.evaluate(()=>{
    const rows=window.__romaRoute.logs
    return {at:rows.length,start:rows.at(-1)}
  })
  spawn(start)
  const begin=performance.now()
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  try{
    for(const metres of [25,50,75,100]){
      const goal=startX+metres
      const hit=await page.waitForFunction(({at,goal})=>{
        const logs=window.__romaRoute.logs,b=logs.at(-1)
        if(b.x>=goal)return 'reached'
        const old=logs.findLast(r=>r.ms<=b.ms-2500)
        if(old&&old.frame>=logs[at]?.frame&&Math.abs(b.x-old.x)<.03)return 'blocked'
      },{at,goal},{timeout:45000})
      const status=await hit.jsonValue();await hit.dispose()
      const rows=[start,...await since(at)]
      const prev=metres===25?0:rows.findIndex(r=>r.x>=goal-25)
      const end=rows.findIndex(r=>r.x>=goal)
      const slice=rows.slice(prev,end<0?rows.length:end+1)
      const part={goal,status,...segment(slice)}
      item.segments.push(part)
      await shot('04-route-'+metres)
      assert.equal(status,'reached','blocked at x='+part.to.x+', z='+part.to.z)
      assert.ok(part.frames===slice.length-1,'missing diagnostic frames')
      assert.ok(part.to.x>=goal&&part.to.action==='run'&&part.to.speed>5.2,'waypoint reached without running')
      assert.ok(part.distinctPose>=8&&part.distinctPhase>=8,'frozen route pose')
      assert.ok(slice.every((r,i)=>!i||r.x>=slice[i-1].x-.001&&r.x-slice[i-1].x<.93),'position jumped or reversed')
      assert.ok(slice.every(r=>Math.abs(r.z-startZ)<.04&&Math.abs(angle(r.yaw-forward))<.004&&
        Math.abs(angle(r.heading-forward))<.004),'control or lateral drift')
      assert.ok(slice.every(r=>r.x<startX+.4||r.action==='run'),'interrupted run')
      for(const row of slice){avatar(row);footway(row)}
    }
  }finally{
    await page.keyboard.up('w');await page.keyboard.up('Shift')
    item.keyHoldWallMs=performance.now()-begin
    item.last=await sample()
  }
  const all=[start,...await since(at)]
  const travel=all.slice(0,all.findIndex(r=>r.x>=124)+1)
  item.total=segment(travel)
  item.total.zoneChanges=travel.flatMap((r,i)=>i>0&&r.zoneId!==travel[i-1].zoneId
    ?[{frame:r.frame,x:r.x,z:r.z,from:travel[i-1].zoneId,to:r.zoneId,elapsedMs:r.ms-travel[i-1].ms}]:[])
  item.total.zoneBoundaryWindow=travel.filter(r=>r.x>=105.5&&r.x<=107.5).map(r=>({
    frame:r.frame,x:r.x,ms:r.ms,zone:r.zoneId,triangles:r.triangles,geo:r.geo,textures:r.textures}))
  assert.ok(item.total.metres>=100&&item.total.elapsedMs>=18000,'insufficient real route length or elapsed time')
  item.stop=await idle()
}
async function turn(target){
  const before=await sample()
  const dx=Math.round(-angle(target-before.yaw)/.006)
  const x=(viewport.width-dx)/2,y=viewport.height*.49
  await page.mouse.move(x,y);await page.mouse.down()
  try{await page.mouse.move(x+dx,y,{steps:10})}finally{await page.mouse.up()}
  const after=await sample()
  await wait({after:after.frame,steps:10})
  await page.waitForTimeout(850)
  const end=await sample()
  assert.ok(Math.abs(angle(end.yaw-target))<.007,'input orbit did not match the pointer displacement')
  assert.ok(distance(before,end)<.01&&Math.abs(angle(end.heading-before.heading))<.001,'orbit steered a stationary player')
  return end
}
async function side(item){
  item.initial=await home()
  item.facingWall=await turn(Math.PI)
  assert.ok(Math.abs(angle(item.facingWall.eye.yaw-item.initial.eye.yaw))>.5,'visual camera did not turn')
  await shot('05-face-wall')
  await page.keyboard.down('w')
  try{
    await page.waitForFunction(()=>{
      const rows=window.__romaRoute.logs,b=rows.at(-1)
      const old=rows.findLast(r=>r.ms<=b.ms-350)
      return b.z< -11.1&&(b.z< -15.1||old&&Math.abs(b.z-old.z)<.03)
    },null,{timeout:7500})
  }finally{await page.keyboard.up('w')}
  item.nearWall=await idle()
  item.turned=await turn(0)
  await shot('06-avoidance')
  const a=await sample()
  item.avoidanceRad=angle(a.eye.yaw-a.yaw)
  item.stableRad=angle(a.eye.yaw-item.turned.eye.yaw)
  const at=await mark()
  await page.evaluate(()=>{window.__romaRoute.readEye=true})
  await page.keyboard.down('w')
  try{
    await page.waitForFunction(z=>window.__romaRoute.logs.at(-1).z>=z+.85,a.z,{timeout:6000})
  }finally{
    await page.keyboard.up('w')
    await page.evaluate(()=>{window.__romaRoute.readEye=false})
  }
  const b=await idle()
  item.walk=segment([a,...await since(at)])
  item.along=(b.x-a.x)*Math.sin(a.yaw)+(b.z-a.z)*Math.cos(a.yaw)
  item.lateral=(b.x-a.x)*Math.cos(a.yaw)-(b.z-a.z)*Math.sin(a.yaw)
  item.headingError=angle(b.heading-a.yaw)
  await shot('07-after-avoidance')
  assert.ok(Math.abs(item.avoidanceRad)>.12&&Math.abs(item.stableRad)<.025,'no settled angular avoidance at wall')
  assert.ok(item.along>.8&&Math.abs(item.lateral)<.05&&Math.abs(item.headingError)<.015,'movement followed visual yaw instead of input yaw')
  assert.ok(Math.abs(angle(a.yaw-b.yaw))<.0001,'camera changed input')
}
function flash(rows,reference,mode){
  const first=rows.filter(r=>r.mode===mode).slice(0,10)
  assert.equal(first.length,10,'missed initial '+mode+' frames')
  const position=[],rotation=[],projection=[]
  for(const [i,row] of first.entries()){
    avatar(row)
    assert.ok(row.eye,'missing eye on '+mode+' frame '+row.frame)
    if(i)assert.equal(row.frame,first[i-1].frame+1)
    const a=row.eye,b=reference.eye
    position.push(delta(a,b));rotation.push(Math.hypot(angle(a.yaw-b.yaw),a.pitch-b.pitch))
    projection.push(Math.max(...['focal','aspect','cx','cy'].map(k=>Math.abs(a[k]-b[k]))))
  }
  return {first:first[0],last:first.at(-1),maxPosition:Math.max(...position),
    maxRotation:Math.max(...rotation),maxProjection:Math.max(...projection)}
}
const steady=s=>assert.ok(s.maxPosition<.012&&s.maxRotation<.002&&s.maxProjection<.002,'first-frame camera jump '+JSON.stringify(s))
async function creator(item,save){
  await home()
  item.before=await turn(1.21)
  const at=await mark()
  await page.locator('#openCreator').click()
  await wait({mode:'creator',steps:12})
  item.entry=flash(await since(at),await sample(),'creator')
  assert.equal(item.entry.first.frame,1)
  await page.locator('#category-hair').click()
  const haircut=item.before.hair===2?1:2
  await page.locator('#hair-'+haircut).click()
  await wait({mode:'creator',hair:haircut})
  await shot(save?'10-creator-save':'08-creator-cancel')
  const out=await mark()
  await page.locator(save?'#creatorSave':'#creatorCancel').click()
  // Clicking the creator may itself take several rendered street frames.
  // Count only draws after the return click, never pre-entry frames.
  await page.waitForFunction(out=>window.__romaRoute.logs.slice(out).filter(r=>r.mode==='street').length>=12,
    out,{timeout:20000})
  item.return=flash(await since(out),item.before,'street')
  item.after=await idle()
  await shot(save?'11-after-save':'09-after-cancel')
  assert.equal(item.after.hair,save?haircut:item.before.hair)
  assert.ok(distance(item.before,item.after)<.001&&Math.abs(item.before.yaw-item.after.yaw)<.00001,'creator changed street position')
  steady(item.entry);steady(item.return)
}
async function loaded(){
  await page.locator('body[data-ready=yes]').waitFor({timeout:60000})
  await wait({mode:'street',steps:12},60000)
  assert.equal(page.url(),scope+'?diagnostics=1&renderer=webgl')
  assert.equal(new URL(scope).pathname,'/GTAMO/')
  const street=await page.locator('#street').textContent()
  assert.match(street,/羅馬街/);assert.match(street,/Rua de Roma/i)
  await page.waitForFunction(()=>document.body.dataset.offline==='ready',null,{timeout:60000})
  const actual=await page.evaluate(async()=>{
    const res=await fetch('./version.json',{cache:'no-store'})
    return {scope:(await navigator.serviceWorker.ready).scope,build:(await res.json()).build,worker:navigator.serviceWorker.controller?.scriptURL}
  })
  assert.equal(actual.scope,scope);assert.equal(actual.worker,scope+'sw.js');assert.equal(actual.build,build)
  return street
}
async function reload(item){
  const previous=await sample()
  await saveTrace()
  await page.reload({waitUntil:'domcontentloaded'})
  await enterGame(page)
  item.street=await loaded()
  item.rest=await idle();spawn(item.rest)
  item.start=flash(await since(0),item.rest,'street')
  assert.equal(item.start.first.frame,1)
  assert.equal(item.rest.hair,previous.hair)
  await shot('12-after-reload')
  steady(item.start)
}
try{
  browser=await (engine==='webkit'?webkit:chromium).launch(engine==='chromium'?{channel:'chromium'}:{})
  report.browserVersion=browser.version()
  page=await browser.newPage({viewport,deviceScaleFactor:1})
  page.setDefaultTimeout(12000)
  await page.addInitScript(observe)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
  const context=page.context()
  context.on('request',req=>{
    const url=req.url()
    if(!url.startsWith(scope)&&!url.startsWith('blob:'+new URL(scope).origin+'/')&&!url.startsWith('data:'))
      errors.push('out-of-scope request '+new URL(url).pathname)
  })
  context.on('requestfailed',r=>errors.push('failed '+r.method()+' '+new URL(r.url()).pathname+' '+r.failure()?.errorText))
  context.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+new URL(r.url()).pathname)})
  await page.goto(scope+'?diagnostics=1&renderer=webgl',{waitUntil:'domcontentloaded'})
  await enterGame(page)
  await runCase('spawn',async item=>{
    item.street=await loaded();item.rest=await idle();spawn(item.rest)
    item.start=flash(await since(0),item.rest,'street')
    assert.equal(item.start.first.frame,1)
    await shot('00-spawn');steady(item.start)
  })
  await runCase('walk-run-walk',motion)
  await runCase('forward-100m',route)
  await runCase('wall-control',side)
  await runCase('creator-cancel',item=>creator(item,false))
  await runCase('creator-save',item=>creator(item,true))
  await runCase('reload',reload)
  await saveTrace()
}catch(e){errors.push(String(e))}
finally{
  await browser?.close()
  await origin.close()
  report.assets=[...new Set(origin.requests)].sort()
  report.finished=new Date().toISOString()
  report.checksPassed=cases.length===7&&cases.every(c=>c.ok)&&!errors.length
  const total=cases.find(c=>c.name==='forward-100m')?.total
  if(total){
    report.routeTiming={zoneChanges:total.zoneChanges,observedFps:total.fps,p95FrameMs:total.p95FrameMs,worstFrameMs:total.maxFrameMs,
      framesOver33ms:total.framesOver33ms,stalls100ms:total.stalled.map(s=>({ms:s.ms,x:s.after.x,z:s.after.z,frame:s.after.frame,fromZone:s.before.zoneId,toZone:s.after.zoneId})),
      physicalDeviceAcceptance:'UNTESTED'}
    console.log('Instrumented route timing',JSON.stringify(report.routeTiming))
  }
  report.result=(kind==='fixture'?'FIXTURE_ONLY_':'CANDIDATE_')+(report.checksPassed?'CHECKS_PASSED':'FAILED')
  await writeFile(join(dir,'frames.json'),JSON.stringify(tracks)+'\n')
  await writeFile(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n')
  console.log(report.result,build,engine,cases.filter(c=>c.ok).length+'/'+cases.length,errors)
  if(!report.checksPassed)process.exitCode=1
}
