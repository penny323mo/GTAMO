// New Game -> walk to B1 -> drive east along Rua de Roma -> southbound avenue -> west on Rua de Berlim.
// Only public controls and read-only diagnostics. No teleport, clock or physics writes.
// ENGINE=webkit|chromium VIDEO=0|1 node tools/hero/drive-stream82.mjs STAGE NEW_OUTPUT
// B1_FAST=1 raises only the two straight-line targets. The stock run switches
// zones near route metres 71, 176, 258 and 366. Preserve the bay, both bends
// and final stop. Require measured speed at the first three handoffs and
// report the owner's unrounded damage separately from render continuity.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises'
import {join} from 'node:path'
import {webkit,chromium} from 'playwright'
import {host} from '../static.mjs'
import {enterGame} from './enter-game.mjs'
const [dist,out]=process.argv.slice(2),{ENGINE='webkit',VIDEO='0',BUILD,B1_FAST='0'}=process.env
assert.ok(dist&&out&&process.argv.length===4)
assert.ok(['webkit','chromium'].includes(ENGINE)&&['0','1'].includes(VIDEO))
assert.ok(['0','1'].includes(B1_FAST),'B1_FAST must be 0 or 1')
const fast=B1_FAST==='1'
const straights=[
  {from:27,to:75,targetMps:8.5,minHandoffMps:7,expectedHandoffs:1},
  {from:142,to:284,targetMps:11.5,minHandoffMps:10,expectedHandoffs:2}
]
function targetSpeed(s){
  const straight=fast&&straights.find(b=>s>=b.from&&s<b.to)
  if(straight)return straight.targetMps
  return s<75?4.1:s<105?3.0:s<142?2.25:s>304&&s<354?2.25:4.1
}
const sha=x=>createHash('sha256').update(x).digest('hex')
const pct=(a,q)=>a.length?[...a].sort((x,y)=>x-y)[Math.max(0,Math.ceil(a.length*q)-1)]:null
const stats=a=>({n:a.length,p50:pct(a,.5),p95:pct(a,.95),max:pct(a,1)})
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const route=[[35.295,-6.099],[43,-3.2],[55,-1.8],[100,-1.8],[125,-1.8],[135.5,-2.4],[139,-11],[139,-105],[137.5,-145],[137,-195],[136.8,-212],[136.6,-220],[134.5,-226.5],[128,-229.52],[111,-229.52],[83,-229.52]]
const segs=[]
for(let i=1,s=0;i<route.length;i++){
  const [x,z]=route[i-1],[u,v]=route[i],len=Math.hypot(u-x,v-z)
  segs.push({i,s,len,x,z,u,v});s+=len
}
const length=segs.at(-1).s+segs.at(-1).len
function point(s){
  const q=segs.find(v=>s<=v.s+v.len)??segs.at(-1),t=Math.max(0,Math.min(1,(s-q.s)/q.len))
  return {x:q.x+(q.u-q.x)*t,z:q.z+(q.v-q.z)*t}
}
function project(d,min=0){
  let best
  for(const q of segs){
    const t=Math.max(0,Math.min(1,((d.x-q.x)*(q.u-q.x)+(d.z-q.z)*(q.v-q.z))/q.len**2))
    const x=q.x+(q.u-q.x)*t,z=q.z+(q.v-q.z)*t,s=q.s+t*q.len
    if(s<min-3)continue
    const error=Math.hypot(d.x-x,d.z-z)
    if(!best||error<best.error)best={s,error,segment:q.i}
  }
  return best
}
// Analyse displayed diagnostics after driving. The command targets alone
// cannot establish how fast the car was travelling during a zone change.
function fastEvidence(frames,events){
  const samples=frames.map(f=>({f,pos:project(f)}))
  const crossings=[],impacts=[]
  let maxLateralM=0,maxStepM=0
  for(const [i,{f,pos}] of samples.entries()){
    maxLateralM=Math.max(maxLateralM,pos.error)
    if(!i)continue
    const prev=frames[i-1]
    maxStepM=Math.max(maxStepM,distance(prev,f))
    if(f.zoneId===prev.zoneId&&f.damage===prev.damage)continue
    const event={frame:f.frame,ms:f.ms,routeM:pos.s,x:f.x,z:f.z,zoneId:f.zoneId,
      speedMps:f.speed,previousSpeedMps:prev.speed,damage:f.damage,previousDamage:prev.damage}
    if(f.zoneId!==prev.zoneId)crossings.push({...event,fromZone:prev.zoneId,retained:f.retained})
    if(f.damage!==prev.damage)impacts.push(event)
  }
  const legs=straights.map(b=>{
    const inside=s=>s>=b.from&&s<b.to
    const speedMps=stats(samples.filter(v=>inside(v.pos.s)).map(v=>v.f.speed))
    const changes=crossings.filter(c=>inside(c.routeM))
    const reached=changes.filter(c=>c.speedMps>=b.minHandoffMps)
    return {...b,speedMps,handoffs:changes.map(c=>c.frame),
      passed:new Set(reached.map(c=>c.zoneId)).size>=b.expectedHandoffs}
  })
  const keys=events.filter(e=>e.ms>=frames[0].ms&&e.ms<=frames.at(-1).ms&&e.type==='keydown')
  const codes=[...new Set(keys.map(e=>e.code))]
  const trusted=keys.every(e=>e.trust)&&codes.includes('KeyW')&&codes.includes('Space')&&
    (codes.includes('KeyA')||codes.includes('KeyD'))
  const ownerReadings=frames.every(f=>f.drive==='car'&&f.curb===6601&&Number.isFinite(f.damage)&&
    f.damage>=0&&f.damage<1&&Number.isFinite(f.speed))
  const damage={ownerReadings,initial:frames[0].damage,final:frames.at(-1).damage,impacts}
  const stopped=Math.abs(frames.at(-1).speed)<.02
  return {legs,crossings,damage,maxLateralM,maxStepM,stopped,trusted,codes,
    passed:legs.every(b=>b.passed)&&ownerReadings&&trusted&&stopped&&maxLateralM<=5.5}
}
await mkdir(out)
const manifestBytes=await readFile(join(dist,'version.json')),manifest=JSON.parse(manifestBytes)
assert.match(manifest.build,/^[a-f0-9]{20}$/)
if(BUILD)assert.equal(manifest.build,BUILD)
const report={started:new Date().toISOString(),engine:ENGINE,physicalDevice:false,video:VIDEO==='1',
  build:manifest.build,manifestSha:sha(manifestBytes),route,routeLength:length,
  input:'New Game; KeyW/KeyD walk; touch Use board B1; KeyW/KeyA/KeyD/Space drive',timingScope:'concurrent local cold probe, not single-browser or physical-device timing',errors:[],control:[],valid:false}
if(fast)report.fastProfile=straights
let local,browser,context,page,video,failure
const held=new Set()
try{
  local=await host(dist,'/GTAMO-play/play/')
  browser=await (ENGINE==='webkit'?webkit.launch():chromium.launch({channel:'chromium'}))
  report.browser=browser.version()
  const viewport={width:951,height:669},dpr=3
  report.viewport=viewport;report.dpr=dpr
  context=await browser.newContext({viewport,deviceScaleFactor:dpr,isMobile:true,hasTouch:true,
    ...(VIDEO==='1'?{recordVideo:{dir:out,size:{width:952,height:670}}}:{})})
  page=await context.newPage();video=page.video()
  page.on('pageerror',e=>report.errors.push('pageerror '+String(e).slice(0,180)))
  page.on('console',m=>{if(m.type()==='error')report.errors.push('console '+m.text().slice(0,180))})
  page.on('response',r=>{if(r.status()>=400)report.errors.push('HTTP '+r.status()+' '+new URL(r.url()).pathname)})
  await page.addInitScript(()=>{
    const log=window.drive82={raf:[],frames:[],events:[],errors:[]}
    function raf(ts){if(log.raf.length<18000)log.raf.push({ms:performance.now(),ts});requestAnimationFrame(raf)}
    requestAnimationFrame(raf)
    for(const type of ['keydown','keyup'])document.addEventListener(type,e=>{
      if(log.events.length<2000)log.events.push({ms:performance.now(),type,code:e.code,trust:e.isTrusted})
    },true)
    document.addEventListener('DOMContentLoaded',()=>{
      const el=document.querySelector('#diagnostics')
      if(!el){log.errors.push('missing diagnostics');return}
      new MutationObserver(()=>{
        try{
          const d=JSON.parse(el.textContent)
          if(!d.frame||log.frames.at(-1)?.frame===d.frame)return
          const canvas=document.querySelector('#world'),load=document.querySelector('#loading')
          log.frames.push({ms:performance.now(),frame:d.frame,age:d.age,x:d.x,z:d.z,y:d.y,
            heading:d.heading,speed:d.speed,zoneId:d.zoneId,retained:d.retained,
            drive:d.drive,curb:d.streetPlay?.curb??null,damage:d.service?.damage??null,
            safeCamera:d.safeCamera,backend:d.backend,draws:d.draws,triangles:d.triangles,
            geo:d.geo,textures:d.textures,buffer:[canvas.width,canvas.height],
            canvasVisible:!!canvas.getClientRects().length&&getComputedStyle(canvas).visibility==='visible',
            loadingVisible:!!load?.getClientRects().length&&!load.hidden})
        }catch(e){if(log.errors.length<5)log.errors.push(String(e).slice(0,180))}
      }).observe(el,{childList:true})
    },{once:true})
  })
  const url=local.url+'?diagnostics=1&renderer=webgl'
  const nav=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
  assert.equal(nav.status(),200)
  assert.equal(sha(await nav.body()),manifest.files['index.html'])
  report.menu=await enterGame(page)
  assert.equal(report.menu,'#newGame')
  await page.locator('body[data-ready=yes]').waitFor({timeout:100000})
  await page.waitForFunction(()=>Number(document.querySelector('#diagnostics')?.dataset.frame)>8)
  const state=()=>page.evaluate(()=>JSON.parse(document.querySelector('#diagnostics').textContent))
  const wait=(fn,arg,timeout=13000)=>page.waitForFunction(fn,arg,{timeout})
  const start=await state()
  report.start={x:start.x,z:start.z,frame:start.frame,zoneId:start.zoneId,retained:start.retained}
  assert.ok(Math.hypot(start.x-24,start.z+10.56)<.6&&start.drive===null)
  async function foot(key,predicate,arg){
    await page.keyboard.down(key)
    try{await wait(predicate,arg)}finally{await page.keyboard.up(key)}
    await wait(()=>Math.abs(JSON.parse(document.querySelector('#diagnostics').textContent).speed)<.01)
  }
  await foot('w',x=>JSON.parse(document.querySelector('#diagnostics').textContent).x>x,33.55)
  await foot('d',z=>JSON.parse(document.querySelector('#diagnostics').textContent).z>z,-6.7)
  const door=await state();report.door={x:door.x,z:door.z,action:door.streetPlay?.action}
  assert.equal(door.streetPlay?.action,'board')
  await page.locator('#touch .use').tap()
  await wait(()=>JSON.parse(document.querySelector('#diagnostics').textContent).drive==='car',null,14000)
  const boarded=await state()
  report.boarded={x:boarded.x,z:boarded.z,heading:boarded.heading,curb:boarded.streetPlay?.curb,
    frame:boarded.frame,age:boarded.age,zoneId:boarded.zoneId}
  assert.equal(boarded.streetPlay?.curb,6601)
  assert.ok(distance(boarded,{x:35.295,z:-6.099})<.6&&boarded.speed===0)
  report.trafficYieldMs=14000
  await page.waitForTimeout(report.trafficYieldMs) // stationary at legal B1 bay while through traffic clears
  if(fast){
    // A launch at age 21 ran into the stationary saloon at x=101, ahead
    // of the eastbound green at 36 s. Stay in the bay until the fast run
    // can reach that queue after it clears. Observe time, never set it.
    const releaseAge=27.5
    await wait(age=>JSON.parse(document.querySelector('#diagnostics').textContent).age>=age,releaseAge)
    const ready=await state()
    assert.ok(ready.speed===0&&distance(ready,boarded)<.02,'moved while yielding in B1')
    report.departure={releaseAge,age:ready.age,frame:ready.frame,damage:ready.service?.damage}
  }
  async function press(want){
    for(const key of [...held])if(!want.has(key)){await page.keyboard.up(key);held.delete(key)}
    for(const key of want)if(!held.has(key)){await page.keyboard.down(key);held.add(key)}
  }
  const begun=performance.now(),deadline=Date.now()+210000
  let last=boarded,progress=project(boarded),lastProgress={at:Date.now(),s:progress.s},stopping=false
  while(Date.now()<deadline){
    const d=await state(),now=Date.now()
    assert.equal(d.drive,'car','lost car before finish')
    assert.equal(d.streetPlay?.curb,6601,'driver changed vehicles')
    const pos=project(d,progress.s)
    if(!pos)throw Error('outside route projection')
    progress=pos
    if(pos.s>lastProgress.s+.75)lastProgress={at:now,s:pos.s}
    if(now-lastProgress.at>12000)throw Error('vehicle stuck: <0.75 m progress in 12 s at '+d.x.toFixed(2)+','+d.z.toFixed(2))
    if(pos.error>5.5)throw Error('car left mapped road corridor at '+d.x.toFixed(2)+','+d.z.toFixed(2))
    if(d.service?.damage>=1)throw Error('car undriveable')
    const target=point(Math.min(length,pos.s+(pos.s>90&&pos.s<130||pos.s>305&&pos.s<355?3.5:6.2)))
    const desired=Math.atan2(target.x-d.x,target.z-d.z)
    const dt=Math.max(1/60,Math.min(.22,d.age-last.age||.05)),yawRate=wrap(d.heading-last.heading)/dt
    const error=wrap(desired-d.heading)-yawRate*.105
    const speedTarget=targetSpeed(pos.s)
    const want=new Set()
    if(d.x<88&&d.z< -215&&d.zoneId>=boarded.zoneId+4){want.add('Space');stopping=true}
    else{
      if(d.speed<speedTarget-.25)want.add('w')
      if(d.speed>speedTarget+1.35)want.add('Space')
      if(Math.abs(error)>.027+.08*dt)want.add(error>0?'a':'d')
    }
    report.control.push({ms:performance.now()-begun,frame:d.frame,x:d.x,z:d.z,speed:d.speed,
      heading:d.heading,target,routeS:pos.s,lateral:pos.error,zoneId:d.zoneId,keys:[...want]})
    await press(want)
    if(stopping&&Math.abs(d.speed)<.02)break
    last=d
    await page.waitForTimeout(60)
  }
  await press(new Set())
  if(!stopping)throw Error('did not reach first unretained stream handoff and stop')
  await page.waitForTimeout(320)
  const log=await page.evaluate(()=>window.drive82)
  await writeFile(join(out,'trace.json'),JSON.stringify(log)+'\n',{flag:'wx'})
  report.traceSha=sha(await readFile(join(out,'trace.json')))
  assert.deepEqual(log.errors,[])
  const firstBoard=log.frames.find(f=>f.frame>=boarded.frame)
  assert.ok(firstBoard,'missing board frame')
  const frames=log.frames.filter(f=>f.ms>=firstBoard.ms)
  const first82=frames.find(f=>distance(f,start)>=82)
  const handoffs=frames.filter((f,i)=>i&&f.zoneId!==frames[i-1].zoneId)
  const raf=log.raf.filter(r=>r.ms>=frames[0].ms&&r.ms<=frames.at(-1).ms)
  const gaps=raf.slice(1).map((r,i)=>({ms:r.ms,delta:r.ms-raf[i].ms}))
  const changes=handoffs.map(f=>{
    const prev=frames.filter(q=>q.ms<f.ms).at(-1)
    const window=gaps.filter(g=>g.ms>=f.ms-2000&&g.ms<=f.ms+2000)
    return {zoneId:f.zoneId,atMs:f.ms,frame:f.frame,x:f.x,z:f.z,retained:f.retained,
      geoBefore:prev?.geo,geoAfter:f.geo,drawsBefore:prev?.draws,drawsAfter:f.draws,
      maxRafGapMs:Math.max(0,...window.map(g=>g.delta))}
  })
  const blank=frames.filter(f=>!f.canvasVisible||f.loadingVisible||!f.buffer.every(n=>n>0)||
    f.draws<=0||f.triangles<=0||!f.safeCamera)
  const end=frames.at(-1)
  report.measure={first82:first82&&{frame:first82.frame,x:first82.x,z:first82.z,ms:first82.ms,
      distanceFromSpawn:distance(first82,start),zoneId:first82.zoneId},changes,
    rafGaps:stats(gaps.map(g=>g.delta)),worstRafGaps:gaps.sort((a,b)=>b.delta-a.delta).slice(0,12),
    hitches:{over50:gaps.filter(g=>g.delta>50).length,over100:gaps.filter(g=>g.delta>100).length,
      over200:gaps.filter(g=>g.delta>200).length},sampledFrames:frames.length,
    blankFrames:blank.map(f=>({frame:f.frame,x:f.x,z:f.z,zoneId:f.zoneId,draws:f.draws,
      triangles:f.triangles,canvasVisible:f.canvasVisible,loadingVisible:f.loadingVisible})),
    final:{x:end.x,z:end.z,speed:end.speed,zoneId:end.zoneId,retained:end.retained,
      damage:end.damage,buffer:end.buffer,backend:end.backend}}
  report.valid=!!first82&&changes.length>=4&&changes.some(c=>c.retained===false)&&
    !report.measure.blankFrames.length&&report.measure.final.x<88&&report.measure.final.z< -215&&!report.errors.length
  if(fast){
    report.measure.fast=fastEvidence(frames,log.events)
    report.valid=report.valid&&report.measure.fast.passed
  }
  await page.screenshot({path:join(out,'end.png')}) // only after timed driving
  assert.ok(report.valid,fast?'incomplete B1 fast drive, handoff speed or continuity':'incomplete route or render continuity')
}catch(e){failure=e;report.failure=String(e.stack??e).slice(0,1400);if(page){const log=await page.evaluate(()=>window.drive82).catch(()=>null);if(log){await writeFile(join(out,'trace-failure.json'),JSON.stringify(log)+'\n',{flag:'wx'}).catch(()=>{});report.failureFrames=log.frames.length;report.lastFrame=log.frames.at(-1)}}}
finally{
  if(page&&held.size)for(const key of held)await page.keyboard.up(key).catch(()=>{})
  if(page&&!report.valid)await page.screenshot({path:join(out,'failure.png'),timeout:5000}).catch(()=>{})
  await context?.close().catch(e=>report.errors.push('context close '+String(e)))
  if(video)await copyFile(await video.path(),join(out,'drive.webm')).catch(e=>report.errors.push('video '+String(e)))
  await browser?.close();await local?.close()
  report.scriptSha=sha(await readFile(new URL(import.meta.url)))
  report.finished=new Date().toISOString()
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify({valid:report.valid,build:report.build,start:report.start,
    boarded:report.boarded,measure:report.measure,failure:report.failure,errors:report.errors},null,2))
}
if(failure)throw failure
