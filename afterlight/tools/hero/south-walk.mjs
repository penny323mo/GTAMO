// Live controls only. Navigation and screenshots share the same uninterrupted walk.
import {enterGame} from './enter-game.mjs'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const [label,dist]=process.argv.slice(2)
assert.match(label,/^[a-z0-9-]+$/)
const engine=process.env.ENGINE==='webkit'?webkit:chromium
const site=process.env.SITE
const direct=process.env.DIRECT==='1'
if(direct)assert.equal(process.env.RIDE,'1')
if(site)assert.ok(/^https:\/\/(penny323mo\.github\.io\/GTAMO-play|gtamo\.vercel\.app)\/(?:[a-z0-9-]+\/)*$/.test(site))
const local=site?null:await host(dist,'/GTAMO-play/')
const dir='evidence/south/'+label+'/'+engine.name()
await mkdir(dir,{recursive:true})
const build=JSON.parse(await readFile(dist+'/version.json')).build
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
const context=await browser.newContext({viewport:{width:1067,height:602},deviceScaleFactor:1.2,isMobile:true,hasTouch:true})
const page=await context.newPage()
const errors=[],samples=[],shots={},crossings=[]
const report={label,build,direct,engine:engine.name(),physicalDevice:false,site:site??'loopback',samples,shots,crossings,errors}
page.on('pageerror',e=>errors.push(String(e).slice(0,220)))
page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname])})
const state=()=>page.evaluate(()=>{
  const {x,y,z,yaw,speed,frame,zoneId,retained,safeCamera,clock,triangles,draws,geo,age,camera}=JSON.parse(document.querySelector('#diagnostics').textContent)
  return {x,y,z,yaw,speed,frame,zoneId,retained,safeCamera,clock,triangles,draws,geo,age,camera,
    zh:document.querySelector('#street strong').textContent,pt:document.querySelector('#street small').textContent}
})
const still=async()=>page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#diagnostics').textContent).speed)<.035,null,{timeout:8500})
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
async function aim(heading,lift=0){
  for(let i=0;i<4;i++){
    const {yaw,frame}=await state(),diff=wrap(heading-yaw)
    if(!lift&&Math.abs(diff)<.0033)return
    const drag=Math.max(-360,Math.min(360,Math.round(-diff/.006)))
    await page.mouse.move(520,295)
    await page.mouse.down()
    await page.mouse.move(520+drag,295+lift,{steps:3})
    await page.mouse.up()
    await page.waitForFunction(f=>Number(document.querySelector('#diagnostics').dataset.frame)>f+2,frame)
    lift=0
  }
  assert.ok(Math.abs(wrap((await state()).yaw-heading))<.005,'camera drag failed')
}
async function walk(x,z){
  const before=await state(),dx=x-before.x,dz=z-before.z,len=Math.hypot(dx,dz)
  await aim(Math.atan2(dx,dz))
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  try{
    const observed=await page.evaluate(({dx,dz,x,z,len})=>new Promise((resolve,reject)=>{
      const trace=[],until=performance.now()+10000+len*500
      let prev,frames=0,longestStep=0
      function check(){
        const {x:px,z:pz,frame,zoneId,triangles,safeCamera}=JSON.parse(document.querySelector('#diagnostics').textContent)
        if(!safeCamera||!(triangles>0)||!Number.isFinite(px+pz))return reject(Error('invalid camera or empty draw at '+frame))
        if(!prev||prev.zoneId!==zoneId)trace.push({x:px,z:pz,frame,zoneId,triangles})
        if(prev)longestStep=Math.max(longestStep,Math.hypot(px-prev.x,pz-prev.z))
        prev={x:px,z:pz,zoneId}
        frames++
        if(((x-px)*dx+(z-pz)*dz)/len<.57)return resolve({trace,frames,longestStep})
        if(performance.now()>until)return reject(Error('blocked at '+px+','+pz))
        requestAnimationFrame(check)
      }
      check()
    }),{dx,dz,x,z,len})
    crossings.push(observed)
    assert.ok(observed.longestStep<1.2,'movement discontinuity')
  }finally{await page.keyboard.up('w');await page.keyboard.up('Shift')}
  await still()
  const d=await state()
  samples.push({...d,waypoint:[x,z]})
  console.log('walk',x,z,d.x.toFixed(2),d.z.toFixed(2),d.zoneId,d.zh,d.triangles,d.draws)
  assert.ok(Math.hypot(x-d.x,z-d.z)<2.4,'route drift at '+x+','+z)
  // MGM is deliberately outside the Rua de Roma resident envelope.
  assert.ok(d.safeCamera&&d.zoneId>=1&&d.frame>before.frame&&d.triangles>0)
  assert.equal(d.retained,shots.departure.retained,'crossed resident envelope unexpectedly')
}
async function shot(name,yaw){
  if(yaw!=null)await aim(yaw)
  await page.waitForTimeout(950)
  const d=await state()
  const bytes=await page.screenshot({path:dir+'/'+name+'.png'})
  shots[name]={...d,sha256:createHash('sha256').update(bytes).digest('hex')}
  console.log(name,d.zh,d.yaw.toFixed(3),d.triangles,d.draws)
  assert.ok(d.safeCamera)
}
async function ride(){
  if(!direct){
    await walk(-460,401)
    await walk(-476.16,399.74)
  }
  await aim(-2.688)
  const use=page.locator('#touch .use')
  const getDrive=()=>page.evaluate(()=>{
    const s=JSON.parse(document.querySelector('#diagnostics').textContent)
    const {action,near,depot}=s.streetPlay
    const touch=document.querySelector('#touch'),jump=touch.querySelector('.jump')
    return {x:s.x,y:s.y,z:s.z,frame:s.frame,age:s.age,near,depot,drive:s.drive,action,speed:s.speed,
      key:jump.dataset.key,jump:jump.getAttribute('aria-label'),gear:document.querySelector('#gear').textContent,
      brakeKeys:[...touch.querySelectorAll('.jump,.reverse,[data-key="Space"],[data-key="BrakeReverse"],[data-key="Reverse"]')].map(b=>b.dataset.key),
      condition:document.querySelector('#bodywork').textContent,safe:s.safeCamera,
      label:document.querySelector('#touch .use').getAttribute('aria-label')}
  })
  const trip=report.ride=[]
  const look=async label=>{
    await shot(label);const r=await getDrive();trip.push({stage:label,...r})
    console.log(label,r.near,r.depot,r.label,r.drive,r.condition,r.z)
    assert.equal(r.safe,true)
    assert.deepEqual(r.brakeKeys,[r.drive?'BrakeReverse':'Space'])
    assert.equal(r.key,r.brakeKeys[0])
    assert.equal(r.jump,r.drive?'煞車':'跳躍')
    if(r.drive){
      assert.equal(r.drive,'bus')
      assert.equal(r.gear,'N')
      assert.equal(r.speed,0)
    }
    return r
  }
  const door=await look('door')
  assert.equal(door.near,'depot-220050');assert.equal(door.label,'揸巴士')
  await use.tap()
  await page.waitForFunction(()=>JSON.parse(document.querySelector('#diagnostics').textContent).drive==='bus')
  const board=await look('board')
  assert.equal(board.depot,220050);assert.equal(board.label,'落車')
  assert.equal(await page.locator('#repairHeading').getAttribute('hidden')!==null,true)
  assert.equal(await page.locator('#serviceDistance').textContent(),'巴士 · 可落車')
  const press=async (button,key)=>{
    if(!direct)return page.keyboard.down(key)
    const b=await page.locator('#touch .'+button).boundingBox()
    assert.ok(b)
    await page.mouse.move(b.x+b.width/2,b.y+b.height/2)
    await page.mouse.down()
  }
  const release=key=>direct?page.mouse.up():page.keyboard.up(key)
  await press('run','w')
  try{
    await page.waitForFunction(()=>JSON.parse(document.querySelector('#diagnostics').textContent).z>=406,null,{timeout:13000})
  }finally{await release('w')}
  const coasting=await getDrive()
  assert.ok(coasting.drive==='bus'&&coasting.speed>0&&coasting.gear==='D')
  await press('jump','Space')
  try{
    await page.waitForFunction(direct=>{
      const d=JSON.parse(document.querySelector('#diagnostics').textContent)
      const gear=document.querySelector('#gear').textContent
      if(d.drive!=='bus'||!d.safeCamera||d.speed<0||gear==='R')throw Error('unexpected reverse while stopping')
      if(direct&&!document.querySelector('#touch .jump.pressed[data-key="BrakeReverse"]'))throw Error('brake did not latch')
      return d.speed===0&&gear==='N'&&document.querySelector('#speed').textContent==='0'
    },direct,{timeout:8500})
  }finally{await release('Space')}
  const rest=await page.evaluate(()=>new Promise((resolve,reject)=>{
    let first,last,count=0
    const timer=setTimeout(()=>reject(Error('bus stop observation timed out')),14000)
    function observe(){
      const q=s=>document.querySelector(s)
      const {drive,safeCamera,speed,x,z,age,frame}=JSON.parse(q('#diagnostics').textContent)
      first??={x,z,age,frame}
      if(drive!=='bus'||!safeCamera||speed!==0||Math.hypot(x-first.x,z-first.z)>=.002||
         q('#gear').textContent!=='N'||q('#speed').textContent!=='0'||q('#touch .pressed')||q('#stick').style.transform){
        clearTimeout(timer);reject(Error('bus drifted after brake release'));return
      }
      if(last!==frame){last=frame;count++}
      if(age-first.age>=.52&&count>=4){
        clearTimeout(timer);resolve({first,last:{x,z,age,frame},count});return
      }
      requestAnimationFrame(observe)
    }
    observe()
  }))
  report.braking={input:direct?'BrakeReverse':'Space',coasting,rest}
  const parked=await look('stop')
  assert.ok(parked.z-board.z>=10);assert.equal(parked.condition,'車況 100%')
  await use.tap();await page.waitForFunction(()=>!JSON.parse(document.querySelector('#diagnostics').textContent).drive)
  const foot=await look('alight')
  assert.equal(foot.drive,null);assert.equal(foot.near,'depot-220050')
  await use.tap();await page.waitForFunction(()=>JSON.parse(document.querySelector('#diagnostics').textContent).drive==='bus')
  const again=await look('again')
  assert.equal(again.depot,220050)
  assert.ok(Math.hypot(again.x-parked.x,again.z-parked.z)<.05)
  assert.deepEqual(errors,[])
  report.pass=true
}
try{
  const response=await page.goto((site??local.url)+'?start='+(direct?'zone-b':'mgm')+'&renderer=webgl&diagnostics=1',{waitUntil:'domcontentloaded'})
  assert.equal(response.status(),200)
  report.choice=await enterGame(page)
  assert.equal(report.choice,'#visitGame')
  await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:100000})
  await page.waitForFunction(()=>Number(document.querySelector('#diagnostics')?.dataset.frame)>8)
  assert.equal(await page.evaluate(async()=>(await(await fetch('./version.json')).json()).build),build)
  await shot('departure')
  assert.equal(shots.departure.zh,direct?'新城B區':'澳門美高梅')
  if(!direct)await aim(0,63)
  if(process.env.RIDE==='1')await ride()
  else{
    const route=[[-460,401],[-465,414],[-480,423],[-516,432,'east',.785],[-590,470],[-636,480,'middle',-1.06],[-795,514],[-900,528,'west',-1.31]]
    for(const [x,z,name,angle] of route){
      await walk(x,z)
      if(name){
        await shot(name,angle)
        if(process.env.BASELINE!=='1')assert.equal(shots[name].zh,'新城B區')
        if(name==='east')await shot('back-to-mgm',-Math.PI+.12)
        if(process.env.STOP===name)break
      }
    }
    if(!process.env.STOP){
      assert.ok(new Set(samples.map(s=>s.zoneId)).size>=5,'worker views stopped advancing')
      const observed=[...new Set(crossings.flatMap(s=>s.trace.map(t=>t.zoneId)))]
      console.log('observed zones',observed,'frames',crossings.reduce((n,c)=>n+c.frames,0))
      assert.ok(observed.length>=6,'less than six observed worker views')
    }
  }
  assert.deepEqual(errors,[])
  report.pass=true
}catch(e){
  report.failure=String(e).slice(0,450)
  console.error(report.failure,await state().catch(()=>null))
  await page.screenshot({path:dir+'/failure.png',timeout:5000}).catch(()=>{})
  process.exitCode=1
}finally{
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n')
  await browser.close();await local?.close()
}
