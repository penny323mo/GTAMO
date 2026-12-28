// Film one continuous normal-clock journey from the menu. Read-only measurements
// observe DOM telemetry for each rendered frame. No clock controls or scene hooks.
import {recording,closePage} from './street-video.mjs'
import {enterGame} from './enter-game.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {chromium,webkit} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {host} from '../static.mjs'

const [root,out]=process.argv.slice(2)
assert.ok(root&&out)
const {build}=JSON.parse(await readFile(root+'/version.json'))
const driver=process.env.ENGINE==='webkit'?webkit:chromium
const width=process.env.WIDE==='1'?926:669,height=width===926?428:867
await mkdir(out,{recursive:true})
const local=process.env.SITE?null:await host(root,'/GTAMO-play/play/'+build+'/')
const url=local?.url??process.env.SITE
const browser=await driver.launch(driver===chromium?{channel:'chromium'}:{})
const errors=[],events=[]
const report={build,driver:driver.name(),version:browser.version(),url:local?'loopback':url,
  script:createHash('sha256').update(await readFile(new URL(import.meta.url))).digest('hex'),
  at:new Date().toISOString(),physicalDevice:false,width,height,events,errors}
const p=await browser.newPage({...recording(out,width,height),viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true})
p.on('pageerror',e=>errors.push(e.message.slice(0,190)))
p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname])})
const key=async(key,down)=>{
  if(down)await p.keyboard.down(key)
  else await p.keyboard.up(key)
  events.push([key,down,await p.evaluate(()=>performance.now())])
}
const hold=ms=>p.waitForTimeout(ms)
try{
  const response=await p.goto(url+'?diagnostics=1&renderer=webgl',{waitUntil:'domcontentloaded'})
  assert.equal(response.status(),200)
  report.start=await enterGame(p)
  await p.locator('body[data-ready=yes]').waitFor({timeout:90000})
  assert.equal(await p.evaluate(async()=>(await (await fetch('./version.json')).json()).build),build)
  await p.evaluate(()=>{
    const el=document.querySelector('#diagnostics'),rows=[]
    // Sample the frame clock separately from the time spent submitting WebGL.
    // A MutationObserver runs after draw and can include shader or GPU stalls.
    window.strideRows=rows
    const log=()=>{
      if(!el.textContent)return
      const {frame,age,phase,action,speed,x,y,z,yaw,heading,camera}=JSON.parse(el.textContent)
      if(frame!=null&&frame!==rows.at(-1)?.frame)
        rows.push({ms:performance.now(),timeline:document.timeline.currentTime,frame,age,phase,action,speed,x,y,z,yaw,heading,camera})
    }
    log()
    new MutationObserver(log).observe(el,{childList:true})
  })
  await hold(510)
  await key('w',true);await hold(2450)
  await key('Shift',true);await hold(2900)
  await key('w',false);await key('Shift',false);await hold(860)
  await key('d',true);await hold(1010)
  await key('s',true);await hold(350);await key('d',false);await hold(1360)
  await key('Shift',true);await hold(1930)
  await key('Shift',false);await hold(950)
  await key('s',false);await hold(1080)
  const rows=await p.evaluate(()=>window.strideRows)
  report.rows=rows
  const range=rows.slice(1).map((r,i)=>Math.hypot(r.x-rows[i].x,r.z-rows[i].z))
  const actions={}
  for(const r of rows)actions[r.action]=(actions[r.action]??0)+1
  const turns=rows.map(r=>Math.abs(Math.atan2(Math.sin(r.heading-rows[0].heading),Math.cos(r.heading-rows[0].heading))))
  report.result={frames:rows.length,actions,peakSpeed:Math.max(...rows.map(r=>r.speed)),
    metres:range.reduce((a,b)=>a+b,0),maxTurn:Math.max(...turns),maxFrameStep:Math.max(...range),
    elapsedMs:rows.at(-1).ms-rows[0].ms}
  console.log(JSON.stringify(report.result))
  assert.ok(rows.length>100&&report.result.metres>12&&report.result.peakSpeed>4&&report.result.maxTurn>2.8)
  assert.ok(rows.at(-1).speed<.01)
  assert.ok(rows.slice(1).every((r,i)=>r.frame===rows[i].frame+1))
  assert.deepEqual(errors,[])
}finally{
  try{await closePage(p,out,'stride',report)}
  finally{
    await writeFile(out+'/report.json',JSON.stringify(report)+'\n',{flag:'wx'})
    await browser.close()
    await local?.close()
  }
}
