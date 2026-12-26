import {chromium,webkit} from 'playwright'
import {host} from './static.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const engine=process.env.ENGINE==='webkit'?webkit:chromium
const preset=process.env.PRESET||'desktop'
const [width,height]=({desktop:[1280,760],portrait:[390,844],landscape:[844,390],hd:[1600,950],mini:[375,667]})[preset]
const tag=process.argv[2]||'draft'
assert.match(tag,/^[a-z0-9-]+$/)
const dir='evidence/visual/quality/'+tag+'/'+engine.name()+'-'+preset+'-'+(process.env.RENDERER||'auto')
await mkdir(dir,{recursive:true})
const serve=await host(process.env.RELEASE||'dist')
const browser=await engine.launch({...(engine===chromium?{channel:'chromium',args:['--mute-audio']}: {})})
try{
 const mobile=preset==='portrait'||preset==='landscape'||preset==='mini'
 const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1})
 const errors=[],states={}
 page.on('pageerror',e=>{errors.push(e.message);console.log('page',e.message)})
 page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.type(),m.text().slice(0,190))})
 const read=()=>page.locator('#diagnostics').evaluate(e=>JSON.parse(e.textContent))
 const wait=async(f)=>await page.waitForFunction(f=>Number(document.querySelector('#diagnostics').dataset.frame)>=f,f,{timeout:36000})
 const shot=async(name)=>{
  const pre=await read()
  await wait(pre.frame+5)
  states[name]=await read()
  await page.screenshot({path:dir+'/'+name+'.png'})
  const {backend,x,z,clock,wet,yaw,draws,triangles,geo,textures}=states[name]
  console.log(name,backend,x,z,clock.toFixed(2),wet,yaw.toFixed(2),draws,triangles,geo,textures)
 }
 const toggle=async key=>{await page.locator('#menu').click();await page.locator('#'+key).click();await page.locator('#resume').click()}
 await page.goto(serve.url+'?diagnostics=1&renderer='+(process.env.RENDERER||'auto'))
 await wait(10)
 await shot('arrival')
 if(process.env.QUICK!=='1'){
  await toggle('weather');await shot('rain');await toggle('weather')
  await toggle('time');await shot('day')
  await toggle('time')
  await page.mouse.move(width*.39,height*.46);await page.mouse.down()
  await page.mouse.move(width*.39-150,height*.46-32,{steps:6});await page.mouse.up()
  await shot('arcade')
 }
 await writeFile(dir+'/stats.json',JSON.stringify(states,null,2)+'\n')
 assert.deepEqual(errors,[])
}finally{await browser.close();await serve.close()}
