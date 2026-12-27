// Live controls only. No gameplay state writes, internal commands, clock changes or teleports.
// ENGINE=chromium node tools/hero/bus-crossing.mjs LABEL STAGED_DIST
// Optional SITE=https://gtamo.vercel.app/play/<build>/ BUILD=<build> (dist then optional).
import {enterGame} from './enter-game.mjs'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {readFile,writeFile,mkdir,mkdtemp} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const [label,dist]=process.argv.slice(2)
assert.match(label,/^[a-z0-9-]+$/)
assert.ok(['chromium','webkit'].includes(process.env.ENGINE??'chromium'))
const engine=process.env.ENGINE==='webkit'?webkit:chromium
const site=process.env.SITE
assert.ok(dist||site&&process.env.BUILD,'Supply a staged dist, or SITE and BUILD')
const staged=dist?JSON.parse(await readFile(dist+'/version.json')).build:undefined
const build=process.env.BUILD??staged
assert.match(build,/^[0-9a-f]{20}$/)
if(dist)assert.equal(build,staged,'Expected build does not match staged dist')
if(site){
  const roots=['https://penny323mo.github.io/GTAMO-play/','https://gtamo.vercel.app/']
  assert.ok(roots.some(r=>[r,r+'play/',r+'play/'+build+'/'].includes(site)),'Unapproved site or mismatched release entry')
}
const base='evidence/south/'+label+'/'+engine.name()
await mkdir('evidence/south/'+label,{recursive:true})
let dir=base
try{await mkdir(dir)}catch(e){
  if(e.code!=='EEXIST')throw e
  dir=await mkdtemp(base+'-')
}
console.log('Evidence',dir,'build',build)
const local=site?null:await host(dist,'/GTAMO-play/')
const entry=site??local.url
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
const context=await browser.newContext({viewport:{width:1067,height:602},deviceScaleFactor:1.2,isMobile:true,hasTouch:true})
const page=await context.newPage()
const errors=[],samples=[],shots={}
const report={label,build,physicalDevice:false,site:site??'loopback',navigations:0,version:browser.version(),trace:[],route:[],engine:engine.name(),samples,shots,errors}
page.on('framenavigated',frame=>{if(frame===page.mainFrame())report.navigations++})
page.on('pageerror',e=>errors.push(String(e).slice(0,220)))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))})
page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname])})
const state=()=>page.evaluate(()=>{
  const {x,y,z,yaw,speed,frame,zoneId,retained,safeCamera,clock,triangles,draws,geo,age,camera,
    heading,drive,streetPlay:{near,depot,action}}=JSON.parse(document.querySelector('#diagnostics').textContent)
  return {heading,drive,near,depot,action,condition:document.querySelector('#bodywork').textContent,
    label:document.querySelector('#touch .use').getAttribute('aria-label'),x,y,z,yaw,speed,frame,zoneId,retained,safeCamera,clock,triangles,draws,geo,age,camera,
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
    await page.waitForFunction(({dx,dz,x,z,len})=>{
      const d=JSON.parse(document.querySelector('#diagnostics').textContent)
      return ((x-d.x)*dx+(z-d.z)*dz)/len<.57
    },{dx,dz,x,z,len},{timeout:10000+len*500})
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
  assert.ok(d.safeCamera&&d.triangles>0&&!d.retained)
  return d
}

// Leave the public lot east of the lighting column at (-479.141,429.074).
// The final five points follow service way 1306409531 in the OSM snapshot.
const path=[[-478,396],[-477,404],[-474.5,415],[-473.7,425],[-474.3,436],
 [-475.78,444.41],[-479.19,455.74],[-485.94,469.67],[-494.45,481.88],[-501.07,493]]
report.route=path
function target(z){
 for(let i=1;i<path.length;i++){
   const [x0,z0]=path[i-1],[x1,z1]=path[i]
   if(z<=z1)return x0+(x1-x0)*(z-z0)/(z1-z0)
 }
 throw Error('Missed stopping point')
}
async function drive(board){
 const held=new Set()
 async function press(want){
   for(const k of held)if(!want.has(k)){await page.keyboard.up(k);held.delete(k)}
   for(const k of want)if(!held.has(k)){await page.keyboard.down(k);held.add(k)}
 }
 let prev=board,lastProgress=board,braking=false,crossed=false
 const deadline=Date.now()+110000
 try{
   while(Date.now()<deadline){
     const d=await state()
     if(d.frame<=prev.frame){await page.waitForTimeout(30);continue}
     const dt=d.age-prev.age,rate=dt>0?wrap(d.heading-prev.heading)/dt:0
     const diff=wrap(Math.atan2(target(d.z+6.8)-d.x,6.8)-d.heading)-rate*.117
     const want=new Set()
     if(d.z+d.speed*d.speed/24+.06*d.speed>=482.2)braking=true
     if(braking)want.add('Space')
     else{
       if(d.speed<5.35)want.add('w')
       if(Math.abs(diff)>.023+.07*dt)want.add(diff>0?'a':'d')
     }
     report.trace.push({frame:d.frame,age:d.age,x:d.x,y:d.y,z:d.z,speed:d.speed,heading:d.heading,zone:d.zoneId,
       retained:d.retained,depot:d.depot,cam:d.safeCamera,body:d.condition,keys:[...want]})
     if(d.z-lastProgress.z>4.9||prev.zoneId!==d.zoneId){
       console.log('drive',d.x.toFixed(2),d.z.toFixed(2),d.speed.toFixed(2),d.heading.toFixed(2),d.zoneId,d.condition,d.safeCamera)
       lastProgress=d
     }
     assert.ok(d.age-lastProgress.age<4.8,'no forward progress for 4.8 sim seconds')
     assert.ok(dt>=0&&Math.hypot(d.x-prev.x,d.z-prev.z)<=17*dt+.01,'discontinuous motion')
     assert.ok(d.zoneId===prev.zoneId||d.zoneId===prev.zoneId+1,'unexpected zone change')
     assert.equal(d.drive,'bus');assert.equal(d.depot,220050)
     assert.equal(d.retained,false);assert.equal(d.condition,'車況 100%')
     assert.ok(d.safeCamera&&d.triangles>0)
     assert.ok(Math.abs(target(d.z)-d.x)<2.5,'off route')
     if(d.zoneId!==board.zoneId){
       assert.ok(d.zoneId>board.zoneId&&Math.hypot(d.x-shots.departure.x,d.z-shots.departure.z)>=82)
       crossed=true
     }
     await press(want)
     if(braking&&d.speed<.01){
       assert.ok(crossed,'never changed zone during the drive')
       return
     }
     prev=d
     await page.waitForTimeout(56)
   }
   throw Error('Driving timed out')
 }finally{await press(new Set())}
}
async function boardBus(){
 await page.locator('#touch .use').tap()
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#diagnostics').textContent).drive==='bus',null,{timeout:6500})
}
try{
 const url=entry+'?start=mgm&renderer=webgl&diagnostics=1'
 const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
 assert.equal(page.url(),url)
 assert.equal(response.status(),200)
 await enterGame(page)
 await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:100000})
 await page.waitForFunction(()=>Number(document.querySelector('#diagnostics')?.dataset.frame)>8)
 report.release=await page.evaluate(async()=>{
   const worker=navigator.serviceWorker.controller
   const ch=new MessageChannel()
   const info=await new Promise((ok,no)=>{
     const timer=setTimeout(()=>no(Error('Service worker version timeout')),6500)
     ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();ok(e.data)}
     worker.postMessage('version',[ch.port2])
   })
   const manifest=await(await fetch('./version.json')).json()
   return {worker:new URL(worker.scriptURL).pathname,controller:info.build,manifest:manifest.build}
 })
 assert.deepEqual(report.release,{worker:new URL(entry).pathname+'sw.js',controller:build,manifest:build})
 const arrival=await shot('departure')
 assert.equal(arrival.zh,'澳門美高梅')
 await aim(0,63)
 await walk(-460,401);await walk(-476.16,399.74);await aim(-2.688)
 const door=await shot('door')
 assert.equal(door.near,'depot-220050');assert.equal(door.label,'揸巴士')
 await boardBus()
 const board=await shot('board')
 assert.equal(board.depot,220050);assert.equal(board.label,'落車')
 assert.equal(board.zoneId,arrival.zoneId)
 await drive(board)
 const stop=await shot('parked')
 assert.ok(stop.zoneId>board.zoneId&&stop.z-board.z>82)
 assert.equal(stop.condition,'車況 100%')
 assert.equal(stop.label,'落車');assert.equal(stop.depot,220050)
 await page.locator('#touch .use').tap()
 await page.waitForFunction(()=>!JSON.parse(document.querySelector('#diagnostics').textContent).drive,null,{timeout:6500})
 const foot=await shot('alight')
 assert.equal(foot.drive,null);assert.equal(foot.near,'depot-220050');assert.equal(foot.label,'揸巴士')
 const landed=Math.hypot(foot.x-stop.x,foot.z-stop.z)
 assert.ok(landed>3.7&&landed<4.6,'not at the front door')
 await boardBus()
 const again=await shot('reboard')
 assert.equal(again.depot,220050);assert.equal(again.label,'落車')
 assert.ok(Math.hypot(again.x-stop.x,again.z-stop.z,again.y-stop.y)<.05)
 assert.ok(Math.abs(wrap(again.heading-stop.heading))<.001)
 assert.equal(again.condition,stop.condition);assert.equal(again.zoneId,stop.zoneId)
 assert.equal(foot.zoneId,stop.zoneId)
 assert.equal(report.navigations,1);assert.equal(page.url(),url)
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
