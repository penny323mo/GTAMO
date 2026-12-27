// ENGINE=chromium|webkit [SITE=.../play/ or .../play/BUILD/] [BUILD=...] node tools/hero/street-targets.mjs STAGED_DIST NEW_DIRECTORY
// Two clean public games. No game hooks, clock overrides, save edits or object repositioning.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {closePage,recording} from './street-video.mjs'
import {enterGame} from './enter-game.mjs'

const [dist,out]=process.argv.slice(2),{ENGINE='chromium',SITE,BUILD}=process.env
assert.ok(dist&&out&&process.argv.length===4,'Supply a sealed build and new output directory')
assert.ok(['chromium','webkit'].includes(ENGINE))
const sha=b=>createHash('sha256').update(b).digest('hex')
const version=await readFile(join(dist,'version.json')),{game,build,files}=JSON.parse(version)
assert.equal(game,'GTAmo');assert.match(build,/^[a-f0-9]{20}$/)
if(BUILD!==undefined)assert.equal(BUILD,build)
const path='/play/'+build+'/'
if(SITE!==undefined)assert.ok(['https://penny323mo.github.io/GTAMO-play','https://gtamo.vercel.app']
  .some(base=>SITE===base+path||SITE===base+'/play/'))
for(const name of ['index.html','assets/long.glb'])assert.equal(sha(await readFile(join(dist,name))),files[name])
const viewport={width:669,height:867}
const report={build,engine:ENGINE,site:SITE??'loopback',manifest:sha(version),script:sha(await readFile(new URL(import.meta.url))),
  started:new Date().toISOString(),viewport,physicalDevice:false,mobileEmulation:true,complete:false,
  events:[],screens:{},errors:[]}
await mkdir(out)
const local=SITE?null:await host(dist,'/GTAMO-play'+path),entry=SITE??local.url
let browser,page,scenario

// This function runs in the browser. It only reads the rendered controls,
// target marker and the public diagnostics from the same presented frame.
function observe({event,chain}){
  const d=JSON.parse(document.querySelector('#diagnostics').textContent)
  const s=d.streetPlay,mark=document.querySelector('#contactMark'),hint=document.querySelector('#context')
  const marker=mark.hidden?null:mark.dataset.kind
  function button(selector){
    const node=document.querySelector('#touch .'+selector),r=node.getBoundingClientRect()
    const x=r.x+r.width/2,y=r.y+r.height/2
    if(node.disabled||r.width<44||r.height<44||!node.contains(document.elementFromPoint(x,y)))return null
    return {x,y,label:node.getAttribute('aria-label')??node.textContent.trim()}
  }
  const attack=button('attack'),use=button('use')
  const prop=s.props.find(o=>o.id==='N-can-24.48')
  if(event==='close'&&!(attack&&s.fight&&s.other?.visible&&s.other.gap<1.25&&s.other.x>d.x))return false
  if(event==='recover'&&!(s.pose==='strike'&&s.stage==='recovery'&&s.impact?.chain===chain))return false
  if(event==='fallen'&&!(s.other?.pose==='down'&&s.impact?.frames<=18&&marker==='down'))return false
  if(event==='aim'&&!(d.age>=.92&&s.held&&s.aiming!=null&&s.other?.visible&&marker==='aim'&&
    !hint.hidden&&hint.textContent.includes('瞄準')&&use))return false
  if(event==='release'&&!(s.thrown===1&&prop?.state==='air'))return false
  if(event==='hit'&&!(s.impact?.kind==='throw'&&s.other?.pose==='hit'))return false
  if(event==='feedback'&&!(s.impact?.kind==='throw'&&marker==='fight'&&s.pose===null))return false
  const {frame,age,x,y,z,yaw,speed,backend}=d
  return {frame,age,x,y,z,yaw,speed,backend,attack,use,marker,caption:mark.hidden?'':mark.textContent.trim(),
    hint:hint.hidden?'':hint.textContent,action:s.action,pose:s.pose,stage:s.stage,offhand:s.offhand,
    dialogue:s.dialogue,locked:s.locked,hp:s.hp,targetId:s.targetId,targetHp:s.targetHp,hostiles:s.hostiles,
    held:s.held,near:s.near,aiming:s.aiming,thrown:s.thrown,impact:s.impact,other:s.other,prop}
}
async function sample(event,chain){
  const ref=await page.waitForFunction(observe,{event,chain},{timeout:7500})
  const state=await ref.jsonValue()
  await ref.dispose()
  report.events.push({scenario,event,chain,...state})
  return state
}
async function screenshot(name){
  const bytes=await page.screenshot({path:join(out,name+'.png'),timeout:15000})
  report.screens[name]={sha256:sha(bytes),bytes:bytes.length}
}
async function tap(b){
  assert.ok(b,'touch control unavailable or obscured')
  await page.touchscreen.tap(b.x,b.y)
}
async function start(name){
  scenario=name
  page=await browser.newPage({...recording(out),viewport,deviceScaleFactor:1,isMobile:true,hasTouch:true})
  page.on('pageerror',e=>report.errors.push(e.message.slice(0,160)))
  page.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),new URL(r.url()).pathname])})
  const v=await page.request.get(entry+'version.json',{maxRedirects:0})
  assert.equal(v.status(),200);assert.equal(sha(await v.body()),report.manifest)
  const url=entry+'?diagnostics=1&renderer=webgl'+(process.env.CONTACTS==='1'?'&contacts=1':'')
  const response=await page.goto(url,{waitUntil:'domcontentloaded'})
  assert.equal(response.status(),200);assert.equal(response.url(),url)
  assert.equal(sha(await response.body()),files['index.html'])
  assert.equal(await enterGame(page),'#newGame')
  await page.locator('body[data-ready=yes]').waitFor({timeout:90000})
  const spawn=await sample('spawn')
  assert.equal(spawn.near,'N-can-24.48');assert.equal(spawn.dialogue,'')
  assert.equal(spawn.offhand,false,'build must expose diagnostics.streetPlay.offhand')
  assert.equal(spawn.stage,null,'build must expose diagnostics.streetPlay.stage')
  return spawn
}

async function observeDuel(){
  await page.evaluate(()=>{
    const el=document.querySelector('#diagnostics'),frames=[]
    window.duelFrames=frames
    const sample=()=>{
      const {frame,age,x,z,streetPlay:s,contact,heading}=JSON.parse(el.textContent)
      if(!s||frames.at(-1)?.frame===frame)return
      const {pose,stage,offhand,other,impact,targetHp}=s
      frames.push({frame,age,x,z,heading,pose,stage,offhand,other,impact,targetHp,contact})
    }
    sample()
    new MutationObserver(sample).observe(el,{childList:true})
  })
}

async function verifyContact(id){
  const frames=await page.evaluate(()=>window.duelFrames)
  const path=join(out,'duel.json')
  await writeFile(path,JSON.stringify(frames)+'\n',{flag:'wx'})
  const checks=[]
  report.duel={trace:sha(await readFile(path)),frames:frames.length,checks}
  for(let i=1;i<=5;i++){
    const hits=frames.filter(d=>d.impact?.id===id&&d.impact.chain===i&&d.contact?.surface)
    const contact=hits.map(x=>x.contact.surface.gap).filter(Number.isFinite)
    const row={chain:i,samples:hits.length,hand:hits[0]?.contact?.hand,
      first:hits[0]?.frame,gap:contact.length?Math.min(...contact):null,
      firstGap:hits[0]?.contact?.surface?.gap,knuckle:hits[0]?.contact?.surface?.knuckle}
    checks.push(row)
    console.log('CONTACT',JSON.stringify(row))
  }
  for(const row of checks){
    assert.ok(row.samples>=1&&Number.isFinite(row.gap)&&row.gap<.037,'contact gap '+JSON.stringify(row))
    assert.equal(row.hand,row.chain%2?'RightHand':'LeftHand')
  }
}

async function fight(){
  await start('strike')
  if(process.env.CONTACTS==='1')await observeDuel()
  let close
  await page.keyboard.down('w')
  try{close=await sample('close')}finally{await page.keyboard.up('w')}
  const id=close.other.id
  assert.equal(close.dialogue,'');assert.match(close.attack.label,/出拳/)
  await tap(close.attack)
  let last
  for(let chain=1;chain<=5;chain++){
    const hit=await sample('recover',chain)
    assert.equal(hit.dialogue,'');assert.equal(hit.locked,true)
    assert.equal(hit.pose,'strike');assert.equal(hit.offhand,chain%2===0)
    assert.equal(hit.targetId,id);assert.equal(hit.other.id,id);assert.equal(hit.impact.id,id)
    assert.equal(hit.impact.kind,'strike');assert.equal(hit.impact.chain,chain)
    assert.equal(hit.impact.damage,chain===5?4:14);assert.equal(hit.impact.down,chain===5)
    assert.equal(hit.targetHp,Math.max(0,60-14*chain))
    assert.equal(hit.hp,100);assert.equal(hit.hostiles,chain===5?0:1)
    // An impact starts with 38 ticks (53 on knockdown). Account for the
    // variable render interval and demand the next contact exactly 30 ticks later.
    const tick=Math.round(hit.age*60)-((chain===5?53:38)-hit.impact.frames)
    if(last!==undefined)assert.equal(tick-last,30,'buffered strike missed its first eligible tick')
    last=tick
    if(chain<5){
      if(chain%2)await page.keyboard.press('f')
      else await tap(hit.attack)
      if(chain<=2)await screenshot('strike-'+chain)
    }
  }
  const down=await sample('fallen')
  assert.equal(down.other.id,id);assert.equal(down.targetHp,0)
  assert.equal(down.hostiles,0);assert.equal(down.caption,'倒地')
  await screenshot('knockdown')
  if(process.env.CONTACTS==='1')await verifyContact(id)
  await closePage(page,out,scenario,report)
}

async function projectile(){
  const spawn=await start('throw')
  await tap(spawn.use)
  // Drag the street view by 32 CSS pixels to follow the approaching pedestrian.
  await page.mouse.move(322,427);await page.mouse.down()
  try{await page.mouse.move(354,427,{steps:3})}finally{await page.mouse.up()}
  const aim=await sample('aim'),id=aim.aiming
  assert.ok(Math.abs(spawn.yaw-aim.yaw-.192)<.015)
  assert.equal(aim.held,spawn.near);assert.equal(aim.prop.state,'held')
  assert.equal(aim.other.id,id);assert.ok(aim.other.gap>2.4)
  assert.match(aim.use.label,/掟出/)
  await screenshot('aim')
  const before=await sample('before-throw')
  assert.equal(before.aiming,id);assert.equal(before.marker,'aim')
  await tap(before.use)
  const flight=await sample('release')
  assert.equal(flight.pose,'throw');assert.equal(flight.held,null);assert.equal(flight.impact,undefined)
  const hit=await sample('hit')
  assert.equal(hit.impact.id,id);assert.equal(hit.targetId,id);assert.equal(hit.other.id,id)
  assert.equal(hit.impact.kind,'throw');assert.equal(hit.impact.chain,1)
  assert.ok(hit.impact.damage>0&&hit.impact.damage<=28)
  assert.equal(hit.targetHp,60-hit.impact.damage)
  assert.ok(hit.age>flight.age&&hit.frame>flight.frame)
  assert.ok(hit.other.gap<aim.other.gap&&hit.other.visible)
  const response=await sample('feedback')
  assert.equal(response.impact.id,id);assert.equal(response.caption,'−'+hit.impact.damage)
  assert.equal(response.thrown,1);assert.equal(response.dialogue,'')
  await screenshot('throw-hit')
  await closePage(page,out,scenario,report)
}

try{
  browser=ENGINE==='chromium'?await chromium.launch({channel:'chromium'}):await webkit.launch()
  report.browser=browser.version()
  await fight()
  await projectile()
  assert.deepEqual(report.errors,[])
  report.complete=true
  console.log('STREET_TARGETS_OK',build,ENGINE,Object.keys(report.screens).length)
}catch(error){
  report.failure=String(error).slice(0,450)
  if(page&&!page.isClosed()){
    const state=await page.evaluate(observe,{event:'failure'}).catch(()=>null)
    report.events.push({scenario,event:'failure',...state})
    await screenshot('failure').catch(()=>{})
  }
  throw error
}finally{
  report.finished=new Date().toISOString()
  if(page?.video()&&!page.isClosed())await closePage(page,out,'failure',report).catch(()=>{})
  await browser?.close();await local?.close()
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
}
