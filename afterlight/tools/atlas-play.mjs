import {chromium,webkit} from 'playwright'
import {host} from './static.mjs'
import {ports} from '../src/world/atlas.ts'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const engine=process.env.ENGINE==='webkit'?webkit:chromium
const preset=process.env.PRESET||'desktop'
const [width,height]=({desktop:[1280,760],portrait:[390,844],landscape:[844,390],mini:[360,640]})[preset]
const dir='output/playwright/atlas-'+engine.name()+'-'+preset
await mkdir(dir,{recursive:true})
const serve=await host('dist')
const browser=await engine.launch({...(engine===chromium?{channel:'chromium'}:{})})
try{
 const mobile=preset!=='desktop'
 const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error')console.warn(m.text().slice(0,200))})
 const read=()=>page.locator('#diagnostics').evaluate(e=>JSON.parse(e.textContent))
 const click=selector=>page.locator(selector)[mobile?'tap':'click']({timeout:6000})
 const open=async()=>{
  if(mobile)await click('#mapButton')
  else await page.keyboard.press('m')
  await page.locator('#map:visible').waitFor({timeout:4000})
 }
 try{
  await page.goto(serve.url+'?diagnostics=1&renderer='+(process.env.RENDERER||'auto'))
  await page.waitForFunction(()=>Number(document.querySelector('#diagnostics').dataset.frame)>6)
  console.log('backend',(await read()).backend)
  await open()
  await click('#port-4')
  await page.waitForFunction(()=>document.getElementById('routeMeters').textContent.includes('km'),null,{timeout:5500})
  const box=await page.locator('#takeBus').boundingBox()
  assert.ok(box && box.y+box.height<=height+1 && box.x+box.width<=width+1)
  await page.screenshot({path:dir+'/atlas.png'})
  await click('#zoomIn')
  await click('#zoomOut')
  await click('#pinRoute')
  await page.waitForFunction(()=>JSON.parse(document.getElementById('diagnostics').textContent).routeNodes>40)
  assert.match(await page.locator('#task').textContent(),/恩尼斯/)
  for(const i of [2,3,4,5,1,0]){
   const p=ports[i]
   await open()
   await click('#port-'+i)
   await click('#takeBus')
   await page.waitForFunction(([x,z])=>{
    const a=JSON.parse(document.getElementById('diagnostics').textContent)
    return document.getElementById('map').hidden && !document.getElementById('loading').checkVisibility() &&
      Math.hypot(a.x-x,a.z-z)<18
   },p.point,{timeout:18000})
   let a=await read()
   await page.keyboard.down('w')
   await page.waitForFunction(([x,z])=>{
    const a=JSON.parse(document.getElementById('diagnostics').textContent)
    return Math.hypot(a.x-x,a.z-z)>.23
   },[a.x,a.z],{timeout:4200})
   await page.keyboard.up('w')
   await page.waitForFunction(frame=>Number(document.querySelector('#diagnostics').dataset.frame)>frame+5,a.frame)
   let b=await read()
   console.log(p.region,(await page.locator('#street').innerText()).replaceAll('\n',' '),b.x.toFixed(2),b.z.toFixed(2),b.draws,b.triangles,b.geo,b.textures)
   await page.screenshot({path:dir+'/port-'+i+'.png'})
  }
  assert.deepEqual(errors,[])
 }catch(e){console.log('failed frame',await read().catch(()=>null));await page.screenshot({path:dir+'/error.png',timeout:5000}).catch(()=>{});throw e}
}finally{await browser.close();await serve.close()}
