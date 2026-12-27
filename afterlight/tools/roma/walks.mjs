// Exercises the actual PWA, without injected poses, renderer hooks or GPU overrides.
import {enterGame} from '../hero/enter-game.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {walks,regions} from '../../src/world/walks.ts'

const name=process.argv[2]??'walks',engine=process.env.ENGINE==='webkit'?webkit:chromium
const release=process.env.RELEASE??'dist',backend=process.env.RENDERER??'webgl'
assert.match(name,/^[a-z0-9-]+$/)
assert.ok(['auto','webgl'].includes(backend))
const {build}=JSON.parse(await readFile(join(release,'version.json')))
const out=join('evidence','roma',name,engine.name()+'-walks-'+backend)
await mkdir(out,{recursive:true})
const hosted=process.env.SITE?null:await host(release,'/GTAMO-play/')
const url=hosted?.url??process.env.SITE
assert.ok(hosted||['https://penny323mo.github.io/GTAMO-play/','https://gtamo.vercel.app/'].includes(url))
const report={build,site:hosted?'loopback':url,engine:engine.name(),backend,device:'desktop',entries:[],screens:{},errors:[]}
let browser
const shot=async(page,id)=>{
  const data=await page.screenshot({path:join(out,id+'.png')})
  report.screens[id]=createHash('sha256').update(data).digest('hex')
}
async function session(mobile){
  const viewport=mobile?{width:390,height:844}:{width:1140,height:684}
  const context=await browser.newContext({viewport,deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile})
  const page=await context.newPage(),key=page.keyboard
  page.on('pageerror',e=>report.errors.push(String(e).slice(0,165)))
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,160))})
  page.on('response',r=>{if(r.status()>=400)report.errors.push([new URL(r.url()).pathname,r.status()])})
  if(process.env.TRACE_GUIDE){
    const log=report.guideEvents??=[]
    page.on('console',m=>{
      if(m.text().startsWith('guide-trace '))log.push(JSON.parse(m.text().slice(12)))
    })
    await page.addInitScript(()=>{
      for(const type of ['pointerdown','pointerup','pointercancel','click','visibilitychange','blur','focus']){
        window.addEventListener(type,e=>{
          const a=e.target
          if((type==='blur'||type==='focus')&&a!==window)return
          const $=id=>document.getElementById(id)
          console.debug('guide-trace '+JSON.stringify({event:type,trusted:e.isTrusted,target:a?.id||a?.tagName,
            button:a?.closest?.('button')?.id,open:$('map')?.open,paused:!$('pause')?.hidden,
            hidden:document.hidden,frame:$('diagnostics')?.dataset.frame,x:e.clientX,y:e.clientY}))
        },{passive:true,capture:true})
      }
    })
  }
  page.setDefaultTimeout(11000)
  const press=async l=>mobile?l.tap():l.click()
  const touch=async s=>press(page.locator(s))
  const state=()=>page.locator('#diagnostics').evaluate(e=>JSON.parse(e.textContent))
  const hidden=async s=>page.locator(s).waitFor({state:'hidden'})
  const boot=async id=>{
    const start=await page.goto(url+'?diagnostics=1&renderer='+backend+'&start='+id,{waitUntil:'domcontentloaded'})
    assert.equal(start.status(),200)
    await enterGame(page)
    await page.waitForSelector('body[data-ready=yes]',{timeout:90000})
    const loaded=await page.evaluate(async()=>await (await fetch('./version.json')).json())
    assert.equal(loaded.build,build)
    await page.waitForFunction(()=>Number(document.querySelector('#diagnostics').dataset.frame)>6)
    const d=await state(),s=walks.find(v=>v.id===id)??walks[0]
    assert.ok(Math.hypot(d.x-s.point[0],d.z-s.point[1])<.02)
    assert.equal(d.backend,backend==='auto'?'WebGPU':'WebGL2')
  }
  const header=async()=>{
    const rect=await page.evaluate(()=>['guidePin','status'].map(id=>document.getElementById(id).getBoundingClientRect().toJSON()))
    assert.ok(rect[0].right<=rect[1].left,'HUD overlap '+JSON.stringify(rect))
  }
  await boot(mobile?'lotus':'unexpected')
  await header()
  if(!mobile){
    await key.press('m');await page.waitForSelector('#map[open]')
    const frame=(await state()).frame
    await key.press('w')
    await key.press('ArrowRight')
    assert.equal((await state()).frame,frame)
    await key.press('Escape');await hidden('#map');await hidden('#pause')
    await touch('#menu');await touch('#atlas')
    await page.waitForSelector('#map[open]')
    await touch('#guideClose');await hidden('#map')
    assert.ok(await page.locator('#pause').isVisible())
    await touch('#resume')
  }
  async function region(s){
    await touch('#guidePin')
    try{await page.waitForSelector('#map[open]')}
    catch(error){
      report.failedVisit=s.id
      await shot(page,'guide-failed-'+s.id).catch(()=>{})
      report.lastState=await state().catch(()=>null)
      throw error
    }
    await press(page.locator('#guideRegions button').nth(regions.indexOf(s.region)))
  }
  const sizes=[[390,844],[844,390],[320,568],[568,320]]
  if(mobile){
    for(const [w,h] of sizes){
      await page.setViewportSize({width:w,height:h})
      await header()
      await region(w>h?walks[10]:walks[5])
      for(const r of [0,1,2]){
        await press(page.locator('#guideRegions button').nth(r))
        const checks=await page.locator('#map').evaluate(m=>{
          const visible=s=>Array.from(m.querySelectorAll(s)).map(e=>{
            const b=e.getBoundingClientRect()
            return b.left>=0&&b.right<=innerWidth+.1&&b.top>=0&&b.bottom<=innerHeight+.1&&b.height>=43&&
              e.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))
          })
          return {usable:visible('#guideGo,#guideClose,#guideRegions button,#guidePins button'),overflow:m.scrollWidth-m.clientWidth}
        })
        assert.ok(checks.usable.length===9&&checks.usable.every(Boolean)&&checks.overflow===0,w+' '+r+' '+JSON.stringify(checks))
        if(r===1)await shot(page,'map-'+w)
      }
      await touch('#guideClose')
    }
    await page.setViewportSize(viewport)
  }
  const travel=async(s,i)=>{
    await region(s)
    await touch('#map[open] '+(i%2?'[data-pin=':'[data-walk=')+s.id+']')
    const picked=page.locator('#map[open] #guideStops [data-walk='+s.id+']')
    assert.equal(await picked.getAttribute('aria-pressed'),'true')
    if(!mobile&&i%4===0)await shot(page,'guide-'+s.id)
    const old=await state()
    await touch('#guideGo')
    await hidden('#map')
    await page.waitForFunction(f=>Number(document.querySelector('#diagnostics').dataset.frame)>f+6,old.frame)
    const d=await state()
    assert.ok(Math.hypot(d.x-s.point[0],d.z-s.point[1])<.025,s.id+' arrived '+[d.x,d.z])
    assert.ok(d.yaw===s.yaw&&Math.abs(d.y-d.ground)<.03&&Math.abs(d.speed)<.01,JSON.stringify({id:s.id,expected:s.yaw,actual:d.yaw,y:d.y,floor:d.ground,speed:d.speed}))
    assert.ok(d.zoneId>old.zoneId&&d.wet===old.wet)
    assert.deepEqual(d.look,old.look)
    await header()
    const id=i===12?'roma-night':(mobile?'mobile-':'')+s.id
    await shot(page,id)
    const item={id,position:[d.x,d.y,d.z],name:await page.locator('#street strong').textContent(),
      camera:d.camera,draws:d.draws,triangles:d.triangles,zone:d.zoneId,retained:d.retained,frame:d.frame}
    assert.equal(item.name,s.zh)
    report.entries.push(item)
    if(!mobile){
      await key.down('Shift');await key.down('w')
      await page.waitForFunction(([x,z])=>{
        const p=JSON.parse(document.querySelector('#diagnostics').textContent)
        return p.action==='run'&&Math.hypot(p.x-x,p.z-z)>=4
      },s.point,{timeout:4800})
      await key.up('w');await key.up('Shift')
      const p=await state()
      item.jog=Math.hypot(p.x-d.x,p.z-d.z)
      item.lateral=Math.abs((p.x-d.x)*Math.cos(s.yaw)-(p.z-d.z)*Math.sin(s.yaw))
      assert.ok(item.lateral<.3,id+' lateral '+item.lateral)
    }
    console.log(id,item.name,item.draws,item.triangles,Math.round((item.jog||0)*100)/100)
  }
  if(mobile){
    await travel(walks[7],7)
    await page.setViewportSize({width:844,height:390})
    await travel(walks[4],4)
  }else{
    for(const [i,s] of walks.entries())await travel(s,i)
    await touch('#menu');await touch('#time');await touch('#weather');await touch('#resume')
    await page.waitForFunction(()=>JSON.parse(document.querySelector('#diagnostics').textContent).wet===1)
    await travel(walks[0],12)
    const d=await state()
    assert.ok(d.clock>18&&d.wet===1&&d.retained)
  }
  await context.close()
}
try{
  browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
  report.version=browser.version()
  if(process.env.MOBILE_ONLY!=='1')await session(false)
  if(process.env.DESKTOP_ONLY!=='1')await session(true)
  assert.deepEqual(report.errors,[])
} catch(e){
  report.errors.push(String(e).slice(0,330));throw e
} finally{
  await writeFile(join(out,'walks.json'),JSON.stringify(report,null,2)+'\n')
  await browser?.close();await hosted?.close()
}
