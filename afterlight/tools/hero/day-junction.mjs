// node tools/hero/day-junction.mjs LABEL STAGED_DIST [PRIOR_REPORT]
// One continuous walk from MGM. Read diagnostics only, drive through real key and pointer events.
import {enterGame} from './enter-game.mjs'
import {chromium} from 'playwright'
import {host} from '../static.mjs'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const [label,dist,prior]=process.argv.slice(2)
assert.match(label,/^[a-z0-9-]+$/)
assert.ok(dist,'Supply a staged dist')
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const replay=hash(await readFile(new URL(import.meta.url)))
const {build}=JSON.parse(await readFile(dist+'/version.json'))
assert.match(build,/^[0-9a-f]{20}$/)
if(process.env.BUILD)assert.equal(build,process.env.BUILD)
const reference=prior?JSON.parse(await readFile(prior)):null
if(reference){
  assert.equal(reference.pass,true)
  assert.equal(reference.replay,replay,'Different replay')
}
const dir='evidence/day-junction/'+label
await mkdir('evidence/day-junction',{recursive:true})
await mkdir(dir)
const shots={},errors=[],legs=[]
const report={label,build,replay,engine:'chromium',physicalDevice:false,navigations:0,shots,legs,errors}
console.log('Evidence',dir,build)
const local=await host(dist,'/GTAMO-play/')
let browser,page
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const delta=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
const state=()=>page.evaluate(()=>{
  const {x,y,z,yaw,speed,frame,zoneId,retained,safeCamera,clock,triangles,draws,geo,age,camera,
    heading,drive,target,wet,backend}=JSON.parse(document.querySelector('#diagnostics').textContent)
  return {x,y,z,yaw,speed,frame,zoneId,retained,safeCamera,clock,triangles,draws,geo,age,camera,
    heading,drive,target,wet,backend,zh:document.querySelector('#street strong').textContent,
    pt:document.querySelector('#street small').textContent}
})
async function aim(direction,dy=0){
  for(let i=0;i<4;i++){
    const {yaw,frame}=await state(),error=wrap(direction-yaw)
    if(!dy&&Math.abs(error)<.0031)return
    const dx=Math.max(-360,Math.min(360,Math.round(-error/.006)))
    await page.mouse.move(520,295)
    await page.mouse.down()
    await page.mouse.move(520+dx,295+dy,{steps:3})
    await page.mouse.up()
    await page.waitForFunction(f=>Number(document.querySelector('#diagnostics').dataset.frame)>f+2,frame)
    dy=0
  }
  assert.ok(Math.abs(wrap((await state()).yaw-direction))<.0031,'Camera drag failed')
}
async function move(point,run){
  const start=await state(),dx=point.x-start.x,dz=point.z-start.z,len=Math.hypot(dx,dz)
  await aim(Math.atan2(dx,dz))
  if(run)await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  let trace
  try{
    trace=await page.evaluate(({point,dx,dz,len,run})=>new Promise((resolve,reject)=>{
      const el=document.querySelector('#diagnostics'),zones=[]
      let last,count=0,longestStep=0,best=len,progress=performance.now()
      function frame(){
        const d=JSON.parse(el.textContent)
        if(!d.safeCamera||!d.triangles||d.drive||!Number.isFinite(d.x+d.z)||Math.abs(d.y)>.16)
          return reject(Error('Invalid frame '+d.frame+' at '+d.x+','+d.z))
        if(!last||last.zoneId!==d.zoneId)zones.push({id:d.zoneId,frame:d.frame,x:d.x,z:d.z})
        if(last)longestStep=Math.max(longestStep,Math.hypot(d.x-last.x,d.z-last.z))
        last=d;count++
        const remaining=((point.x-d.x)*dx+(point.z-d.z)*dz)/len
        if(remaining<(run?2.6:.105))return resolve({count,longestStep,zones})
        if(remaining<best-.1){best=remaining;progress=performance.now()}
        if(performance.now()-progress>4000)return reject(Error('Blocked at '+d.x+','+d.z))
        requestAnimationFrame(frame)
      }
      frame()
    }),{point,dx,dz,len,run})
  }finally{
    await page.keyboard.up('w')
    if(run)await page.keyboard.up('Shift')
  }
  await page.waitForFunction(()=>JSON.parse(document.querySelector('#diagnostics').textContent).speed<.01,null,{timeout:6500})
  assert.ok(trace.longestStep<1.2,'Discontinuous movement')
  const end=await state()
  assert.ok(end.safeCamera&&end.triangles>0&&end.zoneId>=1&&end.frame>start.frame)
  legs.push({point,run,...trace,end:{x:end.x,z:end.z,frame:end.frame}})
}
async function walk(x,z,lock=false){
  const point={x,z}
  if(distance(await state(),point)>4.6)await move(point,true)
  for(let i=0;i<3&&distance(await state(),point)>.14;i++)await move(point,false)
  const d=await state()
  console.log('walk',x,z,d.x.toFixed(2),d.z.toFixed(2),d.zoneId,d.zh)
  assert.ok(distance(d,point)<(lock?.15:.45),'Missed '+x+','+z)
}
async function shot(name,x,z,yaw,lift){
  await walk(x,z,true)
  await aim(yaw,lift)
  await page.waitForTimeout(1100)
  const d=await state()
  const [a,b,c]=d.camera,[u,v,w]=d.target
  const elevation=Math.atan2(b-v,Math.hypot(a-u,c-w))
  assert.ok(Math.abs(wrap(Math.atan2(u-a,w-c)-yaw))<.004,'Camera obstructed')
  assert.ok(distance(d,{x,z})<.15&&d.safeCamera&&d.triangles>0&&d.speed<.01&&d.drive===null)
  const bytes=await page.screenshot({path:dir+'/'+name+'.png'})
  const after=await state()
  assert.ok(distance(after,d)<.001&&delta(after.camera,d.camera)<.005,'Camera moved during capture')
  shots[name]={...d,elevation,sha256:hash(bytes)}
  console.log(name,d.yaw.toFixed(4),elevation.toFixed(4),d.camera.map(n=>+n.toFixed(2)),d.triangles)
  if(reference){
    const old=reference.shots[name]
    assert.ok(distance(d,old)<.25&&delta(d.camera,old.camera)<.28,'Camera position differs at '+name)
    assert.ok(Math.abs(wrap(d.yaw-old.yaw))<.0061&&Math.abs(elevation-old.elevation)<.002,'View differs at '+name)
  }
}
try{
  browser=await chromium.launch({channel:'chromium'})
  report.version=browser.version()
  page=await browser.newPage({viewport:{width:1067,height:602},deviceScaleFactor:1.2,isMobile:true,hasTouch:true})
  page.on('framenavigated',f=>{if(f===page.mainFrame())report.navigations++})
  page.on('pageerror',e=>errors.push(String(e).slice(0,220)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))})
  page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname])})
  const url=local.url+'?start=mgm&renderer=webgl&diagnostics=1'
  assert.equal((await page.goto(url,{waitUntil:'domcontentloaded'})).status(),200)
  await enterGame(page,{allowLegacy:build==='1cc4534e0ebbc8f0b998'})
  await page.locator('body[data-ready=yes][data-offline=ready]').waitFor({timeout:100000})
  await page.waitForFunction(()=>Number(document.querySelector('#diagnostics')?.dataset.frame)>8)
  assert.equal(await page.evaluate(async()=>(await(await fetch('./version.json')).json()).build),build)
  const initial=report.initial=await state()
  assert.equal(initial.zh,'澳門美高梅')
  assert.ok(distance(initial,{x:-460.334,z:381.08})<.1)
  await aim(Math.PI,52)
  for(const [x,z] of [[-460,360],[-465.44,343.55],[-483,336],[-483,278],[-452,260],[-416,251],[-401.5,244.2]])await walk(x,z)
  // East approach, Avenida Dr. Sun Yat-Sen at Avenida 24 de Junho. Distances are in-game metres.
  await shot('far',-406.5,244.5,-1.505,0)
  await shot('middle',-429,247,-1.538,28)
  await shot('near',-450.9,251,-1.96,59)
  assert.equal(page.url(),url)
  assert.equal(report.navigations,1)
  assert.ok(new Set(legs.flatMap(t=>t.zones.map(z=>z.id))).size>=2,'No zone handoff')
  assert.deepEqual(errors,[])
  report.pass=true
}catch(e){
  report.failure=String(e).slice(0,450)
  console.error(report.failure)
  if(page){
    console.error(await state().catch(()=>null))
    await page.screenshot({path:dir+'/failure.png',timeout:5000}).catch(()=>{})
  }
  process.exitCode=1
}finally{
  try{await browser?.close()}finally{await local.close()}
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n',{flag:'wx'})
}
