// ENGINE=chromium|webkit [SITE=fixed-entry] node tools/hero/street-take.mjs DIST NEW_OUTPUT
// COMBO=1 EARLY=1 taps the next punch on contact instead of waiting for recovery.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {recording,closePage} from './street-video.mjs'
import {host} from '../static.mjs'
import {startTape,archiveTape,encodeTape} from './contact-tape.mjs'

const [dist,out]=process.argv.slice(2),{ENGINE='chromium',SITE}=process.env
assert.ok(dist&&out&&process.argv.length===4&&process.env.RECORD==='1')
assert.ok(['webkit','chromium'].includes(ENGINE))
const early=process.env.EARLY==='1'
if(early)assert.equal(process.env.COMBO,'1','EARLY requires COMBO=1')
if(SITE)assert.ok(['https://gtamo.vercel.app/play/','https://penny323mo.github.io/GTAMO-play/play/'].includes(SITE))
const sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=await readFile(join(dist,'version.json')),{build,game,files}=JSON.parse(bytes)
assert.equal(game,'GTAmo');assert.match(build,/^[a-f0-9]{20}$/)
for(const [name,h] of Object.entries(files)){
  assert.match(name,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.equal(sha(await readFile(join(dist,name))),h)
}
await mkdir(out)
const local=SITE?null:await host(dist,'/GTAMO-play/play/')
const url=SITE??local.url
const browser=ENGINE==='chromium'?await chromium.launch({channel:'chromium'}):await webkit.launch()
const report={started:new Date().toISOString(),engine:ENGINE,browser:browser.version(),physicalDevice:false,
  url:SITE??'loopback',inputs:ENGINE==='chromium'?'touch':'touch, mouse holds and Shift to sprint',manifest:sha(bytes),
  build,script:sha(await readFile(new URL(import.meta.url))),visits:0,complete:false,steps:[],errors:[]}
const width=669,height=867
const p=await browser.newPage({...recording(out,width,height),viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true})
p.on('pageerror',e=>report.errors.push(e.message.slice(0,160)))
p.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),new URL(r.url()).pathname])})
p.on('framenavigated',f=>{if(f===p.mainFrame())report.visits++})
const client=ENGINE==='chromium'?await p.context().newCDPSession(p):null
let trace,tape,scene

function observe(){
  const el=document.querySelector('#diagnostics'),frames=[],inputs=[]
  const sample=()=>{
    if(!el.textContent)return
    const d=JSON.parse(el.textContent)
    if(!d.streetPlay||frames.at(-1)?.frame===d.frame)return
    const mark=document.querySelector('#contactMark')
    frames.push({...d,ms:performance.now(),marker:mark.hidden?null:mark.dataset.kind,
      caption:mark.hidden?null:mark.textContent.trim()})
  }
  const watcher=new MutationObserver(sample)
  watcher.observe(el,{childList:true})
  for(const type of ['pointerdown','pointerup','pointercancel'])document.addEventListener(type,e=>{
    const b=e.target.closest?.('button,#pad')
    inputs.push({type,ms:performance.now(),frame:frames.at(-1)?.frame??0,id:e.pointerId,
      trusted:e.isTrusted,pointer:e.pointerType,x:e.clientX,y:e.clientY,
      control:b?.id||b?.dataset?.key,label:b?.getAttribute('aria-label')??b?.textContent.trim()})
  },{capture:true,passive:true})
  for(const type of ['keydown','keyup'])document.addEventListener(type,e=>{
    if(!e.repeat)inputs.push({type,ms:performance.now(),frame:frames.at(-1)?.frame??0,trusted:e.isTrusted,control:e.code})
  },{capture:true,passive:true})
  sample()
  return {frames,inputs}
}

function mark(label,d){
  const s=d.streetPlay
  const row={label,frame:d.frame,age:d.age,x:d.x,z:d.z,yaw:d.yaw,hp:s.hp,target:s.targetHp,
    id:s.other?.id,gap:s.other?.gap,pose:s.pose,action:s.action,hint:s.hint,drive:d.drive,vehicle:s.hail?.id}
  report.steps.push(row)
  console.log(label,d.frame,d.age.toFixed(2),d.x.toFixed(2),d.z.toFixed(2),d.yaw.toFixed(2),
    d.speed.toFixed(1),s.pose,s.hp,s.targetHp,s.other?.gap?.toFixed(2),s.action,s.hint)
  return d
}
async function when(label,predicate,timeout=6500){
  const ref=await p.waitForFunction(predicate,trace,{timeout})
  const d=await ref.jsonValue();await ref.dispose()
  return mark(label,d)
}
async function now(){return trace.evaluate(t=>t.frames.at(-1))}
async function button(selector,dx=0,dy=0){
  const point=await p.waitForFunction(({selector,dx,dy})=>{
    const e=document.querySelector(selector)
    if(!e||e.disabled)return false
    const r=e.getBoundingClientRect(),x=r.left+r.width*(.5+dx),y=r.top+r.height*(.5+dy)
    if(r.width<44||r.height<44||!e.contains(document.elementFromPoint(x,y)))return false
    return {x,y}
  },{selector,dx,dy},{timeout:4000})
  const result=await point.jsonValue();await point.dispose()
  return result
}
async function tap(sel){
  const pt=await button(sel)
  await p.touchscreen.tap(pt.x,pt.y)
}
async function down(points){
  if(client)await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points.map((pt,i)=>({...pt,id:i+1}))})
  else{assert.equal(points.length,1);await p.mouse.move(points[0].x,points[0].y);await p.mouse.down()}
}
async function drag(x,y){
  if(client)await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y,id:1}]})
  else await p.mouse.move(x,y,{steps:3})
}
async function up(){
  if(client)await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  else await p.mouse.up()
}
async function hold(sel,label,until,timeout){
  await down([await button(sel)])
  try{return await when(label,until,timeout)}finally{await up()}
}
async function swipe(dx){
  await down([{x:322,y:427}])
  try{await drag(322+dx,427)}finally{await up()}
}
async function move(label,dx,dz,sprint,until){
  const d=await now(),a=d.yaw
  const f=dx*Math.sin(a)+dz*Math.cos(a),r=dz*Math.sin(a)-dx*Math.cos(a)
  const points=[await button('#pad',r*.37,-f*.37)]
  if(sprint&&client)points.push(await button('#touch .run'))
  if(sprint&&!client)await p.keyboard.down('Shift')
  try{
    await down(points)
    try{return await when(label,until,6500)}finally{await up()}
  }finally{if(sprint&&!client)await p.keyboard.up('Shift')}
}

// From the real title screen, go straight to the same pedestrian without
// throwing anything first. Use only the visible attack button. Check both
// animated skeletons and the mesh gap before accepting each of the five hits.
async function punches(){
  const d=await move('approach',1,0,false,t=>{
    const a=t.frames.at(-1),s=a.streetPlay
    return s.fight&&s.other?.visible&&s.other.gap<1.21&&s.other.x>a.x&&a
  })
  const id=d.streetPlay.other.id,rows=[]
  // Resolve the visible control once before the first strike. Looking up its
  // bounds again on every hit would consume part of the five-tick contact.
  const pad=early?await button('#touch .attack'):null
  if(pad)await p.touchscreen.tap(pad.x,pad.y)
  for(let i=1;i<=5;i++){
    if(!early)await tap('#touch .attack')
    const h=early?await p.evaluateHandle(({trace,i,id})=>new Promise((resolve,reject)=>{
      // Observe the first matching draw, without waiting for the next RAF.
      // Playwright still sends every trusted tap through the visible button.
      const watch=new MutationObserver(check)
      const timer=setTimeout(()=>{watch.disconnect();reject(new Error('no contact '+i))},3800)
      function check(){
        const a=trace.frames.at(-1),hit=a?.streetPlay.impact
        if(hit?.id===id&&hit.kind==='strike'&&hit.chain===i){
          clearTimeout(timer);watch.disconnect();resolve(a)
        }
      }
      watch.observe(document.querySelector('#diagnostics'),{childList:true})
      check()
    }),{trace,i,id}):await p.waitForFunction(({trace,i,id})=>{
      const a=trace.frames.at(-1),s=a.streetPlay
      return s.impact?.id===id&&s.impact.kind==='strike'&&s.impact.chain===i&&a
    },{trace,i,id},{timeout:3800})
    if(pad&&i<5)await p.touchscreen.tap(pad.x,pad.y)
    const hit=mark('contact-'+i,await h.jsonValue());await h.dispose()
    assert.equal(hit.streetPlay.targetHp,Math.max(0,60-i*14))
    if(i<5&&!early){
      await when('recover-'+i,t=>{
        const a=t.frames.at(-1),s=a.streetPlay
        return s.pose==='strike'&&s.stage==='recovery'&&a.contact?.stagePhase>=.135&&a
      })
    }
  }
  await when('down',t=>{const a=t.frames.at(-1);return a.streetPlay.other?.pose==='down'&&a})
  await p.waitForTimeout(1100)
  const range=await trace.evaluate(t=>t.frames.flatMap(f=>{
    const a=f.streetPlay,c=f.contact
    if(a.impact?.kind!=='strike'||a.pose!=='strike'||a.stage!=='active'||!c?.surface)return []
    return [{frame:f.frame,chain:a.impact.chain,id:a.impact.id,body:!!c.bodyHook,
      fold:!!c.fold,hand:c.hand,y:c.knuckle[1]-f.y,gap:c.surface.gap}]
  }))
  for(let i=1;i<=5;i++){
    const part=range.filter(x=>x.chain===i)
    assert.ok(part.length&&part.every(x=>x.id===id))
    assert.ok(part.every(x=>x.hand===(i%2?'RightHand':'LeftHand')))
    const nearest=part.filter(x=>x.gap!==null).sort((a,b)=>a.gap-b.gap)[0]
    assert.ok(nearest&&nearest.gap<.06,'no real mesh contact on strike '+i)
    rows.push({...nearest,arrival:part[0].y})
  }
  report.punches=rows
  assert.deepEqual(rows.map(r=>r.body),[false,false,true,false,false])
  assert.deepEqual(rows.map(r=>r.fold),[false,false,true,false,false])
  assert.ok(rows[4].arrival-rows[2].arrival>.12,'third punch never changed level')
}

// Use the trusted pointer event's observed frame, never the timestamp at
// which Node requested a tap. Keep partial timing evidence on a missed chain.
function earlyTaps(frames,inputs){
  const arrivals=Array.from({length:5},(_,i)=>frames.find(f=>{
    const hit=f.streetPlay.impact
    return hit?.kind==='strike'&&hit.chain===i+1
  }))
  return inputs.filter(e=>e.type==='pointerdown'&&e.control==='KeyF').map((e,i)=>{
    const index=frames.findIndex(f=>f.frame===e.frame),d=frames[index],s=d?.streetPlay
    const last=arrivals[i-1],hit=arrivals[i]
    const next=frames.slice(index+1).find(f=>f.age>d?.age)
    return {punch:i+1,frame:e.frame,ms:e.ms,trusted:e.trusted,pointer:e.pointer,
      pose:s?.pose,stage:s?.stage,stagePhase:d?.contact?.stagePhase,chain:s?.impact?.chain,
      previousId:s?.impact?.id,afterContactMs:last?e.ms-last.ms:null,
      nextFrame:next?.frame,nextStage:next?.streetPlay.stage,
      arrival:hit?.frame,arrivalMs:hit?.ms,hand:hit?.contact?.hand,id:hit?.streetPlay.impact?.id}
  })
}
function verifyEarly(){
  assert.equal(report.earlyTaps.length,5)
  for(const [i,t] of report.earlyTaps.entries()){
    const hit=report.punches[i]
    assert.ok(t.trusted&&t.pointer==='touch'&&t.ms<=t.arrivalMs&&t.frame<t.arrival)
    assert.equal(t.hand,hit.hand)
    assert.equal(t.id,hit.id)
    if(!i)continue
    assert.equal(t.chain,i)
    assert.equal(t.previousId,hit.id)
    assert.equal(t.pose,'strike')
    assert.equal(t.stage,'active','tap arrived after contact on strike '+i)
    assert.ok(t.stagePhase>=0&&t.stagePhase<1&&t.afterContactMs!==null&&t.afterContactMs>=0)
    // A tap on the last active frame might only be consumed during recovery.
    assert.equal(t.nextStage,'active','no active simulation step left on strike '+i)
  }
}

async function play(){
  const r=await p.goto(url+'?diagnostics=1&renderer=webgl&contacts=1',{waitUntil:'domcontentloaded'})
  assert.equal(r.status(),200);assert.equal(sha(await r.body()),files['index.html'])
  trace=await p.evaluateHandle(observe)
  if(process.env.COMBO==='1'&&process.env.TAPE==='1')tape=await p.evaluateHandle(startTape)
  await tap('#newGame')
  await p.waitForTimeout(490)
  await tap('#startJourney')
  await p.locator('body[data-ready=yes]').waitFor({timeout:90000})
  const start=await when('spawn',t=>t.frames.at(-1))
  assert.equal(start.streetPlay.near,'N-can-24.48')
  assert.equal(await p.evaluate(async()=>(await (await fetch('./version.json')).json()).build),build)
  if(process.env.COMBO==='1')return punches()
  await tap('#touch .use')
  await swipe(32)
  const aim=await when('aim',t=>{const d=t.frames.at(-1),s=d.streetPlay;return d.age>=1.02&&s.held&&s.aiming!=null&&d})
  const id=aim.streetPlay.aiming
  assert.equal(aim.streetPlay.held,start.streetPlay.near)
  await tap('#touch .use')
  const hit=await when('throw',t=>{const d=t.frames.at(-1);return d.streetPlay.impact?.kind==='throw'&&d})
  assert.equal(hit.streetPlay.impact.id,id)
  assert.equal(hit.streetPlay.targetHp,52)
  await swipe(-32)
  await when('forward',t=>{const d=t.frames.at(-1);return Math.abs(d.yaw-Math.PI/2)<.015&&d})
  const close=await move('close',1,0,true,t=>{const d=t.frames.at(-1),s=d.streetPlay;return s.fight&&s.other?.gap<1.49&&s.other.x>d.x&&d})
  assert.equal(close.streetPlay.other.id,id)
  await tap('#touch .attack')
  const jab=await when('jab',t=>{const d=t.frames.at(-1);return d.streetPlay.impact?.kind==='strike'&&d})
  assert.equal(jab.streetPlay.targetHp,38)
  assert.equal(jab.streetPlay.impact.id,id)
  const guard=await hold('#touch .guard','guard',t=>{const d=t.frames.at(-1);return d.streetPlay.canCounter&&d})
  assert.equal(guard.streetPlay.hp,100)
  await tap('#touch .attack')
  const answer=await when('counter',t=>{const d=t.frames.at(-1);return d.streetPlay.impact?.kind==='counter'&&d})
  assert.equal(answer.streetPlay.targetHp,8);assert.equal(answer.streetPlay.impact.id,id)
  await when('ready',t=>{const d=t.frames.at(-1);return !d.streetPlay.locked&&d})
  await tap('#touch .kick')
  const finish=await when('down',t=>{const d=t.frames.at(-1);return d.streetPlay.other?.pose==='down'&&d})
  assert.equal(finish.streetPlay.impact.id,id);assert.equal(finish.streetPlay.targetHp,0)
  assert.equal(finish.streetPlay.hostiles,0)
  await when('clear',t=>{const d=t.frames.at(-1);return !d.streetPlay.locked&&d})

  await move('sprint',1,0,true,t=>{const d=t.frames.at(-1);return d.x>=30.88&&d})
  await move('kerb',0,1,false,t=>{const d=t.frames.at(-1);return d.z>=-4.22&&d})
  const roadside=await when('roadside',t=>{const d=t.frames.at(-1);return d.age>=13&&d.streetPlay.canHail&&d},32000)
  await tap(roadside.streetPlay.action==='hail'?'#touch .use[aria-label="截車"]':'#touch .hail[aria-label="截車"]')
  const h=await when('call',t=>{const d=t.frames.at(-1);return d.streetPlay.hail&&d})
  const car=h.streetPlay.hail
  assert.equal(car.kind,'car');assert.ok(car.speed>0)
  const stop=await when('waiting',t=>{const d=t.frames.at(-1);return d.streetPlay.hail?.phase==='waiting'&&d.streetPlay.canPull&&d},14200)
  assert.equal(stop.streetPlay.hail.id,car.id);assert.equal(stop.streetPlay.hail.speed,0)
  await tap('#touch .pull')
  const pull=await when('pull',t=>{const d=t.frames.at(-1);return d.streetPlay.takeover?.phase==='pull'&&d},14000)
  assert.equal(pull.streetPlay.takeover.id,car.id);assert.equal(pull.drive,null)
  const free=await when('vacant',t=>{const d=t.frames.at(-1);return d.streetPlay.near?.startsWith('vacant-')&&d})
  assert.equal(free.streetPlay.escaped[0].id,car.id);assert.equal(free.streetPlay.near,'vacant-'+car.id)
  await tap('#touch .use')
  await when('seat',t=>{const d=t.frames.at(-1);return d.drive==='car'&&d})
  await hold('#touch .run','drive',t=>{const d=t.frames.at(-1);return d.speed>7&&d})
  await hold('#touch .jump','brake',t=>{const d=t.frames.at(-1);return d.drive&&Math.abs(d.speed)<.01&&d})
  await tap('#touch .use')
  const leaving=await when('exit',t=>{const d=t.frames.at(-1);return !d.drive&&d})
  if(leaving.disembark!==undefined){
    await when('doorOpen',t=>{const d=t.frames.at(-1);return d.disembark>.3&&d.doorFrame?.leaf>.99&&d})
    // Hit the disabled control at its actual screen coordinates. A locator
    // waiting for enabled here would turn this into a second boarding action.
    const locked=await p.locator('#touch .use').evaluate(button=>{
      const r=button.getBoundingClientRect()
      return {x:r.x+r.width/2,y:r.y+r.height/2,label:button.dataset.label,
        disabled:button.disabled,ready:button.classList.contains('ready')}
    })
    assert.ok(locked.disabled&&!locked.ready&&locked.label==='落車中')
    assert.ok(leaving.streetPlay.action==='none'&&leaving.streetPlay.doorMotion==='exiting')
    await p.touchscreen.tap(locked.x,locked.y)
    await p.keyboard.press('e')
    await when('onFoot',t=>{const d=t.frames.at(-1);return !d.drive&&d.disembark===undefined&&d})
    await move('free',1,0,false,t=>{const d=t.frames.at(-1);return !d.drive&&d.speed>=1.75&&d})
  }
  await p.waitForTimeout(860)
}

async function archive(){
  if(!trace)return
  const {data,shots}=tape?await trace.evaluate((data,t)=>({data,shots:t.stop()}),tape):{data:await trace.jsonValue()}
  const bytes=JSON.stringify(data)+'\n'
  const {frames,inputs}=data
  await writeFile(join(out,'trace.json'),bytes,{flag:'wx'})
  report.trace=sha(bytes);report.draws=frames.length;report.actions=inputs.length
  report.untrusted=inputs.filter(i=>!i.trusted).length
  if(early)report.earlyTaps=earlyTaps(frames,inputs)
  report.frameGaps=frames.filter((d,i)=>i&&(d.frame!==frames[i-1].frame+1||d.age<frames[i-1].age)).length
  if(frames.length)mark('last',frames.at(-1))
  if(tape&&report.punches)scene=await archiveTape(tape,shots,frames,report,out)
}
function time(file){
  const txt=execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','packet=pts_time','-of','json',join(out,file)])
  return JSON.parse(txt).packets.map(q=>Number(q.pts_time)).sort((a,b)=>a-b)
}
try{
  try{await play()}finally{
    try{await archive()}finally{await closePage(p,out,'journey',report)}
  }
  const video=(await readdir(out)).filter(n=>n.endsWith('.webm'))
  assert.equal(video.length,1)
  const points=time(video[0]);assert.deepEqual(time('journey.mp4'),points)
  assert.ok(points.length>0&&points.every((x,i)=>Math.abs(x-i/25)<.001))
  report.frames=points.length
  if(scene)await encodeTape(scene,report,out)
  assert.equal(report.visits,1);assert.equal(report.untrusted,0);assert.equal(report.frameGaps,0)
  assert.deepEqual(report.errors,[])
  if(early)verifyEarly()
  report.complete=true
  console.log('ONE_TAKE',ENGINE,build,report.draws,points.length,report.visits)
}catch(e){
  report.failure=String(e).slice(0,360)
  throw e
}finally{
  report.finished=new Date().toISOString()
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  await browser.close();await local?.close()
}
