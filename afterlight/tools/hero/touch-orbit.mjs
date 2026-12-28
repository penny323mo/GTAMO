// Real two-contact CDP latency receipt. Never mutates game state, clocks or renderer.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {host} from '../static.mjs'
import {enterGame} from './enter-game.mjs'

const [dist,out]=process.argv.slice(2)
const {SITE,RATE='1',DPR='3',GL='0',WARM='0',LAPS='1'}=process.env
const laps=Number(LAPS)
assert.ok(Number.isInteger(laps)&&laps>=1&&laps<=30,'LAPS must be an integer from 1 to 30')
assert.ok(['0','1'].includes(WARM))
assert.ok(dist&&out,'usage: node tools/hero/touch-orbit.mjs <stage-dir|-> <new-output-dir>')
assert.ok(['1','4'].includes(RATE),'RATE must be 1 or 4')
assert.ok(Number.isFinite(+DPR)&&+DPR>=1&&+DPR<=4)
if(SITE)assert.ok(['https://penny323mo.github.io/GTAMO-play/play/','https://gtamo.vercel.app/play/'].includes(SITE),'SITE must be an official play URL')
else assert.notEqual(dist,'-','local mode requires a stage directory')
const sha=x=>createHash('sha256').update(x).digest('hex')
const delay=ms=>new Promise(ok=>setTimeout(ok,ms))
const percentile=(values,p)=>values.length?[...values].sort((a,b)=>a-b)[Math.max(0,Math.ceil(values.length*p)-1)]:null
const describe=values=>({n:values.length,p50:percentile(values,.5),p95:percentile(values,.95),max:percentile(values,1)})
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const angle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
const next=(rows,ms)=>rows.find(r=>r.ms>=ms)
const before=(rows,ms)=>rows.filter(r=>r.ms<=ms).at(-1)
const duration=(to,from)=>to&&from?+(to.ms-from.ms).toFixed(3):null
const clean=n=>Number.isFinite(n)?+n.toFixed(3):null

await mkdir(out)
const report={started:new Date().toISOString(),site:SITE??'loopback',engine:'chromium-cdp',physicalDevice:false,
  viewport:{width:951,height:669},requestedDpr:+DPR,cpuRate:+RATE,laps,forceGL:GL==='1',settleMs:WARM==='1'?450:0,
  method:'Input.dispatchTouchEvent with two concurrent touch points',tests:[],commandSweeps:[],valid:false,errors:[]}
let browser,local,cdp,page,failure
try{
  local=SITE?null:await host(dist,'/GTAMO-play/play/')
  const url=SITE??local.url
  const expected=dist==='-'?null:JSON.parse(await readFile(join(dist,'version.json')))
  report.expectedBuild=expected?.build??null
  browser=await chromium.launch({channel:'chromium'})
  report.browser=browser.version()
  page=await browser.newPage({viewport:report.viewport,deviceScaleFactor:+DPR,isMobile:true,hasTouch:true})
  page.on('pageerror',e=>report.errors.push('pageerror: '+e.message.slice(0,200)))
  page.on('response',r=>{if(r.status()>=400)report.errors.push('HTTP '+r.status()+' '+new URL(r.url()).pathname)})
  cdp=await page.context().newCDPSession(page)
  if(+RATE!==1)await cdp.send('Emulation.setCPUThrottlingRate',{rate:+RATE})
  await page.addInitScript(()=>{
    const log=window.duoLog={events:[],frames:[],raf:[],errors:[]}
    let running=true
    function tick(ts){
      if(log.raf.length<12000)log.raf.push({ms:performance.now(),ts})
      if(running)requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture','touchstart','touchmove','touchend','touchcancel','keydown','keyup']){
      document.addEventListener(type,e=>{
        if(log.events.length>=2000)return
        log.events.push({type,ms:performance.now(),timeStamp:e.timeStamp,trust:e.isTrusted,
          target:e.target.id||'',id:e.pointerId??null,pointerType:e.pointerType??null,
          x:e.clientX??null,y:e.clientY??null,buttons:e.buttons??null,
          touches:e.touches?.length??null,touchIds:e.touches?Array.from(e.touches,t=>t.identifier):null,
          code:e.code??null})
      },{capture:true,passive:true})
    }
    document.addEventListener('DOMContentLoaded',()=>{
      const el=document.querySelector('#diagnostics')
      if(!el){log.errors.push('missing #diagnostics');return}
      new MutationObserver(()=>{
        try{
          const d=JSON.parse(el.textContent)
          if(!d.frame||log.frames.at(-1)?.frame===d.frame)return
          const canvas=document.querySelector('#world')
          const row={ms:performance.now(),frame:d.frame,mode:d.mode,action:d.action,speed:d.speed,
            x:d.x,z:d.z,yaw:d.yaw,camera:d.camera,backend:d.backend,drive:d.drive,
            draws:d.draws,triangles:d.triangles,
            buffer:[canvas.width,canvas.height],css:[canvas.clientWidth,canvas.clientHeight],dpr:devicePixelRatio}
          log.frames.push(row)
          requestAnimationFrame(()=>{row.nextRafMs=performance.now()})
        }catch(e){if(log.errors.length<5)log.errors.push(String(e).slice(0,200))}
      }).observe(el,{childList:true})
    },{once:true})
    window.addEventListener('pagehide',()=>{running=false})
  })
  const response=await page.goto(url+'?diagnostics=1'+(GL==='1'?'&renderer=webgl':''),{waitUntil:'domcontentloaded'})
  assert.equal(response.status(),200)
  const index=await response.body()
  const manifestBytes=await(await page.request.get(url+'version.json')).body()
  const manifest=JSON.parse(manifestBytes)
  assert.equal(sha(index),manifest.files['index.html'],'served index must match served manifest')
  if(expected)assert.equal(manifest.build,expected.build,'served build differs from local expected build')
  report.build=manifest.build
  report.indexSha=sha(index)
  report.manifestSha=sha(manifestBytes)
  report.menu=await enterGame(page)
  assert.equal(report.menu,'#newGame','fresh context must enter via New Game')
  await page.waitForFunction(()=>document.body.dataset.ready==='yes'&&document.querySelector('#diagnostics')?.dataset.frame,null,{timeout:90000})
  if(report.settleMs)await page.waitForTimeout(report.settleMs)
  const geometry=await page.evaluate(()=>{
    const pad=document.querySelector('#pad'),canvas=document.querySelector('#world')
    const p=pad.getBoundingClientRect(),c=canvas.getBoundingClientRect()
    const options=[[.7,.35],[.6,.35],[.5,.35],[.7,.45],[.5,.45],[.5,.25]]
    const look=options.map(([u,v])=>({x:Math.round(innerWidth*u),y:Math.round(innerHeight*v)}))
      .find(q=>document.elementFromPoint(q.x,q.y)?.id==='world')
    return {pad:{x:Math.round(p.left+p.width/2),y:Math.round(p.top+p.height/2),width:p.width,height:p.height},
      canvas:{x:c.x,y:c.y,width:c.width,height:c.height,buffer:[canvas.width,canvas.height]},look,
      viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,
      padTarget:document.elementFromPoint(p.left+p.width/2,p.top+p.height/2)?.id}
  })
  assert.ok(geometry.look,'no exposed world canvas point for second finger')
  assert.ok(geometry.pad.width>30&&geometry.padTarget==='pad','joystick is not exposed')
  report.surface=geometry
  const first=await page.evaluate(()=>window.duoLog.frames.at(-1))
  assert.equal(first.mode,'street')
  assert.equal(first.drive,null)
  report.renderer={backend:first.backend,buffer:first.buffer,css:first.css,dpr:first.dpr,draws:first.draws,triangles:first.triangles}
  const p=geometry.pad,l=geometry.look
  const radius=Math.round(p.width*.345*.9)
  const padPoint={id:11,x:p.x,y:p.y-radius}
  const lookPoint={id:22,x:l.x,y:l.y}
  const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints}) // no timestamp override
  for(let trial=0;trial<laps;trial++){
    const left={id:11,x:p.x,y:p.y}
    await send('touchStart',[left])
    await page.waitForTimeout(50)
    // Put both fingers down before moving the stick. Neither response
    // in this receipt can be inferred from a single-contact prelude.
    await send('touchStart',[left,lookPoint])
    await page.waitForTimeout(30)
    await send('touchMove',[padPoint,lookPoint])
    await page.waitForTimeout(250)
    await page.waitForTimeout(35)
    // 450 px rapid orbit while first contact stays continuously on the pad.
    let current=lookPoint
    const pending=[],issueStart=performance.now()
    for(let i=1;i<=12;i++){
      current={id:22,x:l.x-Math.round(450*i/12),y:l.y}
      pending.push(send('touchMove',[padPoint,current]))
      await delay(13) // external finger cadence, independent of throttled renderer
    }
    const issueEnd=performance.now()
    await Promise.all(pending)
    report.commandSweeps.push({issuedMs:clean(issueEnd-issueStart),acknowledgedMs:clean(performance.now()-issueStart)})
    await page.waitForTimeout(520)
    await send('touchEnd',[current])
    await page.waitForTimeout(130)
    await send('touchEnd',[padPoint])
    await page.waitForTimeout(400)
    if(trial===laps-1)await page.screenshot({path:join(out,'duo.png')})
  }
  const log=await page.evaluate(()=>window.duoLog)
  await writeFile(join(out,'trace.json'),JSON.stringify(log)+'\n',{flag:'wx'})
  report.traceSha=sha(await readFile(join(out,'trace.json')))
  report.trace={events:log.events.length,frames:log.frames.length,raf:log.raf.length}
  assert.deepEqual(log.errors,[],'diagnostics observer failed')
  const pointer=log.events.filter(e=>e.type.startsWith('pointer'))
  const pads=pointer.filter(e=>e.type==='pointerdown'&&e.target==='pad')
  const looks=pointer.filter(e=>e.type==='pointerdown'&&e.target==='world')
  assert.equal(pads.length,laps)
  assert.equal(looks.length,laps)
  for(let i=0;i<laps;i++){
    const padDown=pads[i],lookDown=looks[i]
    const padUp=pointer.find(e=>e.id===padDown.id&&e.type==='pointerup'&&e.ms>padDown.ms)
    const lookUp=pointer.find(e=>e.id===lookDown.id&&e.type==='pointerup'&&e.ms>lookDown.ms)
    const padMoves=pointer.filter(e=>e.id===padDown.id&&e.type==='pointermove'&&e.ms>padDown.ms&&e.ms<padUp?.ms)
    const lookMoves=pointer.filter(e=>e.id===lookDown.id&&e.type==='pointermove'&&e.ms>lookDown.ms&&e.ms<lookUp?.ms)
    const walkInput=padMoves.find(e=>e.y<padDown.y-8)
    const lookInput=lookMoves.find(e=>Math.abs(e.x-lookDown.x)>8)
    const walkBase=walkInput&&before(log.frames,walkInput.ms)
    const lookBase=lookInput&&before(log.frames,lookInput.ms)
    const walkFrame=walkInput&&walkBase&&log.frames.find(f=>f.ms>walkInput.ms&&f.ms<padUp.ms&&
      f.mode==='street'&&f.speed>.1&&distance(f,walkBase)>.005)
    const turnFrame=lookInput&&lookBase&&log.frames.find(f=>f.ms>lookInput.ms&&f.ms<lookUp.ms&&
      f.mode==='street'&&angle(f.yaw,lookBase.yaw)>.025&&
      Math.hypot(f.camera[0]-lookBase.camera[0],f.camera[2]-lookBase.camera[2])>.02)
    const raf=log.raf.filter(r=>r.ms>=lookDown.ms&&r.ms<=lookUp.ms)
    const gaps=raf.slice(1).map((r,j)=>r.ms-raf[j].ms)
    const f=log.frames.filter(r=>r.ms>=lookDown.ms&&r.ms<=lookUp.ms)
    const padFrames=log.frames.filter(r=>r.ms>=padDown.ms&&r.ms<=padUp.ms)
    const boundaryGaps=[]
    for(let n=1;n<log.raf.length;n++){
      const {ms:start}=log.raf[n-1],{ms:end}=log.raf[n]
      if(end>padDown.ms&&start<padUp.ms&&end-start>50)
        boundaryGaps.push({start:clean(start),end:clean(end),ms:clean(end-start),overlapsBoth:end>lookDown.ms&&start<lookUp.ms})
    }
    const touch=log.events.filter(e=>e.type.startsWith('touch')&&e.ms>=lookDown.ms&&e.ms<=lookUp.ms)
    const valid=!!(padUp&&lookUp&&padDown.ms<lookDown.ms&&lookUp.ms<padUp.ms&&
      walkInput&&lookInput&&walkBase&&lookBase&&walkFrame&&turnFrame&&
      walkInput.ms>lookDown.ms&&walkFrame.ms<lookUp.ms&&lookInput.ms>lookDown.ms&&
      padDown.id!==lookDown.id&&padDown.trust&&lookDown.trust&&padUp.trust&&lookUp.trust&&walkInput.trust&&lookInput.trust&&
      padDown.pointerType==='touch'&&lookDown.pointerType==='touch'&&
      touch.some(e=>e.touches===2&&e.trust)&&touch.filter(e=>e.type==='touchmove').every(e=>e.touches===2)&&
      !pointer.some(e=>e.type==='pointercancel'&&e.ms>=padDown.ms&&e.ms<=padUp.ms)&&
      f.length>=8&&raf.length>=5&&lookMoves.length>=2&&touch.filter(e=>e.type==='touchmove').length>=2&&
      !log.events.some(e=>e.type==='keydown'&&e.ms>=padDown.ms&&e.ms<=padUp.ms))
    const after=log.raf.filter(r=>r.ms>=(i?padDown.ms:log.frames[0].ms)&&r.ms<=padUp.ms)
    const arrivalGaps=after.slice(1).map((r,j)=>r.ms-after[j].ms)
    report.tests.push({trial:i+1,valid,firstFrameToPadMs:i===0?duration(padDown,log.frames[0]):undefined,sessionToPadMs:duration(padDown,log.frames[0]),arrivalRafGapsMs:i===0?describe(arrivalGaps):undefined,padRafGapsMs:describe(after.slice(1).flatMap((r,j)=>after[j].ms>=padDown.ms?[r.ms-after[j].ms]:[])),pointerIds:[padDown.id,lookDown.id],
      walkInputMs:clean(walkInput?.ms),lookInputMs:clean(lookInput?.ms),twoTouchEvents:touch.filter(e=>e.touches===2).length,
      cameraSweepEventMs:duration(lookMoves.at(-1),lookInput),cameraSweepPx:lookMoves.length?Math.abs(lookMoves.at(-1).x-lookDown.x):0,
      stickHoldMs:duration(padUp,padDown),dualHoldMs:duration(lookUp,lookDown),
      travelM:walkBase&&padUp?clean(distance(before(log.frames,padUp.ms),walkBase)):null,
      turnRad:lookBase&&lookUp?clean(angle(before(log.frames,lookUp.ms).yaw,lookBase.yaw)):null,
      walk:{inputToFirstResponseMs:duration(walkFrame,walkInput),inputToNextRafMs:duration(next(log.raf,walkInput?.ms),walkInput),
        responseToNextRafMs:duration(next(log.raf,walkFrame?.ms),walkFrame)},
      camera:{inputToFirstResponseMs:duration(turnFrame,lookInput),inputToNextRafMs:duration(next(log.raf,lookInput?.ms),lookInput),
        responseToNextRafMs:duration(next(log.raf,turnFrame?.ms),turnFrame)},
      gestureRafGapsMs:describe(gaps),hitches:{over50:gaps.filter(v=>v>50).length,over100:gaps.filter(v=>v>100).length,over200:gaps.filter(v=>v>200).length},
      boundaryGaps,padFrames:padFrames.length,dualFrames:f.length,draws:describe(f.map(r=>r.draws).filter(Number.isFinite)),triangles:describe(f.map(r=>r.triangles).filter(Number.isFinite))})
  }
  // Include frame gaps around input boundaries even if both adjacent rAFs
  // fall outside one of the short gesture windows.
  const end=next(log.raf,pointer.filter(e=>e.type==='pointerup').at(-1).ms)
  const session=log.raf.filter(r=>r.ms>=log.frames[0].ms&&r.ms<=end.ms)
  const total=session.slice(1).map((r,j)=>r.ms-session[j].ms)
  report.session={ms:duration(session.at(-1),session[0]),gaps:describe(total),
    over50:total.filter(t=>t>50).length,over100:total.filter(t=>t>100).length,over200:total.filter(t=>t>200).length,
    rates:[...new Set(log.frames.map(f=>f.buffer.join('x')))]}
  report.valid=report.tests.every(t=>t.valid&&t.travelM>.5&&t.turnRad>.5&&t.twoTouchEvents>=5)&&report.errors.length===0&&
    report.renderer.buffer.every(n=>n>0)&&report.surface.dpr===+DPR
  report.completed=new Date().toISOString()
  assert.ok(report.valid,'invalid two-contact trace; inspect report and trace')
}catch(e){failure=e;report.failure=String(e.stack??e).slice(0,1200)}
finally{
  await browser?.close()
  await local?.close()
  report.scriptSha=sha(await readFile(new URL(import.meta.url)))
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify({valid:report.valid,build:report.build,renderer:report.renderer,tests:report.tests,failure:report.failure},null,2))
}
if(failure)throw failure
