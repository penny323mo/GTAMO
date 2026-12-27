// [ENGINE=chromium|webkit] [APPROACH=edge|near] [BUILD=...] [SITE=.../play/] node tools/hero/duel-play.mjs SEALED_DIST NEW_DIRECTORY
// One uninterrupted take, from the title buttons through a kick, reply and block.
// An independent, unrecorded launch checks the release and body before filming.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {closePage} from './street-video.mjs'

const [dist,out]=process.argv.slice(2),{ENGINE='chromium',APPROACH='edge',SITE,BUILD}=process.env
assert.ok(dist&&out&&process.argv.length===4,'Supply a sealed build and a new output directory')
assert.ok(['chromium','webkit'].includes(ENGINE))
assert.ok(['edge','near'].includes(APPROACH))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const manifest=await readFile(join(dist,'version.json')),{build,...payload}=JSON.parse(manifest)
const {game,files}=payload
assert.equal(game,'GTAmo');assert.match(build,/^[a-f0-9]{20}$/)
if(BUILD!==undefined)assert.equal(BUILD,build)
const scope='/play/'+build+'/'
if(SITE!==undefined)assert.ok(['https://penny323mo.github.io/GTAMO-play','https://gtamo.vercel.app']
  .some(base=>SITE===base+scope||SITE===base+'/play/'))
const html=await readFile(join(dist,'index.html'),'utf8')
const release=html.match(/<meta name="afterlight-release" content="([a-f0-9]{64})">/)?.[1]
assert.ok(release)
const sw=await readFile(join(dist,'sw.js'),'utf8')
const header='const BUILD='+JSON.stringify(build)+',FILES='+JSON.stringify({...files,'version.json':sha(manifest)})+';\n'
assert.ok(sw.startsWith(header),'Worker and build manifest disagree')
assert.equal(sha(JSON.stringify(payload)+sw.slice(header.length)).slice(0,20),build)
for(const [name,digest] of Object.entries(files)){
  assert.match(name,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.equal(sha(await readFile(join(dist,name))),digest,name)
}
for(const key of ['index.html','assets/long.glb'])assert.ok(files[key])
const viewport={width:669,height:867},mobile={viewport,deviceScaleFactor:1,isMobile:true,hasTouch:true}
const report={started:new Date().toISOString(),engine:ENGINE,site:SITE??'loopback',build,
  manifest:sha(manifest),release,script:sha(await readFile(new URL(import.meta.url))),
  viewport,approachMode:APPROACH,physicalDevice:false,complete:false,errors:[],holds:ENGINE==='chromium'?'touch':'mouse'}
await mkdir(out)
async function save(name,data){
  const bytes=JSON.stringify(data)+'\n'
  await writeFile(join(out,name),bytes,{flag:'wx'})
  return sha(bytes)
}
const local=SITE?null:await host(dist,'/GTAMO-play'+scope),entry=SITE??local.url
let browser,page,capture,cdp

// All state belongs to the observer's private handle. No game hooks, injected
// input events, global variables, storage writes or changes to the clock.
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
  sample()
  return {frames,inputs}
}
async function launch(record){
  const p=await browser.newPage({...mobile,...(record?{recordVideo:{dir:out,size:{width:670,height:868}}}:{})})
  if(record)page=p
  p.on('pageerror',e=>report.errors.push(e.message.slice(0,180)))
  p.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),new URL(r.url()).pathname])})
  try{
    const v=await p.request.get(entry+'version.json',{maxRedirects:0})
    assert.equal(v.status(),200);assert.equal(sha(await v.body()),report.manifest)
    const url=entry+'?diagnostics=1&contacts=1&renderer=webgl'
    const navigate=await p.goto(url,{waitUntil:'domcontentloaded'})
    assert.equal(navigate.status(),200);assert.equal(navigate.url(),url)
    assert.equal(sha(await navigate.body()),files['index.html'])
    const trace=await p.evaluateHandle(observe)
    if(record)capture=trace
    const menu=p.locator('#titleMenu[aria-busy=false] #newGame:enabled')
    await menu.waitFor({state:'visible',timeout:30000})
    // Give both uncut title screens real reading time in the movie.
    if(record)await p.waitForTimeout(850)
    await menu.tap()
    const destination=await p.locator('#startName').textContent()
    assert.match(destination,/羅馬街/)
    if(record)await p.waitForTimeout(700)
    await p.locator('#startJourney').tap()
    await p.locator('body[data-ready=yes]').waitFor({timeout:90000})
    await p.waitForFunction(t=>t.frames.length>0,trace,{timeout:10000})
    const first=await trace.evaluate(t=>t.frames[0])
    const body=await p.evaluate(()=>({...document.body.dataset,
      release:document.querySelector('meta[name=afterlight-release]')?.content}))
    const {mode,zoneId,backend,look,joints,parts,visibleCuts,x,y,z,roma,frame,streetPlay:s,service}=first
    assert.equal(frame,1);assert.equal(mode,'street');assert.equal(body.ready,'yes');assert.equal(body.release,release)
    assert.ok(look&&joints>0&&parts>0&&roma);assert.equal(s.hp,100);assert.equal(s.pose,null)
    assert.equal(s.near,'N-can-24.48');assert.equal(service.stop,'roma');assert.equal(service.save,'new')
    const identity={mode,zoneId,backend,look,joints,parts,visibleCuts,x,y,z,roma,
      focus:body.focus,ready:body.ready,release:body.release,destination}
    const key=record?'filming':'preflight'
    const proof=await save(key+'.json',{body,first,identity,build,manifest:report.manifest})
    report[key]={proof,identity,at:new Date().toISOString()}
    if(record)assert.deepEqual(identity,report.preflight.identity)
    assert.deepEqual(report.errors,[])
    console.log(key,build,backend,zoneId,joints,parts,first.frame)
  }finally{if(!record)await p.context().close()}
}

// Read the visible controls on the same frame as the trigger. Do not
// manufacture events or click through another element covering the centre.
function check({trace,when,radius}){
  const d=trace.frames.at(-1),s=d?.streetPlay
  if(!s)return false
  function control(selector,up=0){
    const b=document.querySelector(selector),r=b.getBoundingClientRect()
    const x=r.left+r.width/2,y=r.top+r.height/2-r.width*up
    if(b.disabled||r.width<44||r.height<44||!b.contains(document.elementFromPoint(x,y)))return false
    return {x,y}
  }
  const n=s.other
  if(when==='walk')return control('#pad',.38)
  if(when==='approach'&&s.fight&&n?.visible&&n.gap<radius&&n.x>d.x){
    return {id:n.id,gap:n.gap,frame:d.frame}
  }
  if(when==='kick'&&n?.visible&&n.gap<1.772&&n.x>d.x)return control('#touch .kick')
  if(when==='reply'&&s.hp===88&&s.targetHp===38)return control('#touch .guard')
  if(when==='blocked'&&s.hp===88&&s.pose==='guard'&&(s.canCounter||s.hint==='擋住咗！')){
    const start=trace.frames.find(f=>f.streetPlay.canCounter||f.streetPlay.hint==='擋住咗！')
    if(d.age-start.age>=.125)return start.frame
  }
  if(when==='release'&&s.pose!=='guard'&&n?.pose!=='strike'&&s.hp===88)return d.frame
  return false
}
async function wait(when){
  const ref=await page.waitForFunction(check,{trace:capture,when,radius:APPROACH==='edge'?2.18:1.27},{timeout:12000})
  const state=await ref.jsonValue()
  await ref.dispose()
  return state
}
async function hold(point,until){
  if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...point,id:1}]})
  else{await page.mouse.move(point.x,point.y);await page.mouse.down()}
  try{return await wait(until)}finally{
    if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    else await page.mouse.up()
  }
}
async function duel(){
  if(ENGINE==='chromium')cdp=await page.context().newCDPSession(page)
  const near=report.approach=await hold(await wait('walk'),'approach')
  console.log('approach',near.id,near.gap,near.frame)
  const kick=await wait('kick')
  await page.touchscreen.tap(kick.x,kick.y)
  const guard=await wait('reply')
  report.blockFrame=await hold(guard,'blocked')
  report.endFrame=await wait('release')
}

// Read actual state edges, never anticipated timings or the closest frame of
// an exchange. The first HP/counter change is the frame that has to connect.
function analyse({inputs,frames}){
  const tick=d=>Math.round(d.age*60),gaps=[],skips=[],pauses=[],events=[]
  let maxMs=0,repeated=0
  for(let i=1;i<frames.length;i++){
    const d=frames[i],prev=frames[i-1],s=d.streetPlay,p=prev.streetPlay,n=s.other
    const ms=d.ms-prev.ms,steps=tick(d)-tick(prev)
    if(d.frame!==prev.frame+1||steps<0||ms<0)gaps.push([prev.frame,d.frame,steps,ms])
    if(ms>1000/30)pauses.push([d.frame,ms])
    if(steps>1)skips.push([d.frame,steps-1])
    if(!steps)repeated++
    maxMs=Math.max(maxMs,ms)
    const kind=s.targetHp<p.targetHp?'kick':s.hp<p.hp?'reply':
      (!p.canCounter&&s.canCounter||s.hint==='擋住咗！'&&p.hint!==s.hint)?'blocked':null
    if(!kind)continue
    const kick=kind==='kick',probe=kick?'kick':'reply',aim=kick?'torso':kind==='blocked'?'arms':'shirt'
    const surface=d.contact?.[probe]??null,limit=kick?.022:.043
    const active=[]
    for(let j=i;j<frames.length&&tick(frames[j])-tick(d)<6;j++){
      const v=frames[j],state=v.streetPlay
      const actor=kick?state:state.other
      if((kick?actor.pose==='kick':actor?.pose==='strike')&&actor.stage==='active'){
        active.push({frame:v.frame,tick:tick(v),phase:kick?v.contact?.stagePhase:actor.stagePhase,
          target:v.contact?.[probe]?.target,gap:v.contact?.[probe]?.gap})
      }
    }
    const absent=[0,1,2,3,4,5].filter(k=>!active.some(a=>a.tick===tick(d)+k))
    const event={kind,frame:d.frame,tick:tick(d),ms:d.ms,steps,wallMs:ms,impactFrame:s.impactFrame,
      hp:[p.hp,s.hp],targetHp:[p.targetHp,s.targetHp],id:s.targetId,pose:s.pose,stage:s.stage,
      other:n,canCounter:s.canCounter,hint:s.hint,impact:s.impact,aim,surface,limit,active,absent,
      drawn:s.impactFrame===true&&s.stage==='active'&&n?.stage==='active'&&active[0]?.frame===d.frame,
      connected:surface?.target===aim&&Number.isFinite(surface.gap)&&surface.gap>=0&&surface.gap<limit&&
        surface.vertices>0&&surface.triangles>0}
    events.push(event)
    console.log('DUEL',kind,d.frame,tick(d),aim,surface?.gap,'absent',JSON.stringify(absent))
  }
  report.inputs=inputs
  report.events=events
  report.cadence={frames:frames.length,gaps,skips,pauses,repeated,maxMs,
    notes:'skips are simulated ticks between presented states, pauses exceed 33.3 ms. Neither is an encoded frame count.'}
}

function verify(){
  const {inputs,events,cadence}=report
  const holds=report.holds
  const controls=[['newGame','touch'],['startJourney','touch'],['pad',holds],['KeyG','touch'],['KeyQ',holds]]
  assert.deepEqual(inputs.map(e=>[e.type,e.control,e.pointer]),
    controls.flatMap(([b,k])=>['pointerdown','pointerup'].map(type=>[type,b,k])))
  assert.ok(inputs.every((e,i)=>e.trusted&&(!i||e.ms>=inputs[i-1].ms)&&(!(i%2)||e.id===inputs[i-1].id)))
  assert.deepEqual(cadence.gaps,[],'Lost diagnostics or non-monotone time')
  assert.deepEqual(events.map(e=>e.kind),['kick','reply','blocked'])
  const [hit,reply,block]=events
  for(const event of events){
    assert.equal(event.id,report.approach.id)
    assert.equal(event.other?.id,event.id)
    assert.equal(event.other.visible,true)
  }
  assert.deepEqual([hit.pose,hit.other.pose,hit.impact.kind,hit.impact.id,hit.impact.damage,hit.impact.frames],
    ['kick','hit','kick',hit.id,22,38])
  assert.deepEqual([reply.pose,reply.other.pose,block.pose,block.other.pose],['hit','strike','guard','strike'])
  assert.ok(block.canCounter||block.hint==='擋住咗！')
  assert.deepEqual(events.map(e=>e.hp),[[100,100],[100,88],[88,88]])
  assert.deepEqual(events.map(e=>e.targetHp),[[60,38],[38,38],[38,38]])
  assert.ok(inputs[6].frame<hit.frame&&inputs[8].frame>=reply.frame&&inputs[8].frame<block.frame&&
    inputs[9].frame>=block.frame&&report.endFrame>block.frame)
  report.flow=true
  assert.ok(events.every(e=>e.drawn),'Missing active pose on the impact frame')
  assert.ok(events.every(e=>e.connected),'Missing or distant contact on the actual impact frame')
  assert.deepEqual(report.errors,[])
}

async function validateFilm(video){
  const run=promisify(execFile)
  async function packets(path){
    const {stdout}=await run('ffprobe',['-v','error','-select_streams','v:0','-show_entries','packet=pts_time',
      '-of','json',path])
    const values=JSON.parse(stdout).packets.map(p=>Number(p.pts_time)).sort((a,b)=>a-b)
    assert.ok(values.length>0&&values.every(Number.isFinite))
    return values
  }
  const source=await packets(await video.path()),movie=await packets(join(out,'duel.mp4'))
  // Compare presentation timestamps in display order, including B-frames.
  const relative=pts=>pts.map(v=>Math.round((v-pts[0])*1e6))
  const times=relative(source)
  report.video={frames:source.length,outputFrames:movie.length,
    timing:await save('pts.json',{webm:source,mp4:movie}),
    timelineBreaks:times.flatMap((v,i)=>i&&v-times[i-1]!==40000?[i]:[])}
  assert.deepEqual(relative(movie),times,'Encoding changed the recording timeline')
  assert.deepEqual(report.video.timelineBreaks,[],'Missing or repeated video timestamps')
}

try{
  browser=ENGINE==='chromium'?await chromium.launch({channel:'chromium'}):await webkit.launch()
  report.browser=browser.version()
  await launch(false)
  await launch(true)
  await duel()
  const trace=await capture.jsonValue()
  report.trace=await save('frames.json',trace)
  analyse(trace)
  const stream=page.video()
  await closePage(page,out,'duel',report)
  await validateFilm(stream)
  verify()
  report.complete=true
  console.log('DUEL_PLAY_OK',ENGINE,build,report.video.frames,report.cadence.frames)
}catch(e){
  report.failure=String(e).slice(0,500)
  throw e
}finally{
  try{
    if(!report.trace&&capture&&page&&!page.isClosed()){
      const trace=await capture.jsonValue()
      report.trace=await save('frames.json',trace)
      analyse(trace)
    }
    if(page&&!page.isClosed())await closePage(page,out,'duel',report)
  }finally{
    await browser?.close()
    await local?.close()
    report.finished=new Date().toISOString()
    await save('report.json',report)
  }
}
